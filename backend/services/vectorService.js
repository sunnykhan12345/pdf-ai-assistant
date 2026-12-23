import fs from "fs";
import { Document } from "@langchain/core/documents";
import { Chroma } from "@langchain/community/vectorstores/chroma";
import { ChromaClient } from "chromadb";
import { getEmbeddings } from "../config/embeddings.js";

// Cached instances so we reuse one connection to ChromaDB across requests
let chromaClientInstance = null;
let vectorStoreInstance = null;

// Serverless fallback storage (used on Vercel when CHROMA_URL is not configured)
const MEMORY_VECTORS_FILE = process.env.VERCEL
  ? "/tmp/pdf_assistant_vectors.json"
  : null;
let memoryVectorsCache = null;

function shouldUseMemoryStore() {
  return (
    process.env.VECTOR_STORE === "memory" ||
    (Boolean(process.env.VERCEL) && !process.env.CHROMA_URL)
  );
}

function loadMemoryVectors() {
  if (memoryVectorsCache) return memoryVectorsCache;
  if (MEMORY_VECTORS_FILE && fs.existsSync(MEMORY_VECTORS_FILE)) {
    try {
      const raw = fs.readFileSync(MEMORY_VECTORS_FILE, "utf-8");
      memoryVectorsCache = raw ? JSON.parse(raw) : [];
      return memoryVectorsCache;
    } catch {
      memoryVectorsCache = [];
      return memoryVectorsCache;
    }
  }
  memoryVectorsCache = [];
  return memoryVectorsCache;
}

function saveMemoryVectors(items) {
  memoryVectorsCache = items;
  if (MEMORY_VECTORS_FILE) {
    fs.writeFileSync(MEMORY_VECTORS_FILE, JSON.stringify(items), "utf-8");
  }
}

