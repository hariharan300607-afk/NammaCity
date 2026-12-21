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

const generateToken = (userId) => {
  if (!process.env.JWT_SECRET) throw new ApiError(500, "Authentication is not configured.");
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn: "7d" });
};

exports.register = asyncHandler(async (req, res) => {
  const { name, email, password, phone } = req.body || {};
  if (![name, email, password].every((value) => typeof value === "string" && value.trim())) {
    throw new ApiError(400, "Name, email, and password are required.");
  }
  if (password.length < 6) throw new ApiError(400, "Password must contain at least 6 characters.");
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
  const token = generateToken(user._id);
  res.status(201).json({ message: "Registration successful.", token, user: publicUser(user) });
});

exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
    throw new ApiError(400, "Email and password are required.");
  }

  const user = await User.findOne({ email: email.trim().toLowerCase() }).select("+password");
  if (!user || !(await user.comparePassword(password)) || user.status === "suspended") {
    throw new ApiError(401, "Invalid email or password.");
  }

  const token = generateToken(user._id);
  res.json({ message: "Login successful.", token, user: publicUser(user) });
});

exports.me = asyncHandler(async (req, res) => {
  res.json({ user: publicUser(req.user) });
});

exports.publicUser = publicUser;
