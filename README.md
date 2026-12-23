# PDF AI Assistant — Complete RAG Learning Project

A full-stack **PDF AI Assistant** built with **Retrieval-Augmented Generation (RAG)**, **JavaScript (ES Modules)**, **LangChain.js**, **Groq (`openai/gpt-oss-20b`)**, **Google Gemini Embeddings (`gemini-embedding-001`)**, **ChromaDB**, and **Next.js**.

> Want a line-by-line walkthrough of every single file and folder? Open [PROJECT_GUIDE.md](./PROJECT_GUIDE.md).
> Want a step-by-step manual testing checklist? Open [MANUAL_TESTING.md](./MANUAL_TESTING.md).

---

## Features

- Upload multiple PDF documents (validation: PDF only, max 20 MB each).
- Extract clean, page-by-page text using LangChain's `PDFLoader`.
- Split pages into overlapping chunks using `RecursiveCharacterTextSplitter`.
- Generate 3,072-dimensional embeddings with Google Gemini (`gemini-embedding-001`).
- Store and search vectors locally in ChromaDB using cosine distance.
- Retrieve top matching chunks and send grounded context to Groq (`openai/gpt-oss-20b`).
- Prevent hallucination: if the answer isn't in your PDFs, the AI clearly says so.
- Maintain conversation history (last 6 messages + smart follow-up retrieval).
- Display exact source citations (`fileName`, `Page X`, preview snippet, cosine distance) from ChromaDB metadata.
- Delete any uploaded PDF along with its stored vectors and disk file.
- Responsive Next.js chat UI with sidebar, empty state, loading indicators, and error alerts.

---

## Technology Stack

**Backend (`backend/`)**
- Node.js (v22, ES Modules) & Express.js v5
- LangChain.js (`@langchain/core`, `@langchain/groq`, `@langchain/google-genai`, `@langchain/textsplitters`, `@langchain/community`)
- Groq API (`openai/gpt-oss-20b`) — **LLM generation only**
- Google Gemini API (`gemini-embedding-001`) — **Embeddings only** *(Groq does NOT provide embeddings)*
- ChromaDB (`chromadb` v3 JS client + Docker server)
- `pdf-parse@1.1.1` (pinned for `PDFLoader` compatibility)
- `multer` (file uploads), `cors`, `dotenv`, `openai` (pinned v4 for peer compatibility)

**Frontend (`frontend/`)**
- Next.js 15 & React 19 (**JavaScript only — NO TypeScript**)
- Tailwind CSS v4
- Lucide React icons

---

## Folder Structure

```text
pdf-ai-assistant/
├── backend/
│   ├── config/
│   │   ├── llm.js                # Groq ChatGroq singleton
│   │   └── embeddings.js         # Google Gemini embeddings singleton
│   ├── controllers/
│   │   ├── documentController.js # Upload, list, delete handlers
│   │   └── chatController.js     # Chat request handler
│   ├── routes/
│   │   ├── documentRoutes.js     # /api/documents/*
│   │   └── chatRoutes.js         # /api/chat
│   ├── services/
│   │   ├── pdfService.js         # PDFLoader extraction
│   │   ├── chunkService.js       # RecursiveCharacterTextSplitter
│   │   ├── vectorService.js      # ChromaDB storage, search, retriever, delete
│   │   └── ragService.js         # Step-by-step RAG pipeline
│   ├── middleware/
│   │   └── uploadMiddleware.js   # Multer PDF upload validator
│   ├── documents/                # Saved PDFs + metadata.json (gitignored)
│   ├── index.js                  # Express server entry point
│   └── package.json
├── frontend/
│   ├── app/
│   │   ├── globals.css
│   │   ├── layout.js
│   │   └── page.js
│   ├── components/
│   │   ├── Sidebar.js
│   │   ├── ChatMessage.js
│   │   ├── ChatInput.js
│   │   └── EmptyState.js
│   ├── lib/
│   │   └── api.js
│   ├── .env.local
│   └── package.json
├── .env.example
├── .gitignore
├── PROJECT_GUIDE.md
└── README.md
```

---

## Prerequisites

- **Node.js** 20+ (verified on `v22.13.1`)
- **Docker Desktop** (for running local ChromaDB)
- **Groq API key** from https://console.groq.com/keys
- **Google AI Studio API key** from https://aistudio.google.com/apikey (free tier available)

