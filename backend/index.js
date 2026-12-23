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

// Allow requests from our Next.js frontend
app.use(
  cors({
    origin: FRONTEND_URL,
  })
);

// Parse incoming JSON request bodies (for example, chat messages)
app.use(express.json());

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

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/api/health`);
});
