const express = require("express");
const router = express.Router();
const { protect, authorize } = require("../middleware/authMiddleware");
const { upload } = require("../utils/upload");
const complaints = require("../controllers/complaintControllers");

router.get("/", complaints.listPublic);
router.get("/my/stats", protect, authorize("citizen"), complaints.statsMine);
router.get("/my", protect, authorize("citizen"), complaints.listMine);
router.post("/", protect, authorize("citizen"), upload.array("images", 5), complaints.create);
router.post("/:id/upvote", protect, authorize("citizen"), complaints.upvote);
router.post("/:id/updates", protect, authorize("official", "admin"), complaints.addUpdate);
router.patch("/:id", protect, authorize("admin"), complaints.updateByAdmin);
router.get("/:id", complaints.getOne);

module.exports = router;
