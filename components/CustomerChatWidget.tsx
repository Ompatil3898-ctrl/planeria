"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { MessageCircle, Send, Sprout, X } from "lucide-react";
import { usePlaneriaStore } from "@/lib/store/cart-store";
import { usePlaneriaAuth } from "./PlaneriaProvider";

interface ChatMsg {
  id: string;
  threadId: string;
  senderId: string;
  senderRole: string;
  senderName: string;
  body: string;
  createdAt: string | number;
}

export default function CustomerChatWidget() {
  const staffPage = usePathname()==="/admin";
  const isChatOpen = usePlaneriaStore((s) => s.isChatOpen);
  const setChatOpen = usePlaneriaStore((s) => s.setChatOpen);
  const { user } = usePlaneriaAuth();
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [threadId, setThreadId] = useState<string | undefined>(undefined);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (staffPage || !isChatOpen || !user) return;
    const es = new EventSource("/api/chat/stream");
    es.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data) as {
          threads: Array<{ id: string }>;
          messages: ChatMsg[];
        };
        if (data.threads[0]?.id) setThreadId(data.threads[0].id);
        setMessages(data.messages || []);
      } catch {
        // ignore parse errors
      }
    };
    return () => es.close();
  }, [isChatOpen, user, staffPage]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, isChatOpen]);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || sending) return;
    setSending(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          threadId,
          subject: "Customer Nursery Support",
          body: draft.trim(),
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          threadId: string;
          message: ChatMsg;
        };
        setThreadId(data.threadId);
        setMessages((prev) => [...prev, data.message]);
        setDraft("");
      }
    } finally {
      setSending(false);
    }
  };

  if(staffPage)return null;
  return (
    <div className="fixed bottom-5 left-5 z-40">
      {!isChatOpen ? (
        <button
          type="button"
          onClick={() => setChatOpen(true)}
          className="flex cursor-pointer items-center gap-2 rounded-full border border-[#95d5b2]/45 bg-[#101c15]/90 px-4 py-2.5 text-xs font-semibold text-[#f5efe2] shadow-[0_12px_35px_rgba(0,0,0,0.6)] backdrop-blur-md transition hover:scale-105 hover:border-[#95d5b2]"
        >
          <MessageCircle className="h-4 w-4 text-[#95d5b2]" />
          <span>Ask a Botanist</span>
        </button>
      ) : (
        <div className="flex h-[min(420px,80svh)] w-[min(330px,calc(100vw-40px))] flex-col overflow-hidden rounded-2xl border border-[#f5efe2]/20 bg-[#0b110d] shadow-2xl sm:w-[360px]">
          <div className="flex items-center justify-between border-b border-[#f5efe2]/10 bg-[#121e17] px-4 py-3">
            <div className="flex items-center gap-2">
              <Sprout className="h-4 w-4 text-[#95d5b2]" />
              <div>
                <p className="text-xs font-semibold text-[#f5efe2]">
                  Planeria Live Care Desk
                </p>
                <p className="text-[10px] text-[#95d5b2]">
                  Real-time link to nursery admins
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setChatOpen(false)}
              aria-label="Close chat"
              className="rounded-full p-1 text-[#f5efe2]/70 hover:bg-[#f5efe2]/10"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {!user ? (
            <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
              <p className="text-sm font-medium text-[#f5efe2]">
                Sign in to chat live with our horticulturists
              </p>
              <p className="mt-1.5 text-xs text-[#f5efe2]/60">
                Get light diagnostics, repotting help, and instant order tracking.
              </p>
              <Link
                href="/login"
                onClick={() => setChatOpen(false)}
                className="mt-5 rounded-full bg-[#f5efe2] px-5 py-2 text-xs font-semibold text-[#151510]"
              >
                Sign In to Chat
              </Link>
            </div>
          ) : (
            <>
              <div className="flex-1 space-y-3 overflow-y-auto p-4 text-xs">
                {messages.length === 0 && (
                  <div className="rounded-xl border border-[#f5efe2]/10 bg-[#121b15] p-3 text-[#f5efe2]/75">
                    Welcome, {user.name.split(" ")[0]}! Ask about watering schedules, pet-safe swaps, or order updates.
                  </div>
                )}
                {messages.map((m) => {
                  const mine = m.senderId === user.id;
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${
                        mine ? "items-end" : "items-start"
                      }`}
                    >
                      <span className="mb-1 text-[10px] text-[#f5efe2]/45">
                        {mine ? "You" : m.senderName}
                      </span>
                      <div
                        className={`max-w-[82%] rounded-2xl px-3.5 py-2 leading-relaxed ${
                          mine
                            ? "bg-[#52b788] text-[#09120d]"
                            : "border border-[#f5efe2]/15 bg-[#152019] text-[#f5efe2]"
                        }`}
                      >
                        {m.body}
                      </div>
                    </div>
                  );
                })}
                <div ref={bottomRef} />
              </div>

              <form
                onSubmit={sendMessage}
                className="flex items-center gap-2 border-t border-[#f5efe2]/10 bg-[#080d0a] p-3"
              >
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Ask about plant care or orders..."
                  className="flex-1 rounded-full border border-[#f5efe2]/15 bg-[#101813] px-3.5 py-2 text-xs text-[#f5efe2] placeholder:text-[#f5efe2]/40 focus:border-[#95d5b2] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim()}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-[#f5efe2] text-[#151510] disabled:opacity-40"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </form>
            </>
          )}
        </div>
      )}
    </div>
  );
}
