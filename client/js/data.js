/* ==========================================================================
   MedShare Data Store & State Manager (localStorage backed)
   Hyperlocal KIET Ghaziabad & Surrounding Sectors
   ========================================================================== */

(function (global) {
  const STORAGE_KEY = "medshare_state_v3";

  const DEMO_USERS = [
    {
      id: "u_donor",
      role: "donor",
      name: "Aarav Sharma",
      email: "donor@kiet.edu",
      pass: "donor123",
      area: "KIET Campus Hostel H-3",
      phone: "+91 98114 22109",
      donorType: "Student / Hostel",
      badge: "Verified Campus Donor"
    },
    {
      id: "u_receiver",
      role: "receiver",
      name: "Priya Verma",
      email: "receiver@kiet.edu",
      pass: "receiver123",
      area: "Vasundhara Sector 12",
      phone: "+91 97170 44312",
      badge: "Community Receiver"
    },
    {
      id: "u_ngo",
      role: "ngo",
      ngoId: "ngo_pehchaan",
      name: "Pehchaan (Ghaziabad)",
      email: "pehchaan@ngo.org",
      pass: "ngo123",
      area: "Raj Nagar Extension Hub",
      phone: "+91 98108 77540",
      badge: "Primary Verification & Collection NGO"
    },
    {
      id: "u_ngo_mantra",
      role: "ngo",
      ngoId: "ngo_mantra",
      name: "Mantra Foundations",
      email: "mantra@ngo.org",
      pass: "ngo123",
      area: "Vasundhara & Kavi Nagar",
      phone: "+91 98112 33401",
      badge: "Chronic Care & Pharmacy Partner NGO"
    },
    {
      id: "u_ngo_eyemantra",
      role: "ngo",
      ngoId: "ngo_eyemantra",
      name: "EyeMantra Foundation",
      email: "eyemantra@ngo.org",
      pass: "ngo123",
      area: "Meerut Road & Duhai Sector",
      phone: "+91 98115 44912",
      badge: "Ophthalmic & General Care NGO"
    },
    {
      id: "u_ngo_helpage",
      role: "ngo",
      ngoId: "ngo_helpage",
      name: "HelpAge India (Ghaziabad Chapter)",
      email: "helpage@ngo.org",
      pass: "ngo123",
      area: "Vaishali & Indirapuram",
      phone: "+91 98100 88214",
      badge: "Senior Citizen Mobile Care NGO"
    },
    {
      id: "u_admin",
      role: "admin",
      name: "Divyank & MedShare Team",
      email: "admin@medshare.in",
      pass: "admin123",
      area: "MedShare Command HQ • KIET Ghaziabad",
      phone: "+91 99100 11223",
      badge: "Founder & Lead Platform Admin"
    }
  ];

  const HUBS = [
    {
      id: "hub_kiet_gate",
      name: "KIET Main Gate MedBox",
      area: "KIET Ghaziabad (NH-58 Meerut Rd)",
      type: "dropoff",
      hours: "8:00 AM – 8:00 PM",
      partner: "KIET NSS & Pehchaan",
      x: 34,
      y: 24,
      lat: 28.7529,
      lng: 77.4988,
      distance: "0.1 km from Campus",
      desc: "Primary campus drop-off locker & student volunteer desk near KIET Gate 1."
    },
    {
      id: "hub_faculty",
      name: "KIET Faculty Residence Desk",
      area: "KIET Faculty Quarters, Muradnagar",
      type: "donor_zone",
      hours: "9:00 AM – 7:00 PM",
      partner: "Faculty Welfare Wing",
      x: 24,
      y: 38,
      lat: 28.7562,
      lng: 77.4942,
      distance: "0.4 km from Campus",
      desc: "High-turnover donor cluster for unused family prescriptions & chronic care strips."
    },
    {
      id: "hub_pehchaan",
      name: "Pehchaan Ghaziabad Hub",
      area: "Raj Nagar Extension",
      type: "ngo",
      hours: "9:30 AM – 6:30 PM",
      partner: "Pehchaan NGO",
      x: 56,
      y: 44,
      lat: 28.7041,
      lng: 77.4325,
      distance: "5.8 km from KIET",
      desc: "Lead verification & collection partner NGO handling medicine sorting and pickups."
    },
    {
      id: "hub_pharmacy",
      name: "Sanjeevani Partner Pharmacy",
      area: "Vasundhara Sector 11",
      type: "pharmacy",
      hours: "8:30 AM – 10:00 PM",
      partner: "Mantra Foundations Link",
      x: 74,
      y: 66,
      lat: 28.6619,
      lng: 77.3720,
      distance: "11.2 km from KIET",
      desc: "Trusted physical drop-off & quality-check pharmacy counter for Vasundhara residents."
    },
    {
      id: "hub_helpage",
      name: "HelpAge Senior Care Point",
      area: "Vaishali Sector 4",
      type: "ngo",
      hours: "10:00 AM – 5:00 PM",
      partner: "HelpAge India (Ghaziabad)",
      x: 84,
      y: 82,
      lat: 28.6448,
      lng: 77.3396,
      distance: "14.5 km from KIET",
      desc: "Mobile healthcare unit hub serving elderly households & collecting surplus chronic meds."
    },
    {
      id: "hub_eyemantra",
      name: "EyeMantra Community Desk",
      area: "Meerut Road / Duhai Sector",
      type: "ngo",
      hours: "9:00 AM – 6:00 PM",
      partner: "EyeMantra Foundation",
      x: 47,
      y: 31,
      lat: 28.7265,
      lng: 77.4790,
      distance: "2.3 km from KIET",
      desc: "Drop-off & eye-care medicine distribution support along Meerut Road."
    }
  ];

  const NGOS = [
    {
      id: "ngo_pehchaan",
      name: "Pehchaan (Ghaziabad)",
      focus: "Medicine access & community health programmes",
      role: "Primary Collection & AI-Audit Partner",
      area: "Raj Nagar Extension & Meerut Road",
      employees: ["Ramesh Kumar (Bike Unit 01)", "Sunita Devi (Vasundhara Zone)", "Vikash Tyagi (KIET Campus Runner)"],
      verifiedCount: 412,
      deliveredMonthly: 388,
      onTimeRate: 96,
      weeklyLogins: 42,
      pitchNote: "Works on the 'power of re-use' for underprivileged communities across Ghaziabad."
    },
    {
      id: "ngo_mantra",
      name: "Mantra Foundations",
      focus: "Physical & mental health, chronic illness, women's welfare",
      role: "Chronic Care & Pharmacy Network Partner",
      area: "Vasundhara & Kavi Nagar",
      employees: ["Ananya Joshi (Field Nurse)", "Deepak Rawat (Pickup Van)"],
      verifiedCount: 238,
      deliveredMonthly: 215,
      onTimeRate: 92,
      weeklyLogins: 29,
      pitchNote: "Distributes verified diabetes, BP, and maternal wellness packs."
    },
    {
      id: "ngo_eyemantra",
      name: "EyeMantra Foundation",
      focus: "Healthcare & vision care outreach",
      role: "Sealed Ophthalmic & General Care Partner",
      area: "Meerut Road & Ghaziabad Urban",
      employees: ["Dr. Kavita Rao (Screening Lead)", "Aman Verma (Camp Runner)"],
      verifiedCount: 164,
      deliveredMonthly: 149,
      onTimeRate: 94,
      weeklyLogins: 21,
      pitchNote: "Supports community camps with sealed eye drops & post-camp kits."
    },
    {
      id: "ngo_helpage",
      name: "HelpAge India (Ghaziabad Chapter)",
      focus: "Mobile healthcare units for senior citizens",
      role: "Elderly Household Donor & Recipient Partner",
      area: "Vaishali & Indirapuram",
      employees: ["Mohit Sharma (Mobile Van Coordinator)", "Rekha Nair (Senior Care Nurse)"],
      verifiedCount: 295,
      deliveredMonthly: 274,
      onTimeRate: 95,
      weeklyLogins: 34,
      pitchNote: "Connects elderly households with surplus meds to low-income seniors."
    }
  ];

  const SEED_MEDICINES = [
    {
      id: "med_101",
      donorUserId: "u_donor",
      ngoId: "ngo_pehchaan",
      ngoName: "Pehchaan (Ghaziabad)",
      approvedByNgoId: "ngo_pehchaan",
      approvedByNgoName: "Pehchaan (Ghaziabad)",
      name: "Dolo-650 (Paracetamol 650mg)",
      salt: "Paracetamol IP 650mg",
      brand: "Micro Labs",
      category: "Fever & Pain Relief",
      quantity: "2 Sealed Strips (30 Tablets)",
      expiry: "2028-08-15",
      area: "KIET Campus Hostel H-3",
      hubId: "hub_kiet_gate",
      donorName: "Aarav Sharma",
      donorType: "KIET Hostel",
      donorPhone: "+91 98114 22109",
      handoverMode: "donor_dropoff",
      pickupWindow: "Dropped at KIET Main Gate MedBox",
      assignedEmployee: "Vikash Tyagi (KIET Campus Runner)",
      isHighValue: false,
      pricingMode: "free",
      priceAmount: 0,
      conditionNotes: "Unopened blister strips bought during viral fever; stored in cool dry hostel cupboard.",
      frontImg: "images/sample-med-front.svg",
      expiryImg: "images/sample-med-expiry.svg",
      status: "approved",
      createdAt: "2026-12-08T10:30:00Z",
      aiReport: {
        confidence: 97,
        clarityScore: 96,
        labelMatch: true,
        expiryValid: true,
        detectedExpiry: "2028-08-15",
        sealStatus: "Intact Blister Seal",
        scheduleRisk: "OTC / Safe Community Redistribution",
        summary: "Front label 'DOLO-650 IP' matches declared salt Paracetamol 650mg. Expiry Aug 2028 gives 20+ months buffer."
      }
    },
    {
      id: "med_102",
      ngoId: "ngo_helpage",
      ngoName: "HelpAge India (Ghaziabad Chapter)",
      approvedByNgoId: "ngo_helpage",
      approvedByNgoName: "HelpAge India (Ghaziabad Chapter)",
      name: "Omron HEM-7120 Digital BP Monitor",
      salt: "Automated Oscillometric Blood Pressure Machine",
      brand: "Omron Healthcare",
      category: "Medical Equipment",
      quantity: "1 Complete Unit + Cuff + Pouch",
      expiry: "2030-12-31",
      area: "KIET Faculty Quarters, Muradnagar",
      hubId: "hub_faculty",
      donorName: "Prof. Sanjay Gupta",
      donorType: "Faculty Residence",
      donorPhone: "+91 98182 55301",
      handoverMode: "ngo_pickup",
      pickupWindow: "Weekdays 5:00 PM – 7:00 PM",
      assignedEmployee: "Ramesh Kumar (Bike Unit 01)",
      isHighValue: true,
      pricingMode: "subsidized",
      priceAmount: 400,
      conditionNotes: "High-value diagnostic machine (~₹2,300 MRP). Upgraded to newer model; requesting ₹400 nominal recovery (waived for NGO-verified BPL patients).",
      frontImg: "images/sample-equipment.svg",
      expiryImg: "images/sample-med-expiry.svg",
      status: "approved",
      createdAt: "2026-12-07T15:10:00Z",
      aiReport: {
        confidence: 95,
        clarityScore: 94,
        labelMatch: true,
        expiryValid: true,
        detectedExpiry: "2030-12-31",
        sealStatus: "Clean & Calibrated Device",
        scheduleRisk: "Non-Consumable Diagnostic Device",
        summary: "Digital display clear (118/76 reading verified). Eligible under High-Value Equipment Fair Cost Recovery policy."
      }
    },
    {
      id: "med_103",
      ngoId: "ngo_mantra",
      ngoName: "Mantra Foundations",
      approvedByNgoId: "ngo_mantra",
      approvedByNgoName: "Mantra Foundations",
      name: "Glycomet-500 SR (Metformin 500mg)",
      salt: "Metformin Hydrochloride 500mg Sustained Release",
      brand: "USV Pvt Ltd",
      category: "Diabetes & Chronic",
      quantity: "3 Unopened Strips (60 Tablets)",
      expiry: "2027-11-20",
      area: "Vasundhara Sector 11",
      hubId: "hub_pharmacy",
      donorName: "Meena Kapoor",
      donorType: "Senior Household",
      donorPhone: "+91 98711 33490",
      handoverMode: "ngo_pickup",
      pickupWindow: "Morning 10:00 AM – 12:30 PM",
      assignedEmployee: "Sunita Devi (Vasundhara Zone)",
      isHighValue: false,
      pricingMode: "free",
      priceAmount: 0,
      conditionNotes: "Doctor adjusted dosage to 1000mg; 3 sealed strips left over.",
      frontImg: "images/sample-med-front.svg",
      expiryImg: "images/sample-med-expiry.svg",
      status: "approved",
      createdAt: "2026-12-06T09:15:00Z",
      aiReport: {
        confidence: 94,
        clarityScore: 92,
        labelMatch: true,
        expiryValid: true,
        detectedExpiry: "2027-11-20",
        sealStatus: "Intact Aluminium Foil",
        scheduleRisk: "Prescription Verify Recommended at Handover",
        summary: "Batch & expiry clearly legible. 11+ months remaining shelf life."
      }
    },
    {
      id: "med_104",
      ngoId: "ngo_eyemantra",
      ngoName: "EyeMantra Foundation",
      approvedByNgoId: "ngo_eyemantra",
      approvedByNgoName: "EyeMantra Foundation",
      name: "Zincovit Multivitamin & Zinc Tablets",
      salt: "Multivitamin + Zinc + Grape Seed Extract",
      brand: "Apex Laboratories",
      category: "Vitamins & Immunity",
      quantity: "2 Sealed Strips (30 Tablets)",
      expiry: "2028-04-10",
      area: "Raj Nagar Extension",
      hubId: "hub_pehchaan",
      donorName: "Rohan Chaudhary",
      donorType: "Nearby PG",
      donorPhone: "+91 99581 66702",
      handoverMode: "donor_dropoff",
      pickupWindow: "Dropped at Pehchaan Raj Nagar Hub",
      assignedEmployee: "Pehchaan Desk Volunteer",
      isHighValue: false,
      pricingMode: "free",
      priceAmount: 0,
      conditionNotes: "Sealed extra pack purchased online in bulk.",
      frontImg: "images/sample-med-front.svg",
      expiryImg: "images/sample-med-expiry.svg",
      status: "approved",
      createdAt: "2026-12-09T11:40:00Z",
      aiReport: {
        confidence: 98,
        clarityScore: 97,
        labelMatch: true,
        expiryValid: true,
        detectedExpiry: "2028-04-10",
        sealStatus: "Intact Blister Seal",
        scheduleRisk: "OTC Supplement",
        summary: "High-clarity front and expiry images verified. Zero tamper marks detected."
      }
    },
    {
      id: "med_105",
      ngoId: "ngo_helpage",
      ngoName: "HelpAge India (Ghaziabad Chapter)",
      approvedByNgoId: "ngo_helpage",
      approvedByNgoName: "HelpAge India (Ghaziabad Chapter)",
      name: "Philips Respironics Compressor Nebulizer",
      salt: "Aerosol Respiratory Therapy Machine",
      brand: "Philips",
      category: "Medical Equipment",
      quantity: "1 Machine + New Sealed Mask Kit",
      expiry: "2029-06-30",
      area: "Vaishali Sector 4",
      hubId: "hub_helpage",
      donorName: "Neha Malhotra",
      donorType: "Household Donor",
      donorPhone: "+91 98119 88201",
      handoverMode: "ngo_pickup",
      pickupWindow: "Evening 6:00 PM – 8:00 PM",
      assignedEmployee: "Mohit Sharma (Mobile Van Coordinator)",
      isHighValue: true,
      pricingMode: "free",
      priceAmount: 0,
      conditionNotes: "Used only twice for pediatric recovery; donated completely free with brand-new sealed mask tubing.",
      frontImg: "images/sample-equipment.svg",
      expiryImg: "images/sample-med-expiry.svg",
      status: "approved",
      createdAt: "2026-12-09T17:20:00Z",
      aiReport: {
        confidence: 96,
        clarityScore: 95,
        labelMatch: true,
        expiryValid: true,
        detectedExpiry: "2029-06-30",
        sealStatus: "Sanitized + Sealed Mask",
        scheduleRisk: "High-Value Respiratory Equipment",
        summary: "Verified clean casing & sealed mask accessory pack. Approved for HelpAge & Pehchaan distribution."
      }
    },
    {
      id: "med_106",
      donorUserId: "u_donor",
      name: "Pan-D Capsules (Pantoprazole + Domperidone)",
      salt: "Pantoprazole 40mg + Domperidone 30mg SR",
      brand: "Alkem Laboratories",
      category: "Digestive & Acidity",
      quantity: "2 Sealed Strips (30 Capsules)",
      expiry: "2028-02-28",
      area: "Meerut Road / Duhai",
      hubId: "hub_eyemantra",
      donorName: "Aarav Sharma",
      donorType: "KIET Hostel",
      donorPhone: "+91 98114 22109",
      handoverMode: "ngo_pickup",
      pickupWindow: "Tomorrow 4:00 PM – 6:00 PM",
      assignedEmployee: null,
      isHighValue: false,
      pricingMode: "free",
      priceAmount: 0,
      conditionNotes: "Unopened strips left after gastritis recovery. Needs NGO pickup from KIET Hostel H-3.",
      frontImg: "images/sample-med-front.svg",
      expiryImg: "images/sample-med-expiry.svg",
      status: "pending_ngo",
      createdAt: "2026-12-10T12:15:00Z",
      aiReport: {
        confidence: 95,
        clarityScore: 94,
        labelMatch: true,
        expiryValid: true,
        detectedExpiry: "2028-02-28",
        sealStatus: "Intact Aluminium Strip",
        scheduleRisk: "Standard Prescription Med (NGO Verify)",
        summary: "AI pre-check passed (95% confidence). Awaiting Pehchaan NGO review and pickup runner assignment."
      }
    },
    {
      id: "med_107",
      donorUserId: "u_donor",
      donationType: "essentials",
      name: "Thermal Winter Blankets (Pack of 3)",
      salt: "Double-Layer Woollen Shelter Blankets • Washed & Packed",
      brand: "Community Shelter Contribution",
      category: "Blankets & Warm Clothing",
      quantity: "3 Clean Double Blankets",
      expiry: "N/A",
      area: "KIET Campus Hostel H-3",
      hubId: "hub_kiet_gate",
      donorName: "Aarav Sharma",
      donorType: "KIET Hostel",
      donorPhone: "+91 98114 22109",
      handoverMode: "donor_dropoff",
      pickupWindow: "Dropped at KIET Main Gate MedBox",
      assignedEmployee: "Vikash Tyagi (KIET Campus Runner)",
      isHighValue: false,
      pricingMode: "free",
      priceAmount: 0,
      conditionNotes: "Freshly laundered & sealed in dust-free bags for Pehchaan winter distribution.",
      frontImg: "images/sample-essentials.svg",
      expiryImg: "images/sample-essentials.svg",
      status: "approved",
      createdAt: "2026-12-10T09:00:00Z",
      aiReport: {
        confidence: 95,
        clarityScore: 94,
        labelMatch: true,
        expiryValid: true,
        detectedExpiry: "N/A",
        sealStatus: "Clean & Hygiene Packed",
        scheduleRisk: "NGO Care Essential (Non-Medicine)",
        summary: "Cleanliness & packaging verified for Pehchaan winter relief drive."
      }
    },
    {
      id: "med_108",
      donationType: "essentials",
      name: "Sealed Contraceptives & Menstrual Hygiene Kit",
      salt: "Unopened Condom Packs (20s) + Sanitary Pads (2 Packs)",
      brand: "Pehchaan Reproductive Care",
      category: "Contraceptives & Hygiene Kits",
      quantity: "2 Sealed Packs + 2 Pad Packs",
      expiry: "2028-09-30",
      area: "Raj Nagar Extension",
      hubId: "hub_pehchaan",
      donorName: "Neha Malhotra",
      donorType: "Household Donor",
      donorPhone: "+91 98119 88201",
      handoverMode: "ngo_pickup",
      pickupWindow: "Tomorrow 10:00 AM – 12:30 PM",
      assignedEmployee: "Sunita Devi (Vasundhara Zone)",
      isHighValue: false,
      pricingMode: "free",
      priceAmount: 0,
      conditionNotes: "Factory-sealed unopened packs donated for women & family welfare camps.",
      frontImg: "images/sample-med-front.svg",
      expiryImg: "images/sample-med-expiry.svg",
      status: "approved",
      createdAt: "2026-12-10T11:20:00Z",
      aiReport: {
        confidence: 96,
        clarityScore: 95,
        labelMatch: true,
        expiryValid: true,
        detectedExpiry: "2028-09-30",
        sealStatus: "Factory Sealed Pack",
        scheduleRisk: "Sealed Hygiene & Contraceptive Supply",
        summary: "Factory seal & Sep 2028 expiry verified via AI check. Approved for Pehchaan outreach."
      }
    }
  ];

  const SEED_REQUESTS = [
    {
      id: "req_201",
      medId: "med_103",
      medName: "Glycomet-500 SR (Metformin 500mg)",
      donorName: "Meena Kapoor",
      receiverId: "u_receiver",
      receiverName: "Priya Verma",
      receiverPhone: "+91 97170 44312",
      receiverArea: "Vasundhara Sector 12",
      ngoId: "ngo_mantra",
      ngoName: "Mantra Foundations",
      deliveryMode: "ngo_delivery",
      timeSlot: "Tomorrow 10:00 AM – 12:00 PM",
      note: "For my grandmother's monthly prescription; please call 15 mins before arriving.",
      status: "scheduled",
      onTime: null,
      assignedEmployee: "Ananya Joshi (Field Nurse)",
      createdAt: "2026-12-09T18:00:00Z"
    },
    {
      id: "req_202",
      medId: "med_101",
      medName: "Dolo-650 (Paracetamol 650mg)",
      donorName: "Aarav Sharma",
      receiverId: "u_receiver",
      receiverName: "Priya Verma",
      receiverPhone: "+91 97170 44312",
      receiverArea: "Vasundhara Sector 12",
      ngoId: "ngo_pehchaan",
      ngoName: "Pehchaan (Ghaziabad)",
      deliveryMode: "ngo_delivery",
      timeSlot: "Today 5:00 PM – 6:30 PM",
      note: "Delivered to family elder care desk.",
      status: "delivered",
      onTime: true,
      assignedEmployee: "Vikash Tyagi (KIET Campus Runner)",
      createdAt: "2026-12-08T14:00:00Z"
    },
    {
      id: "req_203",
      medId: "med_105",
      medName: "Philips Respironics Compressor Nebulizer",
      donorName: "Neha Malhotra",
      receiverId: "u_receiver_2",
      receiverName: "Rakesh Tiwari",
      receiverPhone: "+91 98180 11442",
      receiverArea: "Vaishali Sector 4",
      ngoId: "ngo_helpage",
      ngoName: "HelpAge India (Ghaziabad Chapter)",
      deliveryMode: "ngo_delivery",
      timeSlot: "Yesterday 6:00 PM – 8:00 PM",
      note: "Pediatric asthma support.",
      status: "delivered",
      onTime: true,
      assignedEmployee: "Mohit Sharma (Mobile Van Coordinator)",
      createdAt: "2026-12-09T18:30:00Z"
    }
  ];

  const SEED_REVIEWS = [
    {
      id: "rev_1",
      author: "Priya Verma",
      role: "Receiver • Vasundhara",
      ngo: "Pehchaan (Ghaziabad)",
      rating: 5,
      text: "The time-slot scheduling saved us so much waiting. Sunita ji from Pehchaan delivered the sealed Metformin strips right at 10:30 AM when my grandmother was awake.",
      date: "2026-12-08"
    },
    {
      id: "rev_2",
      author: "Prof. Sanjay Gupta",
      role: "Donor • KIET Faculty",
      ngo: "Pehchaan (Ghaziabad)",
      rating: 5,
      text: "I listed our extra Omron BP machine with AI verification in 2 minutes. Having a fair ₹400 recovery option (and free waiver for BPL) feels transparent and respectful.",
      date: "2026-12-07"
    },
    {
      id: "rev_3",
      author: "Harshvardhan Singh",
      role: "Student Donor • KIET Hostel",
      ngo: "EyeMantra Foundation",
      rating: 5,
      text: "Drop-off at KIET Main Gate MedBox took 30 seconds between classes. Love seeing the AI expiry check block bad strips automatically.",
      date: "2026-12-05"
    }
  ];

  const SEED_FUNDS = [
    {
      id: "fund_1",
      donorName: "KIET Alumni Batch 2024",
      cause: "NGO Pickup Logistics & Fuel",
      ngoId: "ngo_pehchaan",
      amount: 2500,
      message: "Keep the Meerut Road pickup bikes running!",
      ngoThanks: "Thank you KIET Alumni! Your ₹2,500 covered 38 medicine pickup rides across NH-58 this week. — Pehchaan Team",
      date: "2026-12-08"
    },
    {
      id: "fund_2",
      donorName: "Anjali Tiwari",
      cause: "Pehchaan Community Medicine Kits",
      ngoId: "ngo_pehchaan",
      amount: 500,
      message: "Grateful for the transparency.",
      ngoThanks: "",
      date: "2026-12-09"
    }
  ];

  const SEED_TICKETS = [
    {
      id: "tkt_1",
      fromUserId: "u_donor",
      fromName: "Aarav Sharma",
      fromRole: "donor",
      targetRole: "ngo",
      ngoId: "ngo_pehchaan",
      ngoName: "Pehchaan (Ghaziabad)",
      medName: "Pan-D Capsules",
      category: "donor_query",
      subject: "Pickup runner confirmation for Hostel H-3",
      message: "Can Vikash pick up the Pan-D strips near KIET Gate 1 instead of Hostel H-3 at 5 PM?",
      status: "open",
      reply: "",
      repliedBy: "",
      createdAt: "2026-12-10 13:15"
    },
    {
      id: "tkt_2",
      fromUserId: "u_ngo",
      fromName: "Pehchaan (Ghaziabad)",
      fromRole: "ngo",
      targetRole: "admin",
      ngoId: "ngo_pehchaan",
      ngoName: "Pehchaan (Ghaziabad)",
      medName: "",
      category: "ngo_suggestion",
      subject: "Suggestion: Add weekend volunteer badge for KIET students",
      message: "Student volunteers from KIET NSS helped sort 45 medicine strips on Sunday. A volunteer appreciation badge would boost turnout!",
      status: "in_review",
      reply: "Great suggestion Pehchaan team! Reviewing with Divyank & team for the next sprint.",
      repliedBy: "Divyank & MedShare Team",
      createdAt: "2026-12-09 17:40"
    },
    {
      id: "tkt_3",
      fromUserId: "u_receiver",
      fromName: "Priya Verma",
      fromRole: "receiver",
      targetRole: "admin",
      ngoId: "ngo_mantra",
      ngoName: "Mantra Foundations",
      medName: "Glycomet-500 SR",
      category: "delivery_delay",
      subject: "Request earlier SMS alert 20 mins before runner arrives",
      message: "Everything else is great! Just hoping runners call 15-20 mins prior for senior citizens at home.",
      status: "resolved",
      reply: "Notified Mantra Foundations & Pehchaan runners to send a 15-minute pre-arrival call.",
      repliedBy: "Divyank & MedShare Team",
      createdAt: "2026-12-08 19:05"
    }
  ];

  const SEED_VOLUNTEER_NEEDS = [
    {
      id: "vol_1",
      ngoId: "ngo_pehchaan",
      ngoName: "Pehchaan (Ghaziabad)",
      type: "volunteer",
      title: "Weekend KIET MedBox Sorting & Hygiene Packing (3 Volunteers)",
      area: "KIET Main Gate & Raj Nagar Ext",
      schedule: "Sunday 10:00 AM – 1:00 PM",
      description: "Help check incoming sealed donations, pack winter shelter kits, and coordinate campus drop-offs.",
      volunteers: ["Rohan Chaudhary (KIET)"]
    },
    {
      id: "vol_2",
      ngoId: "ngo_helpage",
      ngoName: "HelpAge India (Ghaziabad Chapter)",
      type: "urgent_supply",
      title: "Urgent Need: Clean Winter Blankets & BP Monitors for Senior Camp",
      area: "Vaishali Sector 4 & Indirapuram",
      schedule: "Ongoing this week",
      description: "Looking for clean thermal blankets and working digital BP meters for 25 elderly patients.",
      volunteers: []
    }
  ];

  function createInitialState() {
    return {
      users: DEMO_USERS,
      currentUser: null,
      medicines: SEED_MEDICINES,
      requests: SEED_REQUESTS,
      reviews: SEED_REVIEWS,
      funds: SEED_FUNDS,
      tickets: SEED_TICKETS,
      volunteerNeeds: SEED_VOLUNTEER_NEEDS,
      ngoActivity: {
        ngo_pehchaan: { logins: 42, lastActive: "2026-12-10 19:10" },
        ngo_mantra: { logins: 29, lastActive: "2026-12-10 16:45" },
        ngo_eyemantra: { logins: 21, lastActive: "2026-12-10 14:20" },
        ngo_helpage: { logins: 34, lastActive: "2026-12-10 18:05" }
      },
      aiLogs: [
        { id: "ai_1", medName: "Dolo-650", result: "PASSED", confidence: 97, reason: "Clear label & Aug 2028 expiry", time: "2026-12-08 10:30" },
        { id: "ai_2", medName: "Unknown Blurry Strip", result: "BLOCKED", confidence: 34, reason: "Blurry image + expired date (Oct 2025)", time: "2026-12-09 14:12" },
        { id: "ai_3", medName: "Pan-D Capsules", result: "PASSED", confidence: 95, reason: "Label & Feb 2028 expiry verified", time: "2026-12-10 12:15" },
        { id: "ai_4", medName: "Oracle Certificate Upload", result: "BLOCKED", confidence: 22, reason: "Blocked non-medicine document (certificate)", time: "2026-12-10 15:02" }
      ]
    };
  }

  const HUB_TO_NGO = {
    hub_kiet_gate: "ngo_pehchaan",
    hub_faculty: "ngo_pehchaan",
    hub_pehchaan: "ngo_pehchaan",
    hub_pharmacy: "ngo_mantra",
    hub_eyemantra: "ngo_eyemantra",
    hub_helpage: "ngo_helpage"
  };

  function inferNgoFromEmployee(empName) {
    if (!empName) return null;
    const lower = empName.toLowerCase();
    for (const n of NGOS) {
      if ((n.employees || []).some((e) => lower.includes(e.split("(")[0].trim().toLowerCase()))) {
        return { id: n.id, name: n.name };
      }
    }
    return null;
  }

  function resolveMedicineNgo(med) {
    if (!med) return { id: "ngo_pehchaan", name: "Pehchaan (Ghaziabad)" };
    if (med.approvedByNgoId) {
      const found = NGOS.find((n) => n.id === med.approvedByNgoId);
      return { id: med.approvedByNgoId, name: med.approvedByNgoName || found?.name || "Partner NGO" };
    }
    const byRunner = inferNgoFromEmployee(med.assignedEmployee);
    if (byRunner) return byRunner;
    if (med.ngoId) {
      const found = NGOS.find((n) => n.id === med.ngoId);
      return { id: med.ngoId, name: med.ngoName || found?.name || "Partner NGO" };
    }
    const mappedId = HUB_TO_NGO[med.hubId] || "ngo_pehchaan";
    const found = NGOS.find((n) => n.id === mappedId) || NGOS[0];
    return { id: found.id, name: found.name };
  }

  let _backendOnline = false;
  let _backendError = "";
  let _serverState = null;
  let _readyPromise = null;

  function normalizeState(raw) {
    const parsed = raw || createInitialState();
    if (Array.isArray(parsed.medicines) && Array.isArray(parsed.requests)) {
      parsed.medicines.forEach((m) => {
        if (!m.approvedByNgoId && m.assignedEmployee) {
          const inf = inferNgoFromEmployee(m.assignedEmployee);
          if (inf) {
            m.approvedByNgoId = inf.id;
            m.approvedByNgoName = inf.name;
            m.ngoId = inf.id;
            m.ngoName = inf.name;
          }
        }
      });
      parsed.requests.forEach((r) => {
        const med = parsed.medicines.find((m) => m.id === r.medId);
        if (med) {
          const actualNgo = resolveMedicineNgo(med);
          if (r.ngoId !== actualNgo.id) {
            r.ngoId = actualNgo.id;
            r.ngoName = actualNgo.name;
          }
        }
      });
    }
    if (!parsed.users) parsed.users = DEMO_USERS;
    return parsed;
  }

  async function refreshFromServer() {
    if (!global.MedShareAPI || !window.location.protocol.startsWith("http")) {
      _backendOnline = false;
      _backendError = "Static file mode (no HTTP server)";
      return loadState();
    }
    try {
      const data = await global.MedShareAPI.bootstrap();
      if (data && data.ok) {
        _backendOnline = true;
        _backendError = "";
        _serverState = normalizeState({
          users: DEMO_USERS,
          ngos: data.ngos && data.ngos.length ? data.ngos : NGOS,
          currentUser: data.currentUser || null,
          medicines: data.medicines || [],
          requests: data.requests || [],
          reviews: data.reviews || [],
          funds: data.funds || [],
          tickets: data.tickets || [],
          volunteerNeeds: data.volunteerNeeds || [],
          aiLogs: data.aiLogs || [],
          notifications: data.notifications || [],
          auditLogs: data.auditLogs || [],
          pushEnabled: Boolean(data.pushEnabled),
          vapidPublicKey: data.vapidPublicKey || "",
          ngoActivity: data.ngoActivity || {}
        });
        return _serverState;
      }
      _backendOnline = false;
      _backendError = (data && data.error) || "Invalid API response";
    } catch (err) {
      _backendOnline = false;
      _backendError = err.message || "Backend API unreachable";
    }
    return loadState();
  }

  function ready() {
    if (!_readyPromise) {
      _readyPromise = refreshFromServer();
    }
    return _readyPromise;
  }

  function loadState() {
    if (_backendOnline && _serverState) {
      return _serverState;
    }
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const init = createInitialState();
        localStorage.setItem(STORAGE_KEY, JSON.stringify(init));
        return init;
      }
      return normalizeState(JSON.parse(raw));
    } catch (e) {
      return createInitialState();
    }
  }

  function saveState(state) {
    if (_backendOnline) {
      _serverState = state;
      return;
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn("Storage quota warning:", e);
    }
  }

  async function resetDemoState() {
    if (_backendOnline && global.MedShareAPI) {
      await global.MedShareAPI.admin.resetSeed();
      return refreshFromServer();
    }
    const fresh = createInitialState();
    saveState(fresh);
    return fresh;
  }

  global.MedShareData = {
    HUBS,
    NGOS,
    DEMO_USERS,
    HUB_TO_NGO,
    resolveMedicineNgo,
    ready,
    refresh: refreshFromServer,
    isBackendOnline() {
      return _backendOnline;
    },
    getBackendError() {
      return _backendError;
    },
    getNgos() {
      const s = loadState();
      return s.ngos && s.ngos.length ? s.ngos : NGOS;
    },
    loadState,
    saveState,
    resetDemoState,
    getCurrentUser() {
      return loadState().currentUser;
    },
    async registerUser({ name, email, pass, phone = "", area = "", role = "donor", donorType = "Household Donor" }) {
      const cleanName = (name || "").trim();
      const cleanEmail = (email || "").trim().toLowerCase();
      const cleanPass = (pass || "").trim();
      if (cleanName.length < 2) return { ok: false, error: "Please enter your full name." };
      if (!cleanEmail.includes("@") || !cleanEmail.includes(".")) return { ok: false, error: "Please enter a valid email address." };
      if (cleanPass.length < 4) return { ok: false, error: "Password must be at least 4 characters." };

      if (_backendOnline && global.MedShareAPI) {
        try {
          const res = await global.MedShareAPI.auth.register({ name: cleanName, email: cleanEmail, pass: cleanPass, phone, area, role, donorType });
          await refreshFromServer();
          return { ok: true, user: res.user };
        } catch (err) {
          return { ok: false, error: err.message || "Registration failed." };
        }
      }

      const state = loadState();
      if (state.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
        return { ok: false, error: "An account with this email already exists. Please sign in instead." };
      }

      const newUser = {
        id: "u_" + Date.now(),
        role: role === "receiver" ? "receiver" : "donor",
        name: cleanName,
        email: cleanEmail,
        pass: cleanPass,
        area: (area || "").trim() || "KIET Ghaziabad",
        phone: (phone || "").trim() || "+91 98XXX XXXXX",
        donorType: donorType || "Household Donor",
        badge: role === "receiver" ? "Community Receiver" : "Registered Donor"
      };
      state.users.push(newUser);
      state.currentUser = newUser;
      saveState(state);
      return { ok: true, user: newUser };
    },
    async loginWithCredentials(email, pass, expectedRole) {
      if (_backendOnline && global.MedShareAPI) {
        try {
          const res = await global.MedShareAPI.auth.login({ email, pass, expectedRole });
          await refreshFromServer();
          return { ok: true, user: res.user };
        } catch (err) {
          return { ok: false, error: err.message || "Invalid email or password." };
        }
      }

      const state = loadState();
      const user = state.users.find(
        (u) => u.email.toLowerCase() === email.trim().toLowerCase() && u.pass === pass
      );
      if (!user) return { ok: false, error: "Invalid email or password." };
      if (expectedRole && user.role !== expectedRole) {
        return { ok: false, error: `This account belongs to the ${user.role.toUpperCase()} portal, not ${expectedRole.toUpperCase()}.` };
      }
      if (user.role === "ngo" && user.ngoId) {
        state.ngoActivity = state.ngoActivity || {};
        const prev = state.ngoActivity[user.ngoId] || { logins: 0 };
        state.ngoActivity[user.ngoId] = {
          logins: (prev.logins || 0) + 1,
          lastActive: new Date().toISOString().slice(0, 16).replace("T", " ")
        };
      }
      state.currentUser = user;
      saveState(state);
      return { ok: true, user };
    },
    async quickDemoLogin(role, userId) {
      if (_backendOnline && global.MedShareAPI) {
        try {
          const res = await global.MedShareAPI.auth.demoLogin({ role, userId });
          await refreshFromServer();
          return res.user;
        } catch (err) {
          return null;
        }
      }

      const state = loadState();
      const user = userId
        ? state.users.find((u) => u.id === userId)
        : state.users.find((u) => u.role === role);
      if (!user) return null;
      if (user.role === "ngo" && user.ngoId) {
        state.ngoActivity = state.ngoActivity || {};
        const prev = state.ngoActivity[user.ngoId] || { logins: 0 };
        state.ngoActivity[user.ngoId] = {
          logins: (prev.logins || 0) + 1,
          lastActive: new Date().toISOString().slice(0, 16).replace("T", " ")
        };
      }
      state.currentUser = user;
      saveState(state);
      return user;
    },
    async logout() {
      if (_backendOnline && global.MedShareAPI) {
        try {
          await global.MedShareAPI.auth.logout();
        } catch (e) {}
        if (_serverState) _serverState.currentUser = null;
        return;
      }
      const state = loadState();
      state.currentUser = null;
      saveState(state);
    },
    getLiveMedicines() {
      return loadState().medicines.filter((m) => m.status === "approved");
    },
    getAllMedicines() {
      return loadState().medicines;
    },
    getMedicineById(id) {
      return loadState().medicines.find((m) => m.id === id);
    },
    async addDonation(medObj) {
      if (_backendOnline && global.MedShareAPI) {
        const res = await global.MedShareAPI.medicines.create(medObj);
        await refreshFromServer();
        return res.medicine;
      }
      const state = loadState();
      state.medicines.unshift(medObj);
      state.aiLogs.unshift({
        id: "ai_" + Date.now(),
        medName: medObj.name,
        result: "PASSED",
        confidence: medObj.aiReport.confidence,
        reason: `Verified expiry ${medObj.expiry} & label match`,
        time: new Date().toISOString().slice(0, 16).replace("T", " ")
      });
      saveState(state);
      return medObj;
    },
    async logFailedAI(medName, reason, confidence) {
      if (_backendOnline && global.MedShareAPI) {
        try {
          await global.MedShareAPI.medicines.logFailedAI({ medName, reason, confidence });
          await refreshFromServer();
        } catch (e) {}
        return;
      }
      const state = loadState();
      state.aiLogs.unshift({
        id: "ai_" + Date.now(),
        medName: medName || "Unnamed Upload",
        result: "BLOCKED",
        confidence: confidence || 38,
        reason,
        time: new Date().toISOString().slice(0, 16).replace("T", " ")
      });
      saveState(state);
    },
    async updateMedicineStatus(id, status, extra) {
      if (_backendOnline && global.MedShareAPI) {
        const res = await global.MedShareAPI.medicines.updateStatus(id, { status, ...(extra || {}) });
        await refreshFromServer();
        return res.medicine;
      }
      const state = loadState();
      const idx = state.medicines.findIndex((m) => m.id === id);
      if (idx === -1) return null;
      state.medicines[idx] = { ...state.medicines[idx], status, ...(extra || {}) };
      saveState(state);
      return state.medicines[idx];
    },
    async addRequest(reqObj) {
      if (_backendOnline && global.MedShareAPI) {
        const res = await global.MedShareAPI.requests.create(reqObj);
        await refreshFromServer();
        return res.request;
      }
      const state = loadState();
      state.requests.unshift(reqObj);
      saveState(state);
      return reqObj;
    },
    async updateRequestStatus(reqId, status, assignedEmployee, onTime, otpAttempt) {
      if (_backendOnline && global.MedShareAPI) {
        const res = await global.MedShareAPI.requests.updateStatus(reqId, { status, assignedEmployee, onTime, otpAttempt });
        await refreshFromServer();
        return res.request;
      }
      const state = loadState();
      const idx = state.requests.findIndex((r) => r.id === reqId);
      if (idx === -1) return null;
      if (otpAttempt && state.requests[idx].handoverOtp && otpAttempt.trim() !== state.requests[idx].handoverOtp) {
        throw new Error("Incorrect 4-digit Handover OTP from receiver.");
      }
      if (status) state.requests[idx].status = status;
      if (assignedEmployee !== undefined) state.requests[idx].assignedEmployee = assignedEmployee;
      if (onTime !== undefined) state.requests[idx].onTime = onTime;
      if (otpAttempt) state.requests[idx].otpVerified = true;
      saveState(state);
      return state.requests[idx];
    },
    async addReview(reviewObj) {
      if (_backendOnline && global.MedShareAPI) {
        const res = await global.MedShareAPI.community.addReview(reviewObj);
        await refreshFromServer();
        return res.review;
      }
      const state = loadState();
      state.reviews.unshift(reviewObj);
      saveState(state);
      return reviewObj;
    },
    async addFundDonation(fundObj) {
      if (_backendOnline && global.MedShareAPI) {
        const res = await global.MedShareAPI.community.addFundDonation(fundObj);
        await refreshFromServer();
        return res.fund;
      }
      const state = loadState();
      state.funds.unshift({ ngoThanks: "", ...fundObj });
      saveState(state);
      return fundObj;
    },
    async thankFundDonor(fundId, thanksMsg) {
      if (_backendOnline && global.MedShareAPI) {
        const res = await global.MedShareAPI.ngos.thankFundDonor(fundId, thanksMsg);
        await refreshFromServer();
        return res.fund;
      }
      const state = loadState();
      const idx = state.funds.findIndex((f) => f.id === fundId);
      if (idx === -1) return null;
      state.funds[idx].ngoThanks = thanksMsg;
      saveState(state);
      return state.funds[idx];
    },
    async addTicket(ticketObj) {
      if (_backendOnline && global.MedShareAPI) {
        const res = await global.MedShareAPI.community.addTicket(ticketObj);
        await refreshFromServer();
        return res.ticket;
      }
      const state = loadState();
      state.tickets = state.tickets || [];
      const item = {
        id: "tkt_" + Date.now(),
        status: "open",
        reply: "",
        repliedBy: "",
        createdAt: new Date().toISOString().slice(0, 16).replace("T", " "),
        ...ticketObj
      };
      state.tickets.unshift(item);
      saveState(state);
      return item;
    },
    async replyTicket(ticketId, replyText, status, repliedBy) {
      if (_backendOnline && global.MedShareAPI) {
        const res = await global.MedShareAPI.community.replyTicket(ticketId, { reply: replyText, status, repliedBy });
        await refreshFromServer();
        return res.ticket;
      }
      const state = loadState();
      state.tickets = state.tickets || [];
      const idx = state.tickets.findIndex((t) => t.id === ticketId);
      if (idx === -1) return null;
      if (replyText !== undefined) state.tickets[idx].reply = replyText;
      if (status) state.tickets[idx].status = status;
      if (repliedBy) state.tickets[idx].repliedBy = repliedBy;
      saveState(state);
      return state.tickets[idx];
    },
    async addVolunteerNeed(needObj) {
      if (_backendOnline && global.MedShareAPI) {
        const res = await global.MedShareAPI.ngos.createVolunteerNeed(needObj);
        await refreshFromServer();
        return res.volunteerNeed;
      }
      const state = loadState();
      state.volunteerNeeds = state.volunteerNeeds || [];
      const item = {
        id: "vol_" + Date.now(),
        volunteers: [],
        ...needObj
      };
      state.volunteerNeeds.unshift(item);
      saveState(state);
      return item;
    },
    async joinVolunteerNeed(needId, volunteerName) {
      if (_backendOnline && global.MedShareAPI) {
        const res = await global.MedShareAPI.ngos.joinVolunteerNeed(needId, volunteerName);
        await refreshFromServer();
        return res.volunteerNeed;
      }
      const state = loadState();
      state.volunteerNeeds = state.volunteerNeeds || [];
      const idx = state.volunteerNeeds.findIndex((v) => v.id === needId);
      if (idx === -1) return null;
      const list = state.volunteerNeeds[idx].volunteers || [];
      if (!list.includes(volunteerName)) list.push(volunteerName);
      state.volunteerNeeds[idx].volunteers = list;
      saveState(state);
      return state.volunteerNeeds[idx];
    },
    async applyNgoPartner(payload) {
      if (_backendOnline && global.MedShareAPI) {
        const res = await global.MedShareAPI.ngos.applyPartner(payload);
        await refreshFromServer();
        return res;
      }
      const state = loadState();
      state.ngos = state.ngos || [...NGOS];
      const ngoId = "ngo_" + Date.now();
      state.ngos.unshift({
        id: ngoId,
        name: payload.name,
        focus: payload.focus || "Community Healthcare",
        role: "Applicant Partner NGO",
        area: payload.area || "Ghaziabad",
        employees: [payload.pharmacistName || "Lead Pharmacist"],
        verifiedCount: 0,
        deliveredMonthly: 0,
        onTimeRate: 100,
        weeklyLogins: 0,
        darpanId: payload.darpanId || "",
        pharmacistRegNo: payload.pharmacistRegNo || "",
        approvalStatus: "pending"
      });
      saveState(state);
      return { ok: true, message: "Application saved locally for review." };
    },
    async addNgoStaff(staffName) {
      if (_backendOnline && global.MedShareAPI) {
        const res = await global.MedShareAPI.ngos.addStaffRunner(staffName);
        await refreshFromServer();
        return res.ngo;
      }
      const state = loadState();
      const user = state.currentUser;
      const list = state.ngos || NGOS;
      const target = list.find((n) => n.id === user?.ngoId);
      if (target && !target.employees.includes(staffName)) target.employees.push(staffName);
      saveState(state);
      return target;
    },
    async setNgoApproval(ngoId, approvalStatus) {
      if (_backendOnline && global.MedShareAPI) {
        const res = await global.MedShareAPI.admin.setNgoApproval(ngoId, approvalStatus);
        await refreshFromServer();
        return res.ngo;
      }
      const state = loadState();
      const list = state.ngos || NGOS;
      const target = list.find((n) => n.id === ngoId);
      if (target) target.approvalStatus = approvalStatus;
      saveState(state);
      return target;
    },
    async recallBatch(payload) {
      if (_backendOnline && global.MedShareAPI) {
        const res = await global.MedShareAPI.admin.recallBatch(payload);
        await refreshFromServer();
        return res;
      }
      const state = loadState();
      const med = state.medicines.find((m) => m.id === payload.medId || (payload.batchNumber && m.batchNumber === payload.batchNumber));
      if (med) med.status = "recalled";
      saveState(state);
      return { ok: true, message: "Batch recalled locally." };
    },
    async markNotificationsRead() {
      if (_backendOnline && global.MedShareAPI) {
        try {
          await global.MedShareAPI.notifications.markAllRead();
          await refreshFromServer();
        } catch (e) {}
        return;
      }
      const state = loadState();
      (state.notifications || []).forEach((n) => (n.read = true));
      saveState(state);
    },
    async enableBrowserPush() {
      if (!("Notification" in window)) {
        return { ok: false, error: "This browser does not support pop-up notifications." };
      }
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        return { ok: false, error: "Notification permission was denied in browser settings." };
      }
      if ("serviceWorker" in navigator) {
        try {
          const reg = await navigator.serviceWorker.register("/sw.js");
          const s = loadState();
          if (_backendOnline && s.pushEnabled && s.vapidPublicKey && "PushManager" in window) {
            const sub = await reg.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: s.vapidPublicKey
            });
            await global.MedShareAPI.notifications.subscribe(sub.toJSON());
          }
        } catch (e) {}
      }
      return { ok: true };
    }
  };
})(window);
