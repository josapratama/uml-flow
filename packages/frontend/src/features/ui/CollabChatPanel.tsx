import React, { useState, useRef, useEffect } from "react";
import type { CollabChatMessage, CollabPeer } from "../../hooks/useCollabRoom";

interface Props {
  peers: CollabPeer[];
  messages: CollabChatMessage[];
  onSend: (text: string) => void;
}

export function CollabChatPanel({ peers, messages, onSend }: Props) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    onSend(text.trim());
    setText("");
  };

  return (
    <div className="fixed bottom-10 right-4 z-40">
      {open ? (
        <div className="w-72 bg-surface-2 border border-border rounded-xl shadow-2xl overflow-hidden flex flex-col">
          <div className="px-3 py-2 bg-surface-3 border-b border-border flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-text">
              <span>💬</span>
              <span>Collab Chat ({peers.length})</span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-text-muted hover:text-text text-sm leading-none"
            >
              ×
            </button>
          </div>
          <div className="p-2.5 space-y-2 max-h-60 overflow-y-auto text-xs">
            {messages.length === 0 ? (
              <div className="text-center text-text-muted py-4 text-[11px]">
                Belum ada pesan. Mulai diskusi dengan tim!
              </div>
            ) : (
              messages.map((m) =>
                m.isSystem ? (
                  <div key={m.id} className="text-center text-[10px] text-text-muted italic">
                    {m.text}
                  </div>
                ) : (
                  <div key={m.id} className="space-y-0.5">
                    <div className="text-[10px] font-semibold" style={{ color: m.color }}>
                      {m.senderName}
                    </div>
                    <div className="px-2.5 py-1.5 rounded-lg bg-surface-3 text-text break-words">
                      {m.text}
                    </div>
                  </div>
                ),
              )
            )}
            <div ref={endRef} />
          </div>
          <form onSubmit={handleSubmit} className="p-2 border-t border-border flex gap-1.5 bg-surface-3">
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Tulis pesan..."
              className="flex-1 px-2.5 py-1 text-xs bg-surface border border-border rounded text-text outline-none focus:border-accent"
            />
            <button
              type="submit"
              disabled={!text.trim()}
              className="px-2.5 py-1 text-xs font-medium bg-accent text-white rounded disabled:opacity-40"
            >
              Kirim
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="px-3 py-1.5 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-lg flex items-center gap-1.5"
        >
          <span>💬</span>
          <span>Chat ({peers.length})</span>
        </button>
      )}
    </div>
  );
}
