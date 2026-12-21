const mongoose = require("mongoose");
const User = require("../models/User");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const { publicUser } = require("./authControllers");
const { pageOptions } = require("./complaintControllers");

exports.getProfile = asyncHandler(async (req, res) => {
  res.json({ user: publicUser(req.user) });
});

exports.updateProfile = asyncHandler(async (req, res) => {
  const { name, phone } = req.body || {};
  const updates = {};
  if (name !== undefined) {
    if (typeof name !== "string" || !name.trim()) throw new ApiError(400, "Name cannot be empty.");
    updates.name = name.trim();
  }
  if (phone !== undefined) {
    if (typeof phone !== "string") throw new ApiError(400, "Phone number must be text.");
    updates.phone = phone.trim();
  }
  if (Object.keys(updates).length === 0) throw new ApiError(400, "No profile changes were provided.");

  const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true, runValidators: true });
  res.json({ message: "Profile updated.", user: publicUser(user) });
});

exports.list = asyncHandler(async (req, res) => {
  const { page, limit, skip } = pageOptions(req.query);
  const filter = {};
  if (["citizen", "official", "admin"].includes(req.query.role)) filter.role = req.query.role;
  if (["active", "suspended"].includes(req.query.status)) filter.status = req.query.status;
  if (typeof req.query.search === "string" && req.query.search.trim()) {
    const safeSearch = req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&").slice(0, 100);
    filter.$or = [
      { name: { $regex: safeSearch, $options: "i" } },
      { email: { $regex: safeSearch, $options: "i" } }
    ];
  }
  const [users, total] = await Promise.all([
    User.find(filter).select("name email phone role status department createdAt").populate("department", "name").sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter)
  ]);
  res.json({ users, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

exports.setStatus = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(400, "Invalid user ID.");
  const { status } = req.body || {};
  if (!["active", "suspended"].includes(status)) throw new ApiError(400, "Status must be active or suspended.");
  if (String(req.user._id).toLowerCase() === req.params.id.toLowerCase()) {
    throw new ApiError(400, "You cannot change your own account status.");
  }

  const target = await User.findById(req.params.id);
  if (!target) throw new ApiError(404, "User not found.");
  if (status === "suspended" && target.role === "admin") {
    throw new ApiError(403, "Administrator accounts cannot be suspended through this workflow.");
  }

  const filter = { _id: req.params.id };
  if (status === "suspended") filter.role = { $ne: "admin" };
  const user = await User.findOneAndUpdate(filter, { status }, { new: true, runValidators: true })
    .select("name email role status department");
  if (!user) {
    const stillExists = await User.exists({ _id: req.params.id });
    if (!stillExists) throw new ApiError(404, "User not found.");
    throw new ApiError(403, "Administrator accounts cannot be suspended through this workflow.");
  }
  res.json({ message: `Account ${status}.`, user });
});
