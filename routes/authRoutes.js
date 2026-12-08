import express from "express";
import {
  authenticateUser,
  getCurrentUser,
  logoutUser,
} from "../controllers/authController.js";
import { authenticate } from "../middleware/authMiddleware.js";
import {
  loginIpLimiter,
  loginEmailLimiter,
} from "../middleware/rateLimiters.js";
import { validateLoginBody } from "../middleware/validation.js";

const router = express.Router();

router.post(
  "/login",
  validateLoginBody,
  loginIpLimiter,
  loginEmailLimiter,
  authenticateUser,
);
router.get("/me", authenticate, getCurrentUser);
router.post("/logout", logoutUser);

export default router;
