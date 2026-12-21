const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const mongoose = require("mongoose");
const ApiError = require("./utils/ApiError");
const errorHandler = require("./middleware/errorHandler");
const { getAllowedOrigins } = require("./config/environment");

const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const complaintRoutes = require("./routes/complaintRoutes");
const officialRoutes = require("./routes/officialRoutes");
const adminRoutes = require("./routes/adminRoutes");
const announcementRoutes = require("./routes/announcementRoutes");
const departmentRoutes = require("./routes/departmentRoutes");
const categoryRoutes = require("./routes/categoryRoutes");

const app = express();
const allowedOrigins = getAllowedOrigins();

app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use(helmet());
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    callback(new ApiError(403, "This origin is not allowed."));
  }
}));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false, limit: "1mb" }));

const { authLimiter } = require("./middleware/rateLimiters");

app.get("/", (req, res) => {
  res.json({ message: "NammaCity API", status: "running" });
});
app.get("/api/health/live", (req, res) => {
  res.json({ status: "ok" });
});
app.get("/api/health", async (req, res) => {
  try {
    const connection = mongoose.connection;
    if (connection.readyState !== 1 || !connection.db) {
      return res.status(503).json({ status: "unavailable" });
    }
    await connection.db.admin().ping();
    return res.json({ status: "ok", database: "connected" });
  } catch {
    return res.status(503).json({ status: "unavailable" });
  }
});
app.use("/uploads", express.static(require("path").join(__dirname, "..", "uploads"), { index: false, dotfiles: "deny" }));

app.use("/api/auth", authLimiter, authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/complaints", complaintRoutes);
app.use("/api/official", officialRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/announcements", announcementRoutes);
app.use("/api/departments", departmentRoutes);
app.use("/api/categories", categoryRoutes);

app.use((req, res, next) => next(new ApiError(404, "The requested endpoint was not found.")));
app.use(errorHandler);

module.exports = app;
