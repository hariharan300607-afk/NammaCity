const test = require("node:test");
const assert = require("node:assert/strict");
const Complaint = require("../src/models/Complaint");
const User = require("../src/models/User");
const { addUpdate } = require("../src/controllers/complaintControllers");
const adminControllers = require("../src/controllers/adminControllers");
const officialControllers = require("../src/controllers/officialControllers");

const officialId = "65a000000000000000000001";
const otherOfficialId = "65a000000000000000000002";
const departmentId = "65a000000000000000000003";
const complaintId = "65a000000000000000000004";
const citizenId = "65a000000000000000000005";

const makeComplaint = (assignedOfficial = otherOfficialId, status = "Assigned") => ({
  _id: complaintId,
  reference: "NC-20261221-A1B2C3",
  title: "Blocked footpath",
  description: "Construction material is blocking a public footpath.",
  category: "Roads",
  department: { _id: departmentId, name: "Roads", code: "ROADS" },
  location: { address: "Indiranagar" },
  images: [],
  priority: "Normal",
  status,
  visibility: "private",
  citizen: {
    _id: citizenId,
    name: "Citizen display",
    email: "citizen@example.test",
    phone: "5550100",
    password: "hash"
  },
  assignedOfficial: {
    _id: assignedOfficial,
    name: "Official display",
    email: "official@example.test"
  },
  upvotedBy: [citizenId, otherOfficialId],
  updates: [{
    _id: "65a000000000000000000006",
    author: {
      _id: citizenId,
      name: "Citizen display",
      role: "citizen",
      email: "citizen@example.test"
    },
    note: "Complaint submitted.",
    status: "Submitted",
    createdAt: new Date("2026-12-21T00:00:00.000Z")
  }],
  createdAt: new Date("2026-12-21T00:00:00.000Z"),
  updatedAt: new Date("2026-12-21T00:00:00.000Z"),
  save: async () => {},
  populate: async function (paths) {
    this.populatedPaths = paths;
    if (typeof this.assignedOfficial === "string") {
      this.assignedOfficial = {
        _id: this.assignedOfficial,
        name: "Official display",
        email: "official@example.test"
      };
    }
    return this;
  },
  toObject() {
    const { save, populate, toObject, populatedPaths, ...record } = this;
    return record;
  }
});

const queryResult = (value) => {
  const query = Promise.resolve(value);
  query.populate = () => query;
  query.sort = () => query;
  query.skip = () => query;
  query.limit = () => query;
  query.select = () => query;
  query.lean = () => query;
  return query;
};

const invoke = async (handler, req) => {
  let responseBody;
  let statusCode = 200;
  let receivedError;
  const response = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(body) {
      responseBody = body;
      return this;
    }
  };
  await handler(req, response, (error) => { receivedError = error; });
  return { body: responseBody, statusCode, error: receivedError };
};

test("official list and stats filters include only that official's assignments", async (t) => {
  const filters = [];
  t.mock.method(Complaint, "find", (filter) => {
    filters.push(filter);
    return queryResult([]);
  });
  t.mock.method(Complaint, "countDocuments", async (filter) => {
    filters.push(filter);
    return 0;
  });
  const req = { query: {}, user: { _id: officialId, role: "official", department: departmentId } };

  await invoke(officialControllers.listComplaints, req);
  await invoke(officialControllers.stats, req);

  assert.deepEqual(filters[0], {
    $and: [{}, { assignedOfficial: officialId }]
  });
  assert.deepEqual(filters[1], {
    $and: [{}, { assignedOfficial: officialId }]
  });
  assert.equal(filters.length, 9);
  for (const filter of filters.slice(2)) {
    assert.equal(filter.assignedOfficial, officialId);
    assert.equal(filter.department, undefined);
    assert.equal(filter.$or, undefined);
  }
});

test("official list responses omit citizen IDs, account fields, and upvoter IDs", async (t) => {
  const complaint = makeComplaint(officialId);
  t.mock.method(Complaint, "find", () => queryResult([complaint]));
  t.mock.method(Complaint, "countDocuments", async () => 1);

  const result = await invoke(officialControllers.listComplaints, {
    query: {},
    user: { _id: officialId, role: "official", department: departmentId }
  });
  const serialized = JSON.stringify(result.body);
  const view = result.body.complaints[0];

  assert.equal(view.upvotes, 2);
  assert.deepEqual(view.citizen, { name: "Citizen display" });
  assert.equal(view.upvotedBy, undefined);
  assert.doesNotMatch(serialized, /65a000000000000000000005|citizen@example\.test|official@example\.test|5550100|password|upvotedBy/);
});

test("official detail is sanitized and same-department unassigned complaints return 404", async (t) => {
  const complaint = makeComplaint(officialId);
  let receivedFilter;
  t.mock.method(Complaint, "findOne", async (filter) => {
    receivedFilter = filter;
    return complaint.assignedOfficial._id === officialId ? complaint : null;
  });

  const authorized = await invoke(officialControllers.getComplaint, {
    params: { id: complaintId },
    user: { _id: officialId, role: "official", department: departmentId }
  });
  assert.equal(authorized.statusCode, 200);
  assert.equal(authorized.body.complaint.upvotes, 2);
  assert.deepEqual(authorized.body.complaint.assignedOfficial, { name: "Official display" });
  assert.doesNotMatch(JSON.stringify(authorized.body), /65a000000000000000000005|citizen@example\.test|official@example\.test|5550100|password|upvotedBy/);

  complaint.assignedOfficial._id = otherOfficialId;
  const denied = await invoke(officialControllers.getComplaint, {
    params: { id: complaintId },
    user: { _id: officialId, role: "official", department: departmentId }
  });
  assert.equal(denied.error.statusCode, 404);
  assert.deepEqual(receivedFilter, { _id: complaintId, assignedOfficial: officialId });
});

