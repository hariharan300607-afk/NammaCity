const jwt = require("jsonwebtoken");
const User = require("../models/User");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

const protect = asyncHandler(async (req, res, next) => {
  const authorization = req.headers.authorization || "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) throw new ApiError(401, "Please log in to continue.");
  if (!process.env.JWT_SECRET) throw new ApiError(500, "Authentication is not configured.");

  let decoded;
  try {
    decoded = jwt.verify(match[1], process.env.JWT_SECRET);
  } catch {
    throw new ApiError(401, "Your session is invalid or has expired.");
  }

  const user = await User.findById(decoded.id || decoded.sub);
  if (!user || user.status === "suspended") {
    throw new ApiError(401, "This account is unavailable.");
  }
  if ((decoded.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) {
    throw new ApiError(401, "Your session is invalid or has expired.");
  }

  req.user = user;
  next();
});

const authorize = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return next(new ApiError(403, "You do not have permission to perform this action."));
  }
  next();
};

module.exports = { protect, authorize };
