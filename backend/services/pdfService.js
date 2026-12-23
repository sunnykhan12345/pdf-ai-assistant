import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf";
import { Document } from "@langchain/core/documents";

/**
 * Cleans raw text extracted from a PDF page.
 * PDF parsers sometimes return extra spaces or weird line breaks.
 * We normalize line endings and collapse extra blank lines, while keeping
 * paragraph breaks (\n\n) intact so the text splitter can respect paragraphs.
 */
function cleanText(text) {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Extracts text from a PDF file using LangChain's PDFLoader.
 *
 * Each page becomes one LangChain Document object with this shape:
 * {
 *   pageContent: "text on this page...",
 *   metadata: { documentId, fileName, pageNumber, totalPages }
 * }
 *
 * @param {string} filePath - Absolute or relative path to the PDF file on disk.
 * @param {object} info - Extra information to attach to every page.
 * @param {string} info.documentId - Unique ID for this uploaded PDF.
 * @param {string} info.fileName - Original human-readable filename (e.g. "notes.pdf").
 * @returns {Promise<Array>} Array of LangChain Document objects (one per non-empty page).
 */
export async function extractPdfDocuments(filePath, { documentId, fileName }) {
  // splitPages: true tells PDFLoader to create one Document per PDF page
  // instead of merging the entire PDF into a single giant Document.
  // That way we keep accurate page numbers for citations!
  const loader = new PDFLoader(filePath, {
    splitPages: true,
  });

  // load() reads the PDF file from disk and parses it with pdf-parse (v1)
  const rawPages = await loader.load();

  if (!rawPages || rawPages.length === 0) {
    throw new Error("Could not read any pages from this PDF file.");
  }

  const totalPages = rawPages.length;

  // Clean each page's text and attach beginner-friendly, flat metadata.
  // (Flat metadata like string/number is also required by ChromaDB!)
  const pageDocuments = rawPages
    .map((pageDoc, index) => {
      const cleanedContent = cleanText(pageDoc.pageContent || "");
      const pageNumber = pageDoc.metadata?.loc?.pageNumber ?? index + 1;

      return new Document({
        pageContent: cleanedContent,
        metadata: {
          documentId,
          fileName,
          pageNumber,
          totalPages,
        },
      });
    })
    // Drop blank pages or image-only pages that contain no selectable text
    .filter((doc) => doc.pageContent.length > 0);

  if (pageDocuments.length === 0) {
    throw new Error(
      "No extractable text found in this PDF. It may be a scanned image-only PDF."
    );
  }

  return pageDocuments;
}
