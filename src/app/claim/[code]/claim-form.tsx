"use client";

import { useActionState } from "react";
import { claimCard, type ClaimState } from "@/app/claim/[code]/actions";
import { AlertIcon, CheckCircleIcon } from "@/components/icons";
import { SubmitButton } from "@/components/ui/submit-button";

const initialState: ClaimState = { status: "idle" };

export function ClaimForm({ code, email }: { code: string; email: string }) {
  const [state, formAction] = useActionState(claimCard, initialState);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="code" value={code} />

      {state.status === "error" && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-coral/20 bg-coral/[0.06] px-4 py-3 text-sm text-coral-deep">
          <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="leading-relaxed">{state.message}</p>
        </div>
      )}

      <SubmitButton
        variant="primary"
        size="lg"
        pendingLabel="Claiming your card…"
        className="w-full"
      >
        <CheckCircleIcon className="h-4 w-4" />
        Claim this card
      </SubmitButton>

      <p className="text-center text-xs leading-relaxed text-ink/35">
        Signed in as <span className="font-semibold text-ink/55">{email}</span>.
        You&apos;ll choose the destination next.
      </p>
    </form>
  );
}
