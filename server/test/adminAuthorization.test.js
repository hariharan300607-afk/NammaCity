const test = require("node:test");
const assert = require("node:assert/strict");
const User = require("../src/models/User");
const { setStatus, updateProfile } = require("../src/controllers/userControllers");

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

test("admin cannot suspend their own account, including uppercase ObjectId paths", async () => {
  const result = await invoke(setStatus, {
    params: { id: "65A000000000000000000001" },
    body: { status: "suspended" },
    user: { _id: "65a000000000000000000001", role: "admin" }
  });
  assert.equal(result.error.statusCode, 400);
});

test("admin cannot suspend another administrator", async (t) => {
  let updated = false;
  t.mock.method(User, "findById", async () => ({ role: "admin" }));
  t.mock.method(User, "findOneAndUpdate", () => {
    updated = true;
    return { select: async () => null };
  });

  const result = await invoke(setStatus, {
    params: { id: "65a000000000000000000002" },
    body: { status: "suspended" },
    user: { _id: "65a000000000000000000001", role: "admin" }
  });
  assert.equal(result.error.statusCode, 403);
  assert.equal(updated, false);
});

test("profile updates cannot promote a citizen or change credentials", async (t) => {
  let update;
  const updatedUser = {
    _id: "65a000000000000000000001",
    name: "Updated name",
    email: "citizen@example.test",
    phone: "5550100",
    role: "citizen",
    status: "active"
  };
  t.mock.method(User, "findByIdAndUpdate", async (...args) => {
    update = args[1];
    return updatedUser;
  });

  const result = await invoke(updateProfile, {
    body: {
      name: "Updated name",
      phone: "5550100",
      role: "admin",
      status: "active",
      email: "attacker@example.test",
      password: "new-password"
    },
    user: { _id: updatedUser._id }
  });

  assert.deepEqual(update, { name: "Updated name", phone: "5550100" });
  assert.equal(result.body.user.role, "citizen");
  assert.equal(result.body.user.email, "citizen@example.test");
});

test("admins can still suspend citizen accounts", async (t) => {
  const user = { name: "Citizen", email: "citizen@example.test", role: "citizen", status: "suspended" };
  t.mock.method(User, "findById", async () => ({ role: "citizen" }));
  t.mock.method(User, "findOneAndUpdate", () => ({ select: async () => user }));

  const result = await invoke(setStatus, {
    params: { id: "65a000000000000000000002" },
    body: { status: "suspended" },
    user: { _id: "65a000000000000000000001", role: "admin" }
  });
  assert.equal(result.body.user.status, "suspended");
});
