import mongoose from "mongoose";

// Defaults to a local MongoDB instance so it works out-of-the-box with
// MongoDB Compass (connect Compass to the same mongodb://127.0.0.1:27017
// URI and you'll see the "lifeauto-os" database and its collections).
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/lifeauto-os";

let connected = false;

export async function connectDB(): Promise<void> {
  if (connected) return;

  mongoose.set("strictQuery", true);

  try {
    await mongoose.connect(MONGODB_URI);
    connected = true;
    console.log(`[MongoDB] Connected -> ${MONGODB_URI}`);
  } catch (err) {
    console.error("[MongoDB] Connection failed:", err);
    console.error(
      "[MongoDB] Make sure MongoDB is running locally (e.g. `mongod` or the MongoDB Compass/Community server), " +
        "or set MONGODB_URI in your .env file to point at a reachable instance (e.g. MongoDB Atlas)."
    );
    throw err;
  }
}

mongoose.connection.on("disconnected", () => {
  connected = false;
  console.warn("[MongoDB] Disconnected");
});
