import "dotenv/config";
import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import apiRouter from "./src/server/routes.js";
import { connectDB } from "./src/server/db.js";

async function startServer() {
  const app = express();
  const PORT = 3000;

  console.log("[DEBUG] GEMINI_API_KEY prefix:", process.env.GEMINI_API_KEY ? `${process.env.GEMINI_API_KEY.substring(0, 7)}...` : "NOT FOUND");

  // Connect to MongoDB (defaults to a local instance - see .env.example).
  // Point MongoDB Compass at the same URI to browse the "lifeauto-os"
  // database and its tasks/notes/expenses/rules collections.
  await connectDB();

  // Middleware for body parsing
  app.use(express.json({ limit: "10mb" }));
  app.use(express.urlencoded({ extended: true, limit: "10mb" }));

  // Register API router
  app.use("/api", apiRouter);

  // Serve static folder or mount Vite middleware
  if (process.env.NODE_ENV !== "production") {
    console.log("Starting server in DEVELOPMENT mode with Vite Middleware...");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    console.log("Starting server in PRODUCTION mode...");
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
