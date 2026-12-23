import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import documentRoutes from "./routes/documentRoutes.js";
import chatRoutes from "./routes/chatRoutes.js";

// Resolve the path to the root .env file (one folder above /backend)
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, "../.env") });

const app = express();
const PORT = process.env.PORT || 5000;
const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:3000";

// Allow single or comma-separated frontend origins (e.g. localhost + Vercel URL)
const allowedOrigins = FRONTEND_URL.split(",")
  .map((url) => url.trim().replace(/\/$/, ""))
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow server-to-server / curl requests with no Origin header
      if (!origin) return callback(null, true);
      const normalized = origin.replace(/\/$/, "");
      if (allowedOrigins.includes("*") || allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }
      return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
  })
);

// Parse incoming JSON request bodies (for example, chat messages)
app.use(express.json());

// Friendly root route (useful when opening the deployed Vercel backend URL)
app.get("/", (req, res) => {
  res.json({
    name: "PDF AI Assistant API",
    status: "ok",
    health: "/api/health",
    vectorStore:
      process.env.VECTOR_STORE === "memory" ||
      (process.env.VERCEL && !process.env.CHROMA_URL)
        ? "in-memory-cosine (serverless)"
        : "chromadb",
  });
});

// Simple health-check route to verify the server is running
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    message: "PDF AI Assistant backend is running",
    timestamp: new Date().toISOString(),
  });
});

// Document upload, list, and delete API routes
app.use("/api/documents", documentRoutes);

// RAG chat question-answering API route
app.use("/api/chat", chatRoutes);

// Global error-handling middleware (catches unexpected errors cleanly)
app.use((err, req, res, next) => {
  console.error("Unhandled Server Error:", err);
  res.status(err.status || 500).json({
    error: err.message || "Internal server error",
  });
});

// Only start listening locally; Vercel invokes the exported Express app directly
if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
    console.log(`Health check: http://localhost:${PORT}/api/health`);
  });
}

export default app;
