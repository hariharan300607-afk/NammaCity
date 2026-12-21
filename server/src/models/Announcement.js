const mongoose = require("mongoose");

const announcementSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 140 },
    content: { type: String, required: true, trim: true, maxlength: 5000 },
    department: { type: mongoose.Schema.Types.ObjectId, ref: "Department", default: null },
    author: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    published: { type: Boolean, default: true, index: true }
  },
  { timestamps: true }
);

announcementSchema.index({ published: 1, createdAt: -1 });

module.exports = mongoose.model("Announcement", announcementSchema);
