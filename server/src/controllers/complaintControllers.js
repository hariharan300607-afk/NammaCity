const mongoose = require("mongoose");
const Complaint = require("../models/Complaint");
const Category = require("../models/Category");
const Department = require("../models/Department");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const { storeImage } = require("../utils/upload");
const {
  canViewPrivateComplaint,
  populateComplaintPresentation,
  presentComplaint,
  publicVisibilityFilter
} = require("../utils/complaintPrivacy");
const { canTransitionComplaint } = require("../utils/complaintStatus");

const pageOptions = (query) => {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(query.limit, 10) || 12));
  return { page, limit, skip: (page - 1) * limit };
};

const baseQuery = (query) => {
  const filter = {};
  if (typeof query.status === "string" && Complaint.schema.path("status").enumValues.includes(query.status)) {
    filter.status = query.status;
  }
  if (typeof query.category === "string" && query.category.trim()) filter.category = query.category.trim();
  if (typeof query.department === "string" && mongoose.isValidObjectId(query.department)) {
    filter.department = query.department;
  }
  if (typeof query.search === "string" && query.search.trim()) {
    const safeSearch = query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&").slice(0, 100);
    filter.$or = [
      { title: { $regex: safeSearch, $options: "i" } },
      { description: { $regex: safeSearch, $options: "i" } },
      { reference: { $regex: safeSearch, $options: "i" } }
    ];
  }
  return filter;
};

const complaintLookup = (id) =>
  mongoose.isValidObjectId(id) ? { _id: id } : { reference: String(id).toUpperCase() };

exports.listPublic = asyncHandler(async (req, res) => {
  const { page, limit, skip } = pageOptions(req.query);
  const filter = { $and: [baseQuery(req.query), publicVisibilityFilter()] };
  const [complaints, total] = await Promise.all([
    Complaint.find(filter)
      .select("reference title description category department location images priority status upvotedBy createdAt updatedAt")
      .populate("department", "name code")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Complaint.countDocuments(filter)
  ]);
  res.json({
    complaints: complaints.map((complaint) => presentComplaint(complaint, { publicView: true })),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) }
  });
});

exports.listMine = asyncHandler(async (req, res) => {
  const { page, limit, skip } = pageOptions(req.query);
  const filter = { ...baseQuery(req.query), citizen: req.user._id };
  const [complaints, total] = await Promise.all([
    Complaint.find(filter).populate("department", "name code").sort({ updatedAt: -1 }).skip(skip).limit(limit),
    Complaint.countDocuments(filter)
  ]);
  res.json({
    complaints: complaints.map((complaint) => presentComplaint(complaint)),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) }
  });
});

exports.statsMine = asyncHandler(async (req, res) => {
  const [total, resolved, active, statusCounts] = await Promise.all([
    Complaint.countDocuments({ citizen: req.user._id }),
    Complaint.countDocuments({ citizen: req.user._id, status: "Resolved" }),
    Complaint.countDocuments({ citizen: req.user._id, status: { $nin: ["Resolved", "Rejected"] } }),
    Complaint.aggregate([
      { $match: { citizen: req.user._id } },
      { $group: { _id: "$status", count: { $sum: 1 } } }
    ])
  ]);
  res.json({
    stats: {
      total, resolved, active,
      byStatus: Object.fromEntries(statusCounts.map(({ _id, count }) => [_id, count]))
    }
  });
});

exports.create = asyncHandler(async (req, res) => {
  const { title, description, category, department, location, latitude, longitude, visibility = "public" } = req.body || {};
  if (![title, description, category].every((value) => typeof value === "string" && value.trim())) {
    throw new ApiError(400, "Title, description, and category are required.");
  }
  if (!["public", "private"].includes(visibility)) {
    throw new ApiError(400, "Visibility must be public or private.");
  }

  const address = typeof location === "object" && location !== null ? location.address : location;
  if (typeof address !== "string" || !address.trim()) throw new ApiError(400, "A complaint location is required.");

  const selectedCategory = await Category.findOne({ name: category.trim(), active: true });
  if (!selectedCategory) throw new ApiError(400, "Choose an active complaint category.");
  let departmentId;
  if (department) {
    if (!mongoose.isValidObjectId(department)) throw new ApiError(400, "Choose a valid department.");
    const selectedDepartment = await Department.findOne({ _id: department, active: true });
    if (!selectedDepartment) throw new ApiError(400, "That department is not available.");
    departmentId = selectedDepartment._id;
  }
  if (selectedCategory.department) {
    if (departmentId && String(departmentId) !== String(selectedCategory.department)) {
      throw new ApiError(400, "Choose the department associated with this issue category.");
    }
    departmentId = selectedCategory.department;
  }

  const files = Array.isArray(req.files) ? req.files : [];
  const images = await Promise.all(files.map(storeImage));
  const lat = Number(typeof location === "object" && location !== null ? location.latitude : latitude);
  const lng = Number(typeof location === "object" && location !== null ? location.longitude : longitude);
  const complaint = await Complaint.create({
    title: title.trim(),
    description: description.trim(),
    category: category.trim(),
    department: departmentId,
    location: {
      address: address.trim(),
      ...(Number.isFinite(lat) && lat >= -90 && lat <= 90 ? { latitude: lat } : {}),
      ...(Number.isFinite(lng) && lng >= -180 && lng <= 180 ? { longitude: lng } : {})
    },
    images,
    citizen: req.user._id,
    visibility,
    updates: [{ author: req.user._id, note: "Complaint submitted.", status: "Submitted" }]
  });
  res.status(201).json({
    message: "Your complaint has been submitted.",
    complaint: presentComplaint(complaint, { publicView: true })
  });
});

