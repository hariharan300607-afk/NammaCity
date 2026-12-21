const Complaint = require("../models/Complaint");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const { pageOptions, baseQuery, complaintLookup } = require("./complaintControllers");
const { storeImage } = require("../utils/upload");

const assignedFilter = (user) => {
  const clauses = [{ assignedOfficial: user._id }];
  if (user.department) clauses.push({ department: user.department });
  return { $or: clauses };
};

const findAuthorizedComplaint = async (id, user) => {
  const complaint = await Complaint.findOne({ ...complaintLookup(id), ...assignedFilter(user) });
  if (!complaint) throw new ApiError(404, "Complaint not found in your assigned work.");
  return complaint;
};

exports.listComplaints = asyncHandler(async (req, res) => {
  const { page, limit, skip } = pageOptions(req.query);
  const filter = { $and: [baseQuery(req.query), assignedFilter(req.user)] };
  const [complaints, total] = await Promise.all([
    Complaint.find(filter).populate("department", "name code").populate("citizen", "name")
      .sort({ createdAt: -1 }).skip(skip).limit(limit),
    Complaint.countDocuments(filter)
  ]);
  const priorityOrder = { Urgent: 4, High: 3, Normal: 2, Low: 1 };
  complaints.sort((a, b) =>
    priorityOrder[b.priority] - priorityOrder[a.priority] ||
    new Date(b.createdAt) - new Date(a.createdAt)
  );
  res.json({ complaints, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

exports.stats = asyncHandler(async (req, res) => {
  const filter = assignedFilter(req.user);
  const [total, submitted, underReview, assigned, inProgress, resolved, urgent] = await Promise.all([
    Complaint.countDocuments(filter),
    Complaint.countDocuments({ ...filter, status: "Submitted" }),
    Complaint.countDocuments({ ...filter, status: "Under Review" }),
    Complaint.countDocuments({ ...filter, status: "Assigned" }),
    Complaint.countDocuments({ ...filter, status: "In Progress" }),
    Complaint.countDocuments({ ...filter, status: "Resolved" }),
    Complaint.countDocuments({ ...filter, priority: "Urgent", status: { $ne: "Resolved" } })
  ]);
  res.json({ stats: { total, submitted, underReview, assigned, inProgress, resolved, urgent } });
});

exports.getComplaint = asyncHandler(async (req, res) => {
  const complaint = await findAuthorizedComplaint(req.params.id, req.user);
  await complaint.populate([
    { path: "department", select: "name code" },
    { path: "assignedOfficial", select: "name" },
    { path: "citizen", select: "name" },
    { path: "updates.author", select: "name role" }
  ]);
  res.json({ complaint });
});

exports.updateStatus = asyncHandler(async (req, res) => {
  const { status, note } = req.body || {};
  if (!["Under Review", "In Progress"].includes(status)) {
    throw new ApiError(400, "Officials can set a complaint to Under Review or In Progress here; use resolve to close it.");
  }
  const complaint = await findAuthorizedComplaint(req.params.id, req.user);
  if (["Resolved", "Rejected"].includes(complaint.status)) throw new ApiError(409, "This complaint is already closed.");
  if (status === "In Progress" && complaint.status === "Submitted") {
    throw new ApiError(409, "Review or assign the complaint before starting work.");
  }
  complaint.status = status;
  complaint.updates.push({
    author: req.user._id,
    note: typeof note === "string" && note.trim() ? note.trim() : `Status updated to ${status}.`,
    status
  });
  await complaint.save();
  res.json({ message: "Complaint status updated.", complaint });
});

exports.resolve = asyncHandler(async (req, res) => {
  const { notes } = req.body || {};
  if (typeof notes !== "string" || !notes.trim()) throw new ApiError(400, "Resolution notes are required.");
  const complaint = await findAuthorizedComplaint(req.params.id, req.user);
  if (["Resolved", "Rejected"].includes(complaint.status)) throw new ApiError(409, "This complaint is already closed.");
  const files = Array.isArray(req.files) ? req.files : [];
  const evidence = await Promise.all(files.map(storeImage));
  complaint.status = "Resolved";
  complaint.resolutionNotes = notes.trim();
  complaint.resolutionEvidence = evidence;
  complaint.updates.push({ author: req.user._id, note: notes.trim(), status: "Resolved" });
  await complaint.save();
  res.json({ message: "Complaint marked as resolved.", complaint });
});
