const AuditLog = require("../models/AuditLog");

const BANNED_KEYWORDS = [
  "alprazolam",
  "diazepam",
  "morphine",
  "tramadol",
  "codeine",
  "oxycodone",
  "clonazepam",
  "zolfresh",
  "zolpidem",
  "ketamine",
  "fentanyl",
  "narcotic",
  "schedule x"
];

const COLD_CHAIN_KEYWORDS = ["insulin", "vaccine", "refrigerat", "2-8°c", "2-8 c", "cold chain"];

const HUB_TO_NGO = {
  hub_kiet_gate: "ngo_pehchaan",
  hub_faculty: "ngo_pehchaan",
  hub_pehchaan: "ngo_pehchaan",
  hub_pharmacy: "ngo_mantra",
  hub_eyemantra: "ngo_eyemantra",
  hub_helpage: "ngo_helpage"
};

function getRequiredBufferDays({
  category = "",
  isHighValue = false,
  isCriticalDisease = false,
  donationType = "medicine",
  hasExpiry = true
} = {}) {
  const cat = String(category).toLowerCase();
  if (donationType === "essentials") {
    if (!hasExpiry) return 0;
    if (cat.includes("device") || cat.includes("equipment") || isHighValue) return 30;
    return 15;
  }
  if (isCriticalDisease || cat.includes("diabetes") || cat.includes("cardiac") || cat.includes("critical")) {
    return 45;
  }
  if (isHighValue || cat.includes("equipment") || cat.includes("device")) {
    return 30;
  }
  if (cat.includes("fever") || cat.includes("pain") || cat.includes("acidity") || cat.includes("digestive")) {
    return 7;
  }
  return 15;
}

function daysUntilExpiry(isoDate) {
  if (!isoDate || isoDate === "N/A") return null;
  const target = new Date(isoDate + "T00:00:00");
  if (Number.isNaN(target.getTime())) return NaN;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target - today) / (1000 * 60 * 60 * 24));
}

function validateDonationSafety(payload) {
  const combined = `${payload.name || ""} ${payload.salt || ""} ${payload.conditionNotes || ""}`.toLowerCase();
  const banned = BANNED_KEYWORDS.find((kw) => combined.includes(kw));
  if (banned) {
    return {
      ok: false,
      error: `Blocked on server: controlled/restricted substance keyword "${banned}" cannot be accepted.`
    };
  }

  const coldChain = COLD_CHAIN_KEYWORDS.find((kw) => combined.includes(kw));
  if (coldChain) {
    return {
      ok: false,
      error: `Blocked on server: refrigerated/cold-chain items ("${coldChain}") cannot be redistributed safely.`
    };
  }

  const donationType = payload.donationType === "essentials" ? "essentials" : "medicine";
  const expiry = (payload.expiry || "").trim();
  const hasExpiry = Boolean(expiry && expiry !== "N/A");

  if (donationType === "medicine" && !hasExpiry) {
    return { ok: false, error: "Valid expiry date is required for medicine donations." };
  }

  if (hasExpiry) {
    const daysLeft = daysUntilExpiry(expiry);
    if (Number.isNaN(daysLeft)) {
      return { ok: false, error: "Invalid expiry date format. Expected YYYY-MM-DD." };
    }
    const minBuffer = getRequiredBufferDays({
      category: payload.category,
      isHighValue: Boolean(payload.isHighValue),
      isCriticalDisease: Boolean(payload.isCriticalDisease),
      donationType,
      hasExpiry: true
    });
    if (daysLeft < minBuffer) {
      return {
        ok: false,
        error: `Blocked on server: item expires in ${daysLeft} day(s), below the mandatory ${minBuffer}-day safety buffer.`
      };
    }
  }

  return { ok: true };
}

function resolveMedicineNgo(med, ngos = []) {
  if (!med) return { id: "ngo_pehchaan", name: "Pehchaan (Ghaziabad)" };
  if (med.approvedByNgoId) {
    const found = ngos.find((n) => n.ngoId === med.approvedByNgoId || n.id === med.approvedByNgoId);
    return { id: med.approvedByNgoId, name: med.approvedByNgoName || found?.name || "Partner NGO" };
  }
  if (med.ngoId) {
    const found = ngos.find((n) => n.ngoId === med.ngoId || n.id === med.ngoId);
    return { id: med.ngoId, name: med.ngoName || found?.name || "Partner NGO" };
  }
  const mappedId = HUB_TO_NGO[med.hubId] || "ngo_pehchaan";
  const found = ngos.find((n) => n.ngoId === mappedId || n.id === mappedId) || ngos[0];
  return { id: found?.ngoId || mappedId, name: found?.name || "Pehchaan (Ghaziabad)" };
}

async function recordAudit(actor, action, targetType, targetId, details = "") {
  try {
    await AuditLog.create({
      actorId: actor?.userId || actor?.id || "system",
      actorRole: actor?.role || "system",
      action,
      targetType,
      targetId,
      details
    });
  } catch (e) {
    console.warn("[MedShare Audit] Failed to write audit log:", e.message);
  }
}

module.exports = {
  BANNED_KEYWORDS,
  COLD_CHAIN_KEYWORDS,
  HUB_TO_NGO,
  getRequiredBufferDays,
  validateDonationSafety,
  resolveMedicineNgo,
  recordAudit
};
