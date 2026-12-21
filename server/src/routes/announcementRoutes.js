const express = require("express");
const router = express.Router();
const { protect, authorize } = require("../middleware/authMiddleware");
const optionalAuth = require("../middleware/optionalAuth");
const announcements = require("../controllers/announcementControllers");

router.get("/", optionalAuth, announcements.list);
router.post("/", protect, authorize("admin"), announcements.create);
router.put("/:id", protect, authorize("admin"), announcements.update);
router.delete("/:id", protect, authorize("admin"), announcements.remove);

module.exports = router;
