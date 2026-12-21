const test = require("node:test");
const assert = require("node:assert/strict");
const errorHandler = require("../src/middleware/errorHandler");

test("internal errors are hidden from clients and sanitized in logs", (t) => {
  const logEntries = [];
  t.mock.method(console, "error", (...values) => logEntries.push(values.join(" ")));
  let responseBody;
  let statusCode;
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

  errorHandler(new Error("mongodb://private-user:private-password@internal-host"), {}, response, () => {});

  assert.equal(statusCode, 500);
  assert.deepEqual(responseBody, { message: "An unexpected server error occurred." });
  assert.doesNotMatch(logEntries.join(" "), /private-user|private-password|internal-host/);
});
