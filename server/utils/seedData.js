const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Ngo = require("../models/Ngo");
const Medicine = require("../models/Medicine");
const Request = require("../models/Request");
const Ticket = require("../models/Ticket");
const Fund = require("../models/Fund");
const Review = require("../models/Review");
const VolunteerNeed = require("../models/VolunteerNeed");
const AiLog = require("../models/AiLog");

const SEED_USERS = [
  { userId: "u_donor", role: "donor", name: "Aarav Sharma", email: "donor@kiet.edu", pass: "donor123", area: "KIET Campus Hostel H-3", phone: "+91 98114 22109", donorType: "Student / Hostel", badge: "Verified Campus Donor" },
  { userId: "u_receiver", role: "receiver", name: "Priya Verma", email: "receiver@kiet.edu", pass: "receiver123", area: "Vasundhara Sector 12", phone: "+91 97170 44312", badge: "Community Receiver" },
  { userId: "u_ngo", role: "ngo", ngoId: "ngo_pehchaan", name: "Pehchaan (Ghaziabad)", email: "pehchaan@ngo.org", pass: "ngo123", area: "Raj Nagar Extension Hub", phone: "+91 98108 77540", badge: "Primary Verification & Collection NGO" },
  { userId: "u_ngo_mantra", role: "ngo", ngoId: "ngo_mantra", name: "Mantra Foundations", email: "mantra@ngo.org", pass: "ngo123", area: "Vasundhara & Kavi Nagar", phone: "+91 98112 33401", badge: "Chronic Care & Pharmacy Partner NGO" },
  { userId: "u_ngo_eyemantra", role: "ngo", ngoId: "ngo_eyemantra", name: "EyeMantra Foundation", email: "eyemantra@ngo.org", pass: "ngo123", area: "Meerut Road & Duhai Sector", phone: "+91 98115 44912", badge: "Ophthalmic & General Care NGO" },
  { userId: "u_ngo_helpage", role: "ngo", ngoId: "ngo_helpage", name: "HelpAge India (Ghaziabad Chapter)", email: "helpage@ngo.org", pass: "ngo123", area: "Vaishali & Indirapuram", phone: "+91 98100 88214", badge: "Senior Citizen Mobile Care NGO" },
  { userId: "u_admin", role: "admin", name: "Divyank & MedShare Team", email: "admin@medshare.in", pass: "admin123", area: "MedShare Command HQ • KIET Ghaziabad", phone: "+91 99100 11223", badge: "Founder & Lead Platform Admin" }
];

const SEED_NGOS = [
  { ngoId: "ngo_pehchaan", name: "Pehchaan (Ghaziabad)", focus: "Medicine access & community health programmes", role: "Primary Collection & AI-Audit Partner", area: "Raj Nagar Extension & Meerut Road", employees: ["Ramesh Kumar (Bike Unit 01)", "Sunita Devi (Vasundhara Zone)", "Vikash Tyagi (KIET Campus Runner)"], verifiedCount: 412, deliveredMonthly: 388, onTimeRate: 96, weeklyLogins: 42, lastActive: "2026-12-10 19:10", pitchNote: "Works on the 'power of re-use' for underprivileged communities across Ghaziabad." },
  { ngoId: "ngo_mantra", name: "Mantra Foundations", focus: "Physical & mental health, chronic illness, women's welfare", role: "Chronic Care & Pharmacy Network Partner", area: "Vasundhara & Kavi Nagar", employees: ["Ananya Joshi (Field Nurse)", "Deepak Rawat (Pickup Van)"], verifiedCount: 238, deliveredMonthly: 215, onTimeRate: 92, weeklyLogins: 29, lastActive: "2026-12-10 16:45", pitchNote: "Distributes verified diabetes, BP, and maternal wellness packs." },
  { ngoId: "ngo_eyemantra", name: "EyeMantra Foundation", focus: "Healthcare & vision care outreach", role: "Sealed Ophthalmic & General Care Partner", area: "Meerut Road & Ghaziabad Urban", employees: ["Dr. Kavita Rao (Screening Lead)", "Aman Verma (Camp Runner)"], verifiedCount: 164, deliveredMonthly: 149, onTimeRate: 94, weeklyLogins: 21, lastActive: "2026-12-10 14:20", pitchNote: "Supports community camps with sealed eye drops & post-camp kits." },
  { ngoId: "ngo_helpage", name: "HelpAge India (Ghaziabad Chapter)", focus: "Mobile healthcare units for senior citizens", role: "Elderly Household Donor & Recipient Partner", area: "Vaishali & Indirapuram", employees: ["Mohit Sharma (Mobile Van Coordinator)", "Rekha Nair (Senior Care Nurse)"], verifiedCount: 295, deliveredMonthly: 274, onTimeRate: 95, weeklyLogins: 34, lastActive: "2026-12-10 18:05", pitchNote: "Connects elderly households with surplus meds to low-income seniors." }
];

