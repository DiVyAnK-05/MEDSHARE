const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env") });
require("dotenv").config({ path: path.join(__dirname, "../.env") });

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const cookieParser = require("cookie-parser");

const { connectDB } = require("./config/db");
const { ensureSeeded } = require("./utils/seedData");
const { attachUser } = require("./middleware/auth");
const { notFound, errorHandler } = require("./middleware/errorHandler");

const authRoutes = require("./routes/authRoutes");
const medicineRoutes = require("./routes/medicineRoutes");
const requestRoutes = require("./routes/requestRoutes");
const ngoRoutes = require("./routes/ngoRoutes");
const communityRoutes = require("./routes/communityRoutes");
const adminRoutes = require("./routes/adminRoutes");
const notificationRoutes = require("./routes/notificationRoutes");

function createApp() {
  const app = express();
  app.set("trust proxy", 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false
    })
  );

  const allowedOrigins = (process.env.CLIENT_ORIGIN || "http://localhost:5000")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  if (process.env.VERCEL_URL) {
    allowedOrigins.push(`https://${process.env.VERCEL_URL}`);
  }

  app.use(
    cors({
      origin(origin, cb) {
        if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
        if (process.env.VERCEL && origin.endsWith(".vercel.app")) return cb(null, true);
        return cb(null, false);
      },
      credentials: true
    })
  );

  app.use(express.json({ limit: "10mb" }));
  app.use(express.urlencoded({ extended: true, limit: "10mb" }));
  app.use(cookieParser());
  app.use(attachUser);

  app.get("/api/health", (req, res) => {
    res.json({
      ok: true,
      service: "medshare-server",
      dbConnected: true,
      time: new Date().toISOString()
    });
  });

  app.use("/api/auth", authRoutes);
  app.use("/api/medicines", medicineRoutes);
  app.use("/api/requests", requestRoutes);
  app.use("/api/ngos", ngoRoutes);
  app.use("/api/admin", adminRoutes);
  app.use("/api/notifications", notificationRoutes);
  app.use("/api", communityRoutes);

  const clientDir = path.join(__dirname, "../client");
  app.use(express.static(clientDir));

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

async function startServer() {
  const port = Number(process.env.PORT || 5000);
  await connectDB();
  await ensureSeeded(false);

  const app = createApp();
  app.listen(port, () => {
    console.log(`[MedShare Server] Full-stack app running at http://localhost:${port}`);
  });
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error("[MedShare Startup Failed]", err.message);
    process.exit(1);
  });
}

module.exports = { createApp, startServer };
