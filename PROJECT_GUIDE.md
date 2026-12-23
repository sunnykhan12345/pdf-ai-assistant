# PDF AI Assistant — Beginner Learning Guide (Folder & File-by-File)

This guide explains **every folder and every file** in our project, **line by line in simple English**, so you can read and revise it anytime.

> As we build each new stage, we will keep updating this guide so it always matches the complete project.

---

## 1. Current Folder Structure (What Exists Right Now)

```text
pdf-ai-assistant/
│
├── .env                          # Your real secret API keys (NEVER commit to Git)
├── .env.example                  # Safe template showing which keys the app needs
├── .gitignore                    # Tells Git which files/folders to ignore
├── PROJECT_GUIDE.md              # This line-by-line learning guide
│
└── backend/                      # Node.js + Express + LangChain.js API server
    ├── package.json              # Backend project settings, scripts, and packages
    ├── package-lock.json         # Exact locked versions of installed packages
    ├── index.js                  # Main server entry point (starts Express on port 5000)
    ├── node_modules/             # Downloaded npm libraries (auto-generated)
    │
    ├── config/                   # Reusable AI client setup
    │   ├── llm.js                # Groq LLM configuration (openai/gpt-oss-20b)
    │   └── embeddings.js         # Google Gemini embeddings configuration (gemini-embedding-001)
    │
    ├── middleware/               # Express request helpers (file upload validation)
    │   └── uploadMiddleware.js   # Multer config: PDFs only, max 20 MB, unique names
    │
    ├── controllers/              # Request handlers connecting routes to services
    │   ├── documentController.js # Upload, list, and delete document workflows
    │   └── chatController.js     # Validates question/history & calls ragService
    │
    ├── routes/                   # URL endpoint definitions
    │   ├── documentRoutes.js     # /api/documents/upload, /, /:id
    │   └── chatRoutes.js         # POST /api/chat
    │
    ├── services/                 # Core RAG logic (one file = one clear job)
    │   ├── pdfService.js         # Step 1: Extract clean page text from PDFs
    │   ├── chunkService.js       # Step 2: Split pages into overlapping chunks
    │   ├── vectorService.js      # Step 3: Store & search vectors in ChromaDB
    │   └── ragService.js         # Step 4: Retrieve context + prompt Groq LLM
    │
    └── documents/                # Storage folder for uploaded PDF files
        └── .gitkeep              # Empty placeholder so Git keeps this folder
│
└── frontend/                     # Next.js + React + JavaScript + Tailwind UI
    ├── package.json              # Frontend packages (Next.js, React, Tailwind, Lucide)
    ├── next.config.mjs           # Next.js configuration
    ├── postcss.config.mjs        # PostCSS config enabling Tailwind CSS v4
    ├── .env.local                # Public backend API URL (NEXT_PUBLIC_API_URL)
    ├── lib/
    │   └── api.js                # fetch helpers for upload, list, delete, chat
    ├── app/
    │   ├── globals.css           # Tailwind CSS import and base styles
    │   ├── layout.js             # Root HTML layout and page metadata
    │   └── page.js               # Main chatbot page, state & API wiring
    └── components/
        ├── Sidebar.js            # PDF list, upload button, delete button
        ├── ChatMessage.js        # User/AI bubbles + ChromaDB source citations
        ├── ChatInput.js          # Question input box + send button
        └── EmptyState.js         # Welcome screen & example prompts
```

### What Each Folder Does
| Folder | Job in Simple English |
|---|---|
| `pdf-ai-assistant/` (root) | Holds project-wide config (`.env`, `.env.example`, `.gitignore`) and documentation. |
| `backend/` | Runs our server, talks to PDFs, Gemini, ChromaDB, and Groq. |
| `backend/config/` | Sets up external AI clients **once** so any service can reuse them cleanly. |
| `backend/services/` | Holds the step-by-step RAG pipeline logic. Each file does ONE clear job so it's easy to learn and test independently. |
| `backend/documents/` | Stores the actual uploaded `.pdf` files on disk. |

## Completed!
All 8 stages are built and verified. See [README.md](./README.md) for setup, API docs, RAG concepts, LangChain LCEL comparison, and troubleshooting, and [MANUAL_TESTING.md](./MANUAL_TESTING.md) for the complete step-by-step manual testing checklist.

