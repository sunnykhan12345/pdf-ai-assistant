"use client";

import { useState, useEffect, useRef } from "react";
import { Menu, AlertCircle, X, Bot, Loader2, RotateCcw } from "lucide-react";
import Sidebar from "../components/Sidebar";
import ChatMessage from "../components/ChatMessage";
import ChatInput from "../components/ChatInput";
import EmptyState from "../components/EmptyState";
import {
  fetchDocuments,
  uploadDocumentFile,
  deleteDocumentById,
  sendChatMessage,
} from "../lib/api";

export default function HomePage() {
  const [documents, setDocuments] = useState([]);
  const [messages, setMessages] = useState([]);
  const [isUploading, setIsUploading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const bottomRef = useRef(null);

  // Load already-uploaded PDFs when the page first opens
  useEffect(() => {
    loadDocuments();
  }, []);

  // Auto-scroll to the latest message whenever messages or loading changes
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isSending]);

  async function loadDocuments() {
    try {
      const data = await fetchDocuments();
      setDocuments(data.documents || []);
    } catch (err) {
      setError(
        `Could not connect to backend API: ${err.message}. Make sure the Express server is running on port 5000.`
      );
    }
  }

  async function handleUpload(file) {
    setError("");
    setIsUploading(true);
    try {
      const data = await uploadDocumentFile(file);
      setDocuments((prev) => [data.document, ...prev]);
      setSidebarOpen(false);
    } catch (err) {
      setError(err.message || "Failed to upload PDF.");
    } finally {
      setIsUploading(false);
    }
  }

  async function handleDelete(documentId, fileName) {
    setError("");
    setDeletingId(documentId);
    try {
      await deleteDocumentById(documentId);
      setDocuments((prev) => prev.filter((doc) => doc.id !== documentId));
    } catch (err) {
      setError(`Failed to delete "${fileName}": ${err.message}`);
    } finally {
      setDeletingId(null);
    }
  }

  async function handleSend(question) {
    setError("");

    const userMessage = { role: "user", content: question };
    // Send previous messages (excluding the brand-new question) as conversation history
    const historyToSend = messages.map(({ role, content }) => ({
      role,
      content,
    }));

    setMessages((prev) => [...prev, userMessage]);
    setIsSending(true);

    try {
      const data = await sendChatMessage(question, historyToSend);
      const aiMessage = {
        role: "assistant",
        content: data.answer,
        sources: data.sources || [],
      };
      setMessages((prev) => [...prev, aiMessage]);
    } catch (err) {
      setError(err.message || "Failed to generate an answer.");
      // Remove the unanswered user message so the user can retry cleanly
      setMessages((prev) => prev.slice(0, -1));
    } finally {
      setIsSending(false);
    }
  }

  function handleClearChat() {
    setMessages([]);
    setError("");
  }

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50">
      {/* Sidebar with PDF uploads and document list */}
      <Sidebar
        documents={documents}
        isUploading={isUploading}
        deletingId={deletingId}
        onUpload={handleUpload}
        onDelete={handleDelete}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      {/* Main Chat Panel */}
      <main className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 md:hidden"
              aria-label="Open sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Chat with Your PDFs
              </h2>
              <p className="text-xs text-slate-500">
                {documents.length > 0
                  ? `${documents.length} ${documents.length === 1 ? "document" : "documents"} ready for search`
                  : "No documents uploaded yet"}
              </p>
            </div>
          </div>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleClearChat}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              New Chat
            </button>
          )}
        </header>

        {/* Error Alert Banner */}
        {error && (
          <div className="mx-4 mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="flex-1">{error}</span>
            <button
              type="button"
              onClick={() => setError("")}
              className="rounded p-0.5 hover:bg-red-100"
              aria-label="Dismiss error"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto px-4 py-6">
          {messages.length === 0 ? (
            <EmptyState
              hasDocuments={documents.length > 0}
              onSampleQuestion={handleSend}
            />
          ) : (
            <div className="mx-auto max-w-3xl space-y-5">
              {messages.map((msg, index) => (
                <ChatMessage key={index} message={msg} />
              ))}

              {/* AI Thinking Indicator */}
              {isSending && (
                <div className="flex items-start gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-600">
                    <Bot className="h-4 w-4" />
                  </div>
                  <div className="flex items-center gap-2 rounded-2xl rounded-tl-sm border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-500 shadow-sm">
                    <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
                    Searching documents and generating answer...
                  </div>
                </div>
              )}

              <div ref={bottomRef} />
            </div>
          )}
        </div>

        {/* Bottom Question Input */}
        <ChatInput
          onSend={handleSend}
          isLoading={isSending}
          disabled={documents.length === 0}
        />
      </main>
    </div>
  );
}
