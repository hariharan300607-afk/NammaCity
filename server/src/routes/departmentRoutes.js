const express = require("express");
const router = express.Router();
const Department = require("../models/Department");
const asyncHandler = require("../utils/asyncHandler");

router.get("/", asyncHandler(async (req, res) => {
  const departments = await Department.find({ active: true }).select("name code description").sort({ name: 1 });
  res.json({ departments });
}));

module.exports = router;
