require("dotenv").config({ path: ".env" });

const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const User = require("../src/models/User");
const Complaint = require("../src/models/Complaint");
const Announcement = require("../src/models/Announcement");
const Category = require("../src/models/Category");
const Department = require("../src/models/Department");

const baseUrl = process.env.API_BASE_URL || "http://localhost:5000/api";
const request = async (path, method = "GET", body, token) => {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  return { status: response.status, data: await response.json() };
};

const run = async () => {
  const suffix = Date.now();
  const emails = [
    `nc-flow-citizen-${suffix}@example.invalid`,
    `nc-flow-admin-${suffix}@example.invalid`,
    `nc-flow-official-${suffix}@example.invalid`
  ];
  let complaintId;
  let announcementId;
  let categoryId;

  try {
    if (!process.env.MONGO_URI || !process.env.JWT_SECRET) {
      throw new Error("Configure MONGO_URI and JWT_SECRET in server/.env first.");
    }
    await mongoose.connect(process.env.MONGO_URI);
    const department = await Department.findOne({ code: "ROADS", active: true });
    assert.ok(department, "the seeded Roads department should exist");

    const registered = await request("/auth/register", "POST", {
      name: "Temporary Integration Citizen",
      email: emails[0],
      password: "temporary-test-pass-92"
    });
    assert.equal(registered.status, 201);
    assert.equal(registered.data.user.role, "citizen");

    const admin = await User.create({
      name: "Temporary Integration Admin",
      email: emails[1],
      password: "temporary-test-pass-92",
      role: "admin"
    });
    const adminToken = jwt.sign({ id: admin._id }, process.env.JWT_SECRET, { expiresIn: "1h" });
    const officialResponse = await request("/admin/officials", "POST", {
      name: "Temporary Integration Official",
      email: emails[2],
      password: "temporary-test-pass-92",
      department: String(department._id)
    }, adminToken);
    assert.equal(officialResponse.status, 201);
    const officialToken = jwt.sign(
      { id: officialResponse.data.user.id },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );

    const categoryName = `Integration category ${suffix}`;
    const categoryResponse = await request("/categories", "POST", {
      name: categoryName,
      department: String(department._id)
    }, adminToken);
    assert.equal(categoryResponse.status, 201);
    categoryId = categoryResponse.data.category._id;

    const report = await request("/complaints", "POST", {
      title: "Temporary integration report",
      description: "A broken pavement needs inspection.",
      category: categoryName,
      department: String(department._id),
      location: "Indiranagar, Bengaluru",
      latitude: 12.9716,
      longitude: 77.5946
    }, registered.data.token);
    assert.equal(report.status, 201);
    complaintId = report.data.complaint._id;
    assert.equal((await request("/complaints/my", "GET", undefined, registered.data.token)).status, 200);
    assert.equal((await request(`/complaints/${complaintId}/upvote`, "POST", {}, registered.data.token)).status, 200);
    assert.equal((await request(`/complaints/${complaintId}/upvote`, "POST", {}, registered.data.token)).status, 409);

    assert.equal((await request(`/admin/complaints/${complaintId}/assign`, "PATCH", {
      officialId: officialResponse.data.user.id
    }, adminToken)).status, 200);
    assert.equal((await request("/official/complaints?search=integration", "GET", undefined, officialToken)).data.complaints.length, 1);
    assert.equal((await request(`/official/complaints/${complaintId}/status`, "PATCH", {
      status: "Under Review", note: "Review started."
    }, officialToken)).status, 200);
    assert.equal((await request(`/official/complaints/${complaintId}/status`, "PATCH", {
      status: "In Progress", note: "Crew dispatched."
    }, officialToken)).status, 200);
    assert.equal((await request(`/official/complaints/${complaintId}/resolve`, "POST", {
      notes: "Footpath repaired and inspected."
    }, officialToken)).status, 200);

    const detail = await request(`/complaints/${complaintId}`);
    assert.equal(detail.data.complaint.status, "Resolved");
    assert.equal(detail.data.complaint.updates.length, 5);
    const notice = await request("/announcements", "POST", {
      title: "Temporary integration notice",
      content: "Test notice only."
    }, adminToken);
    assert.equal(notice.status, 201);
    announcementId = notice.data.announcement._id;
    assert.equal((await request(`/announcements/${announcementId}`, "DELETE", undefined, adminToken)).status, 200);
    announcementId = null;
    assert.equal((await request("/admin/stats", "GET", undefined, adminToken)).status, 200);
    assert.equal((await request("/official/stats", "GET", undefined, registered.data.token)).status, 403);

    console.log("Passed local flow: registration, citizen-only role, duplicate upvote guard, admin assignment, scoped official progress and resolution, timeline, announcement deletion, and role denial.");
  } finally {
    if (mongoose.connection.readyState) {
      if (complaintId) await Complaint.deleteOne({ _id: complaintId });
      if (announcementId) await Announcement.deleteOne({ _id: announcementId });
      if (categoryId) await Category.deleteOne({ _id: categoryId });
      await User.deleteMany({ email: { $in: emails } });
      await mongoose.disconnect();
    }
  }
};

run().catch((error) => {
  console.error("Local integration check failed:", error.message);
  process.exitCode = 1;
});
