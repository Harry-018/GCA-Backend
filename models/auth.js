import db from "../config/db.js";

export const getAccount = async (email) => {
  return await db
    .selectFrom("user_accounts")
    .selectAll()
    .where("email", "=", email)
    .executeTakeFirst();
};

export const getAccountById = async (user_id) => {
  return await db
    .selectFrom("user_accounts")
    .selectAll()
    .where("user_id", "=", user_id)
    .executeTakeFirst();
};
