import express from "express";
import { chat } from "../controllers/chatController.js";

const router = express.Router();

// POST /api/chat — Ask a question about uploaded PDF documents
router.post("/", chat);

export default router;