const SEED_MEDICINES = [
  { medId: "med_101", donationType: "medicine", donorUserId: "u_donor", donorName: "Aarav Sharma", donorType: "KIET Hostel", ngoId: "ngo_pehchaan", ngoName: "Pehchaan (Ghaziabad)", approvedByNgoId: "ngo_pehchaan", approvedByNgoName: "Pehchaan (Ghaziabad)", hubId: "hub_kiet_gate", area: "KIET Campus Hostel H-3", name: "Dolo-650 (Paracetamol 650mg)", salt: "Paracetamol IP 650mg", brand: "Micro Labs", category: "Fever & Pain Relief", quantity: "2 Sealed Strips (30 Tablets)", expiry: "2028-08-15", isHighValue: false, isCriticalDisease: false, pricingMode: "free", priceAmount: 0, handoverMode: "donor_dropoff", pickupWindow: "Dropped at KIET Main Gate MedBox", conditionNotes: "Unopened blister strips bought during viral fever; stored in cool dry hostel cupboard.", frontImg: "images/sample-med-front.svg", expiryImg: "images/sample-med-expiry.svg", assignedEmployee: "Vikash Tyagi (KIET Campus Runner)", status: "approved", createdAtStr: "2026-12-08", aiReport: { confidence: 97, clarityScore: 96, labelMatch: true, expiryValid: true, detectedExpiry: "2028-08-15", sealStatus: "Intact Blister Seal", scheduleRisk: "OTC / Safe Community Redistribution", summary: "Front label 'DOLO-650 IP' matches declared salt Paracetamol 650mg. Expiry Aug 2028 gives 20+ months buffer." } },
  { medId: "med_102", donationType: "essentials", donorUserId: "u_donor_sanjay", donorName: "Prof. Sanjay Gupta", donorType: "Faculty Residence", ngoId: "ngo_helpage", ngoName: "HelpAge India (Ghaziabad Chapter)", approvedByNgoId: "ngo_helpage", approvedByNgoName: "HelpAge India (Ghaziabad Chapter)", hubId: "hub_faculty", area: "KIET Faculty Quarters, Muradnagar", name: "Omron HEM-7120 Digital BP Monitor", salt: "Automated Oscillometric Blood Pressure Machine", brand: "Omron Healthcare", category: "Medical Equipment", quantity: "1 Complete Unit + Cuff + Pouch", expiry: "2030-12-31", isHighValue: true, isCriticalDisease: false, pricingMode: "subsidized", priceAmount: 400, handoverMode: "ngo_pickup", pickupWindow: "Weekdays 5:00 PM – 7:00 PM", conditionNotes: "High-value diagnostic machine (~₹2,300 MRP). Requesting ₹400 nominal recovery (waived for BPL patients).", frontImg: "images/sample-equipment.svg", expiryImg: "images/sample-med-expiry.svg", assignedEmployee: "Ramesh Kumar (Bike Unit 01)", status: "approved", createdAtStr: "2026-12-07", aiReport: { confidence: 95, clarityScore: 94, labelMatch: true, expiryValid: true, detectedExpiry: "2030-12-31", sealStatus: "Clean & Calibrated Device", scheduleRisk: "Non-Consumable Diagnostic Device", summary: "Digital display clear (118/76 reading verified). Eligible under High-Value Equipment Fair Cost Recovery policy." } },
  { medId: "med_103", donationType: "medicine", donorUserId: "u_donor_meena", donorName: "Meena Kapoor", donorType: "Senior Household", ngoId: "ngo_mantra", ngoName: "Mantra Foundations", approvedByNgoId: "ngo_mantra", approvedByNgoName: "Mantra Foundations", hubId: "hub_pharmacy", area: "Vasundhara Sector 11", name: "Glycomet-500 SR (Metformin 500mg)", salt: "Metformin Hydrochloride 500mg Sustained Release", brand: "USV Pvt Ltd", category: "Diabetes & Chronic", quantity: "3 Unopened Strips (60 Tablets)", expiry: "2027-11-20", isHighValue: false, isCriticalDisease: true, pricingMode: "free", priceAmount: 0, handoverMode: "ngo_pickup", pickupWindow: "Morning 10:00 AM – 12:30 PM", conditionNotes: "Doctor adjusted dosage to 1000mg; 3 sealed strips left over.", frontImg: "images/sample-med-front.svg", expiryImg: "images/sample-med-expiry.svg", assignedEmployee: "Sunita Devi (Vasundhara Zone)", status: "approved", createdAtStr: "2026-12-06", aiReport: { confidence: 94, clarityScore: 92, labelMatch: true, expiryValid: true, detectedExpiry: "2027-11-20", sealStatus: "Intact Aluminium Foil", scheduleRisk: "Prescription Verify Recommended at Handover", summary: "Batch & expiry clearly legible. 11+ months remaining shelf life." } },
  { medId: "med_104", donationType: "medicine", donorUserId: "u_donor_rohan", donorName: "Rohan Chaudhary", donorType: "Nearby PG", ngoId: "ngo_eyemantra", ngoName: "EyeMantra Foundation", approvedByNgoId: "ngo_eyemantra", approvedByNgoName: "EyeMantra Foundation", hubId: "hub_pehchaan", area: "Raj Nagar Extension", name: "Zincovit Multivitamin & Zinc Tablets", salt: "Multivitamin + Zinc + Grape Seed Extract", brand: "Apex Laboratories", category: "Vitamins & Immunity", quantity: "2 Sealed Strips (30 Tablets)", expiry: "2028-04-10", isHighValue: false, isCriticalDisease: false, pricingMode: "free", priceAmount: 0, handoverMode: "donor_dropoff", pickupWindow: "Dropped at Pehchaan Raj Nagar Hub", conditionNotes: "Sealed extra pack purchased online in bulk.", frontImg: "images/sample-med-front.svg", expiryImg: "images/sample-med-expiry.svg", assignedEmployee: "Pehchaan Desk Volunteer", status: "approved", createdAtStr: "2026-12-09", aiReport: { confidence: 98, clarityScore: 97, labelMatch: true, expiryValid: true, detectedExpiry: "2028-04-10", sealStatus: "Intact Blister Seal", scheduleRisk: "OTC Supplement", summary: "High-clarity front and expiry images verified. Zero tamper marks detected." } },
  { medId: "med_105", donationType: "essentials", donorUserId: "u_donor_neha", donorName: "Neha Malhotra", donorType: "Household Donor", ngoId: "ngo_helpage", ngoName: "HelpAge India (Ghaziabad Chapter)", approvedByNgoId: "ngo_helpage", approvedByNgoName: "HelpAge India (Ghaziabad Chapter)", hubId: "hub_helpage", area: "Vaishali Sector 4", name: "Philips Respironics Compressor Nebulizer", salt: "Aerosol Respiratory Therapy Machine", brand: "Philips", category: "Medical Equipment", quantity: "1 Machine + New Sealed Mask Kit", expiry: "2029-06-30", isHighValue: true, isCriticalDisease: false, pricingMode: "free", priceAmount: 0, handoverMode: "ngo_pickup", pickupWindow: "Evening 6:00 PM – 8:00 PM", conditionNotes: "Used only twice for pediatric recovery; donated completely free with brand-new sealed mask tubing.", frontImg: "images/sample-equipment.svg", expiryImg: "images/sample-med-expiry.svg", assignedEmployee: "Mohit Sharma (Mobile Van Coordinator)", status: "approved", createdAtStr: "2026-12-09", aiReport: { confidence: 96, clarityScore: 95, labelMatch: true, expiryValid: true, detectedExpiry: "2029-06-30", sealStatus: "Sanitized + Sealed Mask", scheduleRisk: "High-Value Respiratory Equipment", summary: "Verified clean casing & sealed mask accessory pack. Approved for HelpAge & Pehchaan distribution." } },
  { medId: "med_106", donationType: "medicine", donorUserId: "u_donor", donorName: "Aarav Sharma", donorType: "KIET Hostel", ngoId: "ngo_eyemantra", ngoName: "EyeMantra Foundation", approvedByNgoId: "", approvedByNgoName: "", hubId: "hub_eyemantra", area: "Meerut Road / Duhai", name: "Pan-D Capsules (Pantoprazole + Domperidone)", salt: "Pantoprazole 40mg + Domperidone 30mg SR", brand: "Alkem Laboratories", category: "Digestive & Acidity", quantity: "2 Sealed Strips (30 Capsules)", expiry: "2028-02-28", isHighValue: false, isCriticalDisease: false, pricingMode: "free", priceAmount: 0, handoverMode: "ngo_pickup", pickupWindow: "Tomorrow 4:00 PM – 6:00 PM", conditionNotes: "Unopened strips left after gastritis recovery. Needs NGO pickup from KIET Hostel H-3.", frontImg: "images/sample-med-front.svg", expiryImg: "images/sample-med-expiry.svg", assignedEmployee: "", status: "pending_ngo", createdAtStr: "2026-12-10", aiReport: { confidence: 95, clarityScore: 94, labelMatch: true, expiryValid: true, detectedExpiry: "2028-02-28", sealStatus: "Intact Aluminium Strip", scheduleRisk: "Standard Prescription Med (NGO Verify)", summary: "AI pre-check passed (95% confidence). Awaiting NGO review and pickup runner assignment." } },
  { medId: "med_107", donationType: "essentials", donorUserId: "u_donor", donorName: "Aarav Sharma", donorType: "KIET Hostel", ngoId: "ngo_pehchaan", ngoName: "Pehchaan (Ghaziabad)", approvedByNgoId: "ngo_pehchaan", approvedByNgoName: "Pehchaan (Ghaziabad)", hubId: "hub_kiet_gate", area: "KIET Campus Hostel H-3", name: "Thermal Winter Blankets (Pack of 3)", salt: "Double-Layer Woollen Shelter Blankets • Washed & Packed", brand: "Community Shelter Contribution", category: "Blankets & Warm Clothing", quantity: "3 Clean Double Blankets", expiry: "N/A", isHighValue: false, isCriticalDisease: false, pricingMode: "free", priceAmount: 0, handoverMode: "donor_dropoff", pickupWindow: "Dropped at KIET Main Gate MedBox", conditionNotes: "Freshly laundered & sealed in dust-free bags for Pehchaan winter distribution.", frontImg: "images/sample-essentials.svg", expiryImg: "images/sample-essentials.svg", assignedEmployee: "Vikash Tyagi (KIET Campus Runner)", status: "approved", createdAtStr: "2026-12-10", aiReport: { confidence: 95, clarityScore: 94, labelMatch: true, expiryValid: true, detectedExpiry: "N/A", sealStatus: "Clean & Hygiene Packed", scheduleRisk: "NGO Care Essential (Non-Medicine)", summary: "Cleanliness & packaging verified for Pehchaan winter relief drive." } },
  { medId: "med_108", donationType: "essentials", donorUserId: "u_donor_neha", donorName: "Neha Malhotra", donorType: "Household Donor", ngoId: "ngo_pehchaan", ngoName: "Pehchaan (Ghaziabad)", approvedByNgoId: "ngo_pehchaan", approvedByNgoName: "Pehchaan (Ghaziabad)", hubId: "hub_pehchaan", area: "Raj Nagar Extension", name: "Sealed Contraceptives & Menstrual Hygiene Kit", salt: "Unopened Condom Packs (20s) + Sanitary Pads (2 Packs)", brand: "Pehchaan Reproductive Care", category: "Contraceptives & Hygiene Kits", quantity: "2 Sealed Packs + 2 Pad Packs", expiry: "2028-09-30", isHighValue: false, isCriticalDisease: false, pricingMode: "free", priceAmount: 0, handoverMode: "ngo_pickup", pickupWindow: "Tomorrow 10:00 AM – 12:30 PM", conditionNotes: "Factory-sealed unopened packs donated for women & family welfare camps.", frontImg: "images/sample-med-front.svg", expiryImg: "images/sample-med-expiry.svg", assignedEmployee: "Sunita Devi (Vasundhara Zone)", status: "approved", createdAtStr: "2026-12-10", aiReport: { confidence: 96, clarityScore: 95, labelMatch: true, expiryValid: true, detectedExpiry: "2028-09-30", sealStatus: "Factory Sealed Pack", scheduleRisk: "Sealed Hygiene & Contraceptive Supply", summary: "Factory seal & Sep 2028 expiry verified via AI check. Approved for Pehchaan outreach." } }
];

