"use client";

import { useRef } from "react";
import {
  FileText,
  Upload,
  Trash2,
  Loader2,
  BookOpen,
  X,
} from "lucide-react";

function formatFileSize(bytes) {
  if (!bytes) return "0 KB";
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function Sidebar({
  documents,
  isUploading,
  deletingId,
  onUpload,
  onDelete,
  isOpen,
  onClose,
}) {
  const fileInputRef = useRef(null);

  function handleFileChange(event) {
    const file = event.target.files?.[0];
    if (file) {
      onUpload(file);
    }
    // Reset input so uploading the same filename again still triggers onChange
    event.target.value = "";
  }

  return (
    <>
      {/* Mobile dark backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-20 bg-slate-900/40 md:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-30 flex w-72 flex-col border-r border-slate-200 bg-white transition-transform duration-200 md:static md:translate-x-0 ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-sm font-semibold text-slate-900">
                PDF AI Assistant
              </h1>
              <p className="text-xs text-slate-500">RAG Knowledge Base</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 md:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Upload Button */}
        <div className="border-b border-slate-100 p-4">
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={handleFileChange}
          />
          <button
            type="button"
            disabled={isUploading}
            onClick={() => fileInputRef.current?.click()}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isUploading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Processing PDF...
              </>
            ) : (
              <>
                <Upload className="h-4 w-4" />
                Upload PDF
              </>
            )}
          </button>
          <p className="mt-2 text-center text-xs text-slate-400">
            PDF only · Max 20 MB per file
          </p>
        </div>

        {/* Uploaded Documents List */}
        <div className="flex-1 overflow-y-auto p-3">
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Documents ({documents.length})
            </span>
          </div>

          {documents.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-4 text-center">
              <FileText className="mx-auto mb-2 h-6 w-6 text-slate-300" />
              <p className="text-xs text-slate-500">
                No PDFs uploaded yet. Upload a document to start chatting.
              </p>
            </div>
          ) : (
            <ul className="space-y-2">
              {documents.map((doc) => {
                const isDeleting = deletingId === doc.id;
                return (
                  <li
                    key={doc.id}
                    className="group flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 transition hover:border-indigo-200 hover:bg-indigo-50/30"
                  >
                    <FileText className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" />
                    <div className="min-w-0 flex-1">
                      <p
                        className="truncate text-sm font-medium text-slate-800"
                        title={doc.fileName}
                      >
                        {doc.fileName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {doc.totalPages} {doc.totalPages === 1 ? "page" : "pages"} ·{" "}
                        {doc.chunkCount} chunks · {formatFileSize(doc.fileSize)}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isDeleting}
                      onClick={() => onDelete(doc.id, doc.fileName)}
                      className="rounded p-1 text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                      title={`Delete ${doc.fileName}`}
                      aria-label={`Delete ${doc.fileName}`}
                    >
                      {isDeleting ? (
                        <Loader2 className="h-4 w-4 animate-spin text-red-500" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer Info */}
        <div className="border-t border-slate-200 bg-slate-50 px-4 py-3 text-[11px] text-slate-500">
          Powered by <span className="font-medium text-slate-700">Groq</span>,{" "}
          <span className="font-medium text-slate-700">Gemini</span> &amp;{" "}
          <span className="font-medium text-slate-700">ChromaDB</span>
        </div>
      </aside>
    </>
  );
}
