"use client";

import { useState } from "react";
import { User, Bot, FileText, ChevronDown, ChevronUp } from "lucide-react";

export default function ChatMessage({ message }) {
  const isUser = message.role === "user";
  const [showSources, setShowSources] = useState(true);
  const sources = message.sources || [];

  return (
    <div className={`flex gap-3 ${isUser ? "justify-end" : "justify-start"}`}>
      {/* AI Avatar */}
      {!isUser && (
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-600">
          <Bot className="h-4 w-4" />
        </div>
      )}

      {/* Message Bubble */}
      <div className={`max-w-[85%] sm:max-w-[75%] ${isUser ? "order-1" : ""}`}>
        <div
          className={`whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-sm ${
            isUser
              ? "rounded-tr-sm bg-indigo-600 text-white"
              : "rounded-tl-sm border border-slate-200 bg-white text-slate-800"
          }`}
        >
          {message.content}
        </div>

        {/* Source References (from ChromaDB metadata!) */}
        {!isUser && sources.length > 0 && (
          <div className="mt-2">
            <button
              type="button"
              onClick={() => setShowSources((prev) => !prev)}
              className="flex items-center gap-1 text-xs font-medium text-slate-500 transition hover:text-indigo-600"
            >
              <FileText className="h-3.5 w-3.5" />
              {sources.length} {sources.length === 1 ? "source" : "sources"} referenced
              {showSources ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>

            {showSources && (
              <div className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
                {sources.map((src, idx) => (
                  <div
                    key={`${src.fileName}-${src.pageNumber}-${idx}`}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="truncate font-medium text-slate-700"
                        title={src.fileName}
                      >
                        {src.fileName}
                      </span>
                      <span className="shrink-0 rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                        Page {src.pageNumber}
                      </span>
                    </div>
                    {src.snippet && (
                      <p className="mt-1 line-clamp-2 text-[11px] text-slate-500">
                        {src.snippet}
                      </p>
                    )}
                    {typeof src.distance === "number" && (
                      <p className="mt-1 text-[10px] text-slate-400">
                        Cosine distance: {src.distance.toFixed(4)}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* User Avatar */}
      {isUser && (
        <div className="order-2 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-600">
          <User className="h-4 w-4" />
        </div>
      )}
    </div>
  );
}
