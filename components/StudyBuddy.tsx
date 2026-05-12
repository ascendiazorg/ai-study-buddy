"use client";

import { useState, useRef, useEffect } from "react";

interface Message {
  role: "user" | "assistant";
  content: string;
}

interface DocInfo {
  filename: string;
  pages: number;
  chars: number;
  text: string;
}

export default function StudyBuddy() {
  const [doc, setDoc] = useState<DocInfo | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [uploading, setUploading] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, thinking]);

  const handleFile = async (file: File) => {
    if (!file) return;
    setUploadError("");
    setUploading(true);
    setDoc(null);
    setMessages([]);

    const form = new FormData();
    form.append("file", file);

    try {
      const res = await fetch("/api/upload", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) {
        setUploadError(data.error || "Upload failed.");
      } else {
        setDoc(data);
        setMessages([{
          role: "assistant",
          content: `Your document **"${data.filename}"** is ready (${data.pages} page${data.pages !== 1 ? "s" : ""}). Ask me anything about it — I can explain concepts, summarize sections, or quiz you on the material.`,
        }]);
      }
    } catch {
      setUploadError("Upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  const sendMessage = async () => {
    const text = input.trim();
    if (!text || !doc || thinking) return;

    const userMessage: Message = { role: "user", content: text };
    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInput("");
    setThinking(true);

    try {
      const history = newMessages.slice(0, -1).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, documentText: doc.text, history }),
      });

      const data = await res.json();
      if (!res.ok) {
        setMessages([...newMessages, { role: "assistant", content: `Error: ${data.error}` }]);
      } else {
        setMessages([...newMessages, { role: "assistant", content: data.reply }]);
      }
    } catch {
      setMessages([...newMessages, { role: "assistant", content: "Something went wrong. Please try again." }]);
    } finally {
      setThinking(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const quickPrompts = [
    "Summarize this document",
    "What are the key points?",
    "Create 5 quiz questions",
    "Explain the main concept",
  ];

  return (
    <div className="flex flex-col h-screen" style={{ background: "var(--bg)", color: "var(--text)" }}>

      {/* Header */}
      <header className="flex items-center justify-between px-6 py-4 border-b" style={{ borderColor: "var(--border)", background: "var(--bg-card)" }}>
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center text-white text-sm font-bold" style={{ background: "var(--accent)" }}>
            AI
          </div>
          <div>
            <h1 className="text-sm font-semibold" style={{ color: "var(--text)" }}>AI Study Buddy</h1>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>Chat with your lecture notes</p>
          </div>
        </div>

        {doc && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs" style={{ background: "var(--bg-input)", color: "var(--text-muted)" }}>
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <span className="max-w-[200px] truncate">{doc.filename}</span>
            <span style={{ color: "var(--accent-light)" }}>{doc.pages}p</span>
            <button
              onClick={() => { setDoc(null); setMessages([]); }}
              className="ml-1 hover:text-red-400 transition-colors"
              title="Remove document"
            >
              ✕
            </button>
          </div>
        )}
      </header>

      {/* Main area */}
      <div className="flex flex-1 overflow-hidden">

        {/* Upload panel — shown when no doc */}
        {!doc && (
          <div className="flex flex-1 items-center justify-center p-8">
            <div className="w-full max-w-md">
              <div className="text-center mb-8">
                <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-3xl mx-auto mb-4" style={{ background: "rgba(124,58,237,0.15)", border: "1px solid rgba(124,58,237,0.3)" }}>
                  📄
                </div>
                <h2 className="text-2xl font-semibold mb-2">Upload your notes</h2>
                <p className="text-sm" style={{ color: "var(--text-muted)" }}>
                  Upload a PDF lecture file and start chatting with it. Ask questions, get summaries, or request a quiz.
                </p>
              </div>

              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
                className="relative rounded-xl border-2 border-dashed p-10 text-center cursor-pointer transition-all duration-200"
                style={{
                  borderColor: dragging ? "var(--accent)" : "var(--border)",
                  background: dragging ? "rgba(124,58,237,0.05)" : "var(--bg-card)",
                }}
              >
                {uploading ? (
                  <div className="flex flex-col items-center gap-3">
                    <div className="w-8 h-8 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: "var(--accent)", borderTopColor: "transparent" }} />
                    <p className="text-sm" style={{ color: "var(--text-muted)" }}>Parsing PDF...</p>
                  </div>
                ) : (
                  <>
                    <svg className="w-10 h-10 mx-auto mb-3" style={{ color: "var(--text-muted)" }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                    </svg>
                    <p className="text-sm font-medium mb-1">Drop your PDF here</p>
                    <p className="text-xs" style={{ color: "var(--text-muted)" }}>or click to browse · max 10MB</p>
                  </>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf"
                  className="hidden"
                  onChange={(e) => { if (e.target.files?.[0]) handleFile(e.target.files[0]); }}
                />
              </div>

              {uploadError && (
                <p className="mt-3 text-sm text-red-400 text-center animate-fade-in">{uploadError}</p>
              )}

              <div className="mt-6 grid grid-cols-2 gap-2">
                {["Lecture slides", "Study notes", "Research papers", "Textbook chapters"].map((t) => (
                  <div key={t} className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs" style={{ background: "var(--bg-card)", border: "1px solid var(--border)", color: "var(--text-muted)" }}>
                    <span style={{ color: "var(--accent-light)" }}>✓</span> {t}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Chat area — shown when doc is loaded */}
        {doc && (
          <div className="flex flex-col flex-1 overflow-hidden">

            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-4 py-6 space-y-4">
              {messages.map((msg, i) => (
                <div key={i} className={`flex animate-fade-in ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                  {msg.role === "assistant" && (
                    <div className="w-7 h-7 rounded-lg flex items-center justify-center text-white text-xs font-bold flex-shrink-0 mr-3 mt-0.5" style={{ background: "var(--accent)" }}>
                      AI
                    </div>
                  )}
                  <div
                    className="max-w-[75%] px-4 py-3 rounded-2xl text-sm leading-relaxed"
                    style={msg.role === "user"
                      ? { background: "var(--accent)", color: "white", borderBottomRightRadius: "4px" }
                      : { background: "var(--bg-card)", border: "1px solid var(--border)", borderBottomLeftRadius: "4px", color: "var(--text)" }
                    }
                  >
                    {msg.role === "assistant" ? (
                      <div className="prose-chat" dangerouslySetInnerHTML={{ __html: formatMessage(msg.content) }} />
                    ) : (
                      msg.content
                    )}
                  </div>
                </div>
              ))}

              {thinking && (
                <div className="flex items-start animate-fade-in">
                  <div className="w-7 h-7 rounded-lg flex items-center justify-center text-white text-xs font-bold flex-shrink-0 mr-3" style={{ background: "var(--accent)" }}>
                    AI
                  </div>
                  <div className="px-4 py-3 rounded-2xl text-sm" style={{ background: "var(--bg-card)", border: "1px solid var(--border)", borderBottomLeftRadius: "4px" }}>
                    <div className="flex gap-1 items-center h-4">
                      {[0, 150, 300].map((d) => (
                        <div key={d} className="w-1.5 h-1.5 rounded-full animate-bounce" style={{ background: "var(--accent-light)", animationDelay: `${d}ms` }} />
                      ))}
                    </div>
                  </div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            {/* Quick prompts */}
            {messages.length <= 1 && (
              <div className="px-4 pb-2 flex flex-wrap gap-2">
                {quickPrompts.map((p) => (
                  <button
                    key={p}
                    onClick={() => { setInput(p); setTimeout(() => sendMessage(), 0); }}
                    className="px-3 py-1.5 rounded-full text-xs transition-all duration-200 hover:opacity-80"
                    style={{ background: "var(--bg-card)", border: "1px solid var(--border)", color: "var(--text-muted)" }}
                  >
                    {p}
                  </button>
                ))}
              </div>
            )}

            {/* Input box */}
            <div className="px-4 pb-4">
              <div className="flex items-end gap-3 p-3 rounded-xl border" style={{ background: "var(--bg-card)", borderColor: "var(--border)" }}>
                <textarea
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Ask anything about your document..."
                  rows={1}
                  className="flex-1 bg-transparent text-sm resize-none outline-none leading-relaxed max-h-32"
                  style={{ color: "var(--text)" }}
                />
                <button
                  onClick={sendMessage}
                  disabled={!input.trim() || thinking}
                  className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 transition-all duration-200 disabled:opacity-40"
                  style={{ background: "var(--accent)" }}
                >
                  <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h14M12 5l7 7-7 7" />
                  </svg>
                </button>
              </div>
              <p className="text-center text-xs mt-2" style={{ color: "var(--text-muted)" }}>
                Enter to send · Shift+Enter for new line · Answers based only on your document
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function formatMessage(text: string): string {
  return text
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.*?)\*/g, "<em>$1</em>")
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/^### (.+)$/gm, "<h3>$1</h3>")
    .replace(/^## (.+)$/gm, "<h2>$1</h2>")
    .replace(/^# (.+)$/gm, "<h1>$1</h1>")
    .replace(/^- (.+)$/gm, "<li>$1</li>")
    .replace(/^(\d+)\. (.+)$/gm, "<li>$2</li>")
    .replace(/(<li>.*<\/li>\n?)+/g, (m) => `<ul>${m}</ul>`)
    .replace(/\n\n/g, "</p><p>")
    .replace(/^(?!<[hul])(.+)$/gm, "<p>$1</p>")
    .replace(/<p><\/p>/g, "");
}
