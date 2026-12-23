import multer from "multer";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Use /tmp on Vercel (serverless filesystem is read-only outside /tmp),
// and keep backend/documents/ for local development.
export const DOCUMENTS_DIR = process.env.VERCEL
  ? "/tmp/pdf_assistant_documents"
  : path.resolve(__dirname, "../documents");

// Make sure the upload folder exists before Multer tries to save a file
if (!fs.existsSync(DOCUMENTS_DIR)) {
  fs.mkdirSync(DOCUMENTS_DIR, { recursive: true });
}

// Tell Multer WHERE to store uploaded files and WHAT to name them on disk
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, DOCUMENTS_DIR);
  },
  filename: (req, file, cb) => {
    // Generate a unique ID to avoid filename collisions when two PDFs share a name
    const uniqueId = crypto.randomUUID();
    const safeExtension = path.extname(file.originalname).toLowerCase() || ".pdf";
    cb(null, `${uniqueId}${safeExtension}`);
  },
});

// Security & validation: allow PDF files only
function fileFilter(req, file, cb) {
  const isPdfMime = file.mimetype === "application/pdf";
  const isPdfExtension = path.extname(file.originalname).toLowerCase() === ".pdf";

  if (isPdfMime || isPdfExtension) {
    cb(null, true);
  } else {
    const error = new Error("Only PDF files are allowed.");
    error.status = 400;
    cb(error, false);
  }
}

// Export configured Multer middleware (max 20 MB per PDF)
export const uploadPdf = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 20 * 1024 * 1024, // 20 MB
  },
});
