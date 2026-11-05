
import express from "express";
import multer from "multer";
import QRCode from "qrcode";
import { v4 as uuidv4 } from "uuid";

import pool from "../config/database.js";
import cloudinary from "../config/cloudinary.js";
import { requireAuth } from "../middleware/auth.js";

const router = express.Router();

const MAX_FILE_SIZE = 200 * 1024 * 1024;

const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: MAX_FILE_SIZE,
        files: 1,
    },
    fileFilter: (req, file, callback) => {
        if (
            file.mimetype !== "application/pdf" &&
            file.mimetype !== "application/x-pdf"
        ) {
            return callback(new Error("Only PDF files are allowed."));
        }

        callback(null, true);
    },
});

// Upload a PDF using a Cloudinary upload stream.
function uploadPdfToCloudinary(buffer, publicId) {
    return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
            {
                folder: "pdf-qr-manager/pdfs",
                public_id: publicId,
                resource_type: "image",
                format: "pdf",
            },
            (error, result) => {
                if (error) return reject(error);
                resolve(result);
            }
        );

        stream.end(buffer);
    });
}

// GET /api/documents
// Retrieve uploaded documents and dashboard statistics.
router.get("/", requireAuth, async (req, res) => {
    try {
        // Retrieve all uploaded documents.
        const documentsResult = await pool.query(`
            SELECT
                id,
                original_name,
                file_url,
                file_size,
                qr_url,
                uploaded_at
            FROM documents
            ORDER BY uploaded_at DESC
        `);

        // Calculate dashboard statistics.
        const statsResult = await pool.query(`
            SELECT
                COUNT(*) AS total_documents,
                COALESCE(SUM(file_size), 0) AS total_storage
            FROM documents
        `);

        const stats = statsResult.rows[0];

        return res.status(200).json({
            success: true,

            stats: {
                totalDocuments: Number(stats.total_documents),
                totalStorage: Number(stats.total_storage),
            },

            documents: documentsResult.rows,
        });

    } catch (error) {
        console.error("Get documents error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve documents.",
        });
    }
});


// POST /api/documents
// Upload PDF, generate QR code and save document record.
router.post(
    "/",
    requireAuth,
    (req, res, next) => {
        upload.single("pdf")(req, res, (error) => {
            // if (error) {
                // const status = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;


                if (error) {
                    console.error("Multer upload error:", {
                        message: error.message,
                        code: error.code,
                        field: error.field,
                        stack: error.stack,
                    });

                    const status = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;


                return res.status(status).json({
                    success: false,
                    message:
                        error.code === "LIMIT_FILE_SIZE"
                            ? "PDF cannot exceed 200 MB."
                            : error.message,
                });
            }

            next();
        });
    },
    async (req, res) => {
        let pdfPublicId = null;
        let qrPublicId = null;

        try {
            if (!req.file) {
                return res.status(400).json({
                    success: false,
                    message: "Please select a PDF file.",
                });
            }

            // Verify actual PDF file signature.
            const pdfSignature = req.file.buffer
                .subarray(0, 5)
                .toString("ascii");

            if (pdfSignature !== "%PDF-") {
                return res.status(400).json({
                    success: false,
                    message: "The uploaded file is not a valid PDF.",
                });
            }

            const documentId = uuidv4();

            const originalName = req.file.originalname
                .replace(/\\/g, "/")
                .split("/")
                .pop();

            const pdfResult = await uploadPdfToCloudinary(
                req.file.buffer,
                documentId
            );

            pdfPublicId = pdfResult.public_id;

            const pdfUrl = pdfResult.secure_url;

            // 2. Generate QR code containing the PDF URL.
            const qrDataUrl = await QRCode.toDataURL(pdfUrl, {
                errorCorrectionLevel: "H",
                margin: 2,
                width: 800,
            });

            // 3. Upload QR image to Cloudinary.
            const qrResult = await cloudinary.uploader.upload(qrDataUrl, {
                folder: "pdf-qr-manager/qr-codes",
                public_id: documentId,
                resource_type: "image",
                format: "png",
            });

            qrPublicId = qrResult.public_id;

            // 4. Save document details in PostgreSQL.
            const result = await pool.query(
                `
        INSERT INTO documents (
          id,
          original_name,
          public_id,
          file_url,
          file_size,
          uploaded_by,
          qr_url,
          qr_public_id
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING *
        `,
                [
                    documentId,
                    originalName,
                    pdfPublicId,
                    pdfUrl,
                    req.file.size,
                    req.session.adminId,
                    qrResult.secure_url,
                    qrPublicId,
                ]
            );

            return res.status(201).json({
                success: true,
                message: "PDF uploaded and QR code generated successfully.",
                document: result.rows[0],
            });

        } catch (error) {
            // console.error("Document upload error:", error);

            console.error("Document upload error:", {
                name: error.name,
                message: error.message,
                http_code: error.http_code,
                code: error.code,
                stack: error.stack,
            });

            // Remove uploaded Cloudinary assets if the operation failed.
            const cleanupTasks = [];

            if (qrPublicId) {
                cleanupTasks.push(
                    cloudinary.uploader.destroy(qrPublicId, {
                        resource_type: "image",
                    })
                );
            }

            if (pdfPublicId) {
                cleanupTasks.push(
                    cloudinary.uploader.destroy(pdfPublicId, {
                        resource_type: "image",
                    })
                );
            }

            const cleanupResults = await Promise.allSettled(cleanupTasks);

            cleanupResults.forEach((result) => {
                if (result.status === "rejected") {
                    console.error("Cloudinary cleanup failed:", result.reason);
                }
            });

            return res.status(500).json({
                success: false,
                message: "Unable to upload PDF and generate QR code.",
            });
        }
    }
);

