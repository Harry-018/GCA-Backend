import { rateLimit } from "express-rate-limit";

const WINDOW_MS = 15 * 60 * 1000;

const baseOptions = {
  windowMs: WINDOW_MS,
  standardHeaders: true,
  legacyHeaders: false,
};

const tooMany = (message) => ({ message });

// Per-IP limit for login attempts. Successful logins are not counted.
export const loginIpLimiter = rateLimit({
  ...baseOptions,
  limit: 30,
  skipSuccessfulRequests: true,
  message: tooMany("Too many login attempts. Please try again in 15 minutes."),
});

// Per-email limit so an attacker cannot brute-force one account from many IPs.
export const loginEmailLimiter = rateLimit({
  ...baseOptions,
  limit: 10,
  skipSuccessfulRequests: true,
  skip: (req) => !String(req.body?.email || "").trim(),
  keyGenerator: (req) => String(req.body.email).trim().toLowerCase(),
  message: tooMany(
    "Too many login attempts for this account. Please try again in 15 minutes.",
  ),
});

export const passwordResetRequestLimiter = rateLimit({
  ...baseOptions,
  limit: 5,
  message: tooMany(
    "Too many password reset requests. Please try again in 15 minutes.",
  ),
});

export const passwordResetVerifyLimiter = rateLimit({
  ...baseOptions,
  limit: 10,
  message: tooMany("Too many verification attempts. Please try again later."),
});

export const passwordResetSubmitLimiter = rateLimit({
  ...baseOptions,
  limit: 10,
  message: tooMany("Too many password reset attempts. Please try again later."),
});

export const emailVerificationRequestLimiter = rateLimit({
  ...baseOptions,
  limit: 5,
  message: tooMany(
    "Too many verification code requests. Please try again in 15 minutes.",
  ),
});

export const emailVerificationVerifyLimiter = rateLimit({
  ...baseOptions,
  limit: 10,
  message: tooMany("Too many verification attempts. Please try again later."),
});

export const accountActivationLimiter = rateLimit({
  ...baseOptions,
  limit: 10,
  message: tooMany("Too many activation attempts. Please try again later."),
});

export const registrationSubmitLimiter = rateLimit({
  ...baseOptions,
  limit: 5,
  message: tooMany(
    "Too many registration attempts. Please try again in 15 minutes.",
  ),
});
