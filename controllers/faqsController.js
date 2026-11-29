import * as faq from "../models/faqsModel.js";

// GET /api/faqs
export const getFaqs = async (req, res, next) => {
  try {
    const faqs = await faq.getFaqs();

    return res.status(200).json(faqs);
  } catch (error) {
    next(error);
  }
};

// GET /api/faqs/public
export const getActiveFaqs = async (req, res, next) => {
  try {
    const faqs = await faq.getActiveFaqs();

    return res.status(200).json(faqs);
  } catch (error) {
    next(error);
  }
};

// POST /api/faqs
export const createFaq = async (req, res, next) => {
  try {
    const { question, answer, display_order, faq_status } = req.body;

    if (!question?.trim() || !answer?.trim()) {
      return res.status(400).json({
        message: "Question and answer are required.",
      });
    }

    if (
      faq_status !== undefined &&
      !["active", "inactive"].includes(faq_status)
    ) {
      return res.status(400).json({
        message: "Invalid FAQ status.",
      });
    }

    if (
      display_order !== undefined &&
      (!Number.isInteger(Number(display_order)) || Number(display_order) < 0)
    ) {
      return res.status(400).json({
        message: "Display order must be a non-negative integer.",
      });
    }

    const result = await faq.createFaq(
      { question, answer, display_order, faq_status },
      req.user.user_id,
    );

    return res.status(201).json({
      message: "FAQ created successfully.",
      ...result,
    });
  } catch (error) {
    next(error);
  }
};

// PUT /api/faqs/:faq_id
export const editFaq = async (req, res, next) => {
  try {
    const faq_id = Number(req.params.faq_id);

    if (!Number.isInteger(faq_id) || faq_id <= 0) {
      return res.status(400).json({
        message: "Invalid FAQ ID.",
      });
    }

    const { question, answer, display_order, faq_status } = req.body;

    if (!question?.trim() || !answer?.trim()) {
      return res.status(400).json({
        message: "Question and answer are required.",
      });
    }

    if (!["active", "inactive"].includes(faq_status)) {
      return res.status(400).json({
        message: "Invalid FAQ status.",
      });
    }

    if (
      display_order !== undefined &&
      (!Number.isInteger(Number(display_order)) || Number(display_order) < 0)
    ) {
      return res.status(400).json({
        message: "Display order must be a non-negative integer.",
      });
    }

    const result = await faq.editFaq(
      faq_id,
      { question, answer, display_order, faq_status },
      req.user.user_id,
    );

    return res.status(200).json({
      message: "FAQ updated successfully.",
      ...result,
    });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/faqs/:faq_id
export const deleteFaq = async (req, res, next) => {
  try {
    const faq_id = Number(req.params.faq_id);

    if (!Number.isInteger(faq_id) || faq_id <= 0) {
      return res.status(400).json({
        message: "Invalid FAQ ID.",
      });
    }

    const result = await faq.deleteFaq(faq_id, req.user.user_id);

    return res.status(200).json({
      message: "FAQ deleted successfully.",
      ...result,
    });
  } catch (error) {
    next(error);
  }
};