const SEED_REQUESTS = [
  { reqId: "req_201", medId: "med_103", medName: "Glycomet-500 SR (Metformin 500mg)", donorName: "Meena Kapoor", receiverId: "u_receiver", receiverName: "Priya Verma", receiverPhone: "+91 97170 44312", receiverArea: "Vasundhara Sector 12", ngoId: "ngo_mantra", ngoName: "Mantra Foundations", deliveryMode: "ngo_delivery", timeSlot: "Tomorrow 10:00 AM – 12:00 PM", note: "For my grandmother's monthly prescription; please call 15 mins before arriving.", status: "scheduled", onTime: null, assignedEmployee: "Ananya Joshi (Field Nurse)", handoverOtp: "4821", otpVerified: false, createdAtIso: "2026-12-09T18:00:00Z" },
  { reqId: "req_202", medId: "med_101", medName: "Dolo-650 (Paracetamol 650mg)", donorName: "Aarav Sharma", receiverId: "u_receiver", receiverName: "Priya Verma", receiverPhone: "+91 97170 44312", receiverArea: "Vasundhara Sector 12", ngoId: "ngo_pehchaan", ngoName: "Pehchaan (Ghaziabad)", deliveryMode: "ngo_delivery", timeSlot: "Today 5:00 PM – 6:30 PM", note: "Delivered to family elder care desk.", status: "delivered", onTime: true, assignedEmployee: "Vikash Tyagi (KIET Campus Runner)", handoverOtp: "7390", otpVerified: true, createdAtIso: "2026-12-08T14:00:00Z" },
  { reqId: "req_203", medId: "med_105", medName: "Philips Respironics Compressor Nebulizer", donorName: "Neha Malhotra", receiverId: "u_receiver_2", receiverName: "Rakesh Tiwari", receiverPhone: "+91 98180 11442", receiverArea: "Vaishali Sector 4", ngoId: "ngo_helpage", ngoName: "HelpAge India (Ghaziabad Chapter)", deliveryMode: "ngo_delivery", timeSlot: "Yesterday 6:00 PM – 8:00 PM", note: "Pediatric asthma support.", status: "delivered", onTime: true, assignedEmployee: "Mohit Sharma (Mobile Van Coordinator)", handoverOtp: "6104", otpVerified: true, createdAtIso: "2026-12-09T18:30:00Z" }
];

