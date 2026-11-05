const adminUsername = document.getElementById("adminUsername");
const logoutButton = document.getElementById("logoutButton");

// PDF upload elements
const uploadButton = document.getElementById("uploadButton");
const pdfInput = document.getElementById("pdfInput");
const uploadMessage = document.getElementById("uploadMessage");

const MAX_FILE_SIZE = 200 * 1024 * 1024;

const selectPdfButton = document.getElementById("selectPdfButton");
const selectedFileName = document.getElementById("selectedFileName");

const totalDocumentsElement = document.getElementById("totalDocuments");
const totalStorageElement = document.getElementById("totalStorage");
const documentsTable = document.getElementById("documentsTable");


// Verify the administrator session.
async function verifyAdminSession() {
    try {
        const response = await fetch("/api/auth/me", {
            method: "GET",
            credentials: "same-origin",
            cache: "no-store"
        });

        if (response.status === 401) {
            window.location.replace("/login");
            return false;
        }

        const data = await response.json();

        if (!response.ok || !data.authenticated) {
            window.location.replace("/login");
            return false;
        }

        const username =
            data.admin?.username ||
            data.username ||
            "Administrator";

        if (adminUsername) {
            adminUsername.textContent = username;
        }

        return true;

    } catch (error) {
        console.error("Session verification failed:", error);
        alert("Unable to verify your session. Please try again.");
        return false;
    }
}


// Display upload messages.
function showUploadMessage(message, type = "info") {
    if (!uploadMessage) return;

    uploadMessage.textContent = message;

    uploadMessage.style.color =
        type === "success" ? "green" :
            type === "error" ? "red" :
                "";
}


// Open the file picker.
function selectPdf() {
    pdfInput?.click();
}


// Display the selected PDF.
function handleFileSelection() {
    const file = pdfInput.files[0];

    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".pdf")) {
        showUploadMessage("Only PDF files are allowed.", "error");
        pdfInput.value = "";
        selectedFileName.textContent = "No file selected";
        uploadButton.disabled = true;
        return;
    }

    if (file.size > MAX_FILE_SIZE) {
        showUploadMessage("PDF cannot exceed 200 MB.", "error");
        pdfInput.value = "";
        selectedFileName.textContent = "No file selected";
        uploadButton.disabled = true;
        return;
    }

    selectedFileName.textContent = file.name;

    showUploadMessage("PDF selected successfully.", "success");

    uploadButton.disabled = false;
}


// Upload PDF to the backend.
async function uploadPdf() {
    const file = pdfInput.files[0];

    if (!file) {
        showUploadMessage("Please select a PDF file.", "error");
        return;
    }

    const formData = new FormData();
    formData.append("pdf", file);

    uploadButton.disabled = true;
    selectPdfButton.disabled = true;
    uploadButton.textContent = "Uploading...";

    showUploadMessage("Uploading PDF. Please wait...");

    try {
        const response = await fetch("/api/documents", {
            method: "POST",
            credentials: "same-origin",
            body: formData
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "PDF upload failed.");
        }

        showUploadMessage(
            "PDF uploaded successfully! QR code generated.",
            "success"
        );

        console.log("Uploaded document:", data.document);

        pdfInput.value = "";
        selectedFileName.textContent = "No file selected";

        await loadDocuments();

    } catch (error) {
        console.error("PDF upload error:", error);

        showUploadMessage(
            error.message || "Unable to upload PDF.",
            "error"
        );

    } finally {
        uploadButton.disabled = !pdfInput.files.length;
        selectPdfButton.disabled = false;
        uploadButton.textContent = "Upload PDF";
    }
}


