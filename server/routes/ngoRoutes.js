const express = require("express");
const ngoController = require("../controllers/ngoController");
const { requireRole } = require("../middleware/auth");

const router = express.Router();

router.get("/", ngoController.list);
router.post("/apply", ngoController.applyPartner);
router.post("/staff", requireRole("ngo"), ngoController.addStaffRunner);
router.post("/volunteers", requireRole("ngo", "admin"), ngoController.createVolunteerNeed);
router.post("/volunteers/:id/join", ngoController.joinVolunteerNeed);
router.patch("/funds/:id/thank", requireRole("ngo", "admin"), ngoController.thankFundDonor);

module.exports = router;
