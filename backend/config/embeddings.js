import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";

// We store the created embeddings client here so we can reuse it across requests
let embeddingsInstance = null;

/**
 * Returns a configured LangChain GoogleGenerativeAIEmbeddings instance.
 *
 * IMPORTANT: Groq is ONLY used for text generation (LLM answers).
 * Groq does NOT provide embedding models, so we use Google Gemini's
 * embedding model (gemini-embedding-001) to convert text into numeric vectors.
 */
export function getEmbeddings() {
  if (embeddingsInstance) {
    return embeddingsInstance;
  }

  const apiKey = process.env.GOOGLE_API_KEY;
  if (!apiKey || apiKey === "your_google_api_key_here") {
    throw new Error(
      "Missing GOOGLE_API_KEY in .env file. Get a free-tier key from https://aistudio.google.com/apikey"
    );
  }

  const model = process.env.EMBEDDING_MODEL || "gemini-embedding-001";

  embeddingsInstance = new GoogleGenerativeAIEmbeddings({
    apiKey,
    model,
  });

  return embeddingsInstance;
}
