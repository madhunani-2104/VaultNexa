import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  MessageSquare,
  X,
  Send,
  ShieldCheck,
  Sparkles,
  ArrowUpRight,
} from "lucide-react";

const QUICK_PROMPTS = [
  "How do I upload a file?",
  "VIEW vs DOWNLOAD?",
  "How does revocation work?",
  "How to verify audit logs?",
];

const KNOWLEDGE_BASE = [
  {
    keywords: ["upload", "file", "pdf", "png", "txt", "size", "format", "type", "magic"],
    answer:
      "You can upload PDF, PNG, JPEG, WebP, or UTF-8 TXT files up to 10 MB. Every upload is verified by MIME type, extension, and binary file signature (magic bytes) before being stored privately with zero public URLs.",
    actionLabel: "Go to My Documents",
    actionPath: "/documents",
  },
  {
    keywords: ["view", "download", "permission", "share", "access", "recipient", "grant"],
    answer:
      "When sharing a document by recipient email, choose VIEW (inline preview only — downloads are blocked server-side with 403) or DOWNLOAD (allows both inline preview and file download). Only the document owner can share or change permissions.",
    actionLabel: "Manage My Documents",
    actionPath: "/documents",
  },
  {
    keywords: ["revoke", "revocation", "remove", "stop", "cancel", "immediate"],
    answer:
      "Revoking access in the Share modal takes effect immediately. TrustVault re-checks active permissions in MongoDB on every view/download request, so previously used links return 403 Forbidden right away.",
    actionLabel: "Open My Documents",
    actionPath: "/documents",
  },
  {
    keywords: ["audit", "log", "hash", "chain", "sha", "tamper", "verify", "integrity"],
    answer:
      "TrustVault records LOGIN, LOGOUT, UPLOAD, SHARE, REVOKE, VIEW, DOWNLOAD, and DELETE in an append-only SHA-256 hash-chained ledger. Click 'Verify Hash Chain' on the Audit Trail page to cryptographically verify every sequence link.",
    actionLabel: "Open Audit Trail",
    actionPath: "/audit",
  },
  {
    keywords: ["shared with me", "received", "locked", "cannot download"],
    answer:
      "Files shared with your email appear in 'Shared With Me'. If you see a 'Locked' badge instead of Download, the owner granted VIEW-only access.",
    actionLabel: "Open Shared With Me",
    actionPath: "/shared",
  },
  {
    keywords: ["logout", "session", "password", "security", "delete"],
    answer:
      "Sessions are stored server-side in MongoDB and destroyed immediately on Sign Out. Only document owners can permanently delete a document, which also terminates all active shares.",
    actionLabel: "View Dashboard",
    actionPath: "/",
  },
];

function findReply(input) {
  const q = input.toLowerCase().trim();
  let best = null;
  let bestScore = 0;

  for (const item of KNOWLEDGE_BASE) {
    let score = 0;
    for (const kw of item.keywords) {
      if (q.includes(kw)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      best = item;
    }
  }

  if (best) return best;

  return {
    answer:
      "I can help with uploading documents, VIEW vs DOWNLOAD sharing, immediate access revocation, deleting files, and verifying the SHA-256 audit hash chain. Try one of the quick questions below!",
    actionLabel: null,
    actionPath: null,
  };
}

export default function HelpChatbot() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState([
    {
      id: "welcome",
      sender: "bot",
      text: "Hi! I'm the TrustVault Security Assistant. Ask me about private uploads, VIEW/DOWNLOAD sharing, instant revocation, or audit verification.",
    },
  ]);
  const endRef = useRef(null);
  const nextIdRef = useRef(1);
  const navigate = useNavigate();

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, open]);

  const sendQuestion = (text) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    const uid = nextIdRef.current++;
    const bid = nextIdRef.current++;

    const userMsg = {
      id: `u-${uid}`,
      sender: "user",
      text: trimmed,
    };

    const reply = findReply(trimmed);
    const botMsg = {
      id: `b-${bid}`,
      sender: "bot",
      text: reply.answer,
      actionLabel: reply.actionLabel,
      actionPath: reply.actionPath,
    };

    setMessages((prev) => [...prev, userMsg, botMsg]);
    setInput("");
  };

  return (
    <div className="fixed bottom-5 right-5 z-40">
      {open ? (
        <div className="flex h-[28rem] w-[22rem] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:w-96">
          <div className="flex items-center justify-between bg-gradient-to-r from-[#0B1221] to-[#1E1B4B] px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-600/30 text-violet-300">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold">TrustVault Assistant</p>
                <p className="text-[11px] text-violet-200/80">
                  Security & Workflow Guide
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg p-1 text-slate-300 hover:bg-white/10 hover:text-white"
              aria-label="Close assistant"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-3.5">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${
                  msg.sender === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-2xs ${
                    msg.sender === "user"
                      ? "rounded-br-xs bg-[#0B1221] text-white"
                      : "rounded-bl-xs border border-slate-200 bg-white text-slate-700"
                  }`}
                >
                  <p>{msg.text}</p>
                  {msg.actionPath && (
                    <button
                      type="button"
                      onClick={() => {
                        navigate(msg.actionPath);
                        setOpen(false);
                      }}
                      className="mt-2 inline-flex items-center gap-1 rounded-lg bg-violet-50 px-2.5 py-1 text-[11px] font-semibold text-violet-700 hover:bg-violet-100"
                    >
                      {msg.actionLabel}
                      <ArrowUpRight className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
            ))}
            <div ref={endRef} />
          </div>

          <div className="border-t border-slate-200 bg-white px-3 pt-2.5 pb-3">
            <div className="mb-2 flex flex-wrap gap-1.5">
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendQuestion(prompt)}
                  className="rounded-full border border-violet-200 bg-violet-50/70 px-2.5 py-0.5 text-[11px] font-medium text-violet-800 hover:bg-violet-100"
                >
                  {prompt}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendQuestion(input);
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about sharing, revocation, audit..."
                className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!input.trim()}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-violet-700 text-white hover:bg-violet-800 disabled:opacity-40"
                aria-label="Send question"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#0B1221] to-violet-700 px-4 py-3 text-xs font-semibold text-white shadow-xl shadow-violet-950/30 transition-transform hover:scale-105"
        >
          <Sparkles className="h-4 w-4 text-violet-200" />
          <span>Help Assistant</span>
          <MessageSquare className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
