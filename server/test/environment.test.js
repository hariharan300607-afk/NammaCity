const test = require("node:test");
const assert = require("node:assert/strict");
const { getAllowedOrigins, validateEnvironment } = require("../src/config/environment");

const productionEnvironment = (overrides = {}) => ({
  NODE_ENV: "production",
  PORT: "10000",
  MONGO_URI: "mongodb+srv://cluster.example.mongodb.net/NammaCity",
  JWT_SECRET: "a-production-secret-with-at-least-32-characters",
  CLIENT_URL: "https://nammacity.example",
  CLOUDINARY_CLOUD_NAME: "test-cloud",
  CLOUDINARY_API_KEY: "test-key",
  CLOUDINARY_API_SECRET: "test-secret",
  ...overrides,
});

test("validates production settings and normalizes the allowed frontend origin", () => {
  const config = validateEnvironment(productionEnvironment({ CLIENT_URL: "https://nammacity.example/" }));
  assert.deepEqual(config, {
    nodeEnv: "production",
    port: 10000,
    allowedOrigins: ["https://nammacity.example"],
  });
});

test("requires explicit public HTTPS frontend origins in production", () => {
  for (const CLIENT_URL of [undefined, "http://nammacity.example", "https://localhost:5173", "https://127.0.0.1"]) {
    assert.throws(
      () => validateEnvironment(productionEnvironment({ CLIENT_URL })),
      /CLIENT_URL|HTTPS origins/,
    );
  }
});

test("rejects local production database URIs and missing upload credentials", () => {
  assert.throws(
    () => validateEnvironment(productionEnvironment({ MONGO_URI: "mongodb://127.0.0.1:27017/nammacity" })),
    /local or private database/,
  );
  assert.throws(
    () => validateEnvironment(productionEnvironment({ CLOUDINARY_API_SECRET: "" })),
    /Cloudinary credentials/,
  );
});

test("requires the exact NammaCity database in production MongoDB URIs", () => {
  for (const MONGO_URI of [
    "mongodb+srv://cluster.example.mongodb.net/nammacity",
    "mongodb+srv://cluster.example.mongodb.net/",
    "mongodb+srv://cluster.example.mongodb.net/Other?dbName=NammaCity",
    "mongodb+srv://cluster.example.mongodb.net/?dbName=other",
  ]) {
    assert.throws(
      () => validateEnvironment(productionEnvironment({ MONGO_URI })),
      /must target the NammaCity database/,
    );
  }

  assert.doesNotThrow(() => validateEnvironment(productionEnvironment({
    MONGO_URI: "mongodb+srv://cluster.example.mongodb.net/NammaCity?retryWrites=true",
  })));
  assert.doesNotThrow(() => validateEnvironment(productionEnvironment({
    MONGO_URI: "mongodb+srv://cluster.example.mongodb.net/?dbName=NammaCity",
  })));
});

test("keeps local development origins available without CLIENT_URL", () => {
  assert.deepEqual(getAllowedOrigins({ NODE_ENV: "development" }), [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
  ]);
});
