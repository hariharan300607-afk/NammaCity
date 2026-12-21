module.exports = (error, req, res, next) => {
  if (res.headersSent) return next(error);

  const statusCode = error.code === 11000
    ? 409
    : error.type === "entity.too.large" || error.code === "LIMIT_FILE_SIZE"
      ? 413
      : error.type === "entity.parse.failed" || error.name === "MulterError"
        ? 400
        : error.statusCode || (error.name === "ValidationError" || error.name === "CastError" ? 400 : 500);
  const message =
    error.code === 11000
      ? "A record with that value already exists."
      : error.name === "CastError"
        ? "The requested record could not be found."
        : error.type === "entity.parse.failed"
          ? "Request body must be valid JSON."
          : error.type === "entity.too.large" || error.code === "LIMIT_FILE_SIZE"
            ? "Request or uploaded file exceeds the allowed size."
            : error.name === "MulterError"
              ? "The uploaded files do not meet the file-count limits."
              : statusCode >= 500
                ? "An unexpected server error occurred."
                : error.message;

  if (statusCode >= 500) console.error(`Request failed (${error.name || "Error"}).`);
  res.status(statusCode).json({ message });
};
