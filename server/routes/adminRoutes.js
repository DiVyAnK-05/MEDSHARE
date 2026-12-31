const express = require("express");
const adminController = require("../controllers/adminController");
const { requireRole } = require("../middleware/auth");

const router = express.Router();

router.get("/summary", requireRole("admin"), adminController.summary);
router.post("/reset-seed", requireRole("admin"), adminController.resetSeed);

module.exports = router;
