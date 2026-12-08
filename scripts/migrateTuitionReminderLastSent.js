import { sql } from "kysely";
import db from "../config/db.js";

const hasColumn = async (table, column) => {
  const result = await sql`
    SELECT COLUMN_NAME
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = ${table}
      AND COLUMN_NAME = ${column}
  `.execute(db);

  return result.rows.length > 0;
};

const migrate = async () => {
  if (await hasColumn("tuition_reminders", "last_sent_on")) {
    console.log("Skipped tuition_reminders.last_sent_on: already exists.");
    return;
  }

  await sql
    .raw(
      "ALTER TABLE `tuition_reminders` ADD COLUMN `last_sent_on` DATE NULL AFTER `is_active`",
    )
    .execute(db);

  console.log("Added tuition_reminders.last_sent_on.");
};

try {
  await migrate();
  console.log("Tuition reminder migration completed.");
} catch (error) {
  console.error("Tuition reminder migration failed:", error);
  process.exitCode = 1;
} finally {
  await db.destroy();
}
