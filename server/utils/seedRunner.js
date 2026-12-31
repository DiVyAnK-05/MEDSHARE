require("dotenv").config({ path: require("path").join(__dirname, "../.env") });
const { connectDB } = require("../config/db");
const { ensureSeeded } = require("./seedData");

(async () => {
  try {
    await connectDB();
    await ensureSeeded(process.argv.includes("--force"));
    process.exit(0);
  } catch (err) {
    console.error("[MedShare Seed Error]", err.message);
    process.exit(1);
  }
})();
