import db from "../config/db.js";
import { logAdminActivity } from "./activityLogsModel.js";

// GET all FAQs (Admin)
export const getFaqs = async () => {
  return await db
    .selectFrom("faqs")
    .selectAll()
    .orderBy("display_order", "asc")
    .orderBy("created_at", "desc")
    .execute();
};

// GET active FAQs (Public website)
export const getActiveFaqs = async () => {
  return await db
    .selectFrom("faqs")
    .selectAll()
    .where("faq_status", "=", "active")
    .orderBy("display_order", "asc")
    .orderBy("created_at", "desc")
    .execute();
};

// POST - Create FAQ
export const createFaq = async (data, user_id) => {
  return await db.transaction().execute(async (trx) => {
    const result = await trx
      .insertInto("faqs")
      .values({
        question: data.question.trim(),
        answer: data.answer.trim(),
        display_order: Number(data.display_order ?? 0),
        faq_status: data.faq_status || "active",
      })
      .executeTakeFirst();

    const faq_id = Number(result.insertId);

    await logAdminActivity(
      {
        user_id,
        user_action: "Created",
        user_module: "FAQs",
        description: `Created FAQ: "${data.question.trim()}".`,
      },
      trx,
    );

    return { faq_id };
  });
};

// PUT - Edit FAQ
export const editFaq = async (faq_id, data, user_id) => {
  return await db.transaction().execute(async (trx) => {
    const existingFaq = await trx
      .selectFrom("faqs")
      .select("faq_id")
      .where("faq_id", "=", Number(faq_id))
      .executeTakeFirst();

    if (!existingFaq) {
      throw new Error("FAQ not found.");
    }

    await trx
      .updateTable("faqs")
      .set({
        question: data.question.trim(),
        answer: data.answer.trim(),
        display_order: Number(data.display_order ?? 0),
        faq_status: data.faq_status,
      })
      .where("faq_id", "=", Number(faq_id))
      .execute();

    await logAdminActivity(
      {
        user_id,
        user_action: "Updated",
        user_module: "FAQs",
        description: `Updated FAQ #${faq_id}: "${data.question.trim()}".`,
      },
      trx,
    );

    return {
      faq_id: Number(faq_id),
    };
  });
};

// DELETE - Permanently delete FAQ
export const deleteFaq = async (faq_id, user_id) => {
  return await db.transaction().execute(async (trx) => {
    const existingFaq = await trx
      .selectFrom("faqs")
      .select(["faq_id", "question"])
      .where("faq_id", "=", Number(faq_id))
      .executeTakeFirst();

    if (!existingFaq) {
      throw new Error("FAQ not found.");
    }

    await trx.deleteFrom("faqs").where("faq_id", "=", Number(faq_id)).execute();

    await logAdminActivity(
      {
        user_id,
        user_action: "Deleted",
        user_module: "FAQs",
        description: `Permanently deleted FAQ #${faq_id}: "${existingFaq.question}".`,
      },
      trx,
    );

    return {
      faq_id: Number(faq_id),
    };
  });
};