const SEED_REVIEWS = [
  { reviewId: "rev_1", author: "Priya Verma", role: "Receiver • Vasundhara", ngo: "Pehchaan (Ghaziabad)", rating: 5, text: "The time-slot scheduling saved us so much waiting. Sunita ji from Pehchaan delivered the sealed Metformin strips right at 10:30 AM when my grandmother was awake.", date: "2026-12-08" },
  { reviewId: "rev_2", author: "Prof. Sanjay Gupta", role: "Donor • KIET Faculty", ngo: "Pehchaan (Ghaziabad)", rating: 5, text: "I listed our extra Omron BP machine with AI verification in 2 minutes. Having a fair ₹400 recovery option (and free waiver for BPL) feels transparent and respectful.", date: "2026-12-07" },
  { reviewId: "rev_3", author: "Harshvardhan Singh", role: "Student Donor • KIET Hostel", ngo: "EyeMantra Foundation", rating: 5, text: "Drop-off at KIET Main Gate MedBox took 30 seconds between classes. Love seeing the AI expiry check block bad strips automatically.", date: "2026-12-05" }
];

const SEED_FUNDS = [
  { fundId: "fund_1", donorName: "KIET Alumni Batch 2024", cause: "NGO Pickup Logistics & Fuel", ngoId: "ngo_pehchaan", amount: 2500, message: "Keep the Meerut Road pickup bikes running!", ngoThanks: "Thank you KIET Alumni! Your ₹2,500 covered 38 medicine pickup rides across NH-58 this week. — Pehchaan Team", date: "2026-12-08" },
  { fundId: "fund_2", donorName: "Anjali Tiwari", cause: "Pehchaan Community Medicine Kits", ngoId: "ngo_pehchaan", amount: 500, message: "Grateful for the transparency.", ngoThanks: "", date: "2026-12-09" }
];

