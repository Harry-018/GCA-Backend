const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Type/length validation for the login body. Runs before rate limiting so
// malformed payloads are cheap to reject.
export const validateLoginBody = (req, res, next) => {
  const { email, password } = req.body ?? {};

  if (typeof email !== "string" || typeof password !== "string") {
    return res.status(400).json({
      message: "email and password are required",
    });
  }

  const trimmedEmail = email.trim();

  if (
    !trimmedEmail ||
    trimmedEmail.length > 100 ||
    !EMAIL_RE.test(trimmedEmail)
  ) {
    return res.status(400).json({
      message: "Invalid email or password",
    });
  }

  if (!password || password.length > 128) {
    return res.status(400).json({
      message: "Invalid email or password",
    });
  }

  req.body.email = trimmedEmail;

  next();
};