---

## Environment Variables

Copy `.env.example` to `.env` in the project root and fill in your two keys:

```env
# Groq (Text Generation ONLY)
GROQ_API_KEY=gsk_your_real_groq_key
GROQ_MODEL=openai/gpt-oss-20b

# Google Gemini (Embeddings ONLY — Groq does not provide embeddings)
GOOGLE_API_KEY=your_real_google_key
EMBEDDING_MODEL=gemini-embedding-001

# ChromaDB
CHROMA_URL=http://localhost:8000
CHROMA_COLLECTION_NAME=pdf_assistant_docs

# Server & Frontend
PORT=5000
FRONTEND_URL=http://localhost:3000
NEXT_PUBLIC_API_URL=http://localhost:5000/api
```

In `frontend/.env.local`:
```env
NEXT_PUBLIC_API_URL=http://localhost:5000/api
```

> **Security:** Never commit `.env` or `frontend/.env.local` to Git. Both are listed in `.gitignore`.

---

## Setup & Running Locally

### 1. Start ChromaDB (Docker)
Make sure Docker Desktop is running, then run:
```powershell
docker run -d --name chromadb -p 8000:8000 --restart unless-stopped -v pdf_assistant_chroma_data:/data chromadb/chroma
```
Verify ChromaDB is alive:
```powershell
Invoke-RestMethod -Uri "http://localhost:8000/api/v2/heartbeat"
```

### 2. Backend Setup
```powershell
cd backend
npm install --legacy-peer-deps
npm run dev
```
*(Why `--legacy-peer-deps`? `@langchain/community` lists 100+ unused optional peer dependencies such as Playwright and TensorFlow; this flag skips resolving unused peers cleanly.)*

Verify backend health:
```powershell
Invoke-RestMethod -Uri "http://localhost:5000/api/health"
```

### 3. Frontend Setup
In a **second terminal**:
```powershell
cd frontend
npm install
npm run dev
```
Open **http://localhost:3000** in your browser.

---

## How RAG Works (12 Core Concepts Explained Simply)

1. **What is RAG?** Retrieval-Augmented Generation — before asking the LLM a question, we search your own PDFs for the most relevant paragraphs and paste them into the prompt so the LLM answers from real facts.
2. **What is a Document Loader?** A tool (`PDFLoader`) that reads a file (PDF) and converts each page into a standard LangChain `Document` (`{ pageContent, metadata }`).
3. **What is Chunking?** Breaking long pages into smaller overlapping chunks (`chunkSize: 1000`, `chunkOverlap: 200`) so search is focused and important sentences aren't sliced in half.
4. **What are Embeddings?** Lists of numbers representing *meaning*. Gemini converts every chunk and question into a **3,072-number vector**.
5. **What is Vector Similarity?** Measuring how close two vectors point in meaning-space. With **cosine distance**, `0.0` = identical meaning, and smaller = more relevant.
6. **What is a Vector Database?** A database (ChromaDB) built to store embeddings and quickly find the nearest neighbors to a question vector.
7. **What is a Retriever?** LangChain's standard wrapper (`vectorStore.asRetriever({ k: 4 })`) that exposes `.invoke(question)` to return matching `Document` objects.
8. **Retrieval vs. Generation:** **Retrieval** finds the relevant pages (Gemini + ChromaDB). **Generation** reads those pages and writes a clear English answer (Groq).
9. **What is Prompt Augmentation?** Adding strict rules and the retrieved PDF chunks into the LLM's system prompt before calling Groq.
10. **How does the LLM receive retrieved context?** Inside an ordered LangChain message array: `[SystemMessage(rules + chunks), ...history, HumanMessage(question)]`.
11. **How does conversation history work with RAG?** We pass the last 6 messages to Groq **and** append the previous user question to short follow-ups (like *"And what about sick leave?"*) so ChromaDB stays on topic.
12. **How can we improve retrieval accuracy?**
    - Tune `chunkSize` (e.g., `500–1200`) and `chunkOverlap` (`100–250`).
    - Return structured metadata citations (`fileName`, `pageNumber`) from ChromaDB rather than relying on the LLM to copy page numbers.
    - Filter by `documentId` when searching a specific PDF.
    - Add a cosine-distance threshold to drop irrelevant chunks.
    - Use query rewriting (ask the LLM to turn follow-ups into standalone questions).
    - Add reranking or hybrid keyword + vector search for exact product codes/IDs.

