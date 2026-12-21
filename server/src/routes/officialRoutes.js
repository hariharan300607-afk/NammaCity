const express = require("express");
const router = express.Router();
const { protect, authorize } = require("../middleware/authMiddleware");
const { uploadLimiter } = require("../middleware/rateLimiters");
const { upload } = require("../utils/upload");
const official = require("../controllers/officialControllers");

router.use(protect, authorize("official"));
router.get("/complaints", official.listComplaints);
router.get("/stats", official.stats);
router.get("/complaints/:id", official.getComplaint);
router.patch("/complaints/:id/status", official.updateStatus);
router.post("/complaints/:id/resolve", uploadLimiter, upload.array("images", 5), official.resolve);

module.exports = router;
