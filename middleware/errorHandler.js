const safeMessage = (error) => {
  if (!error) return "Request failed";

  if (error.message?.startsWith("Only ")) return error.message;

  if (error.code === "LIMIT_FILE_SIZE") return "File is too large.";
  if (error.code === "LIMIT_FILE_COUNT") return "Too many files uploaded.";
  if (error.code === "LIMIT_UNEXPECTED_FILE") {
    return "Unexpected file field.";
  }

  return "Request failed";
};

export const notFound = (req, res) => {
  res.status(404).json({ message: "Not found" });
};

// Final error handler. Controllers should respond themselves; this catches
// thrown/rejected errors and multer failures, and never leaks internal messages
// or stack traces for 5xx responses.
export const errorHandler = (error, req, res, next) => {
  if (res.headersSent) return next(error);

  console.error("Unhandled request error:", error);

  const isClientError =
    error?.name === "MulterError" ||
    error?.message?.startsWith("Only ") ||
    (Number.isInteger(error?.status) && error.status < 500);

  if (isClientError) {
    return res.status(400).json({ message: safeMessage(error) });
  }

  res.status(500).json({ message: "Internal server error" });
};
