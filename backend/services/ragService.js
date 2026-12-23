import {
  SystemMessage,
  HumanMessage,
  AIMessage,
} from "@langchain/core/messages";
import { getLLM } from "../config/llm.js";
import {
  searchSimilarChunks,
  getVectorCount,
} from "./vectorService.js";

/**
 * Formats retrieved ChromaDB chunks into one readable context block
 * so the LLM can read exact facts AND know which file/page each fact came from.
 */
function buildContextFromChunks(resultsWithScore) {
  return resultsWithScore
    .map(([doc, distance], index) => {
      const { fileName, pageNumber } = doc.metadata;
      return [
        `[Source ${index + 1}: ${fileName}, Page ${pageNumber}, distance=${distance.toFixed(4)}]`,
        doc.pageContent,
      ].join("\n");
    })
    .join("\n\n---\n\n");
}

/**
 * Converts plain JSON chat history from the frontend into LangChain Message objects.
 * We keep only the last 6 messages (3 user + 3 AI turns) so prompts stay fast and focused.
 */
function formatHistoryMessages(history = []) {
  if (!Array.isArray(history)) {
    return [];
  }

  return history
    .slice(-6)
    .filter((msg) => msg && typeof msg.content === "string" && msg.content.trim())
    .map((msg) =>
      msg.role === "assistant"
        ? new AIMessage(msg.content)
        : new HumanMessage(msg.content)
    );
}

/**
 * Turns retrieved [Document, distance] pairs into clean, deduplicated citations
 * for the frontend to display beneath the AI's answer.
 */
function buildSourcesList(resultsWithScore) {
  const seen = new Set();
  const sources = [];

  for (const [doc, distance] of resultsWithScore) {
    const fileName = doc.metadata?.fileName || "Unknown PDF";
    const pageNumber = doc.metadata?.pageNumber ?? 1;
    const key = `${fileName}::${pageNumber}`;

    if (seen.has(key)) {
      continue;
    }
    seen.add(key);

    sources.push({
      fileName,
      pageNumber,
      distance: Number(distance.toFixed(4)),
      snippet: doc.pageContent.slice(0, 180) + (doc.pageContent.length > 180 ? "..." : ""),
    });
  }

  return sources;
}

/**
 * Executes the COMPLETE RAG Question-Answering pipeline step by step:
 *
 *   User Question
 *     → Check ChromaDB has documents
 *     → Build retrieval query (helps follow-up questions!)
 *     → Embed Question & Vector Similarity Search in ChromaDB (top k chunks)
 *     → Prompt Augmentation (System Rules + Context + Conversation History + Question)
 *     → Send to Groq LLM (openai/gpt-oss-20b)
 *     → Return Grounded Answer + Source Citations
 *
 * @param {object} params
 * @param {string} params.question - Current user question.
 * @param {Array} params.history - Previous messages [{ role: "user"|"assistant", content }].
 * @param {number} params.topK - Number of document chunks to retrieve (default: 4).
 */
export async function askQuestionWithRAG({
  question,
  history = [],
  topK = 4,
}) {
  // Step 0: Make sure at least one PDF has been uploaded into ChromaDB
  const totalVectors = await getVectorCount();
  if (totalVectors === 0) {
    return {
      answer:
        "No documents have been uploaded yet. Please upload a PDF first so I can answer questions from it.",
      sources: [],
    };
  }

  // Step 1: Retrieve the top K most relevant chunks from ChromaDB.
  // If the user is asking a short follow-up after an earlier question,
  // include the previous user message so similarity search keeps the topic context.
  const previousUserMsg = [...history]
    .reverse()
    .find((msg) => msg.role === "user" && msg.content?.trim());

  const retrievalQuery =
    previousUserMsg && question.trim().split(/\s+/).length <= 6
      ? `${previousUserMsg.content} ${question}`
      : question;

  const resultsWithScore = await searchSimilarChunks(retrievalQuery, topK);

  console.log(`\n[RAG] Question: "${question}"`);
  console.log(`[RAG] Retrieval query: "${retrievalQuery}"`);
  console.log(`[RAG] Retrieved ${resultsWithScore.length} chunk(s):`);
  for (const [doc, distance] of resultsWithScore) {
    console.log(
      `  - ${doc.metadata.fileName} (page ${doc.metadata.pageNumber}) distance=${distance.toFixed(4)}`
    );
  }

  // Step 2: Format retrieved chunks into one context string
  const contextText = buildContextFromChunks(resultsWithScore);

  // Step 3: Prompt Augmentation — build strict instructions + retrieved context
  const systemPrompt = [
    "You are a helpful PDF AI Assistant.",
    "Answer the user's question using ONLY the document context provided below.",
    "Do NOT invent facts, do NOT guess, and do NOT use outside knowledge.",
    'If the answer is not present in the provided context, reply clearly: "I could not find this information in the uploaded documents."',
    "Keep your answer clear, concise, and in simple English.",
    "When helpful, mention the source file name and page number.",
    "",
    "--- DOCUMENT CONTEXT ---",
    contextText,
    "--- END DOCUMENT CONTEXT ---",
  ].join("\n");

  // Step 4: Combine System prompt + Conversation History + Current Question
  const messages = [
    new SystemMessage(systemPrompt),
    ...formatHistoryMessages(history),
    new HumanMessage(question),
  ];

  // Step 5: Send the augmented prompt to Groq (openai/gpt-oss-20b)
  const llm = getLLM();
  const response = await llm.invoke(messages);

  // Step 6: Extract answer text and deduplicated page citations
  const answer =
    typeof response.content === "string"
      ? response.content
      : String(response.content);

  // Hide sources when the AI explicitly reports the answer was NOT in the PDFs
  const notFound = answer
    .toLowerCase()
    .includes("could not find this information in the uploaded documents");

  const sources = notFound ? [] : buildSourcesList(resultsWithScore);

  return {
    answer,
    sources,
  };
}