---

## 2. How the Project Works Together (Data Flow So Far)

```text
[Root .env]
    │  loaded at startup by backend/index.js (dotenv)
    ▼
[backend/config/llm.js]          ──► Groq (openai/gpt-oss-20b)        [Generates answers]
[backend/config/embeddings.js]   ──► Google Gemini (gemini-embedding-001) [Text → 3072 numbers]

[PDF File on disk]
    │
    ▼
[backend/services/pdfService.js]
    │  Output: Array of LangChain Documents (1 per non-empty page, with pageNumber)
    ▼
[backend/services/chunkService.js]
    │  Output: Array of smaller chunk Documents (1000 chars, 200 overlap, with chunkIndex)
    ▼
[backend/services/vectorService.js]
    │  Uses Google Gemini embeddings + ChromaDB Docker (http://localhost:8000)
    │  Output: Stored vectors (cosine distance search) & LangChain Retriever
    ▼
[Stage 5 & 6: Upload API + RAG Chat] ──► Coming next
```

---

## 3. File-by-File Line-by-Line Explanations

---

### File 1: [.env.example](./.env.example)

**Why it exists:** Safe template listing every setting our app needs without storing real secret keys. You copy it to `.env` and fill in your own keys.

| Line / Setting | What It Does |
|---|---|
| `GROQ_API_KEY=...` | Password for Groq's API (used to generate text answers). |
| `GROQ_MODEL=openai/gpt-oss-20b` | Which LLM model Groq runs. Keeping it in `.env` lets you swap models without editing code. |
| `GOOGLE_API_KEY=...` | Separate password for Google Gemini (used to create embeddings — **Groq does NOT provide embeddings**). |
| `EMBEDDING_MODEL=gemini-embedding-001` | Google model that turns text into a list of 3,072 numbers (a vector). |
| `CHROMA_URL=http://localhost:8000` | Web address where our local ChromaDB Docker container will run. |
| `CHROMA_COLLECTION_NAME=pdf_assistant_docs` | Name of the collection (like a database table) inside ChromaDB where PDF vectors live. |
| `PORT=5000` | Port our Express backend listens on. |
| `FRONTEND_URL=http://localhost:3000` | Allowed frontend origin for CORS security checks. |
| `NEXT_PUBLIC_API_URL=http://localhost:5000/api` | Backend URL the Next.js browser app calls (`NEXT_PUBLIC_` makes it visible to browser JS — never put secret keys with `NEXT_PUBLIC_`). |

---

### File 2: [.gitignore](./.gitignore)

**Why it exists:** Tells Git which files/folders must **never** be committed or pushed to GitHub.

| Pattern | Why We Ignore It |
|---|---|
| `node_modules/`, `frontend/node_modules/`, `backend/node_modules/` | Installed packages are huge and anyone can recreate them with `npm install`. |
| `.env`, `.env.local`, `backend/.env`, `frontend/.env.local` | Protects your real API keys from leaking publicly. |
| `frontend/.next/`, `frontend/out/` | Temporary Next.js build output recreated on every build. |
| `backend/documents/*.pdf`, `backend/documents/metadata.json` | Keeps private uploaded PDFs out of Git while still tracking `.gitkeep`. |
| `*.log`, `.DS_Store`, `Thumbs.db` | Temporary log and OS metadata files. |
| `chroma_data/` | Local vector DB data folder if mounted with Docker. |

---

### File 3: [backend/package.json](./backend/package.json)

**Why it exists:** Tells Node.js and `npm` how to run the backend and which exact package versions to install.

