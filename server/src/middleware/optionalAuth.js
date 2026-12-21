const jwt = require("jsonwebtoken");
const User = require("../models/User");
const asyncHandler = require("../utils/asyncHandler");
const ApiError = require("../utils/ApiError");

module.exports = asyncHandler(async (req, res, next) => {
  const authorization = req.headers.authorization || "";
  if (!authorization) return next();
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match || !process.env.JWT_SECRET) throw new ApiError(401, "Invalid authentication token.");
  let decoded;
  try {
    decoded = jwt.verify(match[1], process.env.JWT_SECRET);
  } catch {
    throw new ApiError(401, "Your session is invalid or has expired.");
  }
  const user = await User.findById(decoded.id || decoded.sub);
  if (user?.status === "suspended") throw new ApiError(401, "This account is unavailable.");
  if (user && (decoded.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) {
    throw new ApiError(401, "Your session is invalid or has expired.");
  }
  if (user) req.user = user;
  next();
});
