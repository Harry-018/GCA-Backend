import express from "express";
import {
  createVerification,
  verifyOtp,
} from "../controllers/emailVerificationController.js";
import {
  emailVerificationRequestLimiter,
  emailVerificationVerifyLimiter,
} from "../middleware/rateLimiters.js";

const router = express.Router();

router.post("/", emailVerificationRequestLimiter, createVerification);
router.post("/verify", emailVerificationVerifyLimiter, verifyOtp);

export default router;