| Line / Field | What It Does |
|---|---|
| `"type": "module"` | Turns on modern JavaScript ES Modules (`import` / `export`) instead of old `require()`. |
| `"main": "index.js"` | Declares `index.js` as the main entry file. |
| `"start": "node index.js"` | Runs the backend normally. |
| `"dev": "node --watch index.js"` | Runs the backend and auto-restarts whenever you save a file (built into Node 22). |
| `"@langchain/core": "^1.5.7"` | Base LangChain building blocks (`Document`, prompts, runnables). |
| `"@langchain/groq": "^1.3.4"` | Connects LangChain to Groq's LLM API (`ChatGroq`). |
| `"@langchain/google-genai": "^2.3.12"` | Connects LangChain to Google Gemini embeddings (`GoogleGenerativeAIEmbeddings`). |
| `"@langchain/textsplitters": "^1.0.2"` | Provides `RecursiveCharacterTextSplitter` for chunking text. |
| `"@langchain/community": "^1.1.29"` | Provides `PDFLoader` and the `Chroma` vector store wrapper. |
| `"chromadb": "^3.5.0"` | JS client that communicates with our ChromaDB Docker server over HTTP. |
| `"pdf-parse": "1.1.1"` | **Pinned to v1 on purpose!** `pdf-parse` v2 broke the API that LangChain's `PDFLoader` expects. |
| `"dotenv": "^16.4.7"` | Loads `.env` into `process.env` (pinned to v16 to avoid a peer conflict with an unused optional peer of `@langchain/community`). |
| `"openai": "^4.62.1"` | OpenAI SDK (pinned to v4 for the same peer compatibility reason). |
| `"express": "^5.3.0"` | Web server framework that handles HTTP routes (`/api/...`). |
| `"cors": "^2.8.6"` | Lets our frontend (`localhost:3000`) call our backend (`localhost:5000`). |
| `"multer": "^2.5.0"` | Middleware that parses uploaded PDF files (`multipart/form-data`). |
| `"langchain": "^1.6.14"` | Core LangChain package for higher-level helpers later. |

---

### File 4: [backend/index.js](./backend/index.js)

**Who calls it?** You run `npm run dev` (or `npm start`) inside `backend/`.
**What goes in / out?** HTTP requests from the frontend or browser → JSON HTTP responses.

| Line(s) | Code | Plain-English Explanation |
|---|---|---|
| 1–5 | `import express ...` through `import { fileURLToPath } from "url";` | Imports Express (server), CORS (cross-origin permission), dotenv (`.env` loader), `path` (safe cross-OS paths), and `fileURLToPath` (helps locate folders in ES Modules). |
| 8–9 | `const __filename = fileURLToPath(import.meta.url);` / `const __dirname = path.dirname(__filename);` | ES Modules do **not** give you `__dirname` automatically like CommonJS does. These two lines recreate it so we know the exact folder `backend/index.js` sits in. |
| 10 | `dotenv.config({ path: path.resolve(__dirname, "../.env") });` | Goes one folder up (`../.env`) and loads every `KEY=VALUE` line into `process.env`. Runs FIRST before any route or AI code reads keys. |
| 12–14 | `const app = express();` / `PORT` / `FRONTEND_URL` | Creates the Express app and reads `PORT` (default `5000`) and `FRONTEND_URL` (default `http://localhost:3000`). |
| 17–21 | `app.use(cors({ origin: FRONTEND_URL }));` | Allows the Next.js browser app on port `3000` to make requests to port `5000` without being blocked by browser security. |
| 24 | `app.use(express.json());` | Automatically parses incoming JSON bodies (like `{ "question": "What is RAG?" }`) into `req.body`. |
| 27–33 | `app.get("/api/health", (req, res) => { ... });` | A simple test route returning `{ status, message, timestamp }` to confirm the backend is alive. |
| 35–37 | Commented `app.use(...)` lines | Placeholders where we'll connect `documentRoutes` (Stage 5) and `chatRoutes` (Stage 6). |
| 40–45 | `app.use((err, req, res, next) => { ... });` | Global error handler. Any middleware/route with 4 parameters is treated by Express as an error catcher, returning clean JSON instead of crashing. |
| 47–50 | `app.listen(PORT, () => { ... });` | Starts listening for incoming HTTP requests on `http://localhost:5000`. |

**Verified test:**
```powershell
cd backend
npm run dev
# In another terminal:
Invoke-RestMethod -Uri "http://localhost:5000/api/health" | ConvertTo-Json
```
Output: `{ "status": "ok", "message": "PDF AI Assistant backend is running", "timestamp": "..." }`

---

### File 5: [backend/config/llm.js](./backend/config/llm.js)

