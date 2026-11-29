import express from "express";

import {
  getFaqs,
  getActiveFaqs,
  createFaq,
  editFaq,
  deleteFaq,
} from "../controllers/faqsController.js";

import { authenticate, authorize } from "../middleware/authMiddleware.js";

const router = express.Router();

// Public website
router.get("/public", getActiveFaqs);

router.get("/", authenticate, authorize("admin"), getFaqs);
router.post("/", authenticate, authorize("admin"), createFaq);
router.put("/:faq_id", authenticate, authorize("admin"), editFaq);
router.delete("/:faq_id", authenticate, authorize("admin"), deleteFaq);

export default router;
