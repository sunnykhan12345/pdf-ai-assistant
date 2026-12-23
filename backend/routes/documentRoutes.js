import express from "express";
import { uploadPdf } from "../middleware/uploadMiddleware.js";
import {
  uploadDocument,
  getDocuments,
  deleteDocument,
} from "../controllers/documentController.js";

const router = express.Router();

// POST /api/documents/upload — Upload a single PDF under form-data field "file"
router.post("/upload", uploadPdf.single("file"), uploadDocument);

// GET /api/documents — List all uploaded PDFs
router.get("/", getDocuments);

// DELETE /api/documents/:id — Delete a PDF file and all its ChromaDB vectors
router.delete("/:id", deleteDocument);

export default router;