function cosineDistance(vecA, vecB) {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  const len = Math.min(vecA.length, vecB.length);
  for (let i = 0; i < len; i++) {
    dot += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  if (normA === 0 || normB === 0) return 1;
  return 1 - dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * Parses CHROMA_URL (e.g. "http://localhost:8000") into host, port, and ssl
 * so it matches the modern chromadb v3 ChromaClient options cleanly.
 */
function getChromaClient() {
  if (chromaClientInstance) {
    return chromaClientInstance;
  }

  const chromaUrl = process.env.CHROMA_URL || "http://localhost:8000";
  const parsed = new URL(chromaUrl);

  chromaClientInstance = new ChromaClient({
    host: parsed.hostname,
    port: Number(parsed.port) || (parsed.protocol === "https:" ? 443 : 8000),
    ssl: parsed.protocol === "https:",
  });

  return chromaClientInstance;
}

/**
 * Returns a connected LangChain Chroma vector store instance.
 *
 * How LangChain + Gemini + ChromaDB work together here:
 * - LangChain calls Google Gemini (getEmbeddings()) to turn text into vectors.
 * - Then LangChain stores/searches those vectors inside ChromaDB.
 * - ChromaDB uses cosine distance so smaller distance = more similar meaning.
 */
export async function getVectorStore() {
  if (vectorStoreInstance) {
    return vectorStoreInstance;
  }

  const collectionName =
    process.env.CHROMA_COLLECTION_NAME || "pdf_assistant_docs";

  const client = getChromaClient();
  const embeddings = getEmbeddings();

  vectorStoreInstance = new Chroma(embeddings, {
    index: client,
    collectionName,
    collectionMetadata: {
      "hnsw:space": "cosine",
    },
  });

  // Make sure the collection exists right away (fails early if ChromaDB is down)
  await vectorStoreInstance.ensureCollection();

  return vectorStoreInstance;
}

/**
 * Embeds chunk Documents with Gemini and stores them in ChromaDB.
 *
 * @param {Array} chunks - Array of LangChain Document objects from chunkService.
 * @returns {Promise<string[]>} Array of stored vector IDs.
 */
export async function addChunksToVectorStore(chunks) {
  if (!chunks || chunks.length === 0) {
    return [];
  }

  // Give every chunk a predictable, unique ID (e.g. "doc-123-chunk-0").
  // Re-adding the same ID safely overwrites it instead of creating duplicates!
  const ids = chunks.map(
    (chunk) => `${chunk.metadata.documentId}-chunk-${chunk.metadata.chunkIndex}`
  );

  // Serverless fallback: embed with Gemini & store cosine vectors in /tmp JSON
  if (shouldUseMemoryStore()) {
    const embeddings = getEmbeddings();
    const texts = chunks.map((chunk) => chunk.pageContent);
    const vectors = await embeddings.embedDocuments(texts);

    const existing = loadMemoryVectors().filter((item) => !ids.includes(item.id));
    for (let i = 0; i < chunks.length; i++) {
      existing.push({
        id: ids[i],
        pageContent: chunks[i].pageContent,
        metadata: chunks[i].metadata,
        embedding: vectors[i],
      });
    }
    saveMemoryVectors(existing);
    return ids;
  }

  const vectorStore = await getVectorStore();

  // Under the hood, addDocuments() does two steps:
  //   1. Calls embeddings.embedDocuments(texts) → Google Gemini returns vectors
  //   2. Calls collection.upsert({ ids, embeddings, metadatas, documents }) → ChromaDB saves them
  const storedIds = await vectorStore.addDocuments(chunks, { ids });

  return storedIds;
}

/**
 * Searches ChromaDB for the top `k` most similar chunks to a user's question,
 * returning BOTH each chunk Document and its cosine distance score.
 *
 * Lower cosine distance = closer meaning (0.0 means identical meaning).
 *
 * @param {string} query - The user's question in plain English.
 * @param {number} k - How many matching chunks to retrieve (default: 4).
 * @param {object} filter - Optional metadata filter (e.g. { documentId: "..." }).
 * @returns {Promise<Array<[Document, number]>>} Matching [document, score] pairs.
 */
export async function searchSimilarChunks(query, k = 4, filter = undefined) {
  if (shouldUseMemoryStore()) {
    const items = loadMemoryVectors();
    const filtered =
      filter && filter.documentId
        ? items.filter((item) => item.metadata?.documentId === filter.documentId)
        : items;

    if (filtered.length === 0) {
      return [];
    }

    const embeddings = getEmbeddings();
    const queryVector = await embeddings.embedQuery(query);

    return filtered
      .map((item) => [
        new Document({ pageContent: item.pageContent, metadata: item.metadata }),
        cosineDistance(queryVector, item.embedding),
      ])
      .sort((a, b) => a[1] - b[1])
      .slice(0, k);
  }

  const vectorStore = await getVectorStore();

  // Under the hood:
  //   1. Embeds `query` using the SAME Gemini embedding model
  //   2. Sends that 3072-number vector to ChromaDB
  //   3. ChromaDB returns the top `k` closest chunk vectors + distances
  const resultsWithScore = await vectorStore.similaritySearchWithScore(
    query,
    k,
    filter
  );

  return resultsWithScore;
}

/**
 * Returns a LangChain Retriever built on top of our Chroma vector store.
 *
 * A Retriever is LangChain's standard interface with an `.invoke(question)` method.
 * It hides the embedding + similarity search step so it can plug directly into chains!
 *
 * @param {object} options - Optional settings like { k: 4, filter }.
 * @returns {Promise<VectorStoreRetriever>}
 */
export async function getRetriever({ k = 4, filter = undefined } = {}) {
  const vectorStore = await getVectorStore();
  return vectorStore.asRetriever({
    k,
    filter,
  });
}

/**
 * Deletes every vector belonging to a specific uploaded PDF document.
 *
 * @param {string} documentId - The documentId attached to each chunk's metadata.
 */
export async function deleteDocumentVectors(documentId) {
  if (shouldUseMemoryStore()) {
    const remaining = loadMemoryVectors().filter(
      (item) => item.metadata?.documentId !== documentId
    );
    saveMemoryVectors(remaining);
    return;
  }

  const vectorStore = await getVectorStore();
  await vectorStore.delete({
    filter: { documentId },
  });
}

/**
 * Returns how many chunk vectors are currently stored in the ChromaDB collection.
 */
export async function getVectorCount() {
  if (shouldUseMemoryStore()) {
    return loadMemoryVectors().length;
  }

  const vectorStore = await getVectorStore();
  const collection = await vectorStore.ensureCollection();
  return collection.count();
}
