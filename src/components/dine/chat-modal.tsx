"use client";

import { useEffect, useRef, useState } from "react";
import type { GuestMessage } from "@/types/database";
import { buttonClass, inputClass } from "@/components/ui/styles";
import { cn } from "@/lib/cn";

function timeLabel(value: string) {
  return new Date(value).toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
  });
}

export function ChatModal({
  title,
  subtitle,
  messages,
  senderRole,
  sending,
  onSend,
  onClose,
}: {
  title: string;
  subtitle: string;
  messages: GuestMessage[];
  senderRole: "guest" | "staff";
  sending: boolean;
  onSend: (body: string) => void | Promise<void>;
  onClose: () => void;
}) {
  const [body, setBody] = useState("");
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const node = scrollRef.current;
    if (node) {
      node.scrollTop = node.scrollHeight;
    }
  }, [messages.length]);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[75] grid place-items-center bg-ink/55 p-4 backdrop-blur-sm">
      <div className="relative flex h-[80dvh] w-full max-w-xl flex-col overflow-hidden rounded-[2rem] border border-ink/10 bg-cream shadow-2xl sm:h-[72dvh]">
        <div className="flex items-start justify-between gap-4 border-b border-ink/10 bg-paper/90 p-5 sm:p-6">
          <div>
            <p className="text-[0.62rem] font-bold uppercase tracking-[0.16em] text-coral">
              Table chat
            </p>
            <h2 className="mt-1 font-display text-2xl leading-tight text-ink">
              {title}
            </h2>
            <p className="mt-1 text-sm text-ink/45">{subtitle}</p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-ink/10 bg-paper text-xl text-ink/50 transition hover:text-ink"
            aria-label="Close chat"
          >
            ×
          </button>
        </div>

        <div
          ref={scrollRef}
          className="flex-1 space-y-3 overflow-y-auto p-4 sm:p-6"
        >
          {messages.length === 0 ? (
            <div className="grid h-full place-items-center rounded-2xl border border-dashed border-ink/15 bg-paper/50 p-8 text-center">
              <p className="font-display text-xl text-ink/55">
                No messages yet.
              </p>
              <p className="mt-1 text-xs text-ink/35">
                Say hello or ask for anything you need.
              </p>
            </div>
          ) : (
            messages.map((message) => {
              const isMine = message.sender === senderRole;
              return (
                <div
                  key={message.id}
                  className={cn(
                    "flex flex-col gap-1",
                    isMine ? "items-end" : "items-start",
                  )}
                >
                  <div
                    className={cn(
                      "max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-sm",
                      isMine
                        ? "bg-forest text-cream"
                        : "border border-ink/10 bg-paper text-ink",
                    )}
                  >
                    {message.body}
                  </div>
                  <p className="px-1 text-[0.6rem] font-semibold text-ink/30">
                    {message.sender_name ?? "Guest"} · {timeLabel(message.created_at)}
                  </p>
                </div>
              );
            })
          )}
        </div>

        <div className="pb-safe-chat border-t border-ink/10 bg-paper/90 p-4 sm:p-5">
          <form
            className="flex items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              const trimmed = body.trim();
              if (!trimmed || sending) return;
              void onSend(trimmed);
              setBody("");
            }}
          >
            <textarea
              value={body}
              onChange={(event) => setBody(event.target.value.slice(0, 1000))}
              rows={2}
              placeholder="Write a message…"
              className={cn(inputClass, "min-h-[3rem] flex-1 resize-none")}
              aria-label="Chat message"
            />
            <button
              type="submit"
              disabled={sending || body.trim().length === 0}
              className={buttonClass("primary", "md", "h-11")}
            >
              {sending ? "Sending…" : "Send"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
