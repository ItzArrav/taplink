"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertIcon, LogOutIcon, ShieldIcon } from "@/components/icons";
import { buttonClass } from "@/components/ui/styles";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/cn";
import {
  revokeOtherSessionsAction,
  revokeSessionAction,
} from "./actions";

export type SessionRecord = {
  id: string;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  ipAddress: string | null;
  userAgent: string | null;
};

function browserLabel(userAgent: string | null) {
  if (!userAgent) return "Unknown device";
  if (/iphone|ipad|ipod/i.test(userAgent)) return "iPhone / iPad";
  if (/android/i.test(userAgent)) return "Android device";
  if (/windows/i.test(userAgent)) return "Windows browser";
  if (/macintosh|mac os/i.test(userAgent)) return "Mac browser";
  if (/linux/i.test(userAgent)) return "Linux browser";
  return "Browser session";
}

export function SessionList({
  sessions,
  currentSessionId,
}: {
  sessions: SessionRecord[];
  currentSessionId: string | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  async function revokeOthers() {
    if (busy) return;
    setBusy("others");
    const result = await revokeOtherSessionsAction();
    setBusy(null);
    if (!result.ok) {
      setMessage({ tone: "error", text: result.error });
      return;
    }
    setMessage({
      tone: "success",
      text:
        result.count && result.count > 0
          ? `${result.count} other session${result.count === 1 ? "" : "s"} signed out.`
          : "No other active sessions.",
    });
    router.refresh();
  }

  async function revoke(sessionId: string) {
    if (busy) return;
    setBusy(sessionId);
    const result = await revokeSessionAction(sessionId);
    setBusy(null);
    if (!result.ok) {
      setMessage({ tone: "error", text: result.error });
      return;
    }
    setMessage({ tone: "success", text: "Session signed out." });
    router.refresh();
  }

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[0.62rem] font-bold uppercase tracking-[0.18em] text-coral">
            Account security
          </p>
          <h1 className="mt-1 font-display text-4xl leading-none text-ink sm:text-5xl">
            Active sessions.
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink/45">
            Sessions expire automatically after inactivity. Sign out of devices
            you no longer use, or sign out everywhere else at once.
          </p>
        </div>
        <button
          type="button"
          disabled={Boolean(busy)}
          onClick={() => void revokeOthers()}
          className={buttonClass("secondary", "sm")}
        >
          <ShieldIcon className="h-4 w-4" />
          {busy === "others" ? "Signing out…" : "Sign out other devices"}
        </button>
      </div>

      {message && (
        <div
          className={cn(
            "mt-5 flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-sm",
            message.tone === "success"
              ? "border-forest/20 bg-forest/[0.06] text-forest"
              : "border-coral/20 bg-coral/[0.06] text-coral-deep",
          )}
        >
          {message.tone === "error" && (
            <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <p>{message.text}</p>
        </div>
      )}

      <div className="mt-6 overflow-hidden rounded-[1.6rem] border border-ink/10 bg-paper/80">
        <div className="grid gap-3 bg-ink/[0.03] px-4 py-3 text-[0.6rem] font-bold uppercase tracking-[0.14em] text-ink/35 sm:grid-cols-[1.3fr_0.7fr_0.7fr_auto]">
          <span>Device</span>
          <span className="hidden sm:block">IP</span>
          <span className="hidden sm:block">Last active</span>
          <span className="hidden text-right sm:block">Action</span>
        </div>
        <div className="divide-y divide-ink/5">
          {sessions.map((session) => {
            const current = session.id === currentSessionId;
            return (
              <div
                key={session.id}
                className="grid gap-2 px-4 py-4 sm:grid-cols-[1.3fr_0.7fr_0.7fr_auto] sm:items-center"
              >
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-ink">
                    {browserLabel(session.userAgent)}
                    {current && (
                      <span className="rounded-full bg-forest/10 px-2 py-0.5 text-[0.55rem] font-bold uppercase tracking-[0.08em] text-forest">
                        This device
                      </span>
                    )}
                  </p>
                  <p className="mt-1 line-clamp-2 text-[0.65rem] leading-relaxed text-ink/35">
                    {session.userAgent || "No browser identifier"}
                  </p>
                </div>
                <p className="text-xs text-ink/45">
                  {session.ipAddress ?? "Unknown IP"}
                </p>
                <p className="text-xs text-ink/45">
                  {formatDateTime(session.lastSeenAt)}
                </p>
                <div className="sm:text-right">
                  {current ? (
                    <span className="text-[0.65rem] font-semibold text-ink/30">
                      Current session
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={Boolean(busy)}
                      onClick={() => void revoke(session.id)}
                      className={buttonClass("danger", "sm")}
                    >
                      <LogOutIcon className="h-3.5 w-3.5" />
                      {busy === session.id ? "Signing out…" : "Sign out"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-5 rounded-2xl border border-ink/10 bg-cream/60 p-4 text-xs leading-relaxed text-ink/45">
        All sessions also require a valid password or PIN for staff accounts.
        Accounts that are deactivated or have their role or permissions changed
        are signed out automatically.
      </div>
    </div>
  );
}
