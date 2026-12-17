"use client";

import { useActionState } from "react";
import { buttonClass, inputClass, labelClass } from "@/components/ui/styles";
import {
  resendEmailOtp,
  verifyEmailOtpLogin,
  type OtpState,
} from "./actions";

const idleState: OtpState = { status: "idle" };

export function TwoFactorForm({
  initialError,
}: {
  initialError?: string | null;
}) {
  const initialState: OtpState = initialError
    ? { status: "error", message: initialError }
    : idleState;
  const [state, action, pending] = useActionState(
    verifyEmailOtpLogin,
    initialState,
  );
  const [resendState, resendAction, resendPending] = useActionState(
    resendEmailOtp,
    idleState,
  );

  return (
    <div className="mt-6">
      <form action={action} className="space-y-4">
        {state.status === "error" && (
          <p
            role="alert"
            className="rounded-lg border border-coral/20 bg-coral/[0.06] px-3 py-2 text-sm text-coral-deep"
          >
            {state.message}
          </p>
        )}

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
            placeholder="000000"
            className={`${inputClass} font-mono tracking-[0.2em]`}
          />
        </div>

        <button
          type="submit"
          disabled={pending}
          className={buttonClass("primary", "md", "w-full")}
        >
          {pending ? "Verifying…" : "Verify and sign in"}
        </button>
      </form>

      <form action={resendAction} className="mt-4 space-y-2">
        {resendState.status === "resent" && (
          <p
            role="status"
            className="rounded-lg border border-forest/20 bg-forest/[0.05] px-3 py-2 text-xs leading-relaxed text-forest"
          >
            {resendState.message}
          </p>
        )}
        {resendState.status === "error" && (
          <p
            role="alert"
            className="rounded-lg border border-coral/20 bg-coral/[0.06] px-3 py-2 text-xs leading-relaxed text-coral-deep"
          >
            {resendState.message}
          </p>
        )}
        <button
          type="submit"
          disabled={resendPending}
          className="w-full text-center text-xs font-medium text-ink/45 underline-offset-2 transition hover:text-ink hover:underline disabled:opacity-55"
        >
          {resendPending ? "Sending a new code…" : "Send a new code"}
        </button>
      </form>
    </div>
  );
}
