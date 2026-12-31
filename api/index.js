const { createApp } = require("../server/server");
const { connectDB } = require("../server/config/db");
const { ensureSeeded } = require("../server/utils/seedData");

const app = createApp();
let seedPromise = null;

function restoreApiUrl(req) {
  try {
    const parsed = new URL(req.url, "http://localhost");
    const medpath = parsed.searchParams.get("__medpath");
    if (medpath !== null) {
      parsed.searchParams.delete("__medpath");
      const qs = parsed.searchParams.toString();
      req.url = `/api/${medpath}${qs ? `?${qs}` : ""}`;
    }
  } catch (e) {}
}

module.exports = async (req, res) => {
  restoreApiUrl(req);
  try {
    await connectDB();
    if (!seedPromise) {
      seedPromise = ensureSeeded(false).catch((err) => {
        seedPromise = null;
        throw err;
      });
    }
    await seedPromise;
    return app(req, res);
  } catch (err) {
    console.error("[MedShare Vercel API Error]", err);
    return res.status(500).json({
      ok: false,
      dbConnected: false,
      error: err.message || "Server initialization error"
    });
  }
};
