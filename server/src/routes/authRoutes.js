const express = require("express");
const router = express.Router();

const { register, login, logout, me } = require("../controllers/authControllers");
const { protect } = require("../middleware/authMiddleware");

router.post("/register", register);
router.post("/login", login);
router.post("/logout", protect, logout);
router.get("/me", protect, me);

module.exports = router;