// DELETE /api/documents/:id
// Delete the PDF and QR code from Cloudinary, then remove the database record.
router.delete("/:id", requireAuth, async (req, res) => {
    try {
        const { id } = req.params;

        // 1. Find the document.
        const documentResult = await pool.query(
            `
            SELECT id, public_id, qr_public_id
            FROM documents
            WHERE id = $1
            `,
            [id]
        );

        if (documentResult.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Document not found.",
            });
        }

        const document = documentResult.rows[0];

        // 2. Delete both Cloudinary assets.
        const deletionResults = await Promise.allSettled([
            cloudinary.uploader.destroy(document.public_id, {
                resource_type: "image",
                invalidate: true,
            }),

            cloudinary.uploader.destroy(document.qr_public_id, {
                resource_type: "image",
                invalidate: true,
            }),
        ]);

        // 3. Check whether both deletions succeeded.
        // "not found" is acceptable because it means the asset is already gone.
        const deletionErrors = [];

        deletionResults.forEach((result, index) => {
            const assetName = index === 0 ? "PDF" : "QR code";

            if (result.status === "rejected") {
                deletionErrors.push({
                    asset: assetName,
                    error: result.reason?.message || "Cloudinary deletion failed.",
                });

                return;
            }

            const cloudinaryResult = result.value?.result;

            if (
                cloudinaryResult !== "ok" &&
                cloudinaryResult !== "not found"
            ) {
                deletionErrors.push({
                    asset: assetName,
                    error: `Unexpected Cloudinary response: ${cloudinaryResult}`,
                });
            }
        });

        if (deletionErrors.length > 0) {
            console.error("Cloudinary deletion errors:", deletionErrors);

            return res.status(502).json({
                success: false,
                message:
                    "Unable to completely delete the document assets. The database record has been retained. Please retry.",
            });
        }

        // 4. Delete the database record only after both assets are gone.
        const deleteResult = await pool.query(
            `
            DELETE FROM documents
            WHERE id = $1
            RETURNING id
            `,
            [id]
        );

        if (deleteResult.rowCount === 0) {
            return res.status(409).json({
                success: false,
                message:
                    "Cloudinary assets were deleted, but the database record could not be removed.",
            });
        }

        // 5. Return success.
        return res.status(200).json({
            success: true,
            message: "Document and QR code deleted successfully.",
            deletedId: id,
        });

    } catch (error) {
        console.error("Document deletion error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to delete document.",
        });
    }
});

export default router;
