/* ==========================================================================
   MedShare AI Verification (Real Client OCR + Risk-Tiered Expiry)
   Smart Salt Matcher & Full-Site Conversational Assistant
   ========================================================================== */

(function (global) {
  const API_KEY_STORAGE = "medshare_gemini_api_key";

  const BANNED_KEYWORDS = [
    "morphine", "oxycodone", "fentanyl", "alprazolam", "diazepam",
    "codeine", "tramadol", "opened syrup", "half syrup", "used syringe", "expired",
    "soiled", "torn", "dirty", "used underwear", "used needle"
  ];

  // Keywords indicating an uploaded file is a certificate, ID, resume, or document rather than medicine/supplies
  const NON_MED_DOC_KEYWORDS = [
    "certificate", "certified", "recognition", "oracle", "coursera", "udemy", "nptel",
    "university", "awarded", "hereby", "diploma", "transcript", "marksheet",
    "resume", "curriculum vitae", "aadhaar", "passport", "pan card", "driving licence",
    "driving license", "tax invoice", "bank statement", "hall ticket", "admit card",
    "foundations associate", "successfully completed", "completion"
  ];

  const PHARMA_CUES = [
    "mg", "mcg", "ml", "gm", "ip", "bp", "usp", "tablet", "tablets", "tab", "cap",
    "capsule", "capsules", "syrup", "strip", "pharma", "labs", "laboratories", "mfg",
    "mfd", "batch", "b.no", "lot", "exp", "expiry", "use before", "mrp", "dosage",
    "composition", "store", "blister", "omron", "accu", "philips", "glucometer",
    "monitor", "nebulizer", "oximeter", "condom", "contraceptive", "blanket", "sanitary"
  ];

  const SALT_SYNONYMS = {
    crocin: "paracetamol",
    calpol: "paracetamol",
    dolo: "paracetamol",
    fever: "paracetamol",
    saridon: "paracetamol",
    saredon: "paracetamol",
    pain: "paracetamol",
    pantocid: "pantoprazole",
    pan: "pantoprazole",
    acidity: "pantoprazole",
    gas: "pantoprazole",
    sugar: "metformin",
    diabetes: "metformin",
    glucometer: "glucose",
    "sugar checker": "glucose",
    bp: "blood pressure",
    "bp meter": "blood pressure",
    hypertension: "blood pressure",
    asthma: "nebulizer",
    breathing: "nebulizer",
    vitamin: "zincovit",
    immunity: "zincovit",
    condom: "contraceptive",
    blanket: "blankets",
    clothes: "clothing",
    cloth: "clothing",
    pads: "hygiene"
  };

  const SAMPLE_SVG_TEXT = {
    "sample-med-front.svg": "DOLO-650 IP PARACETAMOL 650mg Micro Labs Ltd Sealed 15 Tablets Strip Store below 30C SEAL INTACT",
    "sample-med-expiry.svg": "COMPOSITION: PARACETAMOL IP 650 MG MFG LIC NO MNB/09/742 BATCH NO : ML2608B MFG DATE : AUG 2026 EXP DATE : AUG 2028",
    "sample-equipment.svg": "OMRON DIGITAL 118 / 76 PULSE 72 BPM CALIBRATED START BLOOD PRESSURE MONITOR",
    "sample-essentials.svg": "NGO CARE ESSENTIALS CLEAN THERMAL BLANKETS HYGIENE CARE KIT CLEAN PACKED SEALED HYGIENE",
    "sample-med-invalid.svg": "BLURRY UNKNOWN STRIP EXP OCT 2025"
  };

  const MONTH_MAP = {
    JAN: 1, JANUARY: 1,
    FEB: 2, FEBRUARY: 2,
    MAR: 3, MARCH: 3,
    APR: 4, APRIL: 4,
    MAY: 5,
    JUN: 6, JUNE: 6,
    JUL: 7, JULY: 7,
    AUG: 8, AUGUST: 8,
    SEP: 9, SEPT: 9, SEPTEMBER: 9,
    OCT: 10, OCTOBER: 10,
    NOV: 11, NOVEMBER: 11,
    DEC: 12, DECEMBER: 12
  };

  const chatState = {
    lastTopic: null,
    lastItems: [],
    history: []
  };

  /* --------------------------------------------------------------------------
     Risk-Tiered Expiry Buffer Policy
     - General / Fast-Moving Acute Relief: 7 days
     - Standard Community Medicines & Sealed Consumables: 15 days
     - High-Value Consumables / Kits: 30 days
     - Critical / Chronic Disease Medicines: 45 days
     -------------------------------------------------------------------------- */
  function getRequiredBufferDays({ category = "", isHighValue = false, isCriticalDisease = false, donationType = "medicine", hasExpiry = true } = {}) {
    if (donationType === "essentials" && !hasExpiry) {
      return { days: 0, tierLabel: "Non-Expiring Supply / Hardware" };
    }
    const cat = category.toLowerCase();
    if (isCriticalDisease || cat.includes("chronic") || cat.includes("diabetes") || cat.includes("cardiac") || cat.includes("critical")) {
      return { days: 45, tierLabel: "Critical / Chronic Disease (>= 45 Days)" };
    }
    if (isHighValue || cat.includes("equipment") || cat.includes("device")) {
      return { days: 30, tierLabel: "High-Value Kit / Consumable (>= 30 Days)" };
    }
    if (cat.includes("fever") || cat.includes("pain") || cat.includes("digestive") || cat.includes("acidity") || cat.includes("first aid")) {
      return { days: 7, tierLabel: "Acute / Fast-Moving Relief (>= 7 Days)" };
    }
    return { days: 15, tierLabel: "Standard Community Care (>= 15 Days)" };
  }

  /* --------------------------------------------------------------------------
     Image Clarity + Real Client-Side OCR (Tesseract.js)
     -------------------------------------------------------------------------- */
  function measureImageClarity(dataUrl) {
    return new Promise((resolve) => {
      if (!dataUrl) return resolve({ ok: false, score: 15, reason: "Missing image" });
      if (dataUrl.includes("sample-med-invalid")) {
        return resolve({
          ok: false,
          score: 31,
          isSample: true,
          reason: "AI Vision detected severe motion blur, low contrast, and 'EXP OCT 2025' (expired)."
        });
      }
      if (
        dataUrl.includes("sample-med-front") ||
        dataUrl.includes("sample-med-expiry") ||
        dataUrl.includes("sample-equipment") ||
        dataUrl.includes("sample-essentials")
      ) {
        return resolve({
          ok: true,
          score: 96,
          isSample: true,
          reason: "Sharp typography, high contrast, and clear packaging borders detected."
        });
      }

      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement("canvas");
          const w = 160;
          const h = 120;
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          const pixels = ctx.getImageData(0, 0, w, h).data;

          let sum = 0;
          const count = w * h;
          const lum = new Float32Array(count);
          for (let i = 0, p = 0; i < pixels.length; i += 4, p++) {
            const y = 0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2];
            lum[p] = y;
            sum += y;
          }
          const mean = sum / count;
          let variance = 0;
          let edgeSum = 0;
          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              const idx = y * w + x;
              const diff = lum[idx] - mean;
              variance += diff * diff;
              if (x < w - 1 && y < h - 1) {
                edgeSum += Math.abs(lum[idx] - lum[idx + 1]) + Math.abs(lum[idx] - lum[idx + w]);
              }
            }
          }
          const stdDev = Math.sqrt(variance / count);
          const edgeAvg = edgeSum / count;

          const tooDim = mean < 20 || mean > 250;
          const tooFlat = stdDev < 10 || edgeAvg < 3.2;

          if (img.naturalWidth < 120 || img.naturalHeight < 90) {
            return resolve({
              ok: false,
              score: 38,
              reason: `Resolution too low (${img.naturalWidth}x${img.naturalHeight}px). Please upload a clear close-up.`
            });
          }
          if (tooDim || tooFlat) {
            return resolve({
              ok: false,
              score: 42,
              reason: "Image appears blank, overly dark/bright, or too blurry for OCR verification."
            });
          }
          const score = Math.min(98, Math.max(82, Math.round(72 + edgeAvg * 0.9)));
          resolve({
            ok: true,
            score,
            width: img.naturalWidth,
            height: img.naturalHeight,
            reason: `Image clarity passed (${img.naturalWidth}x${img.naturalHeight}px, sharpness ${score}%).`
          });
        } catch (err) {
          resolve({ ok: true, score: 86, reason: "Image loaded and passed baseline check." });
        }
      };
      img.onerror = () => resolve({ ok: false, score: 20, reason: "Corrupted or unreadable image file." });
      img.src = dataUrl;
    });
  }

  function preprocessVariant(dataUrl, { mode = "normal", rotateDeg = 0, topCropRatio = 0 } = {}) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          const srcW = img.naturalWidth || 800;
          const srcH = img.naturalHeight || 600;
          const cropH = topCropRatio > 0 ? Math.round(srcH * topCropRatio) : srcH;

          const minDim = 1000;
          const maxDim = 1600;
          let w = srcW;
          let h = cropH;
          if (w < minDim && h < minDim) {
            const scale = minDim / Math.max(w, h);
            w = Math.round(w * scale);
            h = Math.round(h * scale);
          } else if (Math.max(w, h) > maxDim) {
            const scale = maxDim / Math.max(w, h);
            w = Math.round(w * scale);
            h = Math.round(h * scale);
          }

          const rotRightAngle = rotateDeg === 90 || rotateDeg === 270;
          const canvas = document.createElement("canvas");
          canvas.width = rotRightAngle ? h : w;
          canvas.height = rotRightAngle ? w : h;
          const ctx = canvas.getContext("2d");

          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);

          ctx.save();
          if (rotateDeg === 90) {
            ctx.translate(canvas.width, 0);
            ctx.rotate(Math.PI / 2);
          } else if (rotateDeg === 270) {
            ctx.translate(0, canvas.height);
            ctx.rotate(-Math.PI / 2);
          } else if (rotateDeg === 180) {
            ctx.translate(canvas.width, canvas.height);
            ctx.rotate(Math.PI);
          }

          if (mode === "normal") {
            ctx.filter = "contrast(1.22) saturate(0.85)";
          } else if (mode === "highcontrast") {
            ctx.filter = "grayscale(1) contrast(2.2) brightness(1.06)";
          } else if (mode === "invert") {
            ctx.filter = "grayscale(1) invert(1) contrast(1.85)";
          }

          ctx.drawImage(img, 0, 0, srcW, cropH, 0, 0, w, h);
          ctx.restore();
          resolve(canvas.toDataURL("image/png"));
        } catch (e) {
          resolve(dataUrl);
        }
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  }

  async function runTesseractPass(imgData, onProgress) {
    const res = await global.Tesseract.recognize(imgData, "eng", {
      logger: (m) => {
        if (typeof onProgress === "function" && m && m.status === "recognizing text") {
          onProgress(Math.round((m.progress || 0) * 100));
        }
      }
    });
    return {
      text: (res?.data?.text || "").trim(),
      confidence: Math.round(res?.data?.confidence || 0)
    };
  }

  async function ensureTesseract() {
    if (global.Tesseract && typeof global.Tesseract.recognize === "function") return true;
    const tag = typeof document !== "undefined" && document.querySelector && document.querySelector('script[src*="tesseract"]');
    if (!tag) return false;
    for (let i = 0; i < 40; i++) {
      await new Promise((r) => setTimeout(r, 100));
      if (global.Tesseract && typeof global.Tesseract.recognize === "function") return true;
    }
    return false;
  }

  async function extractImageText(dataUrl, onProgress, options = {}) {
    const sampleKey = Object.keys(SAMPLE_SVG_TEXT).find((k) => (dataUrl || "").includes(k));
    if (sampleKey) {
      return { ok: true, ocrAvailable: true, isSample: true, text: SAMPLE_SVG_TEXT[sampleKey], confidence: 96 };
    }

    const ready = await ensureTesseract();
    if (!ready) {
      return { ok: false, ocrAvailable: false, isSample: false, text: "", confidence: 0 };
    }

    try {
      const texts = [];
      let bestConf = 0;

      // Pass 1: Normal contrast-enhanced pass
      const v1 = await preprocessVariant(dataUrl, { mode: "normal" });
      const r1 = await runTesseractPass(v1, onProgress);
      if (r1.text) texts.push(r1.text);
      bestConf = Math.max(bestConf, r1.confidence);

      // Early exit if it's clearly a non-medicine document
      if (detectNonMedicineDocument(r1.text).isNonMed) {
        return { ok: true, ocrAvailable: true, isSample: false, text: r1.text, confidence: bestConf };
      }

      const mode = options.purpose || "front";
      if (mode === "expiry") {
        let parsed = parseExpiryFromOCR(texts.join("\n"));
        if (!parsed.found || !parsed.hasExpCue) {
          // Pass 2: Top 45% crop with high contrast (isolates EXP/B.No from vertical middle text)
          const vTop = await preprocessVariant(dataUrl, { mode: "highcontrast", topCropRatio: 0.45 });
          const rTop = await runTesseractPass(vTop);
          if (rTop.text) texts.push(rTop.text);
          bestConf = Math.max(bestConf, rTop.confidence);
          parsed = parseExpiryFromOCR(texts.join("\n"));
        }
        if (!parsed.found || !parsed.hasExpCue) {
          // Pass 3: Full high-contrast + rotated 90 deg for sideways strip photos
          const vHC = await preprocessVariant(dataUrl, { mode: "highcontrast" });
          const rHC = await runTesseractPass(vHC);
          if (rHC.text) texts.push(rHC.text);

          parsed = parseExpiryFromOCR(texts.join("\n"));
          if (!parsed.found || !parsed.hasExpCue) {
            const vRot270 = await preprocessVariant(dataUrl, { mode: "normal", rotateDeg: 270 });
            const rRot270 = await runTesseractPass(vRot270);
            if (rRot270.text) texts.push(rRot270.text);
            parsed = parseExpiryFromOCR(texts.join("\n"));
            if (!parsed.found || !parsed.hasExpCue) {
              const vRot90 = await preprocessVariant(dataUrl, { mode: "normal", rotateDeg: 90 });
              const rRot90 = await runTesseractPass(vRot90);
              if (rRot90.text) texts.push(rRot90.text);
            }
          }
        }
      } else {
        // Front photo: if stylized white-on-dark logo or vertical text wasn't read clearly, run invert + highcontrast + rotate 270/90
        const targetWords = (options.hintWords || []).filter(Boolean);
        const joinedLower = texts.join(" ").toLowerCase();
        const hasHint = targetWords.length > 0 && targetWords.some((w) => joinedLower.includes(w.toLowerCase()));
        if (!hasHint || joinedLower.length < 20) {
          const vInv = await preprocessVariant(dataUrl, { mode: "invert" });
          const rInv = await runTesseractPass(vInv);
          if (rInv.text) texts.push(rInv.text);
          bestConf = Math.max(bestConf, rInv.confidence);

          const afterInv = texts.join(" ").toLowerCase();
          const hasHint2 = targetWords.length > 0 && targetWords.some((w) => afterInv.includes(w.toLowerCase()));
          if (!hasHint2) {
            const vHC = await preprocessVariant(dataUrl, { mode: "highcontrast" });
            const rHC = await runTesseractPass(vHC);
            if (rHC.text) texts.push(rHC.text);

            const vRot270 = await preprocessVariant(dataUrl, { mode: "normal", rotateDeg: 270 });
            const rRot270 = await runTesseractPass(vRot270);
            if (rRot270.text) texts.push(rRot270.text);

            const after270 = texts.join(" ").toLowerCase();
            const hasHint3 = targetWords.length > 0 && targetWords.some((w) => after270.includes(w.toLowerCase()));
            if (!hasHint3) {
              const vRot90 = await preprocessVariant(dataUrl, { mode: "normal", rotateDeg: 90 });
              const rRot90 = await runTesseractPass(vRot90);
              if (rRot90.text) texts.push(rRot90.text);
            }
          }
        }
      }

      return { ok: true, ocrAvailable: true, isSample: false, text: texts.join("\n"), confidence: bestConf };
    } catch (err) {
      return { ok: false, ocrAvailable: false, isSample: false, text: "", confidence: 0 };
    }
  }

  /* --------------------------------------------------------------------------
     Document Fraud / Certificate Detection + Fuzzy Label Matching
     -------------------------------------------------------------------------- */
  function detectNonMedicineDocument(ocrText) {
    const lower = (ocrText || "").toLowerCase();
    if (!lower) return { isNonMed: false, hit: null };

    const hit = NON_MED_DOC_KEYWORDS.find((kw) => lower.includes(kw));
    if (hit) {
      return { isNonMed: true, hit };
    }

    const pharmaHits = PHARMA_CUES.filter((c) => lower.includes(c)).length;
    if (pharmaHits === 0 && (lower.includes("valid until") || lower.includes("signature") || lower.includes("associate")) && lower.length > 40) {
      return { isNonMed: true, hit: "non-medical certificate/document" };
    }
    return { isNonMed: false, hit: null };
  }

  function levenshtein(a, b) {
    const m = a.length;
    const n = b.length;
    const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      }
    }
    return dp[m][n];
  }

  function fuzzyWordMatch(token, ocrWords) {
    if (ocrWords.some((w) => w.includes(token) || token.includes(w))) return true;
    const maxDist = token.length >= 6 ? 2 : token.length >= 4 ? 1 : 0;
    if (maxDist === 0) return false;
    return ocrWords.some((w) => Math.abs(w.length - token.length) <= maxDist && levenshtein(token, w) <= maxDist);
  }

  function checkLabelAgainstOCR(ocrText, declaredName, declaredSalt, isEssentials) {
    const lowerOCR = (ocrText || "").toLowerCase();
    const ocrWords = lowerOCR.replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length >= 3);

    const stopWords = new Set(["tablet", "tablets", "strip", "strips", "capsule", "capsules", "pack", "sealed", "clean", "new", "for", "with", "and", "the", "care", "kit"]);
    const rawTokens = `${declaredName} ${declaredSalt}`
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !stopWords.has(w));

    const expandedTokens = [...rawTokens];
    rawTokens.forEach((t) => {
      if (SALT_SYNONYMS[t]) {
        SALT_SYNONYMS[t].split(/\s+/).forEach((s) => expandedTokens.push(s));
      }
    });

    const matchedTokens = expandedTokens.filter((t) => fuzzyWordMatch(t, ocrWords));
    const pharmaHits = PHARMA_CUES.filter((c) => lowerOCR.includes(c));

    if (isEssentials) {
      // Blankets/clothes/devices might have minimal printed text on the photo
      if (lowerOCR.length > 25 && matchedTokens.length === 0 && pharmaHits.length === 0) {
        const docCheck = detectNonMedicineDocument(ocrText);
        if (docCheck.isNonMed) {
          return { ok: false, reason: `Photo appears to be a document ("${docCheck.hit}"), not the donated item.` };
        }
      }
      return {
        ok: true,
        reason: matchedTokens.length > 0
          ? `Photo text matches "${matchedTokens.slice(0, 3).join(", ")}".`
          : `Item photo clarity verified for "${declaredName.trim()}".`
      };
    }

    if (lowerOCR.length < 4) {
      return {
        ok: false,
        reason: `No readable medicine label text detected in front photo. Upload a clearer front strip/box photo showing "${declaredName.trim()}".`
      };
    }

    if (matchedTokens.length > 0) {
      return {
        ok: true,
        reason: `OCR matched label text (${matchedTokens.slice(0, 3).join(", ")}) with declared "${declaredName.trim()}".`
      };
    }

    if (pharmaHits.length >= 2) {
      return {
        ok: true,
        reason: `Detected pharmaceutical packaging (${pharmaHits.slice(0, 3).join(", ")}); front label sent for NGO final check.`
      };
    }

    return {
      ok: false,
      reason: `Front photo text does not match "${declaredName.trim()}" (${declaredSalt.trim()}) and lacks medicine label cues. Upload the real front label photo.`
    };
  }

  /* --------------------------------------------------------------------------
     Expiry Date Extraction from Image OCR (Image is Source of Truth)
     -------------------------------------------------------------------------- */
  function lastDayOfMonth(year, month) {
    return new Date(year, month, 0).getDate();
  }

  function toIsoDate(year, month, day) {
    const mm = String(month).padStart(2, "0");
    const dd = String(day).padStart(2, "0");
    return `${year}-${mm}-${dd}`;
  }

  function normalizeYear(yRaw) {
    const n = Number(yRaw);
    if (yRaw.length === 2) return 2000 + n;
    return n;
  }

  function parseExpiryFromOCR(ocrText) {
    if (!ocrText || !ocrText.trim()) return { found: false };
    // Normalize common OCR noise while keeping structure intact
    let upper = ocrText.toUpperCase().replace(/[|]/g, "I");
    // Fix common OCR digit slips inside EXP tokens like EXP.MAR.2g -> EXP.MAR.29
    upper = upper.replace(/(EXP[A-Z\.\:\-\s]*(?:JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|SEPT|OCT|NOV|DEC)[A-Z\.\-\/\s]*)(2[gG]|[zZ]9)/g, "$129");
    upper = upper.replace(/(EXP[A-Z\.\:\-\s]*(?:JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|SEPT|OCT|NOV|DEC)[A-Z\.\-\/\s]*)(2[B])/g, "$128");
    upper = upper.replace(/(EXP[A-Z\.\:\-\s]*)M4R/g, "$1MAR");
    upper = upper.replace(/(EXP[A-Z\.\:\-\s]*)0CT/g, "$1OCT");

    const candidates = [];

    function isArtworkOrSerialCode(idx) {
      const prefix = upper.slice(Math.max(0, idx - 20), idx);
      // e.g. "MK 22900410/02/2022" or "CODE 123456/02/2022"
      if (/\d{4,}[\s\/\-]+$/.test(prefix)) return true;
      if (/\b(?:MK|CODE|ART|REV|LIC)\s*[A-Z0-9\-\/\s]{0,14}$/.test(prefix) && !prefix.includes("EXP")) return true;
      return false;
    }

    function scoreContext(idx) {
      const start = Math.max(0, idx - 46);
      const ctx = upper.slice(start, idx);
      let score = 0;
      const expPos = Math.max(
        ctx.lastIndexOf("EXP"),
        ctx.lastIndexOf("EXF"),
        ctx.lastIndexOf("FXP"),
        ctx.lastIndexOf("USE BEFORE"),
        ctx.lastIndexOf("USE BY"),
        ctx.lastIndexOf("BEST BEFORE"),
        ctx.lastIndexOf("VALID UNTIL")
      );
      const mfgPos = Math.max(
        ctx.lastIndexOf("MFG"),
        ctx.lastIndexOf("MFD"),
        ctx.lastIndexOf("MANUFACTURED"),
        ctx.lastIndexOf("PKD"),
        ctx.lastIndexOf("PACKED")
      );
      if (expPos > mfgPos) score += 150;
      else if (mfgPos > expPos) score -= 120;

      // Nearby batch/MRP line reinforces real medicine expiry block
      const around = upper.slice(Math.max(0, idx - 50), Math.min(upper.length, idx + 40));
      if (around.includes("B.NO") || around.includes("BATCH") || around.includes("M.R.P") || around.includes("MRP")) {
        score += 35;
      }
      return { score, hasExpCue: expPos !== -1 };
    }

    function pushCandidate(year, month, day, exactDay, idx, raw) {
      if (year < 2020 || year > 2040 || month < 1 || month > 12) return;
      if (isArtworkOrSerialCode(idx)) return;
      const maxD = lastDayOfMonth(year, month);
      const safeDay = Math.min(Math.max(1, day), maxD);
      const { score, hasExpCue } = scoreContext(idx);
      candidates.push({
        isoDate: toIsoDate(year, month, safeDay),
        exactDay,
        score,
        hasExpCue,
        raw,
        ts: new Date(year, month - 1, safeDay).getTime()
      });
    }

    // 1. DD MMM YYYY or DD MMM YY (e.g., 15 DEC 2026, 15-DEC-26)
    const reDMYWord = /\b(\d{1,2})[\s\-\/\.]*(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|SEPT|OCT|NOV|DEC)[A-Z]*[\s\-\/\.,]*(\d{2,4})\b/g;
    let m;
    while ((m = reDMYWord.exec(upper)) !== null) {
      const day = Number(m[1]);
      const month = MONTH_MAP[m[2]];
      const year = normalizeYear(m[3]);
      if (day >= 1 && day <= 31 && month) {
        pushCandidate(year, month, day, true, m.index, m[0]);
      }
    }

    // 2. MMM DD, YYYY (e.g., DEC 15 2026)
    const reMDYWord = /\b(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|SEPT|OCT|NOV|DEC)[A-Z]*[\s\-\/\.]*(\d{1,2})[\s,]+(\d{4})\b/g;
    while ((m = reMDYWord.exec(upper)) !== null) {
      const month = MONTH_MAP[m[1]];
      const day = Number(m[2]);
      const year = normalizeYear(m[3]);
      if (day >= 1 && day <= 31 && month) {
        pushCandidate(year, month, day, true, m.index, m[0]);
      }
    }

    // 3. MMM YYYY or MMM YY (handles EXP.MAR.29, EXPMAR29, AUG 2028, DEC-26)
    const reMYWord = /(?:^|[^A-Z]|EXP[A-Z\.\:\-\s]*?)(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|SEPT|OCT|NOV|DEC)[A-Z]*[\s\-\/\.,:'’]*?(20\d{2}|\d{2})(?![0-9])/g;
    while ((m = reMYWord.exec(upper)) !== null) {
      const monthStr = m[1];
      const yearStr = m[2];
      const month = MONTH_MAP[monthStr];
      const year = normalizeYear(yearStr);
      const monthIdx = m.index + m[0].indexOf(monthStr);
      if (month) {
        pushCandidate(year, month, lastDayOfMonth(year, month), false, monthIdx, `${monthStr} ${yearStr}`);
      }
    }

    // 4. YYYY-MM-DD or YYYY/MM/DD
    const reYMD = /\b(20\d{2})[\-\/\.](0?[1-9]|1[0-2])[\-\/\.](0?[1-9]|[12]\d|3[01])\b/g;
    while ((m = reYMD.exec(upper)) !== null) {
      pushCandidate(Number(m[1]), Number(m[2]), Number(m[3]), true, m.index, m[0]);
    }

    // 5. DD/MM/YYYY or DD-MM-YYYY or DD/MM/YY
    const reDMYNum = /\b(0?[1-9]|[12]\d|3[01])[\-\/\.](0?[1-9]|1[0-2])[\-\/\.](20\d{2}|\d{2})\b/g;
    while ((m = reDMYNum.exec(upper)) !== null) {
      pushCandidate(normalizeYear(m[3]), Number(m[2]), Number(m[1]), true, m.index, m[0]);
    }

    // 6. MM/YYYY or MM/YY (skipping artwork/serial codes like 22900410/02/2022)
    const reMYNum = /\b(0?[1-9]|1[0-2])[\-\/\.](20\d{2}|\d{2})\b/g;
    while ((m = reMYNum.exec(upper)) !== null) {
      const year = normalizeYear(m[2]);
      const month = Number(m[1]);
      pushCandidate(year, month, lastDayOfMonth(year, month), false, m.index, m[0]);
    }

    if (candidates.length === 0) return { found: false };

    // Prefer highest score (EXP tag), then exactDay when in same month/year, then latest date (expiry > mfg)
    candidates.sort((a, b) => {
      if (Math.abs(b.score - a.score) >= 20) return b.score - a.score;
      const sameMonth = a.isoDate.slice(0, 7) === b.isoDate.slice(0, 7);
      if (sameMonth && b.exactDay !== a.exactDay) return (b.exactDay ? 1 : 0) - (a.exactDay ? 1 : 0);
      if (b.ts !== a.ts) return b.ts - a.ts;
      return (b.exactDay ? 1 : 0) - (a.exactDay ? 1 : 0);
    });

    const best = candidates[0];
    return {
      found: true,
      isoDate: best.isoDate,
      exactDay: best.exactDay,
      hasExpCue: best.hasExpCue,
      rawMatch: best.raw
    };
  }

  function datesConflict(ocrInfo, donorIso) {
    if (!donorIso || !ocrInfo?.found) return false;
    const d1 = new Date(ocrInfo.isoDate + "T00:00:00");
    const d2 = new Date(donorIso + "T00:00:00");
    if (isNaN(d1) || isNaN(d2)) return false;

    if (!ocrInfo.exactDay) {
      // Month-year only on box: allow any day within the same month & year
      return d1.getFullYear() !== d2.getFullYear() || d1.getMonth() !== d2.getMonth();
    }
    const diff = Math.abs(Math.round((d1 - d2) / (1000 * 60 * 60 * 24)));
    return diff > 1;
  }

  function daysRemainingFromToday(isoDate) {
    const now = new Date();
    const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const expDate = new Date(isoDate + "T00:00:00");
    if (isNaN(expDate)) return -999;
    return Math.round((expDate - todayMidnight) / (1000 * 60 * 60 * 24));
  }

  /* --------------------------------------------------------------------------
     Main Medicine Verification Pipeline
     -------------------------------------------------------------------------- */
  async function verifyDonationWithAI(payload) {
    const {
      name = "",
      salt = "",
      brand = "",
      category = "Fever & Pain Relief",
      expiry = "",
      sealConfirmed = false,
      isHighValue = false,
      isCriticalDisease = false,
      frontImg = "",
      expiryImg = "",
      frontFileName = "",
      expiryFileName = "",
      samePhotoTested = false,
      onProgress = null
    } = payload;

    const checks = [];
    let passed = true;

    // 1. Both images required & distinct
    if (!frontImg || !expiryImg) {
      checks.push({
        id: "photos",
        label: "Dual Photo Requirement (Label + Expiry)",
        ok: false,
        detail: "Both front medicine/device photo AND back expiry/batch photo are mandatory."
      });
      passed = false;
    } else if (samePhotoTested || frontImg === expiryImg) {
      checks.push({
        id: "photos",
        label: "Distinct Label & Expiry Photos",
        ok: false,
        detail: "Front label photo and back expiry/batch photo cannot be identical."
      });
      passed = false;
    } else {
      checks.push({
        id: "photos",
        label: "Dual Photo Requirement (Label + Expiry)",
        ok: true,
        detail: "Distinct front label and back expiry photos received."
      });
    }

    // 2. Clarity + Multi-Pass Real OCR
    const frontClarity = await measureImageClarity(frontImg);
    const expiryClarity = await measureImageClarity(expiryImg);
    const hintWords = `${name} ${salt} ${brand}`.split(/\s+/).filter((w) => w.length >= 3);

    if (typeof onProgress === "function") onProgress("Running multi-pass AI OCR on front label...");
    const frontOCR = frontImg && frontClarity.ok
      ? await extractImageText(frontImg, null, { purpose: "front", hintWords })
      : { ok: false, ocrAvailable: false, text: "" };

    if (typeof onProgress === "function") onProgress("Scanning printed EXP & batch on back strip...");
    const expiryOCR = expiryImg && expiryClarity.ok
      ? await extractImageText(expiryImg, null, { purpose: "expiry", hintWords })
      : { ok: false, ocrAvailable: false, text: "" };

    // Check for non-medicine documents (certificates, IDs, resumes)
    const frontDoc = detectNonMedicineDocument(frontOCR.text);
    const expiryDoc = detectNonMedicineDocument(expiryOCR.text);

    if (!frontClarity.ok) {
      checks.push({ id: "front_clarity", label: "Front Label Clarity & OCR", ok: false, detail: frontClarity.reason });
      passed = false;
    } else if (frontDoc.isNonMed) {
      checks.push({
        id: "front_clarity",
        label: "Front Label Authenticity (OCR)",
        ok: false,
        detail: `Blocked non-medicine document ("${frontDoc.hit}" detected in photo). Upload an actual medicine strip or box.`
      });
      passed = false;
    } else if (!frontOCR.ocrAvailable) {
      checks.push({
        id: "front_clarity",
        label: "Front Label Clarity & OCR",
        ok: false,
        detail: "Live AI OCR engine unavailable (check network) — cannot verify label text from photo."
      });
      passed = false;
    } else {
      checks.push({
        id: "front_clarity",
        label: "Front Label Clarity & OCR",
        ok: true,
        detail: `${frontClarity.reason} OCR active.`
      });
    }

    if (!expiryClarity.ok) {
      checks.push({ id: "expiry_clarity", label: "Expiry & Batch Legibility", ok: false, detail: expiryClarity.reason });
      passed = false;
    } else if (expiryDoc.isNonMed) {
      checks.push({
        id: "expiry_clarity",
        label: "Expiry Photo Authenticity (OCR)",
        ok: false,
        detail: `Blocked non-medicine document ("${expiryDoc.hit}" detected in back photo).`
      });
      passed = false;
    } else if (!expiryOCR.ocrAvailable) {
      checks.push({
        id: "expiry_clarity",
        label: "Expiry & Batch Legibility",
        ok: false,
        detail: "Live AI OCR engine unavailable — cannot read printed expiry from photo."
      });
      passed = false;
    } else {
      checks.push({
        id: "expiry_clarity",
        label: "Expiry & Batch Legibility",
        ok: true,
        detail: `${expiryClarity.reason} OCR scanned back strip.`
      });
    }

    // 3. Label Match + Banned Schedule-X screening
    const combinedText = `${name} ${salt} ${frontFileName} ${expiryFileName} ${frontOCR.text} ${expiryOCR.text}`.toLowerCase();
    const bannedHit = BANNED_KEYWORDS.find((kw) => combinedText.includes(kw));

    if (name.trim().length < 3 || salt.trim().length < 3) {
      checks.push({
        id: "label_match",
        label: "Label & Composition Match",
        ok: false,
        detail: "Enter medicine name and active salt so AI can cross-check the photo."
      });
      passed = false;
    } else if (bannedHit) {
      checks.push({
        id: "label_match",
        label: "Safety & Schedule Screening",
        ok: false,
        detail: `Blocked restricted or unsafe keyword ("${bannedHit}"). Narcotics, opened syrups, or expired items cannot be listed.`
      });
      passed = false;
    } else if (frontOCR.ocrAvailable && !frontDoc.isNonMed && !expiryDoc.isNonMed) {
      // Check across front + back OCR (since front foil logos are often stylized while back prints full name/salt/brand)
      const combinedOCRForMatch = `${frontOCR.text}\n${expiryOCR.text}`;
      const labelCheck = checkLabelAgainstOCR(combinedOCRForMatch, `${name} ${brand}`, salt, false);
      checks.push({
        id: "label_match",
        label: "Label & Composition Match (OCR)",
        ok: labelCheck.ok,
        detail: labelCheck.reason
      });
      if (!labelCheck.ok) passed = false;
    } else {
      checks.push({
        id: "label_match",
        label: "Label & Composition Match (OCR)",
        ok: false,
        detail: "Could not verify front label against photo."
      });
      passed = false;
    }

    // 4. Photo-First Expiry Extraction & Risk-Tiered Buffer
    const bufferPolicy = getRequiredBufferDays({
      category,
      isHighValue,
      isCriticalDisease,
      donationType: "medicine",
      hasExpiry: true
    });

    const parsedExp = expiryOCR.ocrAvailable && !expiryDoc.isNonMed ? parseExpiryFromOCR(expiryOCR.text) : { found: false };
    let effectiveExpiry = "";

    if (bufferPolicy.days === 0) {
      checks.push({
        id: "expiry_date",
        label: `Expiry Check (${bufferPolicy.tierLabel})`,
        ok: true,
        detail: "Non-expiring hardware/device."
      });
      effectiveExpiry = expiry || "N/A";
    } else if (!parsedExp.found) {
      checks.push({
        id: "expiry_date",
        label: `Photo Expiry OCR (${bufferPolicy.tierLabel})`,
        ok: false,
        detail: "AI could not read a valid printed EXP date from the back photo. Show EXP / USE BEFORE clearly (not just typing a date)."
      });
      passed = false;
    } else if (expiry && datesConflict(parsedExp, expiry)) {
      effectiveExpiry = parsedExp.isoDate;
      const photoDays = daysRemainingFromToday(parsedExp.isoDate);
      checks.push({
        id: "expiry_date",
        label: `Photo Expiry Mismatch (${bufferPolicy.tierLabel})`,
        ok: false,
        detail: `Photo prints EXP ${parsedExp.isoDate} ("${parsedExp.rawMatch}", ${photoDays}d left), which conflicts with entered ${expiry}. AI enforces the image expiry.`
      });
      passed = false;
    } else {
      effectiveExpiry = parsedExp.isoDate;
      const diffDays = daysRemainingFromToday(effectiveExpiry);
      if (diffDays <= 0) {
        checks.push({
          id: "expiry_date",
          label: `Expiry Buffer (${bufferPolicy.tierLabel})`,
          ok: false,
          detail: `Photo shows EXPIRED date (${effectiveExpiry}). MedShare blocks expired medicines.`
        });
        passed = false;
      } else if (diffDays < bufferPolicy.days) {
        checks.push({
          id: "expiry_date",
          label: `Expiry Buffer (${bufferPolicy.tierLabel})`,
          ok: false,
          detail: `Photo EXP ${effectiveExpiry} has only ${diffDays} day(s) left. ${bufferPolicy.tierLabel} requires at least ${bufferPolicy.days} days.`
        });
        passed = false;
      } else {
        const fastTrackNote = diffDays <= 14 ? " Urgent Fast-Track Pickup flagged for NGO." : "";
        checks.push({
          id: "expiry_date",
          label: `Expiry Buffer (${bufferPolicy.tierLabel})`,
          ok: true,
          detail: `Photo OCR verified EXP ${effectiveExpiry} ("${parsedExp.rawMatch}") — ${diffDays} days remaining (>= ${bufferPolicy.days}d required).${fastTrackNote}`
        });
      }
    }

    // 5. Seal / Hygiene confirmation
    if (!sealConfirmed) {
      checks.push({
        id: "seal",
        label: "Intact Seal / Hygiene Check",
        ok: false,
        detail: "Confirm blister/strip seals are unopened & intact (or equipment is sanitized & calibrated)."
      });
      passed = false;
    } else {
      checks.push({
        id: "seal",
        label: "Intact Seal / Hygiene Check",
        ok: true,
        detail: isHighValue ? "Equipment hygiene & calibration confirmed." : "Unopened blister/strip seal confirmed."
      });
    }

    const avgClarity = Math.round((frontClarity.score + expiryClarity.score) / 2);
    const confidence = passed
      ? Math.min(99, Math.max(88, Math.round(avgClarity * 0.65 + 34)))
      : Math.min(48, Math.max(15, Math.round(avgClarity * 0.38)));

    const daysLeft = effectiveExpiry && effectiveExpiry !== "N/A" ? daysRemainingFromToday(effectiveExpiry) : null;

    return {
      passed,
      confidence,
      clarityScore: avgClarity,
      labelMatch: checks.find((c) => c.id === "label_match")?.ok || false,
      expiryValid: checks.find((c) => c.id === "expiry_date")?.ok || false,
      detectedExpiry: effectiveExpiry || "Unreadable",
      ocrFrontSnippet: (frontOCR.text || "").slice(0, 140),
      ocrExpirySnippet: (expiryOCR.text || "").slice(0, 140),
      requiredBufferDays: bufferPolicy.days,
      bufferTier: bufferPolicy.tierLabel,
      sealStatus: sealConfirmed ? (isHighValue ? "Clean & Calibrated Device" : "Intact Blister Seal") : "Unverified",
      scheduleRisk: isCriticalDisease || category.toLowerCase().includes("chronic") || category.toLowerCase().includes("cardiac")
        ? `Critical/Chronic Medicine (${bufferPolicy.days}d Buffer)`
        : isHighValue
        ? "High-Value Medical Equipment"
        : `Community Medicine (${bufferPolicy.days}d Buffer)`,
      checks,
      summary: passed
        ? `AI OCR PASSED (${confidence}% confidence). Photo EXP ${effectiveExpiry}${daysLeft !== null ? ` (${daysLeft}d left)` : ""} & label verified under ${bufferPolicy.tierLabel}.`
        : `AI Pre-Verification BLOCKED (${confidence}% confidence). Resolve the flagged photo/expiry issues above.`
    };
  }

  /* --------------------------------------------------------------------------
     Option 2: Health Gear, Devices & NGO Essentials Verification
     (Blankets, Clothes, Contraceptives, BP Meter, Sugar Checker, Hygiene Kits)
     -------------------------------------------------------------------------- */
  async function verifyEssentialsWithAI(payload) {
    const {
      name = "",
      specs = "",
      category = "Medical Devices & Monitors",
      condition = "Brand New / Sealed",
      expiry = "",
      hasExpiry = false,
      hygieneConfirmed = false,
      isHighValue = false,
      frontImg = "",
      proofImg = "",
      onProgress = null
    } = payload;

    const checks = [];
    let passed = true;

    if (!frontImg || !proofImg) {
      checks.push({
        id: "photos",
        label: "Dual Photo Proof (Item + Condition/Seal)",
        ok: false,
        detail: "Upload both a clear front item photo and a condition/packaging/seal photo."
      });
      passed = false;
    } else if (frontImg === proofImg) {
      checks.push({
        id: "photos",
        label: "Distinct Item & Condition Photos",
        ok: false,
        detail: "Item overview photo and condition/seal close-up cannot be identical."
      });
      passed = false;
    } else {
      checks.push({
        id: "photos",
        label: "Dual Photo Proof (Item + Condition/Seal)",
        ok: true,
        detail: "Distinct item and condition/seal photos received."
      });
    }

    const frontClarity = await measureImageClarity(frontImg);
    const proofClarity = await measureImageClarity(proofImg);

    if (typeof onProgress === "function") onProgress("Inspecting item clarity & packaging...");
    const frontOCR = frontImg && frontClarity.ok ? await extractImageText(frontImg) : { ok: false, ocrAvailable: false, text: "" };
    const proofOCR = proofImg && proofClarity.ok ? await extractImageText(proofImg) : { ok: false, ocrAvailable: false, text: "" };

    const frontDoc = detectNonMedicineDocument(frontOCR.text);
    const proofDoc = detectNonMedicineDocument(proofOCR.text);

    if (!frontClarity.ok || frontDoc.isNonMed) {
      checks.push({
        id: "front_clarity",
        label: "Item Photo Quality & Authenticity",
        ok: false,
        detail: frontDoc.isNonMed
          ? `Blocked document ("${frontDoc.hit}") — upload a photo of the actual supply/device.`
          : frontClarity.reason
      });
      passed = false;
    } else {
      checks.push({
        id: "front_clarity",
        label: "Item Photo Quality & Authenticity",
        ok: true,
        detail: frontClarity.reason
      });
    }

    if (!proofClarity.ok || proofDoc.isNonMed) {
      checks.push({
        id: "proof_clarity",
        label: "Condition / Seal Photo Check",
        ok: false,
        detail: proofDoc.isNonMed
          ? `Blocked document ("${proofDoc.hit}") — upload the item's seal, label, or folded/clean condition.`
          : proofClarity.reason
      });
      passed = false;
    } else {
      checks.push({
        id: "proof_clarity",
        label: "Condition / Seal Photo Check",
        ok: true,
        detail: proofClarity.reason
      });
    }

    // Safety screening
    const textAll = `${name} ${specs} ${condition} ${frontOCR.text} ${proofOCR.text}`.toLowerCase();
    const bannedHit = BANNED_KEYWORDS.find((kw) => textAll.includes(kw));
    if (name.trim().length < 3 || specs.trim().length < 3) {
      checks.push({
        id: "label_match",
        label: "Item Description & Safety Screen",
        ok: false,
        detail: "Provide item title and clear specifications/size/model."
      });
      passed = false;
    } else if (bannedHit) {
      checks.push({
        id: "label_match",
        label: "Hygiene & Safety Screen",
        ok: false,
        detail: `Blocked unsafe/unhygienic item keyword ("${bannedHit}").`
      });
      passed = false;
    } else {
      const labelCheck = checkLabelAgainstOCR(frontOCR.text, name, specs, true);
      checks.push({
        id: "label_match",
        label: "Item & Safety Verification",
        ok: labelCheck.ok,
        detail: labelCheck.reason
      });
      if (!labelCheck.ok) passed = false;
    }

    // Expiry check if item is a sealed consumable (contraceptives, test strips, nutrition)
    const needsExpiry = hasExpiry || category.toLowerCase().includes("contraceptive");
    let effectiveExpiry = "N/A";
    if (needsExpiry) {
      const bufferPolicy = getRequiredBufferDays({ category, isHighValue, donationType: "essentials", hasExpiry: true });
      const parsedExp = proofOCR.ocrAvailable ? parseExpiryFromOCR(proofOCR.text) : { found: false };
      if (!parsedExp.found && !expiry) {
        checks.push({
          id: "expiry_date",
          label: `Sealed Pack Expiry (>= ${bufferPolicy.days} Days)`,
          ok: false,
          detail: "Contraceptives / sealed consumables require a readable EXP date on the pack photo."
        });
        passed = false;
      } else if (parsedExp.found && expiry && datesConflict(parsedExp, expiry)) {
        effectiveExpiry = parsedExp.isoDate;
        checks.push({
          id: "expiry_date",
          label: `Sealed Pack Expiry Mismatch`,
          ok: false,
          detail: `Photo prints EXP ${parsedExp.isoDate}, conflicting with entered ${expiry}.`
        });
        passed = false;
      } else {
        effectiveExpiry = parsedExp.found ? parsedExp.isoDate : expiry;
        const diffDays = daysRemainingFromToday(effectiveExpiry);
        if (diffDays < bufferPolicy.days) {
          checks.push({
            id: "expiry_date",
            label: `Sealed Pack Expiry (>= ${bufferPolicy.days} Days)`,
            ok: false,
            detail: diffDays <= 0
              ? `Pack is EXPIRED (${effectiveExpiry}).`
              : `Only ${diffDays} days remaining (${effectiveExpiry}); minimum ${bufferPolicy.days} days required.`
          });
          passed = false;
        } else {
          checks.push({
            id: "expiry_date",
            label: `Sealed Pack Expiry (>= ${bufferPolicy.days} Days)`,
            ok: true,
            detail: `Verified EXP ${effectiveExpiry} (${diffDays} days remaining).`
          });
        }
      }
    } else {
      checks.push({
        id: "expiry_date",
        label: "Shelf-Life / Hardware Status",
        ok: true,
        detail: "Non-expiring NGO essential / diagnostic device — condition check applied."
      });
    }

    if (!hygieneConfirmed) {
      checks.push({
        id: "seal",
        label: "Cleanliness / Seal / Working Check",
        ok: false,
        detail: "Confirm item is clean, washed/sanitized, factory-sealed (if hygiene/contraceptive), or working."
      });
      passed = false;
    } else {
      checks.push({
        id: "seal",
        label: "Cleanliness / Seal / Working Check",
        ok: true,
        detail: `${condition} verified & confirmed clean for NGO distribution.`
      });
    }

    const avgClarity = Math.round((frontClarity.score + proofClarity.score) / 2);
    const confidence = passed
      ? Math.min(98, Math.max(88, Math.round(avgClarity * 0.65 + 34)))
      : Math.min(48, Math.max(18, Math.round(avgClarity * 0.4)));

    return {
      passed,
      confidence,
      clarityScore: avgClarity,
      labelMatch: checks.find((c) => c.id === "label_match")?.ok || false,
      expiryValid: checks.find((c) => c.id === "expiry_date")?.ok || false,
      detectedExpiry: effectiveExpiry,
      sealStatus: hygieneConfirmed ? condition : "Unverified",
      scheduleRisk: isHighValue ? "High-Value Medical Device" : `NGO Care Essential (${category})`,
      checks,
      summary: passed
        ? `AI Check PASSED (${confidence}% confidence). "${name.trim()}" (${category}) verified and ready for NGO queue.`
        : `AI Check BLOCKED (${confidence}% confidence). Fix the flagged issues above.`
    };
  }

  /* --------------------------------------------------------------------------
     Smart Search (Medicines + Essentials + Devices)
     -------------------------------------------------------------------------- */
  function smartSearchMedicines(query, medicines) {
    const q = (query || "").trim().toLowerCase();
    if (!q) return { items: medicines, suggestion: null };

    const synonymKey = Object.keys(SALT_SYNONYMS).find((k) => q.includes(k));
    const expanded = synonymKey ? SALT_SYNONYMS[synonymKey] : null;

    const items = medicines.filter((m) => {
      const hay = `${m.name} ${m.salt} ${m.brand} ${m.category} ${m.area} ${m.donorType} ${m.conditionNotes || ""}`.toLowerCase();
      return hay.includes(q) || (expanded && hay.includes(expanded));
    });

    const suggestion = expanded && !q.includes(expanded)
      ? `AI Smart Match: "${query}" maps to "${expanded.toUpperCase()}". Showing ${items.length} local match(es) near KIET Ghaziabad.`
      : null;

    return { items, suggestion };
  }

  /* --------------------------------------------------------------------------
     Full-Site Conversational AI Assistant (Built-in Rich NLP + Optional Gemini API)
     -------------------------------------------------------------------------- */
  function getChatApiKey() {
    try { return localStorage.getItem(API_KEY_STORAGE) || ""; } catch (e) { return ""; }
  }

  function setChatApiKey(key) {
    try {
      if (key && key.trim()) localStorage.setItem(API_KEY_STORAGE, key.trim());
      else localStorage.removeItem(API_KEY_STORAGE);
    } catch (e) {}
  }

  function buildSiteContextSummary() {
    const state = global.MedShareData.loadState();
    const live = state.medicines.filter((m) => m.status === "approved");
    const pendingCount = state.medicines.filter((m) => m.status === "pending_ngo").length;
    const totalFunds = state.funds.reduce((s, f) => s + Number(f.amount || 0), 0);
    const user = state.currentUser;

    return {
      user: user ? `${user.name} (${user.role})` : "Guest",
      liveItems: live.map((m) => ({
        id: m.id,
        name: m.name,
        category: m.category,
        type: m.donationType || "medicine",
        area: m.area,
        expiry: m.expiry,
        pricing: m.pricingMode === "free" ? "Free" : `₹${m.priceAmount}`
      })),
      pendingNgoCount: pendingCount,
      totalFundsRaisedINR: totalFunds,
      ngos: state.users ? global.MedShareData.NGOS.map((n) => `${n.name} (${n.area})`) : [],
      hubs: global.MedShareData.HUBS.map((h) => `${h.name} - ${h.area} (${h.hours})`),
      reviewCount: state.reviews.length
    };
  }

  function generateChatReply(userMessage) {
    const raw = (userMessage || "").trim();
    const msg = raw.toLowerCase();
    const state = global.MedShareData.loadState();
    const live = state.medicines.filter((m) => m.status === "approved");
    const totalFunds = state.funds.reduce((s, f) => s + Number(f.amount || 0), 0);
    const user = state.currentUser;

    // 1. Greetings / Identity / Capabilities
    if (/^(hi|hello|hey|namaste|hii+|good morning|good evening|yo)\b/.test(msg)) {
      chatState.lastTopic = "greeting";
      return `Namaste${user ? ` <strong>${user.name.split(" ")[0]}</strong>` : ""}! I'm <strong>MediBot AI</strong> for MedShare KIET Ghaziabad.<br>You can ask me anything about:<br>• Searching live medicines, BP/sugar monitors, blankets &amp; kits<br>• Donating money to NGOs (₹${totalFunds.toLocaleString("en-IN")} raised so far)<br>• AI photo OCR &amp; expiry rules (7–15d general, 45d critical)<br>• KIET drop-off hubs, Pehchaan pickups &amp; time-slots.`;
    }

    if (/^(thanks|thank you|thx|ok|okay|cool|great|awesome)\b/.test(msg)) {
      return `Happy to help! Let me know if you want to search live inventory, donate medicines/essentials, or check KIET &amp; Pehchaan hubs.`;
    }

    if (msg.includes("what can you do") || msg === "help" || msg.includes("how to use")) {
      return `<strong>Here is everything I can help you with on MedShare:</strong><br>• <strong>Live Search:</strong> Ask <em>"Do you have Dolo, sugar checker, or blankets?"</em><br>• <strong>Donate Money to NGOs:</strong> Guide to <a href="partners.html#support-fund" style="color:#0284c7;font-weight:700;text-decoration:underline;">Voluntary NGO Support Fund</a><br>• <strong>Donate Medicines or Care Supplies:</strong> Explain our 2-tab <a href="donate.html" style="color:#0284c7;font-weight:700;text-decoration:underline;">Donate Page</a> (Medicines vs Blankets, Contraceptives &amp; Devices)<br>• <strong>AI Verification &amp; Expiry Rules:</strong> OCR label check, certificate blocking, and 7–15d / 45d buffers<br>• <strong>Portals &amp; Time-Slots:</strong> Demo logins, NGO queue &amp; zero-waste delivery booking.`;
    }

    // 2. Follow-up context handling ("how much", "where is it", "how to book")
    if (chatState.lastItems.length > 0 && (msg.includes("how much") || msg.includes("price") || msg.includes("cost") || msg.includes("where") || msg.includes("book") || msg.includes("claim"))) {
      const top = chatState.lastItems[0];
      return `For <strong>${top.name}</strong>:<br>• <strong>Price:</strong> ${top.pricingMode === "free" ? "100% Free Donation" : `₹${top.priceAmount} Fair Recovery (waived for BPL via NGO)`}<br>• <strong>Location:</strong> ${top.area}<br>• <strong>Book Time-Slot:</strong> Open <a href="detail.html?id=${top.id}" style="color:#0284c7;font-weight:700;text-decoration:underline;">its detail page</a> to lock your pickup or delivery window.`;
    }

    // 3. Voluntary Financial Donation to NGOs (CHECK BEFORE equipment pricing!)
    const wantsMoneyDonation =
      (msg.includes("money") || msg.includes("fund") || msg.includes("cash") || msg.includes("upi") || msg.includes("rupee") || msg.includes("pay") || msg.includes("financial") || msg.includes("contribute")) &&
      (msg.includes("ngo") || msg.includes("donate") || msg.includes("support") || msg.includes("give") || msg.includes("help") || msg.includes("can i") || msg.includes("how"));

    if (wantsMoneyDonation) {
      chatState.lastTopic = "money_ngo";
      return `<strong>Yes! You can voluntarily donate money to support our NGOs.</strong><br>So far, the community has raised <strong>₹${totalFunds.toLocaleString("en-IN")}</strong>.<br>• <strong>Causes:</strong> Pehchaan Community Medicine Kits, NGO Pickup Fuel, HelpAge Senior Mobile Unit &amp; BPL Machine Subsidies.<br>• Go to <a href="partners.html#support-fund" style="color:#0284c7;font-weight:700;text-decoration:underline;">NGOs &amp; Support Fund</a> to pick ₹100 / ₹250 / ₹500 / custom amount and get an instant transparent ledger entry.`;
    }

    // 4. Donating Non-Medicine Supplies & Devices (Blankets, Clothes, Contraceptives, BP Meter, Sugar Checker)
    const nonMedKeywords = ["blanket", "blankets", "cloth", "clothes", "clothing", "sweater", "jacket", "contraceptive", "condom", "sanitary", "pad", "pads", "hygiene", "sugar checker", "glucometer", "bp meter", "bp machine", "thermometer", "oximeter", "wheelchair", "other than medicine", "other things", "essentials"];
    const mentionsNonMed = nonMedKeywords.some((k) => msg.includes(k));
    const wantsToDonate = msg.includes("donate") || msg.includes("give") || msg.includes("upload") || msg.includes("list") || msg.includes("submit");

    if (mentionsNonMed && (wantsToDonate || msg.includes("can i") || msg.includes("where") || msg.includes("how"))) {
      chatState.lastTopic = "donate_essentials";
      return `<strong>Yes! You can donate non-medicine items &amp; medical gear for NGOs.</strong><br>On the <a href="donate.html#essentials" style="color:#0284c7;font-weight:700;text-decoration:underline;">Donate Page</a>, choose <strong>Option 2: Care Supplies, Devices &amp; NGO Essentials</strong>:<br>• <strong>Medical Devices:</strong> BP meters, sugar checkers (glucometers), nebulizers, oximeters, wheelchairs (Free or Fair Cost Recovery)<br>• <strong>Contraceptives &amp; Hygiene:</strong> Factory-sealed packs &amp; sanitary pads<br>• <strong>Blankets &amp; Warm Clothes:</strong> Clean, washed blankets &amp; winter wear for Pehchaan/HelpAge shelters.`;
    }

    // 5. Expiry Buffer & AI OCR Verification Rules
    if (msg.includes("expir") || msg.includes("buffer") || msg.includes("days") || msg.includes("ocr") || msg.includes("certificate") || msg.includes("verify") || msg.includes("verification") || msg.includes("blur") || msg.includes("schedule") && msg.includes("x")) {
      chatState.lastTopic = "ai_rules";
      return `<strong>AI OCR &amp; Risk-Tiered Expiry Rules:</strong><br>1. <strong>Photo-First OCR:</strong> AI reads the printed EXP date directly from your back strip photo (ignoring mismatched typed dates) and blocks non-medicine documents like certificates or IDs.<br>2. <strong>Expiry Buffers:</strong><br>&nbsp;&nbsp;• <strong>7 Days+:</strong> Acute / Fast-moving relief (Fever, Pain, Acidity)<br>&nbsp;&nbsp;• <strong>15 Days+:</strong> Standard medicines &amp; sealed contraceptives<br>&nbsp;&nbsp;• <strong>30–45 Days+:</strong> Critical/Chronic disease meds (Diabetes, Cardiac) &amp; high-value kits.`;
    }

    // 6. High-value medical device pricing policy
    if ((msg.includes("charge") || msg.includes("price") || msg.includes("cost") || msg.includes("subsidized") || msg.includes("fee")) && (msg.includes("machine") || msg.includes("device") || msg.includes("equipment") || msg.includes("bp") || msg.includes("nebulizer") || msg.includes("glucometer"))) {
      chatState.lastTopic = "device_pricing";
      return `<strong>High-Value Equipment Policy:</strong><br>Regular medicines, blankets &amp; hygiene kits are <strong>100% Free</strong>. For high-cost devices (BP monitors, sugar checkers, nebulizers, wheelchairs), donors can choose <strong>Free</strong> or a <strong>Fair Subsidized Cost Recovery</strong> (always waived for NGO-verified BPL families).`;
    }

    // 7. Live Inventory Search (Medicines + Essentials + Devices)
    const stopWords = new Set(["have", "you", "need", "find", "any", "the", "for", "near", "kiet", "meds", "medicine", "medicines", "available", "give", "want", "please", "show", "what", "list", "all", "is", "are", "there", "can", "get", "looking"]);
    const queryTokens = msg
      .replace(/[?.,!]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 2 && !stopWords.has(w));

    let matchedMeds = [];
    if (msg.includes("list all") || msg.includes("what is available") || msg.includes("show all") || msg.includes("inventory")) {
      matchedMeds = live;
    } else {
      // Check multi-word synonyms first
      const multiMatchKey = Object.keys(SALT_SYNONYMS).find((k) => msg.includes(k));
      const multiExpanded = multiMatchKey ? SALT_SYNONYMS[multiMatchKey] : null;

      matchedMeds = live.filter((m) => {
        const hay = `${m.name} ${m.salt} ${m.brand} ${m.category} ${m.area}`.toLowerCase();
        if (multiExpanded && hay.includes(multiExpanded)) return true;
        return queryTokens.some((tok) => {
          const syn = SALT_SYNONYMS[tok];
          return hay.includes(tok) || (syn && hay.includes(syn));
        });
      });
    }

    if (matchedMeds.length > 0 && !wantsToDonate) {
      chatState.lastItems = matchedMeds;
      chatState.lastTopic = "inventory";
      const top = matchedMeds.slice(0, 4).map(
        (m) => `• <a href="detail.html?id=${m.id}" style="color:#0284c7;font-weight:700;text-decoration:underline;">${m.name}</a> (${m.area} — ${m.pricingMode === "free" ? "Free" : "₹" + m.priceAmount})`
      ).join("<br>");
      return `I found <strong>${matchedMeds.length}</strong> AI-verified live item(s) near KIET Ghaziabad:<br>${top}<br><span style="font-size:0.78rem;color:#4b5563;">Click any item to view details or book a free collection time-slot.</span>`;
    }

    // 8. Help Center, Bug Reports, Fraud & Escalations (check before general delivery/NGO matches)
    if (msg.includes("bug") || msg.includes("fraud") || msg.includes("complaint") || msg.includes("not delivered") || msg.includes("not working") || msg.includes("report") || msg.includes("escalate") || msg.includes("problem") || msg.includes("issue") || msg.includes("not listening")) {
      return `<strong>Help &amp; Direct Admin Escalation Desk:</strong><br>If a medicine wasn't delivered, you spotted fraud, an NGO isn't responding, or you found a website bug, file a report on the <a href="help.html" style="color:#0284c7;font-weight:700;text-decoration:underline;">Help &amp; Report Page</a>. Every ticket is tracked directly by <strong>Divyank &amp; MedShare Team (Admin)</strong>.`;
    }

    // 9. How to Donate Medicines
    if (wantsToDonate) {
      chatState.lastTopic = "donate";
      return `<strong>How to Donate on MedShare:</strong><br>Open <a href="donate.html" style="color:#0284c7;font-weight:700;text-decoration:underline;">Donate Page</a> and pick:<br>• <strong>Option 1 (Medicines):</strong> Upload Front Label + Back EXP photo (AI OCR reads the expiry &amp; checks 7–15d / 45d buffer).<br>• <strong>Option 2 (Care Supplies &amp; Devices):</strong> Donate BP meters, sugar checkers, blankets, clothes, or sealed contraceptives.<br>Then pick <strong>KIET MedBox drop-off</strong> or <strong>NGO Runner pickup</strong>.`;
    }

    // 10. Time-Slots, Pickup & Delivery
    if (msg.includes("slot") || msg.includes("time") || msg.includes("deliver") || msg.includes("pickup") || msg.includes("book") || msg.includes("runner")) {
      chatState.lastTopic = "slots";
      return `<strong>Zero-Waste Time-Slot Scheduling:</strong><br>Receivers pick an exact time-slot (e.g. 5:00–6:30 PM) on any item's detail page so NGO runners never waste trips. Donors can drop off at <strong>KIET Main Gate MedBox</strong> or schedule an NGO pickup on <a href="donate.html" style="color:#0284c7;font-weight:700;text-decoration:underline;">Donate</a>.`;
    }

    // 11. NGOs, Hubs, Locations, Map
    if (msg.includes("ngo") || msg.includes("pehchaan") || msg.includes("helpage") || msg.includes("mantra") || msg.includes("eyemantra") || msg.includes("drop") || msg.includes("map") || msg.includes("hub") || msg.includes("where") || msg.includes("kiet") || msg.includes("ghaziabad")) {
      chatState.lastTopic = "hubs";
      return `<strong>Partner NGOs &amp; KIET Ghaziabad Hubs:</strong><br>• <strong>KIET Main Gate MedBox</strong> (0.1 km • 8 AM–8 PM)<br>• <strong>Pehchaan Ghaziabad Hub</strong>, Raj Nagar Ext (5.8 km)<br>• <strong>Sanjeevani Pharmacy</strong>, Vasundhara Sec-11<br>• <strong>HelpAge India</strong>, Vaishali Sec-4<br>• <strong>EyeMantra Desk</strong>, Meerut Rd / Duhai<br>View pins on the <a href="browse.html#map-section" style="color:#0284c7;font-weight:700;text-decoration:underline;">Hub Map</a> or visit <a href="partners.html" style="color:#0284c7;font-weight:700;text-decoration:underline;">NGO Partners</a>.`;
    }

    // 12. Login, Demo Accounts, Portals, Reviews
    if (msg.includes("login") || msg.includes("demo") || msg.includes("account") || msg.includes("password") || msg.includes("portal") || msg.includes("dashboard") || msg.includes("admin") || msg.includes("volunteer")) {
      chatState.lastTopic = "login";
      return `Sign in or create an account on <a href="login.html" style="color:#0284c7;font-weight:700;text-decoration:underline;">Login / Register</a>:<br>• Donor: <code>donor@kiet.edu</code> / <code>donor123</code><br>• Receiver: <code>receiver@kiet.edu</code> / <code>receiver123</code><br>• NGOs: <code>pehchaan@ngo.org</code>, <code>mantra@ngo.org</code>, <code>eyemantra@ngo.org</code>, <code>helpage@ngo.org</code> (pass: <code>ngo123</code>)<br>• Admin (Divyank): <code>admin@medshare.in</code> / <code>admin123</code><br>Also check <a href="partners.html#volunteer-calls" style="color:#0284c7;font-weight:700;text-decoration:underline;">NGO Volunteer Calls</a>!`;
    }

    if (msg.includes("review") || msg.includes("rating") || msg.includes("feedback")) {
      return `We currently have <strong>${state.reviews.length}</strong> verified community reviews! Read or leave feedback on <a href="partners.html#reviews" style="color:#0284c7;font-weight:700;text-decoration:underline;">Community Reviews</a>.`;
    }

    // 12. Smart Fallback with Live Summary (never gives an unrelated canned rule!)
    const livePreview = live.slice(0, 3).map((m) => `<a href="detail.html?id=${m.id}" style="color:#0284c7;text-decoration:underline;">${m.name}</a>`).join(", ");
    return `I understood your question: <em>"${raw.replace(/</g, "&lt;")}"</em>, though I didn't find an exact inventory item matching that phrase.<br><br>Currently live near KIET (${live.length} items): ${livePreview}.<br>You can ask me about:<br>• <strong>Donating money</strong> to Pehchaan/NGOs<br>• <strong>Donating blankets, clothes, contraceptives, BP/sugar meters</strong><br>• <strong>AI OCR &amp; expiry rules</strong> (7–15d / 45d)<br>• Or click <strong>⚙ AI Key</strong> above to connect a Gemini API key for open-ended chat.`;
  }

  async function askChatAssistant(userMessage) {
    const apiKey = getChatApiKey();
    chatState.history.push({ role: "user", text: userMessage });
    if (chatState.history.length > 10) chatState.history = chatState.history.slice(-10);

    if (!apiKey) {
      return generateChatReply(userMessage);
    }

    try {
      const ctx = buildSiteContextSummary();
      const systemPrompt = [
        "You are MediBot AI, the official helpful assistant inside the MedShare KIET Ghaziabad website.",
        "Answer concisely using clean basic HTML tags (<strong>, <br>, <a href='...'>) so links are clickable.",
        "Available internal pages: index.html, browse.html, browse.html#map-section, donate.html, donate.html#essentials, detail.html?id=..., partners.html, partners.html#support-fund, partners.html#volunteer-calls, partners.html#reviews, help.html, login.html, dashboard.html, about.html.",
        "Policies: Voluntary money donations go to partners.html#support-fund. Non-medicine essentials (blankets, clothes, contraceptives, BP meters, sugar checkers) go to donate.html#essentials. Medicine AI uses OCR on the photo to verify label & expiry (7 days acute, 15 days standard, 45 days critical/chronic, 30 days high-value kits).",
        `Live site snapshot JSON: ${JSON.stringify(ctx)}`
      ].join("\n");

      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: chatState.history.map((h) => ({
              role: h.role === "user" ? "user" : "model",
              parts: [{ text: h.text }]
            }))
          })
        }
      );

      if (!resp.ok) {
        return generateChatReply(userMessage);
      }
      const data = await resp.json();
      const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!reply) return generateChatReply(userMessage);
      chatState.history.push({ role: "model", text: reply });
      return reply.replace(/\n/g, "<br>");
    } catch (err) {
      return generateChatReply(userMessage);
    }
  }

  global.MedShareAI = {
    verifyDonationWithAI,
    verifyEssentialsWithAI,
    smartSearchMedicines,
    generateChatReply,
    askChatAssistant,
    getRequiredBufferDays,
    parseExpiryFromOCR,
    detectNonMedicineDocument,
    getChatApiKey,
    setChatApiKey
  };
})(window);