---

## Complete Execution Flow

### Document Ingestion
```text
PDF Upload (POST /api/documents/upload)
  → uploadMiddleware.js  (validates PDF, saves to backend/documents/<uuid>.pdf)
  → pdfService.js        (PDFLoader extracts clean page Documents)
  → chunkService.js      (RecursiveCharacterTextSplitter creates overlapping chunks)
  → vectorService.js     (Gemini embeds chunks → ChromaDB stores vectors + metadata)
  → metadata.json        (saves document summary for sidebar listing)
```

### Question Answering
```text
User Question (POST /api/chat)
  → ragService.js
      → vectorService.js (Gemini embeds question → ChromaDB cosine search → top 4 chunks)
      → Prompt Augmentation (SystemMessage rules + chunks + last 6 history msgs + question)
      → Groq LLM (openai/gpt-oss-20b generates grounded answer)
      → Returns { answer, sources } with exact page numbers & cosine distances
```

---

## Step-by-Step RAG vs. LangChain LCEL Chains

In `backend/services/ragService.js`, we wrote every step explicitly so you can see and log each stage. Once you understand that flow, LangChain lets you express the exact same retrieval + prompt + LLM pipeline compactly with **LCEL (LangChain Expression Language)**:

```javascript
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { StringOutputParser } from "@langchain/core/output_parsers";
import { RunnableSequence } from "@langchain/core/runnables";
import { getRetriever } from "./services/vectorService.js";
import { getLLM } from "./config/llm.js";

const retriever = await getRetriever({ k: 4 });
const prompt = ChatPromptTemplate.fromMessages([
  ["system", "Answer ONLY from this context:\n{context}"],
  ["human", "{question}"],
]);

const chain = RunnableSequence.from([
  {
    context: async (input) => {
      const docs = await retriever.invoke(input.question);
      return docs.map((d) => d.pageContent).join("\n\n---\n\n");
    },
    question: (input) => input.question,
  },
  prompt,
  getLLM(),
  new StringOutputParser(),
]);

const answer = await chain.invoke({ question: "How many annual leave days?" });
```
It does the exact same steps internally — our explicit version simply makes learning, logging, and debugging much easier!

---

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Check backend status |
| `POST` | `/api/documents/upload` | Upload PDF (`multipart/form-data`, field name: `file`) |
| `GET` | `/api/documents` | List uploaded PDFs |
| `DELETE` | `/api/documents/:id` | Delete a PDF and all its ChromaDB vectors |
| `POST` | `/api/chat` | Body: `{ "question": "...", "history": [...] }` → `{ answer, sources }` |

---

## Example Questions to Try

1. *"Summarize the main topics covered in this document."*
2. *"What are the exact rules or numbers mentioned about [topic]?"*
3. Follow-up: *"What about exceptions to that?"*
4. Grounding test: *"What is the CEO's favorite color?"* → should reply `"I could not find this information in the uploaded documents."`

---

## Common Errors & Solutions

| Error | Cause | Fix |
|---|---|---|
| `401 Invalid API Key` (Groq) | Wrong or truncated `GROQ_API_KEY` | Ensure `.env` has the full key starting with `gsk_` (typically 56 chars) |
| `Missing GOOGLE_API_KEY` | Placeholder still in `.env` | Paste your real key from Google AI Studio and restart backend |
| `Chroma getOrCreateCollection error` | Docker / ChromaDB not running | Start Docker Desktop and run `docker start chromadb` |
| `ERR_PACKAGE_PATH_NOT_EXPORTED` or `pdf-parse` error | `pdf-parse` v2 installed | Keep `"pdf-parse": "1.1.1"` in `backend/package.json` |
| `ERESOLVE` during `npm install` in `backend/` | `@langchain/community` optional peers | Run `npm install --legacy-peer-deps` |
| `No extractable text found in this PDF` | Scanned image-only PDF | Use a text-based PDF (OCR is not included) |
| Security warning for `next@15.2.4` | Known advisory `CVE-2025-66478` | Upgrade `next` before any public deployment (`npm install next@latest`) |
