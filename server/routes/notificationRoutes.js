const express = require("express");
const notificationController = require("../controllers/notificationController");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

router.get("/vapid-public-key", notificationController.vapidKey);
router.post("/subscribe", requireAuth, notificationController.subscribe);
router.get("/my", requireAuth, notificationController.listMy);
router.patch("/read-all", requireAuth, notificationController.markAllRead);

module.exports = router;
