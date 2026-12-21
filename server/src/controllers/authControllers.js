const User = require("../models/User");
const jwt = require("jsonwebtoken");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

const publicUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role,
  department: user.department,
  status: user.status || "active"
});

const generateToken = (user) => {
  if (!process.env.JWT_SECRET) throw new ApiError(500, "Authentication is not configured.");
  return jwt.sign({
    id: user._id,
    tokenVersion: user.tokenVersion || 0
  }, process.env.JWT_SECRET, { expiresIn: "7d" });
};

exports.register = asyncHandler(async (req, res) => {
  const { name, email, password, phone } = req.body || {};
  if (![name, email, password].every((value) => typeof value === "string" && value.trim())) {
    throw new ApiError(400, "Name, email, and password are required.");
  }
  if (password.length < 8) throw new ApiError(400, "Password must contain at least 8 characters.");
  if (Buffer.byteLength(password, "utf8") > 72) {
    throw new ApiError(400, "Password must not exceed 72 UTF-8 bytes.");
  }
  const normalizedEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new ApiError(400, "Enter a valid email address.");
  }

  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    password,
    phone: typeof phone === "string" ? phone.trim() : undefined,
    role: "citizen"
  });
  const token = generateToken(user);
  res.status(201).json({ message: "Registration successful.", token, user: publicUser(user) });
});

exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
    throw new ApiError(400, "Email and password are required.");
  }
  if (Buffer.byteLength(password, "utf8") > 72) {
    throw new ApiError(400, "Password must not exceed 72 UTF-8 bytes.");
  }

  const user = await User.findOne({ email: email.trim().toLowerCase() }).select("+password");
  if (!user || !(await user.comparePassword(password)) || user.status === "suspended") {
    throw new ApiError(401, "Invalid email or password.");
  }

  const token = generateToken(user);
  res.json({ message: "Login successful.", token, user: publicUser(user) });
});

exports.me = asyncHandler(async (req, res) => {
  res.json({ user: publicUser(req.user) });
});

exports.logout = asyncHandler(async (req, res) => {
  const result = await User.updateOne({ _id: req.user._id }, { $inc: { tokenVersion: 1 } });
  if (result.matchedCount === 0) throw new ApiError(401, "This account is unavailable.");
  res.json({ message: "You have been signed out." });
});

exports.publicUser = publicUser;