**Who calls it?** `ragService.js` (Stage 6).
**What goes in / out?** Reads `GROQ_API_KEY` and `GROQ_MODEL` → returns one reusable `ChatGroq` client object.

| Line(s) | Code | Plain-English Explanation |
|---|---|---|
| 1 | `import { ChatGroq } from "@langchain/groq";` | Imports LangChain's Groq chat model wrapper (gives us a standard `.invoke()` method). |
| 4 | `let llmInstance = null;` | Stores the created client in memory so we create it **once** and reuse it (singleton pattern). |
| 13 | `export function getLLM() {` | Uses a **function** (lazy initialization) instead of creating the client immediately on import. Why? Because in ES Modules, imports run before `dotenv.config()` executes — a function guarantees `process.env.GROQ_API_KEY` is already loaded! |
| 14–16 | `if (llmInstance) { return llmInstance; }` | If we already created the client earlier, immediately return it. |
| 18–23 | `const apiKey = process.env.GROQ_API_KEY; if (!apiKey ...)` | Reads the key and throws a clear beginner-friendly error if missing or still set to the placeholder text. |
| 25 | `const model = process.env.GROQ_MODEL \|\| "openai/gpt-oss-20b";` | Chooses Groq's model from `.env`, defaulting to `openai/gpt-oss-20b`. |
| 27–35 | `llmInstance = new ChatGroq({ apiKey, model, temperature: 0.1, maxTokens: 1024 });` | Creates the Groq LLM client. `temperature: 0.1` keeps answers factual and grounded in your PDF (not overly creative). `maxTokens: 1024` limits reply length. |
| 37 | `return llmInstance;` | Sends the ready-to-use LLM client back to the caller. |

**Verified live test:**
```powershell
cd backend
node --input-type=module -e "import dotenv from 'dotenv'; dotenv.config({ path: '../.env' }); import { getLLM } from './config/llm.js'; const res = await getLLM().invoke('Say hello in 5 words.'); console.log('Groq reply:', res.content);"
```
Output: `Groq reply: Hello, how are you today?`

---

### File 6: [backend/config/embeddings.js](./backend/config/embeddings.js)

**Who calls it?** `vectorService.js` (Stage 4).
**What goes in / out?** Reads `GOOGLE_API_KEY` and `EMBEDDING_MODEL` → returns one reusable `GoogleGenerativeAIEmbeddings` client object.

| Line(s) | Code | Plain-English Explanation |
|---|---|---|
| 1 | `import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";` | Imports LangChain's Google Gemini embeddings wrapper. Remember: **Groq does NOT provide embeddings**, so Gemini does this job. |
| 4 | `let embeddingsInstance = null;` | Singleton variable so we reuse one client across all requests. |
| 13 | `export function getEmbeddings() {` | Lazy factory function — ensures `.env` is already loaded before reading `GOOGLE_API_KEY`. |
| 14–16 | `if (embeddingsInstance) { return embeddingsInstance; }` | Returns the existing client if already initialized. |
| 18–23 | `const apiKey = process.env.GOOGLE_API_KEY; if (!apiKey ...)` | Fails with a clear message if `GOOGLE_API_KEY` is missing or still a placeholder. |
| 25 | `const model = process.env.EMBEDDING_MODEL \|\| "gemini-embedding-001";` | Uses the exact same model for BOTH document chunks and user questions (critical! Mixing models breaks vector search). |
| 27–30 | `embeddingsInstance = new GoogleGenerativeAIEmbeddings({ apiKey, model });` | Creates the embeddings client with `.embedDocuments(array)` and `.embedQuery(text)` methods. |
| 32 | `return embeddingsInstance;` | Sends the client back to the caller. |

**Verified live test:**
```powershell
cd backend
node --input-type=module -e "import dotenv from 'dotenv'; dotenv.config({ path: '../.env' }); import { getEmbeddings } from './config/embeddings.js'; const vec = await getEmbeddings().embedQuery('What is RAG?'); console.log('Vector length:', vec.length, 'First 5 values:', vec.slice(0, 5));"
```
Output: `Vector length: 3072 First 5 values: [ -0.005099702, 0.012180897, -0.014852291, -0.05687078, -0.009962835 ]`

