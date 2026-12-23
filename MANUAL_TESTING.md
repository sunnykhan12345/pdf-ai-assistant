# Manual Testing Guide — PDF AI Assistant

Follow this checklist step by step to manually test **every layer** of the project (ChromaDB, AI models, RAG services, backend APIs, and frontend UI).

---

## Pre-Test Checklist

Before starting, confirm these 3 services are running:

| Service | Address | How to Start |
|---|---|---|
| ChromaDB (Docker) | `http://localhost:8000` | `docker start chromadb` |
| Backend (Express) | `http://localhost:5000` | `cd backend; npm run dev` |
| Frontend (Next.js) | `http://localhost:3000` | `cd frontend; npm run dev` |

Also confirm your root `.env` has valid `GROQ_API_KEY` (`gsk_...`) and `GOOGLE_API_KEY` values.

---

## Part 1: Infrastructure & Server Health Tests

### Test 1.1 — ChromaDB Heartbeat
```powershell
Invoke-RestMethod -Uri "http://localhost:8000/api/v2/heartbeat" | ConvertTo-Json
```
- **Expected:** JSON containing `"nanosecond heartbeat"`.

### Test 1.2 — Backend Health Check
```powershell
Invoke-RestMethod -Uri "http://localhost:5000/api/health" | ConvertTo-Json
```
- **Expected:**
```json
{
  "status": "ok",
  "message": "PDF AI Assistant backend is running",
  "timestamp": "..."
}
```

### Test 1.3 — Check Vector Count in ChromaDB
```powershell
cd backend
node --input-type=module -e "import dotenv from 'dotenv'; dotenv.config({ path: '../.env' }); import { getVectorCount } from './services/vectorService.js'; console.log('Vector count:', await getVectorCount());"
```
- **Expected:** `Vector count: 0` (before uploading any PDFs).

---

## Part 2: AI Models Independent Tests

### Test 2.1 — Groq LLM (`openai/gpt-oss-20b`)
```powershell
cd backend
node --input-type=module -e "import dotenv from 'dotenv'; dotenv.config({ path: '../.env' }); import { getLLM } from './config/llm.js'; const res = await getLLM().invoke('Say hello in 5 words.'); console.log('Groq reply:', res.content);"
```
- **Expected:** A short greeting from Groq (no `401` or API errors).

### Test 2.2 — Google Gemini Embeddings (`gemini-embedding-001`)
```powershell
cd backend
node --input-type=module -e "import dotenv from 'dotenv'; dotenv.config({ path: '../.env' }); import { getEmbeddings } from './config/embeddings.js'; const vec = await getEmbeddings().embedQuery('What is RAG?'); console.log('Vector length:', vec.length, 'First 5:', vec.slice(0, 5));"
```
- **Expected:** `Vector length: 3072` and 5 decimal numbers.

---

## Part 3: Backend RAG Services Independent Tests

### Test 3.1 — PDF Extraction (`pdfService.js`)
Replace `PATH_TO_YOUR.pdf` with any real text-based PDF on your computer:
```powershell
cd backend
node --input-type=module -e "import { extractPdfDocuments } from './services/pdfService.js'; const pages = await extractPdfDocuments('PATH_TO_YOUR.pdf', { documentId: 'manual-1', fileName: 'sample.pdf' }); console.log('Pages:', pages.length); console.log('Page 1 preview:', pages[0].pageContent.slice(0, 200)); console.log('Metadata:', pages[0].metadata);"
```
- **Expected:** Page count `>= 1`, readable text preview, and flat metadata `{ documentId, fileName, pageNumber, totalPages }`.