const SEED_TICKETS = [
  { ticketId: "tkt_1", fromUserId: "u_donor", fromName: "Aarav Sharma", fromRole: "donor", targetRole: "ngo", ngoId: "ngo_pehchaan", ngoName: "Pehchaan (Ghaziabad)", medName: "Pan-D Capsules", category: "donor_query", subject: "Pickup runner confirmation for Hostel H-3", message: "Can Vikash pick up the Pan-D strips near KIET Gate 1 instead of Hostel H-3 at 5 PM?", status: "open", reply: "", repliedBy: "", createdAtStr: "2026-12-10 13:15" },
  { ticketId: "tkt_2", fromUserId: "u_ngo", fromName: "Pehchaan (Ghaziabad)", fromRole: "ngo", targetRole: "admin", ngoId: "ngo_pehchaan", ngoName: "Pehchaan (Ghaziabad)", medName: "", category: "ngo_suggestion", subject: "Suggestion: Add weekend volunteer badge for KIET students", message: "Student volunteers from KIET NSS helped sort 45 medicine strips on Sunday. A volunteer appreciation badge would boost turnout!", status: "in_review", reply: "Great suggestion Pehchaan team! Reviewing with Divyank & team for the next sprint.", repliedBy: "Divyank & MedShare Team", createdAtStr: "2026-12-09 17:40" },
  { ticketId: "tkt_3", fromUserId: "u_receiver", fromName: "Priya Verma", fromRole: "receiver", targetRole: "admin", ngoId: "ngo_mantra", ngoName: "Mantra Foundations", medName: "Glycomet-500 SR", category: "delivery_delay", subject: "Request earlier SMS alert 20 mins before runner arrives", message: "Everything else is great! Just hoping runners call 15-20 mins prior for senior citizens at home.", status: "resolved", reply: "Notified Mantra Foundations & Pehchaan runners to send a 15-minute pre-arrival call.", repliedBy: "Divyank & MedShare Team", createdAtStr: "2026-12-08 19:05" }
];

