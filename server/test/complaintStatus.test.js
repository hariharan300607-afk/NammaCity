const test = require("node:test");
const assert = require("node:assert/strict");
const Complaint = require("../src/models/Complaint");
const Category = require("../src/models/Category");
const { updateByAdmin, create } = require("../src/controllers/complaintControllers");
const { updateStatus, resolve } = require("../src/controllers/officialControllers");
const { canTransitionComplaint, transitions } = require("../src/utils/complaintStatus");

const userId = "65a000000000000000000001";
const departmentId = "65a000000000000000000003";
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

const assignedComplaint = (status) => ({
  _id: "65a000000000000000000004",
  status,
  citizen: "65a000000000000000000002",
  assignedOfficial: userId,
  department: departmentId,
  updates: [],
  save: async () => {},
  populate: async function () {
    return this;
  },
  toObject() {
    const { save, populate, toObject, ...record } = this;
    return record;
  }
});

test("complaint transition graph permits forward workflow and blocks regressions", () => {
  assert.deepEqual(transitions["In Progress"], ["Resolved", "Rejected"]);
  assert.equal(canTransitionComplaint("Submitted", "Under Review"), true);
  assert.equal(canTransitionComplaint("Submitted", "Assigned"), true);
  assert.equal(canTransitionComplaint("Assigned", "In Progress"), true);
  assert.equal(canTransitionComplaint("Under Review", "Resolved"), true);
  assert.equal(canTransitionComplaint("In Progress", "Resolved"), true);
  assert.equal(canTransitionComplaint("In Progress", "Under Review"), false);
  assert.equal(canTransitionComplaint("Resolved", "In Progress"), false);
  assert.equal(canTransitionComplaint("Rejected", "Under Review"), false);
});

test("officials can perform valid transitions but cannot regress active complaints", async (t) => {
  const complaint = assignedComplaint("Submitted");
  t.mock.method(Complaint, "findOne", async () => complaint);
  const user = { _id: userId, role: "official", department: departmentId };

  const valid = await invoke(updateStatus, {
    params: { id: complaint._id },
    body: { status: "Under Review", note: "The issue has been inspected." },
    user
  });
  assert.equal(valid.body.complaint.status, "Under Review");

  complaint.status = "In Progress";
  let saved = false;
  complaint.save = async () => { saved = true; };
  const invalid = await invoke(updateStatus, {
    params: { id: complaint._id },
    body: { status: "Under Review", note: "Regression attempt." },
    user
  });
  assert.equal(invalid.error.statusCode, 409);
  assert.equal(saved, false);
});

test("resolution and admin status edits reject closed-complaint regressions", async (t) => {
  const complaint = assignedComplaint("Resolved");
  let saved = false;
  complaint.save = async () => { saved = true; };
  t.mock.method(Complaint, "findOne", async () => complaint);

  const officialResult = await invoke(resolve, {
    params: { id: complaint._id },
    body: { notes: "Attempt to resolve again." },
    files: [],
    user: { _id: userId, role: "official", department: departmentId }
  });
  assert.equal(officialResult.error.statusCode, 409);

  const adminResult = await invoke(updateByAdmin, {
    params: { id: complaint._id },
    body: { status: "Under Review", note: "Attempted reopen." },
    user: { _id: "65a000000000000000000005", role: "admin" }
  });
  assert.equal(adminResult.error.statusCode, 409);
  assert.equal(saved, false);
});

test("official status updates are scoped to assigned work", async (t) => {
  let receivedFilter;
  t.mock.method(Complaint, "findOne", async (filter) => {
    receivedFilter = filter;
    return null;
  });

  const result = await invoke(updateStatus, {
    params: { id: "65a000000000000000000004" },
    body: { status: "Under Review" },
    user: { _id: userId, role: "official", department: departmentId }
  });

  assert.equal(result.error.statusCode, 404);
  assert.deepEqual(receivedFilter, {
    _id: "65a000000000000000000004",
    assignedOfficial: userId
  });
});

test("citizen complaint creation ignores official-only fields", async (t) => {
  let created;
  t.mock.method(Category, "findOne", async () => ({ department: null }));
  t.mock.method(Complaint, "create", async (document) => {
    created = document;
    return document;
  });

  const result = await invoke(create, {
    body: {
      title: "Blocked footpath",
      description: "Construction material is blocking the public path.",
      category: "Roads",
      location: "Indiranagar",
      visibility: "private",
      status: "Resolved",
      priority: "Urgent",
      assignedOfficial: "65a000000000000000000002",
      resolutionNotes: "Injected resolution"
    },
    files: [],
    user: { _id: userId, role: "citizen" }
  });

  assert.equal(result.statusCode, 201);
  assert.equal(created.visibility, "private");
  assert.equal(created.status, undefined);
  assert.equal(created.priority, undefined);
  assert.equal(created.assignedOfficial, undefined);
  assert.equal(created.resolutionNotes, undefined);
});
