const mongoose = require("mongoose");

let cached = global.__medshareDb;
if (!cached) {
  cached = global.__medshareDb = { conn: null, promise: null };
}

async function connectDB() {
  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  const uri = process.env.MONGO_URI;
  if (!uri || uri.includes("<username>") || uri.includes("<password>")) {
    throw new Error(
      "MONGO_URI is missing or still has placeholders. Set a valid MongoDB Atlas connection string in server/.env or Vercel Environment Variables"
    );
  }

  if (!cached.promise) {
    mongoose.set("strictQuery", true);
    cached.promise = mongoose
      .connect(uri, { serverSelectionTimeoutMS: 10000 })
      .then((m) => {
        console.log(`[MedShare DB] Connected to MongoDB: ${m.connection.name}`);
        return m.connection;
      })
      .catch((err) => {
        cached.promise = null;
        throw err;
      });
  }

  cached.conn = await cached.promise;
  return cached.conn;
}

module.exports = { connectDB };
