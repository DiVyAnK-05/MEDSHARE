const express = require("express");
const adminController = require("../controllers/adminController");
const { requireRole } = require("../middleware/auth");

const router = express.Router();

router.get("/summary", requireRole("admin"), adminController.summary);
router.patch("/ngos/:ngoId/status", requireRole("admin"), adminController.setNgoApproval);
router.post("/recall", requireRole("admin"), adminController.recallBatch);
router.post("/reset-seed", requireRole("admin"), adminController.resetSeed);

module.exports = router;
