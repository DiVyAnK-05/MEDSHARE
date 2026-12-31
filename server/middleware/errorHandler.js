function notFound(req, res, next) {
  if (req.originalUrl.startsWith("/api/")) {
    return res.status(404).json({ ok: false, error: `API route not found: ${req.method} ${req.originalUrl}` });
  }
  next();
}

function errorHandler(err, req, res, next) {
  console.error("[MedShare Server Error]", err);
  const status = err.statusCode || (err.name === "ValidationError" ? 400 : 500);
  const message =
    err.name === "ValidationError"
      ? Object.values(err.errors)
          .map((e) => e.message)
          .join("; ")
      : err.message || "Internal server error";
  res.status(status).json({ ok: false, error: message });
}

module.exports = { notFound, errorHandler };
