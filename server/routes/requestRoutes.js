const express = require("express");
const requestController = require("../controllers/requestController");
const { requireAuth, requireRole } = require("../middleware/auth");

const router = express.Router();

router.get("/", requireAuth, requestController.list);
router.post("/", requireAuth, requestController.create);
router.patch("/:id/status", requireRole("ngo", "admin"), requestController.updateStatus);

module.exports = router;