test("same-department officials cannot add progress notes to another official's complaint", async (t) => {
  const complaint = makeComplaint(otherOfficialId);
  let saved = false;
  complaint.save = async () => { saved = true; };
  t.mock.method(Complaint, "findOne", async () => complaint);

  const result = await invoke(addUpdate, {
    params: { id: complaintId },
    body: { note: "Unauthorized progress note." },
    user: { _id: officialId, role: "official", department: departmentId }
  });

  assert.equal(result.error.statusCode, 403);
  assert.equal(saved, false);
});

test("same-department officials cannot change status or resolve another official's complaint", async (t) => {
  let receivedFilter;
  t.mock.method(Complaint, "findOne", async (filter) => {
    receivedFilter = filter;
    return null;
  });
  const user = { _id: officialId, role: "official", department: departmentId };

  const statusResult = await invoke(officialControllers.updateStatus, {
    params: { id: complaintId },
    body: { status: "In Progress", note: "Unauthorized status change." },
    user
  });
  assert.equal(statusResult.error.statusCode, 404);
  assert.deepEqual(receivedFilter, { _id: complaintId, assignedOfficial: officialId });

  const resolutionResult = await invoke(officialControllers.resolve, {
    params: { id: complaintId },
    body: { notes: "Unauthorized resolution." },
    files: [],
    user
  });
  assert.equal(resolutionResult.error.statusCode, 404);
  assert.deepEqual(receivedFilter, { _id: complaintId, assignedOfficial: officialId });
});

test("official status and resolution mutation responses are sanitized", async (t) => {
  const complaint = makeComplaint(officialId);
  t.mock.method(Complaint, "findOne", async () => complaint);
  const user = { _id: officialId, role: "official", department: departmentId };

  const statusResult = await invoke(officialControllers.updateStatus, {
    params: { id: complaintId },
    body: { status: "In Progress", note: "Work has started." },
    user
  });
  assert.equal(statusResult.statusCode, 200);
  assert.equal(statusResult.body.complaint.upvotes, 2);
  assert.equal(statusResult.body.complaint.upvotedBy, undefined);
  assert.doesNotMatch(JSON.stringify(statusResult.body), /65a000000000000000000005|citizen@example\.test|official@example\.test|5550100|password/);

  const resolutionResult = await invoke(officialControllers.resolve, {
    params: { id: complaintId },
    body: { notes: "The path has been cleared." },
    files: [],
    user
  });
  assert.equal(resolutionResult.statusCode, 200);
  assert.equal(resolutionResult.body.complaint.status, "Resolved");
  assert.equal(resolutionResult.body.complaint.upvotes, 2);
  assert.equal(resolutionResult.body.complaint.upvotedBy, undefined);
  assert.doesNotMatch(JSON.stringify(resolutionResult.body), /65a000000000000000000005|citizen@example\.test|official@example\.test|5550100|password/);
});

test("admins retain progress-note access and receive sanitized complaint data", async (t) => {
  const complaint = makeComplaint(otherOfficialId);
  t.mock.method(Complaint, "findOne", async () => complaint);

  const result = await invoke(addUpdate, {
    params: { id: complaintId },
    body: { note: "Administrator progress note." },
    user: { _id: "65a000000000000000000007", role: "admin" }
  });

  assert.equal(result.statusCode, 201);
  assert.equal(result.body.complaint.updates.length, 2);
  assert.equal(result.body.complaint.upvotes, 2);
  assert.equal(result.body.complaint.upvotedBy, undefined);
  assert.doesNotMatch(JSON.stringify(result.body), /65a000000000000000000005|citizen@example\.test|official@example\.test|5550100|password/);
});

test("admin complaint lists omit emails and raw account identifiers", async (t) => {
  const complaint = makeComplaint(otherOfficialId);
  t.mock.method(Complaint, "find", () => queryResult([complaint]));
  t.mock.method(Complaint, "countDocuments", async () => 1);

  const result = await invoke(adminControllers.listAdminComplaints, { query: {} });

  assert.equal(result.statusCode, 200);
  assert.equal(result.body.complaints[0].upvotes, 2);
  assert.equal(result.body.complaints[0].citizen.name, "Citizen display");
  assert.doesNotMatch(JSON.stringify(result.body), /65a000000000000000000005|citizen@example\.test|official@example\.test|5550100|password|upvotedBy/);
});

test("admin assignment remains available and returns a sanitized complaint", async (t) => {
  const complaint = makeComplaint(otherOfficialId);
  t.mock.method(Complaint, "findOne", async () => complaint);
  t.mock.method(User, "findOne", async () => ({
    _id: officialId,
    name: "Official display",
    department: complaint.department
  }));

  const result = await invoke(adminControllers.assignComplaint, {
    params: { id: complaintId },
    body: { officialId },
    user: { _id: "65a000000000000000000007", role: "admin" }
  });

  assert.equal(result.statusCode, 200);
  assert.equal(result.body.complaint.upvotes, 2);
  assert.deepEqual(result.body.complaint.assignedOfficial, { name: "Official display" });
  assert.doesNotMatch(JSON.stringify(result.body), /65a000000000000000000005|citizen@example\.test|official@example\.test|5550100|password|upvotedBy/);
});
