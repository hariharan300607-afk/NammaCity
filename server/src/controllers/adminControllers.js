const Complaint = require("../models/Complaint");
const Department = require("../models/Department");
const Category = require("../models/Category");
const User = require("../models/User");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const { pageOptions, baseQuery, complaintLookup } = require("./complaintControllers");

exports.stats = asyncHandler(async (req, res) => {
  const [total, submitted, underReview, assigned, inProgress, resolved, rejected, byDepartment, recent] =
    await Promise.all([
      Complaint.countDocuments(),
      Complaint.countDocuments({ status: "Submitted" }),
      Complaint.countDocuments({ status: "Under Review" }),
      Complaint.countDocuments({ status: "Assigned" }),
      Complaint.countDocuments({ status: "In Progress" }),
      Complaint.countDocuments({ status: "Resolved" }),
      Complaint.countDocuments({ status: "Rejected" }),
      Complaint.aggregate([
        { $group: { _id: "$department", total: { $sum: 1 }, resolved: { $sum: { $cond: [{ $eq: ["$status", "Resolved"] }, 1, 0] } } } },
        { $sort: { total: -1 } },
        { $limit: 10 },
        { $lookup: { from: "departments", localField: "_id", foreignField: "_id", as: "department" } },
        { $project: { total: 1, resolved: 1, name: { $ifNull: [{ $arrayElemAt: ["$department.name", 0] }, "Unassigned"] } } }
      ]),
      Complaint.find().select("reference title status priority createdAt").sort({ createdAt: -1 }).limit(8).lean()
    ]);

  res.json({
    stats: {
      total, submitted, underReview, assigned, inProgress, resolved, rejected,
      resolutionRate: total ? Math.round((resolved / total) * 100) : 0,
      byDepartment,
      recent
    }
  });
});

exports.assignComplaint = asyncHandler(async (req, res) => {
  const { officialId } = req.body || {};
  const complaint = await Complaint.findOne(complaintLookup(req.params.id));
  if (!complaint) throw new ApiError(404, "Complaint not found.");
  if (officialId === null || officialId === "") {
    complaint.assignedOfficial = null;
    if (complaint.status === "Assigned") complaint.status = "Under Review";
    complaint.updates.push({ author: req.user._id, note: "Complaint assignment removed by an administrator.", status: complaint.status });
    await complaint.save();
    return res.json({ message: "Assignment removed.", complaint });
  }
  const official = await User.findOne({ _id: officialId, role: "official", status: "active" });
  if (!official) throw new ApiError(400, "Choose an active official account.");
  if (complaint.department && String(official.department) !== String(complaint.department)) {
    throw new ApiError(400, "The official must belong to the complaint's department.");
  }
  if (!complaint.department && official.department) complaint.department = official.department;
  complaint.assignedOfficial = official._id;
  if (!["Resolved", "Rejected"].includes(complaint.status)) complaint.status = "Assigned";
  complaint.updates.push({ author: req.user._id, note: `Assigned to ${official.name}.`, status: complaint.status });
  await complaint.save();
  res.json({ message: "Complaint assigned.", complaint });
});

exports.createOfficial = asyncHandler(async (req, res) => {
  const { name, email, password, phone, department } = req.body || {};
  if (![name, email, password, department].every((value) => typeof value === "string" && value.trim())) {
    throw new ApiError(400, "Name, email, password, and department are required.");
  }
  if (password.length < 8) throw new ApiError(400, "Password must contain at least 8 characters.");
  const selectedDepartment = await Department.findOne({ _id: department, active: true });
  if (!selectedDepartment) throw new ApiError(400, "Choose an active department.");
  const user = await User.create({
    name: name.trim(), email: email.trim().toLowerCase(), password,
    phone: typeof phone === "string" ? phone.trim() : undefined,
    department: selectedDepartment._id, role: "official"
  });
  res.status(201).json({
    message: "Official account created.",
    user: { id: user._id, name: user.name, email: user.email, role: user.role, department: selectedDepartment.name }
  });
});

exports.listDepartments = asyncHandler(async (req, res) => {
  const departments = await Department.find().sort({ name: 1 });
  res.json({ departments });
});

exports.listCategories = asyncHandler(async (req, res) => {
  const categories = await Category.find().populate("department", "name").sort({ name: 1 });
  res.json({ categories });
});

exports.createDepartment = asyncHandler(async (req, res) => {
  const { name, code, description } = req.body || {};
  if (typeof name !== "string" || !name.trim() || typeof code !== "string" || !code.trim()) {
    throw new ApiError(400, "Department name and code are required.");
  }
  const department = await Department.create({ name: name.trim(), code: code.trim().toUpperCase(), description });
  res.status(201).json({ department });
});

exports.updateDepartment = asyncHandler(async (req, res) => {
  const body = req.body || {};
  const updates = {};
  for (const field of ["name", "code", "description", "active"]) {
    if (body[field] !== undefined) updates[field] = field === "code" ? String(body[field]).toUpperCase().trim() : body[field];
  }
  if (!Object.keys(updates).length) throw new ApiError(400, "No department changes were provided.");
  const department = await Department.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
  if (!department) throw new ApiError(404, "Department not found.");
  res.json({ department });
});

exports.listAdminComplaints = asyncHandler(async (req, res) => {
  const { page, limit, skip } = pageOptions(req.query);
  const filter = baseQuery(req.query);
  const [complaints, total] = await Promise.all([
    Complaint.find(filter).populate("department", "name code").populate("assignedOfficial", "name email")
      .sort({ createdAt: -1 }).skip(skip).limit(limit),
    Complaint.countDocuments(filter)
  ]);
  res.json({ complaints, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});
