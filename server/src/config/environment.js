const net = require("node:net");

const DEVELOPMENT_ORIGINS = ["http://localhost:5173", "http://127.0.0.1:5173"];

const isLocalHostname = (hostname) => {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) return true;

  if (net.isIP(host) === 4) {
    const [first, second] = host.split(".").map(Number);
    return first === 0 || first === 10 || first === 127 ||
      (first === 169 && second === 254) ||
      (first === 172 && second >= 16 && second <= 31) ||
      (first === 192 && second === 168);
  }

  if (net.isIP(host) === 6) {
    return host === "::1" || host.startsWith("fc") || host.startsWith("fd") || host.startsWith("fe80:");
  }

  return false;
};

const getAllowedOrigins = (env = process.env) => {
  const production = env.NODE_ENV === "production";
  const configuredOrigins = env.CLIENT_URL;
  if (production && !configuredOrigins?.trim()) {
    throw new Error("CLIENT_URL must contain the allowed HTTPS frontend origin in production.");
  }

  const origins = (configuredOrigins || DEVELOPMENT_ORIGINS.join(","))
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (!origins.length) throw new Error("CLIENT_URL must contain at least one frontend origin.");

  return [...new Set(origins.map((origin) => {
    let parsed;
    try {
      parsed = new URL(origin);
    } catch {
      throw new Error("CLIENT_URL must contain valid frontend origins.");
    }

    if (parsed.username || parsed.password || parsed.pathname !== "/" || parsed.search || parsed.hash) {
      throw new Error("CLIENT_URL entries must be origins without credentials, paths, queries, or fragments.");
    }
    if (production && (parsed.protocol !== "https:" || isLocalHostname(parsed.hostname))) {
      throw new Error("Production CLIENT_URL entries must be public HTTPS origins.");
    }
    if (!["http:", "https:"].includes(parsed.protocol)) {
      throw new Error("CLIENT_URL entries must use HTTP or HTTPS.");
    }

    return parsed.origin;
  }))];
};

const validateMongoUri = (uri, production) => {
  if (typeof uri !== "string" || !/^mongodb(?:\+srv)?:\/\//i.test(uri)) {
    throw new Error("MONGO_URI must be a valid MongoDB connection URI.");
  }

  if (!production) return;

  let parsed;
  try {
    parsed = new URL(uri.replace(/^mongodb(?:\+srv)?:\/\//i, "https://"));
  } catch {
    throw new Error("MONGO_URI must be a valid MongoDB connection URI.");
  }

  if (isLocalHostname(parsed.hostname)) {
    throw new Error("MONGO_URI must not point to a local or private database in production.");
  }
  const pathDatabase = parsed.pathname.replace(/^\/|\/$/g, "");
  const configuredDatabase = parsed.searchParams.get("dbName");
  if (
    (pathDatabase && pathDatabase !== "NammaCity") ||
    (configuredDatabase && configuredDatabase !== "NammaCity") ||
    (!pathDatabase && configuredDatabase !== "NammaCity")
  ) {
    throw new Error("Production MONGO_URI must target the NammaCity database.");
  }
};

const validateEnvironment = (env = process.env) => {
  const nodeEnv = env.NODE_ENV || "development";
  if (!["development", "test", "production"].includes(nodeEnv)) {
    throw new Error("NODE_ENV must be development, test, or production.");
  }

  const production = nodeEnv === "production";
  if (!env.MONGO_URI) throw new Error("MONGO_URI must be configured.");
  validateMongoUri(env.MONGO_URI, production);

  if (!env.JWT_SECRET || env.JWT_SECRET.length < 32) {
    throw new Error("JWT_SECRET must be set to a random value of at least 32 characters.");
  }

  const port = env.PORT === undefined || env.PORT === "" ? 5000 : Number(env.PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be an integer between 1 and 65535.");
  }

  const allowedOrigins = getAllowedOrigins({ ...env, NODE_ENV: nodeEnv });
  if (production && ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"]
    .some((key) => !env[key]?.trim())) {
    throw new Error("Cloudinary credentials must be configured in production.");
  }

  return { nodeEnv, port, allowedOrigins };
};

module.exports = { getAllowedOrigins, validateEnvironment };
