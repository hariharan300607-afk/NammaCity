const test = require("node:test");
const assert = require("node:assert/strict");

process.env.NODE_ENV = "production";
process.env.CLIENT_URL = "https://nammacity.example";

const app = require("../src/app");

test("production CORS allows only configured HTTPS frontend origins", async (t) => {
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));

  const address = server.address();
  const apiUrl = `http://127.0.0.1:${address.port}`;

  const allowedResponse = await fetch(apiUrl, {
    headers: { Origin: "https://nammacity.example" },
  });
  assert.equal(allowedResponse.headers.get("access-control-allow-origin"), "https://nammacity.example");

  for (const origin of ["http://localhost:5173", "https://unauthorized.example"]) {
    const rejectedResponse = await fetch(apiUrl, { headers: { Origin: origin } });
    assert.equal(rejectedResponse.status, 403);
    assert.equal(rejectedResponse.headers.get("access-control-allow-origin"), null);
  }
});