const SEED_VOLUNTEER_NEEDS = [
  { needId: "vol_1", ngoId: "ngo_pehchaan", ngoName: "Pehchaan (Ghaziabad)", type: "volunteer", title: "Weekend KIET MedBox Sorting & Hygiene Packing (3 Volunteers)", area: "KIET Main Gate & Raj Nagar Ext", schedule: "Sunday 10:00 AM – 1:00 PM", description: "Help check incoming sealed donations, pack winter shelter kits, and coordinate campus drop-offs.", volunteers: ["Rohan Chaudhary (KIET)"] },
  { needId: "vol_2", ngoId: "ngo_helpage", ngoName: "HelpAge India (Ghaziabad Chapter)", type: "urgent_supply", title: "Urgent Need: Clean Winter Blankets & BP Monitors for Senior Camp", area: "Vaishali Sector 4 & Indirapuram", schedule: "Ongoing this week", description: "Looking for clean thermal blankets and working digital BP meters for 25 elderly patients.", volunteers: [] }
];

const SEED_AI_LOGS = [
  { logId: "ai_1", medName: "Dolo-650", result: "PASSED", confidence: 97, reason: "Clear label & Aug 2028 expiry", time: "2026-12-08 10:30" },
  { logId: "ai_2", medName: "Unknown Blurry Strip", result: "BLOCKED", confidence: 34, reason: "Blurry image + expired date (Oct 2025)", time: "2026-12-09 14:12" },
  { logId: "ai_3", medName: "Pan-D Capsules", result: "PASSED", confidence: 95, reason: "Label & Feb 2028 expiry verified", time: "2026-12-10 12:15" },
  { logId: "ai_4", medName: "Oracle Certificate Upload", result: "BLOCKED", confidence: 22, reason: "Blocked non-medicine document (certificate)", time: "2026-12-10 15:02" }
];

async function ensureSeeded(force = false) {
  const userCount = await User.countDocuments();
  if (!force && userCount > 0) return false;

  if (force) {
    await Promise.all([
      User.deleteMany({}),
      Ngo.deleteMany({}),
      Medicine.deleteMany({}),
      Request.deleteMany({}),
      Ticket.deleteMany({}),
      Fund.deleteMany({}),
      Review.deleteMany({}),
      VolunteerNeed.deleteMany({}),
      AiLog.deleteMany({})
    ]);
  }

  const usersToInsert = await Promise.all(
    SEED_USERS.map(async (u) => {
      const passwordHash = await bcrypt.hash(u.pass, 10);
      const { pass, ...rest } = u;
      return { ...rest, passwordHash };
    })
  );

  await User.insertMany(usersToInsert);
  await Ngo.insertMany(SEED_NGOS);
  await Medicine.insertMany(SEED_MEDICINES);
  await Request.insertMany(SEED_REQUESTS);
  await Ticket.insertMany(SEED_TICKETS);
  await Fund.insertMany(SEED_FUNDS);
  await Review.insertMany(SEED_REVIEWS);
  await VolunteerNeed.insertMany(SEED_VOLUNTEER_NEEDS);
  await AiLog.insertMany(SEED_AI_LOGS);

  console.log("[MedShare DB] Database seeded with initial pilot data.");
  return true;
}

module.exports = { ensureSeeded };
