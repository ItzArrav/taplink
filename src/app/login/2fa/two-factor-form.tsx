"use client";

import { useActionState, useState } from "react";
import { buttonClass, inputClass, labelClass } from "@/components/ui/styles";
import { verifyTotpLogin, type TotpState } from "./actions";

const initialState: TotpState = { status: "idle" };

export function TwoFactorForm({
  enrolling,
  ready,
}: {
  enrolling: boolean;
  ready: boolean;
}) {
  const [state, action, pending] = useActionState(
    verifyTotpLogin,
    initialState,
  );
  const [useRecovery, setUseRecovery] = useState(false);

  if (!ready) return null;

  return (
    <form action={action} className="mt-6 space-y-4">
      {state.status === "error" && (
        <p
          role="alert"
          className="rounded-lg border border-coral/20 bg-coral/[0.06] px-3 py-2 text-sm text-coral-deep"
        >
          {state.message}
        </p>
      )}

      {useRecovery && !enrolling ? (
        <div>
          <label htmlFor="recovery" className={labelClass}>
            Recovery code
          </label>
          <input
            id="recovery"
            name="recovery"
            type="text"
            autoComplete="one-time-code"
            autoCapitalize="characters"
            spellCheck={false}
            required
            maxLength={32}
            placeholder="XXXXX-XXXXX"
            className={`${inputClass} font-mono`}
          />
        </div>
      ) : (
        <div>
          <label htmlFor="code" className={labelClass}>
            6-digit code
          </label>
          <input
            id="code"
            name="code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            required
            maxLength={6}
            placeholder="123456"
            className={`${inputClass} font-mono tracking-[0.2em]`}
          />
        </div>
      )}

      <button
        type="submit"
        disabled={pending}
        className={buttonClass("primary", "md", "w-full")}
      >
        {pending
          ? "Verifying…"
          : enrolling
            ? "Enable 2FA and sign in"
            : "Verify and sign in"}
      </button>

      {!enrolling && (
        <button
          type="button"
          onClick={() => setUseRecovery((value) => !value)}
          className="w-full text-center text-xs font-medium text-ink/45 underline-offset-2 transition hover:text-ink hover:underline"
        >
          {useRecovery ? "Use authenticator code" : "Use a recovery code"}
        </button>
      )}
    </form>
  );
}
