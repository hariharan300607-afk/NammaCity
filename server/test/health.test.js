const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const app = require("../src/app");

test("readiness requires a responding MongoDB connection and exposes no details", async (t) => {
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));

  const connection = mongoose.connection;
  const originalReadyState = connection.readyState;
  const originalDb = connection.db;
  t.after(() => {
    connection.readyState = originalReadyState;
    connection.db = originalDb;
  });

  const healthUrl = `http://127.0.0.1:${server.address().port}/api/health`;
  connection.readyState = 0;
  const disconnected = await fetch(healthUrl);
  assert.equal(disconnected.status, 503);
  assert.deepEqual(await disconnected.json(), { status: "unavailable" });

  connection.readyState = 1;
  connection.db = { admin: () => ({ ping: async () => ({ ok: 1 }) }) };
  const connected = await fetch(healthUrl);
  assert.equal(connected.status, 200);
  assert.deepEqual(await connected.json(), { status: "ok", database: "connected" });

  connection.db = { admin: () => ({ ping: async () => { throw new Error("private connection detail"); } }) };
  const failedPing = await fetch(healthUrl);
  assert.equal(failedPing.status, 503);
  assert.deepEqual(await failedPing.json(), { status: "unavailable" });

  const liveness = await fetch(`http://127.0.0.1:${server.address().port}/api/health/live`);
  assert.equal(liveness.status, 200);
  assert.deepEqual(await liveness.json(), { status: "ok" });

  const malformed = await fetch(`http://127.0.0.1:${server.address().port}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{"
  });
  assert.equal(malformed.status, 400);
  assert.deepEqual(await malformed.json(), { message: "Request body must be valid JSON." });
});
