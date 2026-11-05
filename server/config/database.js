
import pg from "pg";
import dotenv from "dotenv";

dotenv.config();

const { Pool } = pg;

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is missing from environment variables");
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl:
    process.env.NODE_ENV === "production"
      ? { rejectUnauthorized: false }
      : undefined,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

pool.on("error", (error) => {
  console.error("Unexpected PostgreSQL pool error:", error);
});

export async function initializeDatabase() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS admins (
      id UUID PRIMARY KEY,
      username VARCHAR(100) UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS documents (
      id UUID PRIMARY KEY,
      original_name TEXT NOT NULL,
      public_id TEXT NOT NULL UNIQUE,
      file_url TEXT NOT NULL,
      file_size BIGINT NOT NULL,
      uploaded_by UUID REFERENCES admins(id),
      uploaded_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );

    ALTER TABLE documents
    ADD COLUMN IF NOT EXISTS qr_url TEXT;

    ALTER TABLE documents
    ADD COLUMN IF NOT EXISTS qr_public_id TEXT;

    CREATE INDEX IF NOT EXISTS documents_uploaded_at_idx
    ON documents(uploaded_at DESC);
  `);

  console.log("PostgreSQL database initialized");
}

export default pool;