---

### File 7: [backend/services/pdfService.js](./backend/services/pdfService.js)

**Who calls it?** `documentController.js` (Stage 5).
**What goes in / out?** PDF file path + `{ documentId, fileName }` → Array of LangChain `Document` objects (one per non-empty page).

| Line(s) | Code | Plain-English Explanation |
|---|---|---|
| 1 | `import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf";` | Imports LangChain's PDF document loader (uses `pdf-parse` v1 internally). |
| 2 | `import { Document } from "@langchain/core/documents";` | Imports LangChain's standard `Document` class (`{ pageContent, metadata }`). |
| 10–16 | `function cleanText(text) { ... }` | Helper that fixes messy PDF formatting: converts `\r\n` to `\n`, collapses repeated spaces/tabs into one space, limits 3+ blank lines to `\n\n` (keeping paragraphs intact!), and trims leading/trailing whitespace. |
| 32 | `export async function extractPdfDocuments(filePath, { documentId, fileName }) {` | Main function exported from this file. `async` because reading files from disk takes time. |
| 36–38 | `const loader = new PDFLoader(filePath, { splitPages: true });` | Creates the loader. `splitPages: true` keeps each page separate so we retain accurate page numbers for source citations. |
| 41 | `const rawPages = await loader.load();` | Reads the binary PDF from disk and extracts text page by page. |
| 43–45 | `if (!rawPages \|\| rawPages.length === 0)` | Throws an error if the PDF could not be read or has 0 pages. |
| 47 | `const totalPages = rawPages.length;` | Saves the total page count to attach to metadata. |
| 51–65 | `const pageDocuments = rawPages.map((pageDoc, index) => { ... })` | Loops through every page, cleans its text, reads `pageDoc.metadata?.loc?.pageNumber ?? index + 1`, and wraps it in a fresh `new Document(...)` with **flat metadata** (`documentId`, `fileName`, `pageNumber`, `totalPages`). Flat primitive values are required by ChromaDB! |
| 67 | `.filter((doc) => doc.pageContent.length > 0);` | Drops empty/blank pages so we don't waste embedding calls on empty strings. |
| 69–73 | `if (pageDocuments.length === 0)` | Throws a helpful error if the PDF has no selectable text (for example, a scanned photo PDF). |
| 75 | `return pageDocuments;` | Returns the clean array of page `Document` objects to `chunkService.js`. |

---

### File 8: [backend/services/chunkService.js](./backend/services/chunkService.js)

**Who calls it?** `documentController.js` (Stage 5).
**What goes in / out?** Array of page `Document` objects from `pdfService.js` → Array of smaller overlapping chunk `Document` objects.

| Line(s) | Code | Plain-English Explanation |
|---|---|---|
| 1 | `import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";` | Imports LangChain's smart text splitter that breaks text at natural boundaries instead of chopping words in half. |
| 2 | `import { Document } from "@langchain/core/documents";` | Imports the standard `Document` class so our output chunks are genuine LangChain `Document` objects. |
| 17–20 | `export async function splitDocumentsIntoChunks(pageDocuments, { chunkSize = 1000, chunkOverlap = 200 } = {}) {` | Accepts page Documents plus optional settings. Defaults: max `1000` characters per chunk, `200` characters repeated between overlapping neighbor chunks. |
| 21–23 | `if (!pageDocuments \|\| pageDocuments.length === 0) return [];` | Safety check: returns an empty array if nothing was passed in. |
| 31–34 | `const splitter = new RecursiveCharacterTextSplitter({ chunkSize, chunkOverlap });` | Configures the splitter. It tries to split by: (1) paragraphs `\n\n`, (2) lines `\n`, (3) spaces `" "`, (4) raw characters `""`. |
| 38 | `const rawChunks = await splitter.splitDocuments(pageDocuments);` | Splits every page's text and automatically copies each page's metadata (`documentId`, `fileName`, `pageNumber`, `totalPages`) onto its resulting chunks. |
| 42–55 | `const chunks = rawChunks.map((chunk, index) => new Document({ ... }));` | Wraps each chunk in a clean `Document`, converts `pageNumber` & `totalPages` explicitly to `Number`, and adds `chunkIndex: index` (`0, 1, 2, ...`) so every chunk has a unique position. |
| 57 | `return chunks;` | Returns the finished chunks ready for embedding & ChromaDB storage in Stage 4! |

