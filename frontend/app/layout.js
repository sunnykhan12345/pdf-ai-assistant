import "./globals.css";

export const metadata = {
  title: "PDF AI Assistant — RAG Chatbot",
  description:
    "Ask grounded questions across your PDF documents powered by LangChain.js, Gemini Embeddings, ChromaDB, and Groq.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
