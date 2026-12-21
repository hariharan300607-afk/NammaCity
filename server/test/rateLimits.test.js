const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const http = require("node:http");
const app = require("../src/app");
const { createRateLimiter } = require("../src/middleware/rateLimiters");

test("rate limit middleware returns 429 after the configured request budget", async (t) => {
  const limitedApp = express();
  limitedApp.post("/submit", createRateLimiter(2, "Too many test requests."), (req, res) => {
    res.json({ accepted: true });
  });
  const server = http.createServer(limitedApp);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));

  const url = `http://127.0.0.1:${server.address().port}/submit`;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    assert.equal((await fetch(url, { method: "POST" })).status, 200);
  }
  const limited = await fetch(url, { method: "POST" });
  assert.equal(limited.status, 429);
  assert.deepEqual(await limited.json(), { message: "Too many test requests." });
});

test("application trusts only the single Render proxy hop", () => {
  assert.equal(app.get("trust proxy"), 1);
});
