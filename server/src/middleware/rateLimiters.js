const { rateLimit } = require("express-rate-limit");

const createRateLimiter = (limit, message) => rateLimit({
  windowMs: 15 * 60 * 1000,
  limit,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message }
});

module.exports = {
  authLimiter: createRateLimiter(20, "Too many authentication attempts. Try again later."),
  complaintCreationLimiter: createRateLimiter(10, "Too many complaint submissions. Try again later."),
  uploadLimiter: createRateLimiter(5, "Too many upload attempts. Try again later."),
  createRateLimiter
};
