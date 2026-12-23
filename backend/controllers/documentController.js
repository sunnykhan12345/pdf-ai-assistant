import fs from "fs";
import path from "path";
import crypto from "crypto";
import { DOCUMENTS_DIR } from "../middleware/uploadMiddleware.js";
import { extractPdfDocuments } from "../services/pdfService.js";
import { splitDocumentsIntoChunks } from "../services/chunkService.js";
import {
  addChunksToVectorStore,
  deleteDocumentVectors,
} from "../services/vectorService.js";

// Simple JSON file acting as our lightweight document catalog (list of uploaded PDFs)
const METADATA_FILE = path.join(DOCUMENTS_DIR, "metadata.json");

/**
 * Reads the list of uploaded documents from backend/documents/metadata.json.
 * Returns [] if the file does not exist yet.
 */
function readMetadata() {
  if (!fs.existsSync(METADATA_FILE)) {
    return [];
  }
  const raw = fs.readFileSync(METADATA_FILE, "utf-8");
  return raw ? JSON.parse(raw) : [];
}

/**
 * Saves the updated document list back to backend/documents/metadata.json.
 */
function writeMetadata(documents) {
  fs.writeFileSync(METADATA_FILE, JSON.stringify(documents, null, 2), "utf-8");
}

/**
 * Helper to delete a file from disk safely without crashing if it is missing.
 */
function removeFileIfExists(filePath) {
  if (filePath && fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
}

/**
 * POST /api/documents/upload
 * Runs the complete RAG Document Ingestion Pipeline step by step:
 *   PDF Upload -> Extract Pages -> Split Chunks -> Embed & Store in ChromaDB -> Save Metadata
 */
export async function uploadDocument(req, res, next) {
  const uploadedFile = req.file;

  if (!uploadedFile) {
    return res.status(400).json({ error: "Please attach a PDF file under the 'file' field." });
  }

  const documentId = crypto.randomUUID();
  const fileName = uploadedFile.originalname;
  const filePath = uploadedFile.path;

  try {
    console.log(`\n[Ingestion] Starting for "${fileName}" (id: ${documentId})`);

    // Step 1: Extract clean text page by page using LangChain PDFLoader
    const pageDocuments = await extractPdfDocuments(filePath, {
      documentId,
      fileName,
    });
    console.log(`[Ingestion] Step 1 done: Extracted ${pageDocuments.length} page(s)`);

    // Step 2: Split pages into smaller overlapping chunks
    const chunks = await splitDocumentsIntoChunks(pageDocuments, {
      chunkSize: 1000,
      chunkOverlap: 200,
    });
    console.log(`[Ingestion] Step 2 done: Created ${chunks.length} chunk(s)`);

    // Step 3: Generate Gemini embeddings & store vectors in ChromaDB
    await addChunksToVectorStore(chunks);
    console.log(`[Ingestion] Step 3 done: Saved ${chunks.length} vector(s) to ChromaDB`);

    // Step 4: Save document record in metadata.json so GET /api/documents can list it
    const documentRecord = {
      id: documentId,
      fileName,
      storedFileName: uploadedFile.filename,
      fileSize: uploadedFile.size,
      totalPages: pageDocuments[0].metadata.totalPages,
      chunkCount: chunks.length,
      uploadedAt: new Date().toISOString(),
    };

    const existingDocs = readMetadata();
    existingDocs.unshift(documentRecord); // newest first
    writeMetadata(existingDocs);

    return res.status(201).json({
      message: "PDF uploaded and processed successfully.",
      document: documentRecord,
    });
  } catch (error) {
    // Clean up the PDF file on disk if extraction, chunking, or embedding fails
    removeFileIfExists(filePath);
    next(error);
  }
}

/**
 * GET /api/documents
 * Returns the list of all uploaded PDF documents.
 */
export function getDocuments(req, res, next) {
  try {
    const documents = readMetadata();
    return res.json({ documents });
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/documents/:id
 * Deletes a document's vectors from ChromaDB, its PDF file from disk,
 * and its record from metadata.json.
 */
export async function deleteDocument(req, res, next) {
  try {
    const { id } = req.params;
    const documents = readMetadata();
    const targetDoc = documents.find((doc) => doc.id === id);

    if (!targetDoc) {
      return res.status(404).json({ error: "Document not found." });
    }

    // Step 1: Delete all chunk vectors belonging to this PDF from ChromaDB
    await deleteDocumentVectors(id);

    // Step 2: Delete the actual PDF file from backend/documents/
    const filePath = path.join(DOCUMENTS_DIR, targetDoc.storedFileName);
    removeFileIfExists(filePath);

    // Step 3: Remove the record from metadata.json
    const remainingDocs = documents.filter((doc) => doc.id !== id);
    writeMetadata(remainingDocs);

    return res.json({
      message: `Deleted "${targetDoc.fileName}" and its ${targetDoc.chunkCount} vector(s).`,
      deletedId: id,
    });
  } catch (error) {
    next(error);
  }
}
