const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const http = require("node:http");
const jwt = require("jsonwebtoken");
const User = require("../src/models/User");
const authRoutes = require("../src/routes/authRoutes");
const { register, login, logout } = require("../src/controllers/authControllers");
const { protect } = require("../src/middleware/authMiddleware");
const optionalAuth = require("../src/middleware/optionalAuth");

const secret = "test-only-secret-with-at-least-thirty-two-characters";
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

test("login issues a versioned JWT without returning password fields", async (t) => {
  process.env.JWT_SECRET = secret;
  const user = {
    _id: "65a000000000000000000001",
    name: "Test citizen",
    email: "citizen@example.test",
    phone: "5550100",
    role: "citizen",
    status: "active",
    tokenVersion: 3,
    comparePassword: async (password) => password === "correct-password"
  };
  t.mock.method(User, "findOne", () => ({ select: async () => user }));

  const result = await invoke(login, {
    body: { email: user.email, password: "correct-password" }
  });
  const decoded = jwt.verify(result.body.token, secret);

  assert.equal(result.statusCode, 200);
  assert.equal(decoded.tokenVersion, 3);
  assert.equal(result.body.user.email, user.email);
  assert.equal(result.body.user.password, undefined);
});

test("registration requires a stronger password and cannot choose an elevated role", async (t) => {
  process.env.JWT_SECRET = secret;
  const weakPassword = await invoke(register, {
    body: { name: "Test citizen", email: "citizen@example.test", password: "short7" }
  });
  assert.equal(weakPassword.error.statusCode, 400);
  const oversizedPassword = await invoke(register, {
    body: { name: "Test citizen", email: "citizen@example.test", password: "a".repeat(73) }
  });
  assert.equal(oversizedPassword.error.statusCode, 400);

  let created;
  const user = {
    _id: "65a000000000000000000001",
    name: "Test citizen",
    email: "citizen@example.test",
    role: "citizen",
    tokenVersion: 0
  };
  t.mock.method(User, "create", async (document) => {
    created = document;
    return user;
  });
  const result = await invoke(register, {
    body: {
      name: user.name,
      email: user.email,
      password: "strong-password-92",
      role: "admin"
    }
  });

  assert.equal(created.role, "citizen");
  assert.equal(result.body.user.role, "citizen");
});

test("logout increments the server-side token version", async (t) => {
  let update;
  t.mock.method(User, "updateOne", async (...args) => {
    update = args;
    return { matchedCount: 1 };
  });

  const result = await invoke(logout, { user: { _id: "65a000000000000000000001" } });
  assert.deepEqual(update[1], { $inc: { tokenVersion: 1 } });
  assert.equal(result.body.message, "You have been signed out.");
});

test("expired tokens are rejected before user lookup", async (t) => {
  process.env.JWT_SECRET = secret;
  let lookedUp = false;
  t.mock.method(User, "findById", async () => { lookedUp = true; return null; });
  const token = jwt.sign({ id: "65a000000000000000000001", tokenVersion: 0 }, secret, { expiresIn: -1 });
  const result = await invoke(protect, { headers: { authorization: `Bearer ${token}` } });
  assert.equal(result.error.statusCode, 401);
  assert.equal(lookedUp, false);
});

test("existing JWTs without a token version remain valid until logout", async (t) => {
  process.env.JWT_SECRET = secret;
  const user = {
    _id: "65a000000000000000000001",
    status: "active",
    tokenVersion: 0
  };
  t.mock.method(User, "findById", async () => user);
  const token = jwt.sign({ id: user._id }, secret, { expiresIn: "1h" });
  const request = {
    headers: { authorization: `Bearer ${token}` }
  };
  const result = await invoke(protect, request);
  assert.equal(result.error, undefined);
  assert.equal(result.statusCode, 200);
  assert.equal(request.user, user);
});

test("revoked tokens cannot access a protected endpoint after logout", async (t) => {
  process.env.JWT_SECRET = secret;
  const userId = "65a000000000000000000001";
  let tokenVersion = 0;
  t.mock.method(User, "findById", async () => ({
    _id: userId,
    name: "Test citizen",
    email: "citizen@example.test",
    role: "citizen",
    status: "active",
    tokenVersion
  }));
  t.mock.method(User, "updateOne", async () => {
    tokenVersion += 1;
    return { matchedCount: 1 };
  });

  const app = express();
  app.use("/api/auth", authRoutes);
  app.use(require("../src/middleware/errorHandler"));
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));

  const token = jwt.sign({ id: userId, tokenVersion: 0 }, secret, { expiresIn: "1h" });
  const baseUrl = `http://127.0.0.1:${server.address().port}/api/auth`;
  const logoutResponse = await fetch(`${baseUrl}/logout`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` }
  });
  assert.equal(logoutResponse.status, 200);

  const protectedResponse = await fetch(`${baseUrl}/me`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  assert.equal(protectedResponse.status, 401);
  assert.deepEqual(await protectedResponse.json(), { message: "Your session is invalid or has expired." });
});

test("optional authentication rejects revoked tokens too", async (t) => {
  process.env.JWT_SECRET = secret;
  t.mock.method(User, "findById", async () => ({
    _id: "65a000000000000000000001",
    status: "active",
    tokenVersion: 1
  }));
  const token = jwt.sign({
    id: "65a000000000000000000001",
    tokenVersion: 0
  }, secret, { expiresIn: "1h" });

  const result = await invoke(optionalAuth, {
    headers: { authorization: `Bearer ${token}` }
  });
  assert.equal(result.error.statusCode, 401);
});