**Why chunking matters (if you removed it):**
- Searching whole 100-page PDFs averages out meanings into blurry vectors → poor search accuracy.
- Sending whole PDFs into Groq wastes tokens and hits context limits.
- Removing `chunkOverlap` risks cutting a key sentence right at the boundary between two chunks.

---

### File 9: [backend/services/vectorService.js](./backend/services/vectorService.js)

**Who calls it?** `documentController.js` (Stage 5) for saving/deleting PDFs, and `ragService.js` (Stage 6) for retrieving relevant chunks.
**What goes in / out?** Chunk `Document` objects → embedded via Gemini → saved in ChromaDB. Questions → embedded via Gemini → top matching `[Document, distance]` pairs.

| Line(s) | Code | Plain-English Explanation |
|---|---|---|
| 1–3 | `import { Chroma } ...`, `import { ChromaClient } ...`, `import { getEmbeddings } ...` | Imports LangChain's Chroma wrapper, the modern `chromadb` v3 JS client, and our Gemini embeddings helper. |
| 6–7 | `let chromaClientInstance = null; let vectorStoreInstance = null;` | Singleton variables so we reuse one connection to ChromaDB across requests. |
| 13–28 | `function getChromaClient() { ... }` | Parses `CHROMA_URL` (`http://localhost:8000`) into `{ host, port, ssl }` to match `chromadb` v3's clean constructor options (avoids deprecated `path` warnings). |
| 38–61 | `export async function getVectorStore() { ... }` | Creates the LangChain `Chroma` instance with `getEmbeddings()` and `collectionMetadata: { "hnsw:space": "cosine" }` (cosine distance measures meaning closeness; lower = closer!). Calls `ensureCollection()` immediately so errors fail early if ChromaDB is down. |
| 69–86 | `export async function addChunksToVectorStore(chunks) { ... }` | Builds deterministic IDs (`${documentId}-chunk-${chunkIndex}`), then calls `vectorStore.addDocuments(chunks, { ids })`, which embeds with Gemini and upserts into ChromaDB. |
| 98–111 | `export async function searchSimilarChunks(query, k = 4, filter) { ... }` | Embeds the user's question with the SAME Gemini model and asks ChromaDB for the top `k` closest chunk vectors plus their cosine distance scores. |
| 122–128 | `export async function getRetriever({ k = 4, filter } = {}) { ... }` | Wraps the vector store in LangChain's standard `VectorStoreRetriever` interface (`.invoke(question)`). |
| 135–140 | `export async function deleteDocumentVectors(documentId) { ... }` | Deletes every chunk vector whose metadata matches `{ documentId }` when a user removes a PDF. |
| 145–149 | `export async function getVectorCount() { ... }` | Counts total stored chunk vectors in ChromaDB (great for debugging and tests). |

**Verified live test:**
- Inserted 3 chunks → `Total vectors in ChromaDB: 3`
- Searched `"How many annual holidays do staff get?"` (zero exact keyword overlap!) → #1 match (`distance=0.2826`, page 3): `"Employees receive 20 days of paid vacation leave each calendar year."`
- Retriever `"I locked myself out of my account"` → #1 match (page 7): password reset chunk.
- Deleted document vectors → `Total vectors after delete: 0`.

---

### File 10: [backend/middleware/uploadMiddleware.js](./backend/middleware/uploadMiddleware.js)

**Who calls it?** `documentRoutes.js` runs `uploadPdf.single("file")` before `uploadDocument()`.
**What goes in / out?** Raw `multipart/form-data` HTTP upload → validated PDF saved in `backend/documents/` with details attached to `req.file`.

