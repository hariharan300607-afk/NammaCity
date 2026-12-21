const Announcement = require("../models/Announcement");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

exports.list = asyncHandler(async (req, res) => {
  const filter = req.user?.role === "admin" && req.query.all === "true" ? {} : { published: true };
  const announcements = await Announcement.find(filter)
    .populate("department", "name")
    .populate("author", "name")
    .sort({ createdAt: -1 })
    .limit(50);
  res.json({ announcements });
});

exports.create = asyncHandler(async (req, res) => {
  const { title, content, department, published } = req.body || {};
  if (typeof title !== "string" || !title.trim() || typeof content !== "string" || !content.trim()) {
    throw new ApiError(400, "Title and content are required.");
  }
  const announcement = await Announcement.create({
    title: title.trim(), content: content.trim(), department: department || null,
    published: published !== false, author: req.user._id
  });
  res.status(201).json({ message: "Announcement created.", announcement });
});

exports.update = asyncHandler(async (req, res) => {
  const updates = {};
  for (const field of ["title", "content", "department", "published"]) {
    if (req.body[field] !== undefined) updates[field] = req.body[field];
  }
  if (!Object.keys(updates).length) throw new ApiError(400, "No announcement changes were provided.");
  const announcement = await Announcement.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
  if (!announcement) throw new ApiError(404, "Announcement not found.");
  res.json({ announcement });
});

exports.remove = asyncHandler(async (req, res) => {
  const announcement = await Announcement.findByIdAndDelete(req.params.id);
  if (!announcement) throw new ApiError(404, "Announcement not found.");
  res.json({ message: "Announcement deleted." });
});
