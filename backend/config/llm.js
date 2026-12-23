import { ChatGroq } from "@langchain/groq";

// We store the created LLM client here so we can reuse it across requests
let llmInstance = null;

/**
 * Returns a configured LangChain ChatGroq instance.
 *
 * We use a function (lazy initialization) instead of creating `new ChatGroq(...)`
 * immediately at import time. This guarantees that `dotenv.config()` in index.js
 * has already loaded GROQ_API_KEY before we read process.env.
 */
export function getLLM() {
  if (llmInstance) {
    return llmInstance;
  }

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey || apiKey === "your_groq_api_key_here") {
    throw new Error(
      "Missing GROQ_API_KEY in .env file. Get a key from https://console.groq.com/keys"
    );
  }

  const model = process.env.GROQ_MODEL || "openai/gpt-oss-20b";

  llmInstance = new ChatGroq({
    apiKey,
    model,
    // temperature controls creativity (0 = very factual & predictable, 1 = creative).
    // For RAG chatbots, we want low temperature so the AI sticks closely to the PDF text.
    temperature: 0.1,
    // Maximum tokens the AI is allowed to generate in a single reply
    maxTokens: 1024,
  });

  return llmInstance;
}