| Line(s) | Code | Plain-English Explanation |
|---|---|---|
| 1–12 | `DOCUMENTS_DIR = path.resolve(__dirname, "../documents")` | Computes the absolute path to `backend/documents/` reliably in ES Modules. |
| 15–17 | `if (!fs.existsSync(DOCUMENTS_DIR)) fs.mkdirSync(...)` | Ensures the folder exists before saving any uploaded file. |
| 20–30 | `multer.diskStorage({ destination, filename })` | Saves each file into `DOCUMENTS_DIR` with a unique UUID filename so two uploads named `notes.pdf` never overwrite each other. |
| 33–43 | `function fileFilter(req, file, cb)` | Allows PDF files only (checks MIME type and `.pdf` extension). Rejects others with HTTP `400`. |
| 46–52 | `export const uploadPdf = multer({ storage, fileFilter, limits: { fileSize: 20 * 1024 * 1024 } })` | Limits upload size to 20 MB per PDF. |

---

### File 11: [backend/controllers/documentController.js](./backend/controllers/documentController.js)

**Who calls it?** `documentRoutes.js`.
**What goes in / out?** Orchestrates the complete ingestion pipeline (`pdfService` → `chunkService` → `vectorService` → `metadata.json`), listing, and cleanup deletion.

| Line(s) | Code | Plain-English Explanation |
|---|---|---|
| 12 | `METADATA_FILE = path.join(DOCUMENTS_DIR, "metadata.json")` | Lightweight JSON catalog storing uploaded PDF details (`id`, `fileName`, `totalPages`, `chunkCount`, `uploadedAt`). |
| 18–31 | `readMetadata()` / `writeMetadata()` | Reads/writes the document catalog cleanly. |
| 46–101 | `uploadDocument(req, res, next)` | Runs the 4-step ingestion pipeline: (1) `extractPdfDocuments`, (2) `splitDocumentsIntoChunks`, (3) `addChunksToVectorStore`, (4) saves record to `metadata.json`. Deletes the saved PDF on disk inside `catch` if any step fails. |
| 107–114 | `getDocuments(req, res, next)` | Returns `{ documents: [...] }` for the frontend sidebar. |
| 121–149 | `deleteDocument(req, res, next)` | Removes all ChromaDB vectors (`deleteDocumentVectors(id)`), deletes the PDF file from disk, and removes the record from `metadata.json`. |

---

### File 12: [backend/routes/documentRoutes.js](./backend/routes/documentRoutes.js)

**Who calls it?** Mounted in `backend/index.js` at `/api/documents`.

| Route | Middleware / Handler | Purpose |
|---|---|---|
| `POST /api/documents/upload` | `uploadPdf.single("file")`, `uploadDocument` | Upload and ingest a PDF into ChromaDB. |
| `GET /api/documents` | `getDocuments` | Return all uploaded PDFs. |
| `DELETE /api/documents/:id` | `deleteDocument` | Delete a PDF and all its vectors. |

---

### File 13: [backend/services/ragService.js](./backend/services/ragService.js)

**Who calls it?** `chatController.js`.
**What goes in / out?** `{ question, history, topK }` → `{ answer, sources }`.

| Function / Step | Plain-English Explanation |
|---|---|
| `buildContextFromChunks()` | Joins retrieved chunks into one labeled block (`[Source 1: file.pdf, Page 1, distance=0.2556]`). |
| `formatHistoryMessages()` | Converts plain JSON history (`{ role, content }`) into LangChain `HumanMessage` / `AIMessage` objects (keeps last 6 messages). |
| `buildSourcesList()` | Deduplicates citations by `fileName::pageNumber` and keeps a short preview snippet + distance score. |
| Step 0 (`getVectorCount()`) | Returns a friendly prompt immediately if no PDFs have been uploaded yet. |
| Step 1 (`searchSimilarChunks()`) | Prepends the previous user message for short follow-ups (<= 6 words) so ChromaDB stays on topic. |
| Step 2–3 (Prompt Augmentation) | Wraps the retrieved context inside a strict `SystemMessage` telling Groq to answer ONLY from the context and never invent facts. |
| Step 4–5 (`llm.invoke(messages)`) | Sends `[SystemMessage, ...history, HumanMessage]` to Groq (`openai/gpt-oss-20b`). |
| Step 6 (Citation check) | Hides sources if Groq explicitly reports `"could not find this information in the uploaded documents"`. |

---

### File 14: [backend/controllers/chatController.js](./backend/controllers/chatController.js)