// Secure logout.
async function logoutAdmin() {
    if (!logoutButton) return;

    logoutButton.disabled = true;
    logoutButton.textContent = "Logging out...";

    try {
        const response = await fetch("/api/auth/logout", {
            method: "POST",
            credentials: "same-origin"
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Logout failed.");
        }

        window.location.replace("/login");

    } catch (error) {
        console.error("Logout error:", error);

        alert(error.message || "Unable to log out.");

        logoutButton.disabled = false;
        logoutButton.textContent = "Logout";
    }
}


// Format file sizes into readable units.
function formatFileSize(bytes) {
    const size = Number(bytes);

    if (!Number.isFinite(size) || size <= 0) return "0 Bytes";

    const units = ["Bytes", "KB", "MB", "GB"];
    const index = Math.min(
        Math.floor(Math.log(size) / Math.log(1024)),
        units.length - 1
    );

    return `${(size / Math.pow(1024, index)).toFixed(2)} ${units[index]}`;
}

// Format upload dates.
function formatUploadDate(date) {
    const value = new Date(date);

    if (Number.isNaN(value.getTime())) return "Unknown date";

    return new Intl.DateTimeFormat("en-NG", {
        dateStyle: "medium",
        timeStyle: "short"
    }).format(value);
}

// Create a safe link to an HTTPS resource.
function createDocumentLink(url, label) {
    const link = document.createElement("a");

    try {
        const parsedUrl = new URL(url);

        if (parsedUrl.protocol !== "https:") {
            link.textContent = label;
            return link;
        }

        link.href = parsedUrl.href;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = label;

    } catch {
        link.textContent = label;
    }

    return link;
}

// Display documents in the dashboard table.
function renderDocuments(documents) {
    documentsTable.replaceChildren();

    if (!documents.length) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");

        cell.colSpan = 4;
        cell.className = "empty-state";
        cell.textContent = "No documents uploaded yet.";

        row.appendChild(cell);
        documentsTable.appendChild(row);

        return;
    }

    documents.forEach((documentItem) => {
        const row = document.createElement("tr");

        // Document name.
        const nameCell = document.createElement("td");
        nameCell.textContent = documentItem.original_name;

        // File size.
        const sizeCell = document.createElement("td");
        sizeCell.textContent = formatFileSize(documentItem.file_size);

        // Upload date.
        const dateCell = document.createElement("td");
        dateCell.textContent = formatUploadDate(documentItem.uploaded_at);

        // Actions.
        const actionsCell = document.createElement("td");
        actionsCell.className = "document-actions";

        // View PDF.
        actionsCell.appendChild(
            createDocumentLink(documentItem.file_url, "View PDF")
        );

        // View QR code.
        actionsCell.appendChild(
            createDocumentLink(documentItem.qr_url, "View QR")
        );

        // Delete document button.
        const deleteButton = document.createElement("button");

        deleteButton.type = "button";
        deleteButton.className = "delete-document-button";
        deleteButton.textContent = "Delete";

        deleteButton.addEventListener("click", () => {
            deleteDocument(documentItem.id, deleteButton);
        });

        actionsCell.appendChild(deleteButton);

        row.append(
            nameCell,
            sizeCell,
            dateCell,
            actionsCell
        );

        documentsTable.appendChild(row);
    });
}

// Load dashboard statistics and documents.
async function loadDocuments() {
    try {
        const response = await fetch("/api/documents", {
            method: "GET",
            credentials: "same-origin",
            cache: "no-store"
        });

        if (response.status === 401) {
            window.location.replace("/login");
            return;
        }

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(
                data.message || "Unable to load documents."
            );
        }

        // Update statistics.
        totalDocumentsElement.textContent =
            Number(data.stats.totalDocuments).toLocaleString("en-NG");

        totalStorageElement.textContent =
            formatFileSize(data.stats.totalStorage);

        // Populate documents table.
        renderDocuments(data.documents || []);

    } catch (error) {
        console.error("Loading documents failed:", error);

        if (documentsTable) {
            documentsTable.innerHTML = `
                <tr>
                    <td colspan="4" class="empty-state">
                        Unable to load documents. Please refresh the page.
                    </td>
                </tr>
            `;
        }
    }
}

// Delete a document.
async function deleteDocument(documentId, button) {
    const confirmed = window.confirm(
        "Are you sure you want to delete this document?\n\n" +
        "Both the PDF and its QR code will be permanently deleted."
    );

    if (!confirmed) return;

    button.disabled = true;
    button.textContent = "Deleting...";

    try {
        const response = await fetch(
            `/api/documents/${encodeURIComponent(documentId)}`,
            {
                method: "DELETE",
                credentials: "same-origin"
            }
        );

        if (response.status === 401) {
            window.location.replace("/login");
            return;
        }

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(
                data.message || "Unable to delete document."
            );
        }

        alert("Document and QR code deleted successfully.");

        // Refresh statistics and document table.
        await loadDocuments();

    } catch (error) {
        console.error("Document deletion error:", error);

        alert(error.message || "Unable to delete document.");

        button.disabled = false;
        button.textContent = "Delete";
    }
}


// Initialize dashboard.
document.addEventListener("DOMContentLoaded", async () => {
    const authenticated = await verifyAdminSession();

    if (!authenticated) return;

    await loadDocuments();

    logoutButton?.addEventListener("click", logoutAdmin);

    // Open file picker.
    selectPdfButton?.addEventListener("click", selectPdf);

    // Handle selected PDF.
    pdfInput?.addEventListener("change", handleFileSelection);

    // Upload selected PDF.
    uploadButton?.addEventListener("click", uploadPdf);
});