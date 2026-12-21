const express = require("express");
const router = express.Router();
const { protect, authorize } = require("../middleware/authMiddleware");
const admin = require("../controllers/adminControllers");
const users = require("../controllers/userControllers");

router.use(protect, authorize("admin"));
router.get("/stats", admin.stats);
router.get("/complaints", admin.listAdminComplaints);
router.patch("/complaints/:id/assign", admin.assignComplaint);
router.get("/users", users.list);
router.patch("/users/:id/status", users.setStatus);
router.post("/officials", admin.createOfficial);
router.get("/departments", admin.listDepartments);
router.post("/departments", admin.createDepartment);
router.put("/departments/:id", admin.updateDepartment);
router.get("/categories", admin.listCategories);

module.exports = router;
