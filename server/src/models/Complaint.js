const crypto = require("crypto");
const mongoose = require("mongoose");

const statuses = [
  "Submitted",
  "Under Review",
  "Assigned",
  "In Progress",
  "Resolved",
  "Rejected"
];

const updateSchema = new mongoose.Schema(
  {
    author: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    note: { type: String, required: true, trim: true, maxlength: 2000 },
    status: { type: String, enum: statuses },
    createdAt: { type: Date, default: Date.now }
  },
  { _id: true }
);

const complaintSchema = new mongoose.Schema(
  {
    reference: { type: String, unique: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, required: true, trim: true, maxlength: 5000 },
    category: { type: String, required: true, trim: true, maxlength: 80 },
    department: { type: mongoose.Schema.Types.ObjectId, ref: "Department" },
    location: {
      address: { type: String, required: true, trim: true, maxlength: 300 },
      latitude: { type: Number, min: -90, max: 90 },
      longitude: { type: Number, min: -180, max: 180 }
    },
    images: [{ type: String }],
    citizen: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    visibility: { type: String, enum: ["public", "private"], default: "public", index: true },
    assignedOfficial: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    priority: { type: String, enum: ["Low", "Normal", "High", "Urgent"], default: "Normal" },
    status: { type: String, enum: statuses, default: "Submitted", index: true },
    upvotedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    updates: [updateSchema],
    resolutionNotes: { type: String, trim: true, maxlength: 3000 },
    resolutionEvidence: [{ type: String }]
  },
  { timestamps: true }
);

complaintSchema.index({ status: 1, createdAt: -1 });
complaintSchema.index({ department: 1, assignedOfficial: 1, status: 1 });
complaintSchema.index({ title: "text", description: "text", category: "text", reference: "text" });

complaintSchema.pre("validate", function () {
  if (!this.reference) {
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    this.reference = `NC-${date}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  }
});

module.exports = mongoose.model("Complaint", complaintSchema);
