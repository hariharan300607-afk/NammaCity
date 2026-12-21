const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const jwt = require("jsonwebtoken");
const app = require("../src/app");
const Complaint = require("../src/models/Complaint");
const User = require("../src/models/User");
const { canViewPrivateComplaint, presentComplaint, publicVisibilityFilter } = require("../src/utils/complaintPrivacy");

const citizenId = "65a000000000000000000001";
const officialId = "65a000000000000000000002";
const departmentId = "65a000000000000000000003";

test("public complaint presentation removes citizen identifiers and account data", () => {
  const view = presentComplaint({
    _id: "complaint-id",
    citizen: { _id: citizenId, name: "Reporter", email: "private@example.test", phone: "5550100", password: "hash" },
    upvotedBy: [citizenId],
    assignedOfficial: { _id: officialId, name: "Staff member", email: "staff@example.test" },
    updates: [
      { author: { _id: citizenId, name: "Reporter", role: "citizen", email: "private@example.test" }, note: "Submitted.", status: "Submitted" },
      { author: { _id: officialId, name: "Staff member", role: "official", email: "staff@example.test" }, note: "Reviewed.", status: "Under Review" }
    ]
  }, { publicView: true });

  const serialized = JSON.stringify(view);
  assert.equal(view.citizen, undefined);
  assert.deepEqual(view.updates[0].author, { name: "Citizen", role: "citizen" });
  assert.deepEqual(view.updates[1].author, { name: "Staff member", role: "official" });
  assert.equal(view.assignedOfficial.name, "Staff member");
  assert.equal(view.upvotes, 1);
  assert.doesNotMatch(serialized, /private@example\.test|staff@example\.test|5550100|password|65a000000000000000000001/);
});

test("private complaints are visible only to their owner, the assigned official, and admins", () => {
  const complaint = {
    visibility: "private",
    citizen: citizenId,
    assignedOfficial: officialId,
    department: departmentId
  };

  assert.equal(canViewPrivateComplaint(complaint, { _id: citizenId, role: "citizen" }), true);
  assert.equal(canViewPrivateComplaint(complaint, { _id: officialId, role: "official" }), true);
  assert.equal(canViewPrivateComplaint(complaint, { _id: "other", role: "official", department: departmentId }), false);
  assert.equal(canViewPrivateComplaint(complaint, { _id: "other", role: "citizen" }), false);
  assert.equal(canViewPrivateComplaint(complaint, { _id: "other", role: "official" }), false);
  assert.equal(canViewPrivateComplaint(complaint, { _id: "admin", role: "admin" }), true);
  assert.equal(canViewPrivateComplaint(complaint, undefined), false);
});

test("public visibility query includes legacy complaints without a visibility field", () => {
  assert.deepEqual(publicVisibilityFilter(), {
    $or: [
      { visibility: "public" },
      { visibility: { $exists: false } }
    ]
  });
});

test("private complaint detail returns 404 anonymously and only the owner can read it", async (t) => {
  const ownerId = citizenId;
  const complaint = {
    _id: "65a000000000000000000004",
    visibility: "private",
    citizen: ownerId,
    title: "Private report",
    location: { address: "Private location" },
    upvotedBy: [],
    assignedOfficial: null,
    updates: [],
    async populate(paths) {
      if (paths.some((path) => path.path === "citizen")) {
        this.citizen = {
          _id: ownerId,
          name: "Reporter",
          email: "private@example.test",
          phone: "5550100",
          password: "hash"
        };
      }
      return this;
    },
    toObject() {
      return {
        _id: this._id,
        visibility: this.visibility,
        citizen: this.citizen,
        title: this.title,
        location: this.location,
        upvotedBy: this.upvotedBy,
        assignedOfficial: this.assignedOfficial,
        updates: this.updates
      };
    }
  };
  t.mock.method(Complaint, "findOne", async () => complaint);
  t.mock.method(User, "findById", async () => ({
    _id: ownerId,
    name: "Reporter",
    role: "citizen",
    status: "active",
    tokenVersion: 0
  }));
  process.env.JWT_SECRET = "test-only-secret-with-at-least-thirty-two-characters";

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));
  const url = `http://127.0.0.1:${server.address().port}/api/complaints/${complaint._id}`;

  const anonymousResponse = await fetch(url);
  assert.equal(anonymousResponse.status, 404);
  assert.deepEqual(await anonymousResponse.json(), { message: "Complaint not found." });

  const token = jwt.sign({ id: ownerId, tokenVersion: 0 }, process.env.JWT_SECRET, { expiresIn: "1h" });
  const ownerResponse = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(ownerResponse.status, 200);
  const ownerBody = await ownerResponse.json();
  assert.deepEqual(ownerBody.complaint.citizen, { name: "Reporter" });
  assert.doesNotMatch(JSON.stringify(ownerBody), /private@example\.test|5550100|password|hash/);
});