### Test 3.2 — Text Chunking (`chunkService.js`)
```powershell
cd backend
node --input-type=module -e "import { extractPdfDocuments } from './services/pdfService.js'; import { splitDocumentsIntoChunks } from './services/chunkService.js'; const pages = await extractPdfDocuments('PATH_TO_YOUR.pdf', { documentId: 'manual-1', fileName: 'sample.pdf' }); const chunks = await splitDocumentsIntoChunks(pages, { chunkSize: 1000, chunkOverlap: 200 }); console.log('Chunks:', chunks.length); console.log('First chunk metadata:', chunks[0].metadata);"
```
- **Expected:** `Chunks >= Pages`, and `metadata` includes `chunkIndex: 0`.

---

## Part 4: Backend API Tests

### Test 4.1 — Ask a Question BEFORE Uploading Any PDF
```powershell
Invoke-RestMethod -Uri "http://localhost:5000/api/chat" `
  -Method POST `
  -ContentType "application/json" `
  -Body '{"question":"What is inside my document?"}' | ConvertTo-Json
```
- **Expected:**
  - `answer`: `"No documents have been uploaded yet. Please upload a PDF first so I can answer questions from it."`
  - `sources`: `[]`

### Test 4.2 — Reject Non-PDF File Upload
```powershell
"hello" | Out-File -Encoding utf8 .\test-invalid.txt
curl.exe -i -X POST "http://localhost:5000/api/documents/upload" -F "file=@.\test-invalid.txt;type=text/plain"
Remove-Item .\test-invalid.txt
```
- **Expected:** HTTP `400` with `{"error":"Only PDF files are allowed."}`.

### Test 4.3 — Reject Empty Chat Question
```powershell
curl.exe -i -X POST "http://localhost:5000/api/chat" -H "Content-Type: application/json" -d "{\"question\":\"   \"}"
```
- **Expected:** HTTP `400` with `{"error":"Please provide a non-empty 'question' string."}`.

### Test 4.4 — Upload a Real PDF
```powershell
curl.exe -X POST "http://localhost:5000/api/documents/upload" -F "file=@PATH_TO_YOUR.pdf;type=application/pdf"
```
- **Expected:** HTTP `201` JSON with `document.id`, `fileName`, `totalPages`, `chunkCount`, `uploadedAt`.
- **Copy the returned `id`** for Test 4.8.
- Also check the backend terminal logs:
  - `[Ingestion] Step 1 done: Extracted ... page(s)`
  - `[Ingestion] Step 2 done: Created ... chunk(s)`
  - `[Ingestion] Step 3 done: Saved ... vector(s) to ChromaDB`

### Test 4.5 — List Uploaded PDFs
```powershell
Invoke-RestMethod -Uri "http://localhost:5000/api/documents" | ConvertTo-Json -Depth 5
```
- **Expected:** Array containing your uploaded document.

### Test 4.6 — Ask an In-Document Question + Out-of-Document Question
```powershell
# In-document question (replace with something actually in your PDF)
Invoke-RestMethod -Uri "http://localhost:5000/api/chat" `
  -Method POST `
  -ContentType "application/json" `
  -Body '{"question":"Summarize the main topic of this document.","history":[]}' | ConvertTo-Json -Depth 5

# Out-of-document question (hallucination guard test)
Invoke-RestMethod -Uri "http://localhost:5000/api/chat" `
  -Method POST `
  -ContentType "application/json" `
  -Body '{"question":"What is the CEOs favorite pizza topping?","history":[]}' | ConvertTo-Json -Depth 5
```
- **Expected:**
  - In-document question returns a grounded answer + non-empty `sources` array with `fileName`, `pageNumber`, `distance`, and `snippet`.
  - Out-of-document question returns `"I could not find this information in the uploaded documents."` and `sources: []`.

### Test 4.7 — Test Follow-Up Question With Conversation History
```powershell
$body = @{
  question = "Give me more details about that."
  history = @(
    @{ role = "user"; content = "What is the main topic of this document?" },
    @{ role = "assistant"; content = "Replace with the answer from Test 4.6." }
  )
} | ConvertTo-Json -Depth 5

Invoke-RestMethod -Uri "http://localhost:5000/api/chat" `
  -Method POST `
  -ContentType "application/json" `
  -Body $body | ConvertTo-Json -Depth 5
```
- **Expected:** Backend terminal shows the combined `Retrieval query`, and the AI answers using context from both history and retrieved chunks.