exports.getOne = asyncHandler(async (req, res) => {
  const complaint = await Complaint.findOne(complaintLookup(req.params.id));
  if (!complaint) throw new ApiError(404, "Complaint not found.");
  const publicView = complaint.visibility === "public" || complaint.visibility === undefined;
  if (!publicView && !canViewPrivateComplaint(complaint, req.user)) {
    throw new ApiError(404, "Complaint not found.");
  }
  await complaint.populate([
    { path: "department", select: "name code" },
    { path: "assignedOfficial", select: "name" },
    { path: "updates.author", select: "name role" },
    ...(!publicView ? [{ path: "citizen", select: "name" }] : [])
  ]);
  res.json({ complaint: presentComplaint(complaint, { publicView }) });
});

exports.updateByAdmin = asyncHandler(async (req, res) => {
  const updates = {};
  let historyNote;
  let complaint;
  if (req.body.priority !== undefined) {
    if (!["Low", "Normal", "High", "Urgent"].includes(req.body.priority)) {
      throw new ApiError(400, "Choose a valid priority.");
    }
    updates.priority = req.body.priority;
  }
  if (req.body.status !== undefined) {
    if (!Complaint.schema.path("status").enumValues.includes(req.body.status)) {
      throw new ApiError(400, "Choose a valid complaint status.");
    }
    if (typeof req.body.note !== "string" || !req.body.note.trim()) {
      throw new ApiError(400, "Add a note when changing a complaint status.");
    }
    complaint = await Complaint.findOne(complaintLookup(req.params.id));
    if (!complaint) throw new ApiError(404, "Complaint not found.");
    if (!canTransitionComplaint(complaint.status, req.body.status)) {
      throw new ApiError(409, `Cannot move a complaint from ${complaint.status} to ${req.body.status}.`);
    }
    updates.status = req.body.status;
    historyNote = req.body.note.trim();
  }
  if (Object.keys(updates).length === 0) throw new ApiError(400, "No supported complaint fields were provided.");
  if (!complaint) complaint = await Complaint.findOne(complaintLookup(req.params.id));
  if (!complaint) throw new ApiError(404, "Complaint not found.");
  Object.assign(complaint, updates);
  if (historyNote) complaint.updates.push({ author: req.user._id, note: historyNote, status: updates.status });
  await complaint.save();
  await populateComplaintPresentation(complaint);
  res.json({ complaint: presentComplaint(complaint) });
});

exports.upvote = asyncHandler(async (req, res) => {
  const filter = {
    $and: [complaintLookup(req.params.id), publicVisibilityFilter(), { upvotedBy: { $ne: req.user._id } }]
  };
  const complaint = await Complaint.findOneAndUpdate(filter, { $addToSet: { upvotedBy: req.user._id } }, { new: true });
  if (!complaint) {
    const exists = await Complaint.exists({ $and: [complaintLookup(req.params.id), publicVisibilityFilter()] });
    if (!exists) throw new ApiError(404, "Complaint not found.");
    throw new ApiError(409, "You have already supported this complaint.");
  }
  res.json({ message: "Your support has been recorded.", upvotes: complaint.upvotedBy.length });
});

exports.addUpdate = asyncHandler(async (req, res) => {
  const { note } = req.body || {};
  if (!["official", "admin"].includes(req.user.role)) {
    throw new ApiError(403, "Only officials and admins can add progress notes.");
  }
  if (typeof note !== "string" || !note.trim()) throw new ApiError(400, "A progress note is required.");
  const complaint = await Complaint.findOne(complaintLookup(req.params.id));
  if (!complaint) throw new ApiError(404, "Complaint not found.");
  if (
    req.user.role === "official" &&
    String(complaint.assignedOfficial) !== String(req.user._id)
  ) {
    throw new ApiError(403, "This complaint is not assigned to you.");
  }
  complaint.updates.push({ author: req.user._id, note: note.trim(), status: complaint.status });
  await complaint.save();
  await populateComplaintPresentation(complaint);
  res.status(201).json({ message: "Progress note added.", complaint: presentComplaint(complaint) });
});

exports.pageOptions = pageOptions;
exports.baseQuery = baseQuery;
exports.complaintLookup = complaintLookup;
