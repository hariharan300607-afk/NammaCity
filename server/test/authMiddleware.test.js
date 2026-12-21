const test = require("node:test");
const assert = require("node:assert/strict");
const { authorize, protect } = require("../src/middleware/authMiddleware");

test("role middleware rejects a citizen from an admin-only route", () => {
  let receivedError;
  authorize("admin")({ user: { role: "citizen" } }, {}, (error) => { receivedError = error; });
  assert.equal(receivedError.statusCode, 403);
});

test("role middleware allows an account with the required role", () => {
  let passed = false;
  authorize("admin")({ user: { role: "admin" } }, {}, (error) => { passed = !error; });
  assert.equal(passed, true);
});

test("authentication middleware rejects an invalid bearer token", async () => {
  process.env.JWT_SECRET = "test-only-secret-with-at-least-thirty-two-characters";
  let receivedError;
  await protect(
    { headers: { authorization: "Bearer not-a-valid-token" } },
    {},
    (error) => { receivedError = error; }
  );
  assert.equal(receivedError.statusCode, 401);
});
