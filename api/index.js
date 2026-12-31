const { createApp } = require("../server/server");
const { connectDB } = require("../server/config/db");
const { ensureSeeded } = require("../server/utils/seedData");

const app = createApp();
let seedPromise = null;

module.exports = async (req, res) => {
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
    return res.status(500).json({ ok: false, error: err.message || "Server initialization error" });
  }
};
