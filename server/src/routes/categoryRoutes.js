const express = require("express");
const router = express.Router();
const Category = require("../models/Category");
const Department = require("../models/Department");
const { protect, authorize } = require("../middleware/authMiddleware");
const asyncHandler = require("../utils/asyncHandler");
const ApiError = require("../utils/ApiError");

router.get("/", asyncHandler(async (req, res) => {
  const categories = await Category.find({ active: true }).populate("department", "name code").sort({ name: 1 });
  res.json({ categories });
}));

router.post("/", protect, authorize("admin"), asyncHandler(async (req, res) => {
  const { name, description, department } = req.body || {};
  if (typeof name !== "string" || !name.trim()) throw new ApiError(400, "Category name is required.");
  if (department && !await Department.exists({ _id: department, active: true })) {
    throw new ApiError(400, "Choose an active department.");
  }
  const category = await Category.create({
    name: name.trim(), description,
    department: department || null
  });
  res.status(201).json({ category });
}));

router.patch("/:id", protect, authorize("admin"), asyncHandler(async (req, res) => {
  const body = req.body || {};
  const updates = {};
  for (const field of ["name", "description", "department", "active"]) {
    if (body[field] !== undefined) updates[field] = field === "name" ? String(body[field]).trim() : body[field];
  }
  if (!Object.keys(updates).length) throw new ApiError(400, "No category changes were provided.");
  if (updates.department && !await Department.exists({ _id: updates.department, active: true })) {
    throw new ApiError(400, "Choose an active department.");
  }
  const category = await Category.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
  if (!category) throw new ApiError(404, "Category not found.");
  res.json({ category });
}));

module.exports = router;
