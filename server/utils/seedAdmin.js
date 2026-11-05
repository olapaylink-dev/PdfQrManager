import bcrypt from "bcrypt";
import { randomUUID } from "crypto";
import pool from "../config/database.js";

export async function seedAdmin() {
  const username = process.env.ADMIN_USERNAME?.trim();
  const password = process.env.ADMIN_PASSWORD;

  if (!username || !password) {
    throw new Error(
      "ADMIN_USERNAME and ADMIN_PASSWORD must be configured in .env"
    );
  }

  if (password.length < 12) {
    throw new Error("ADMIN_PASSWORD must be at least 12 characters long");
  }

  // Do not create another administrator if one already exists.
  const existingAdmin = await pool.query(
    "SELECT id FROM admins LIMIT 1"
  );

  
  




if (existingAdmin.rowCount > 0) {
  console.log("Administrator account already exists; skipping seed.");
  return;
}

const passwordHash = await bcrypt.hash(password, 12);

const result = await pool.query(
  `INSERT INTO admins (id, username, password_hash)
   VALUES ($1, $2, $3)
   ON CONFLICT (username) DO NOTHING
   RETURNING id`,
  [randomUUID(), username, passwordHash]
);

if (result.rowCount === 0) {
  console.log("Administrator username already exists; skipping seed.");
  return;
}

console.log("Initial administrator account created.");







}