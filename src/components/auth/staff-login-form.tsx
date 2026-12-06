"use client";

import { useActionState } from "react";
import {
  signInStaff,
  type StaffLoginState,
} from "@/app/staff/login/actions";
import {
  AlertIcon,
  ArrowRightIcon,
  LockIcon,
  MailIcon,
} from "@/components/icons";
import { SubmitButton } from "@/components/ui/submit-button";
import { inputClass, labelClass } from "@/components/ui/styles";

const initialState: StaffLoginState = { status: "idle" };

export function StaffLoginForm({
  next,
  initialError,
}: {
  next: string;
  initialError?: string | null;
}) {
  const [state, action] = useActionState(signInStaff, initialState);
  const errorMessage =
    state.status === "error" ? state.message : initialError || null;

  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="next" value={next} />

      {errorMessage && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-coral/20 bg-coral/[0.06] px-4 py-3 text-sm text-coral-deep">
          <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="leading-relaxed">{errorMessage}</p>
        </div>
      )}

      <div>
        <label htmlFor="staff-identifier" className={labelClass}>
          Email or mobile number
        </label>
        <div className="relative">
          <MailIcon className="pointer-events-none absolute left-4 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-ink/30" />
          <input
            id="staff-identifier"
            name="identifier"
            type="text"
            inputMode="text"
            autoComplete="username"
            required
            maxLength={254}
            placeholder="you@venue.com or 98765 43210"
            className={`${inputClass} pl-11`}
          />
        </div>
      </div>

      <div>
        <label htmlFor="staff-credential" className={labelClass}>
          Password or PIN
        </label>
        <div className="relative">
          <LockIcon className="pointer-events-none absolute left-4 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-ink/30" />
          <input
            id="staff-credential"
            name="credential"
            type="password"
            inputMode="text"
            autoComplete="current-password"
            required
            maxLength={256}
            placeholder="Your password or 4–8 digit PIN"
            className={`${inputClass} pl-11`}
          />
        </div>
      </div>

      <SubmitButton
        variant="primary"
        size="lg"
        pendingLabel="Signing in…"
        className="w-full"
      >
        Sign in to the floor
        <ArrowRightIcon className="h-4 w-4" />
      </SubmitButton>
    </form>
  );
}