**Who calls it?** `chatRoutes.js`. Validates that `req.body.question` is a non-empty string, calls `askQuestionWithRAG()`, and returns `{ answer, sources }`.

---

### File 15: [backend/routes/chatRoutes.js](./backend/routes/chatRoutes.js)

**Who calls it?** Mounted in `backend/index.js` at `/api/chat`. Maps `POST /` → `chat`.

---

### File 16: [backend/documents/.gitkeep](./backend/documents/.gitkeep)

**Why it exists:** Git does not track empty folders. This empty placeholder ensures `backend/documents/` stays inside the repository while real uploaded `.pdf` files are ignored by `.gitignore`.

---

## Frontend Files (Stage 7 — JavaScript Only, No TypeScript)

| File | Role in Simple English |
|---|---|
| [frontend/lib/api.js](./frontend/lib/api.js) | Single place for all `fetch()` calls to `http://localhost:5000/api` (`fetchDocuments`, `uploadDocumentFile`, `deleteDocumentById`, `sendChatMessage`). |
| [frontend/app/layout.js](./frontend/app/layout.js) | Root Next.js HTML wrapper loading `globals.css` and page title/description. |
| [frontend/app/globals.css](./frontend/app/globals.css) | Imports Tailwind CSS v4 (`@import "tailwindcss";`) and sets base height/colors. |
| [frontend/app/page.js](./frontend/app/page.js) | Holds app state (`documents`, `messages`, `isUploading`, `isSending`, `deletingId`, `error`, `sidebarOpen`) and coordinates all components + API calls. |
| [frontend/components/Sidebar.js](./frontend/components/Sidebar.js) | Shows the PDF upload button, uploaded documents list (pages, chunks, size), delete button with spinner, and responsive mobile drawer. |
| [frontend/components/ChatMessage.js](./frontend/components/ChatMessage.js) | Renders user & AI bubbles plus collapsible **source citation cards** showing exact `fileName`, `Page X`, preview snippet, and cosine distance from ChromaDB metadata. |
| [frontend/components/ChatInput.js](./frontend/components/ChatInput.js) | Bottom input form with send button, Enter-to-send, and loading/disabled states. |
| [frontend/components/EmptyState.js](./frontend/components/EmptyState.js) | Friendly welcome view before uploading PDFs, plus clickable example questions once PDFs are indexed. |

---

## 4. Quick Glossary (Concepts Learned So Far)
- **ES Modules (`import`/`export`):** Modern JS module system enabled by `"type": "module"` in `package.json`.
- **Lazy Singleton:** Creating an API client once inside a getter function (`getLLM()`, `getEmbeddings()`) after `.env` has loaded.
- **Embedding:** Converting text into an array of numbers (Gemini creates **3,072 numbers**) representing its *meaning*.
- **Temperature:** LLM randomness dial (`0.1` = factual/grounded for RAG; `0.9` = creative).
- **Document Loader (`PDFLoader`):** Reads a file and wraps each page in a LangChain `Document` (`{ pageContent, metadata }`).
- **Chunking (`RecursiveCharacterTextSplitter`):** Breaking long pages into smaller overlapping chunks so embeddings and LLM prompts stay focused and accurate.
- **Flat Metadata:** Storing simple values (`string`, `number`, `boolean`) instead of nested objects so ChromaDB accepts them cleanly.
- **Vector Similarity & Cosine Distance:** Comparing two vectors by the angle between them. In ChromaDB with `"hnsw:space": "cosine"`, `0.0` = identical meaning, higher number = less related.
- **Vector Database (ChromaDB):** A specialized database optimized for storing embedding vectors and finding the closest neighbors quickly (plus filtering by metadata like `documentId`).
- **Retriever:** LangChain's standard wrapper (`vectorStore.asRetriever({ k })`) that takes a question string via `.invoke()` and returns matching `Document` objects.
- **Prompt Augmentation:** Inserting retrieved document chunks directly into the LLM's system prompt before sending it to Groq.
- **Retrieval vs. Generation:** Retrieval finds the right pages in ChromaDB; Generation writes a clear English answer using Groq.
- **Groundedness (Anti-Hallucination):** Strict system prompt rules + low `temperature` (`0.1`) so the AI admits when an answer isn't in the PDFs.
