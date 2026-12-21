const express = require("express");
const router = express.Router();

const { protect, authorize } = require("../middleware/authMiddleware");
const users = require("../controllers/userControllers");

router.get("/profile", protect, users.getProfile);
router.put("/profile", protect, users.updateProfile);
router.get("/", protect, authorize("admin"), users.list);
router.patch("/:id/status", protect, authorize("admin"), users.setStatus);

// Only officials and admins
router.get(
  "/official-dashboard",
  protect,
  authorize("official", "admin"),
  (req, res) => {
    res.json({ message: "Welcome to the Official Dashboard" });
  }
);

// Only admins
router.get(
  "/admin-dashboard",
  protect,
  authorize("admin"),
  (req, res) => {
    res.json({ message: "Welcome to the Admin Dashboard" });
  }
);

module.exports = router;