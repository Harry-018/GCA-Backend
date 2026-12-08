import { sql } from "kysely";

import db from "../config/db.js";

// Adds the optional token_version column used for session revocation.
// Safe to run more than once.
const run = async () => {
  const existing = await sql`
    SELECT COUNT(*) AS count
    FROM information_schema.columns
    WHERE table_schema = DATABASE()
      AND table_name = 'user_accounts'
      AND column_name = 'token_version'
  `.execute(db);

  const count = Number(existing.rows[0]?.count ?? 0);

  if (count > 0) {
    console.log("token_version column already exists.");
  } else {
    await sql`
      ALTER TABLE user_accounts
      ADD COLUMN token_version INT NOT NULL DEFAULT 0
    `.execute(db);

    console.log("Added token_version column to user_accounts.");
  }
};

run()
  .catch((error) => {
    console.error("Migration failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.destroy();
  });