### Test 4.8 — Delete Document & Verify Vectors Are Removed
Replace `YOUR_DOCUMENT_ID` with the `id` from Test 4.4:
```powershell
Invoke-RestMethod -Uri "http://localhost:5000/api/documents/YOUR_DOCUMENT_ID" -Method DELETE | ConvertTo-Json
Invoke-RestMethod -Uri "http://localhost:5000/api/documents" | ConvertTo-Json
cd backend
node --input-type=module -e "import dotenv from 'dotenv'; dotenv.config({ path: '../.env' }); import { getVectorCount } from './services/vectorService.js'; console.log('Vector count after delete:', await getVectorCount());"
```
- **Expected:**
  - Delete returns `{"message":"Deleted \"...\" and its N vector(s).","deletedId":"..."}`.
  - `GET /api/documents` no longer includes that PDF.
  - ChromaDB vector count drops by `chunkCount` (back to `0` if it was the only PDF).

---

## Part 5: Frontend UI Manual Tests (`http://localhost:3000`)

Check off every item in the browser:

- [ ] **Empty State:** Before uploading any PDF, page shows `"Upload a PDF to get started"`, `"DOCUMENTS (0)"`, and the input + send button are disabled.
- [ ] **Upload First PDF:** Click **"Upload PDF"**, pick a text-based PDF, verify spinner says `"Processing PDF..."`, then document appears in sidebar with exact page count, chunk count, and file size.
- [ ] **Example Prompts:** After upload, clickable example questions appear on the empty chat screen. Clicking one sends it immediately.
- [ ] **Ask Question:** Type a question about your PDF and press Enter or click Send. Verify loading bubble (`"Searching documents and generating answer..."`) appears while waiting.
- [ ] **Source Citations:** Verify collapsible source cards appear under the AI answer showing `fileName`, `Page X`, snippet, and cosine distance. Click the toggle to collapse/expand.
- [ ] **Follow-Up Conversation:** Ask a short follow-up question referring to your previous answer. Verify conversation history stays intact and the answer makes sense.
- [ ] **Hallucination Check:** Ask a question completely unrelated to the uploaded PDF. Verify the AI says it could not find the information and shows **0** source cards.
- [ ] **Multiple PDFs:** Upload a **second** PDF about a different topic. Ask questions from each PDF and confirm the source badges cite the correct file name for each answer.
- [ ] **Invalid File Error:** Try uploading a non-PDF (if selected via All Files dialog) and verify a dismissible red error banner appears.
- [ ] **New Chat Button:** Click **"New Chat"** in the top-right header and confirm messages clear while uploaded PDFs stay in the sidebar.
- [ ] **Page Refresh Persistence:** Refresh the page (`F5`). Confirm uploaded PDFs still appear in the sidebar (loaded from `GET /api/documents`).
- [ ] **Delete PDF:** Click the trash icon next to a PDF, verify spinner appears, and confirm the PDF disappears from the sidebar.
- [ ] **Responsive Mobile View:** Narrow the browser window below `768px` (or use DevTools mobile mode). Verify the sidebar hides behind the hamburger menu button and slides out cleanly when tapped.
- [ ] **Backend-Down Error Handling (Optional):** Temporarily stop the backend server and try sending a message or refreshing — confirm a readable error banner appears instead of a blank crash.

---

## Quick Reset (Start Fresh Anytime)

If you want to wipe all uploaded test PDFs and start from zero:
```powershell
Remove-Item backend\documents\*.pdf -ErrorAction SilentlyContinue
Remove-Item backend\documents\metadata.json -ErrorAction SilentlyContinue
docker rm -f chromadb
docker volume rm pdf_assistant_chroma_data
docker run -d --name chromadb -p 8000:8000 --restart unless-stopped -v pdf_assistant_chroma_data:/data chromadb/chroma
```
