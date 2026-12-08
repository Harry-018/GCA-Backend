import express from "express";

import {
  sendPasswordResetCode,
  verifyPasswordResetCode,
  resetPassword,
} from "../controllers/forgotPasswordController.js";
import {
  passwordResetRequestLimiter,
  passwordResetVerifyLimiter,
  passwordResetSubmitLimiter,
} from "../middleware/rateLimiters.js";

const router = express.Router();

router.post("/send-code", passwordResetRequestLimiter, sendPasswordResetCode);
router.post(
  "/verify-code",
  passwordResetVerifyLimiter,
  verifyPasswordResetCode,
);
router.post("/reset-password", passwordResetSubmitLimiter, resetPassword);

export default router;
