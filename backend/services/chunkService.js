import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { Document } from "@langchain/core/documents";

/**
 * Splits an array of page Documents into smaller, overlapping chunk Documents.
 *
 * Why chunk?
 * 1. LLMs have context limits and work better when given focused paragraphs.
 * 2. Embeddings represent a small topic much more accurately than a whole book.
 * 3. Retrieving only the 4 most relevant chunks saves tokens, money, and latency.
 *
 * @param {Array} pageDocuments - LangChain Document objects returned by pdfService.
 * @param {object} options - Optional chunking settings.
 * @param {number} options.chunkSize - Maximum characters per chunk (default: 1000).
 * @param {number} options.chunkOverlap - Repeated characters between neighbor chunks (default: 200).
 * @returns {Promise<Array>} Array of smaller chunk Documents with chunkIndex metadata.
 */
export async function splitDocumentsIntoChunks(
  pageDocuments,
  { chunkSize = 1000, chunkOverlap = 200 } = {}
) {
  if (!pageDocuments || pageDocuments.length === 0) {
    return [];
  }

  // RecursiveCharacterTextSplitter tries to split in this priority order:
  //   1. Paragraphs ("\n\n")
  //   2. Lines ("\n")
  //   3. Spaces (" ")
  //   4. Individual characters ("")
  // So it keeps sentences and paragraphs intact whenever possible!
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize,
    chunkOverlap,
  });

  // splitDocuments() splits every page's text and automatically copies
  // each page's metadata (documentId, fileName, pageNumber) onto its chunks.
  const rawChunks = await splitter.splitDocuments(pageDocuments);

  // Add a sequential chunkIndex and keep metadata flat for ChromaDB compatibility.
  // ChromaDB only accepts primitive metadata values (string, number, boolean).
  const chunks = rawChunks.map(
    (chunk, index) =>
      new Document({
        pageContent: chunk.pageContent,
        metadata: {
          documentId: chunk.metadata.documentId,
          fileName: chunk.metadata.fileName,
          pageNumber: Number(chunk.metadata.pageNumber),
          totalPages: Number(chunk.metadata.totalPages),
          chunkIndex: index,
        },
      })
  );

  return chunks;
}
