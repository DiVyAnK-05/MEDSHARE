const express = require("express");
const communityController = require("../controllers/communityController");
const { requireRole } = require("../middleware/auth");

const router = express.Router();

router.get("/bootstrap", communityController.bootstrap);
router.post("/reviews", communityController.addReview);
router.post("/funds", communityController.addFundDonation);
router.post("/tickets", communityController.addTicket);
router.patch("/tickets/:id/reply", requireRole("ngo", "admin"), communityController.replyTicket);

module.exports = router;
