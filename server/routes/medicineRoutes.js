const express = require("express");
const medicineController = require("../controllers/medicineController");
const { requireAuth, requireRole } = require("../middleware/auth");

const router = express.Router();

router.get("/", medicineController.list);
router.get("/:id", medicineController.getById);
router.post("/", requireAuth, medicineController.create);
router.patch("/:id/status", requireRole("ngo", "admin"), medicineController.updateStatus);
router.post("/ai-log", medicineController.logFailedAI);

module.exports = router;
