"use client";

import { FileUp, MessageSquareText, Sparkles } from "lucide-react";

export default function EmptyState({ hasDocuments, onSampleQuestion }) {
  const sampleQuestions = [
    "Summarize the main points of this document.",
    "What are the most important policies or rules mentioned?",
    "List any dates, numbers, or deadlines from the PDF.",
  ];

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center justify-center px-4 py-16 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600">
        {hasDocuments ? (
          <MessageSquareText className="h-7 w-7" />
        ) : (
          <FileUp className="h-7 w-7" />
        )}
      </div>

      <h2 className="text-xl font-semibold text-slate-900">
        {hasDocuments
          ? "Ask anything about your PDFs"
          : "Upload a PDF to get started"}
      </h2>

      <p className="mt-2 text-sm text-slate-500">
        {hasDocuments
          ? "Your documents are indexed in ChromaDB. Every answer uses real vector retrieval and includes page references."
          : "Upload one or more PDF files from the sidebar. We extract the text, split it into chunks, embed it with Gemini, and store it in ChromaDB."}
      </p>

      {hasDocuments && (
        <div className="mt-6 w-full space-y-2">
          <p className="flex items-center justify-center gap-1.5 text-xs font-medium text-slate-400">
            <Sparkles className="h-3.5 w-3.5" />
            Try an example question
          </p>
          <div className="grid gap-2">
            {sampleQuestions.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => onSampleQuestion(q)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-left text-sm text-slate-700 shadow-xs transition hover:border-indigo-300 hover:bg-indigo-50/40 hover:text-indigo-700"
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
