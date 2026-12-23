// Base URL pointing to our Express backend API
const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

/**
 * Helper to parse JSON responses and throw readable errors on non-2xx responses.
 */
async function handleResponse(response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed with status ${response.status}`);
  }
  return data;
}

/**
 * GET /api/documents
 * Fetches the list of all uploaded PDF documents from the backend.
 */
export async function fetchDocuments() {
  const response = await fetch(`${API_BASE_URL}/documents`, {
    cache: "no-store",
  });
  return handleResponse(response);
}

/**
 * POST /api/documents/upload
 * Uploads a single PDF file using FormData (multipart/form-data).
 */
export async function uploadDocumentFile(file) {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(`${API_BASE_URL}/documents/upload`, {
    method: "POST",
    body: formData,
  });
  return handleResponse(response);
}

/**
 * DELETE /api/documents/:id
 * Deletes a PDF document and all of its vectors from ChromaDB.
 */
export async function deleteDocumentById(documentId) {
  const response = await fetch(`${API_BASE_URL}/documents/${documentId}`, {
    method: "DELETE",
  });
  return handleResponse(response);
}

/**
 * POST /api/chat
 * Sends the user's question and conversation history to the RAG backend.
 */
export async function sendChatMessage(question, history = []) {
  const response = await fetch(`${API_BASE_URL}/chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ question, history }),
  });
  return handleResponse(response);
}
