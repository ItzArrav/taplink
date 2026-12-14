"use client";

import { useState, useTransition } from "react";
import { buttonClass } from "@/components/ui/styles";
import { regenerateRecoveryCodesAction } from "./actions";

export function TwoFactorSecurity({
  enabled,
  enabledAt,
}: {
  enabled: boolean;
  enabledAt: string | null;
}) {
  const [codes, setCodes] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function regenerate() {
    setError(null);
    startTransition(async () => {
      const result = await regenerateRecoveryCodesAction();
      if (result.ok) {
        setCodes(result.codes);
      } else {
        setError(result.error);
      }
    });
  }

  return (
    <section className="rounded-xl border border-ink/10 bg-paper p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-ink/40">Superadmin</p>
          <h2 className="mt-1 text-lg font-semibold text-ink">
            Two-factor authentication
          </h2>
        </div>
        <span
          className={
            enabled
              ? "rounded-md bg-forest/10 px-2 py-0.5 text-[11px] font-medium text-forest"
              : "rounded-md bg-coral/10 px-2 py-0.5 text-[11px] font-medium text-coral-deep"
          }
        >
          {enabled ? "Enabled" : "Not enabled"}
        </span>
      </div>

      <p className="mt-3 text-xs leading-relaxed text-ink/50">
        {enabled
          ? `Authenticator required at every superadmin sign-in${
              enabledAt ? ` since ${enabledAt}` : ""
            }.`
          : "You will be asked to set up an authenticator the next time you sign in."}
      </p>

      {error && (
        <p
          role="alert"
          className="mt-3 rounded-lg border border-coral/20 bg-coral/[0.06] px-3 py-2 text-xs text-coral-deep"
        >
          {error}
        </p>
      )}

      {codes ? (
        <div className="mt-3 rounded-lg border border-forest/20 bg-forest/[0.04] p-3">
          <p className="text-xs font-semibold text-forest">
            Save these recovery codes now. They are shown once.
          </p>
          <ul className="mt-2 grid grid-cols-2 gap-1 font-mono text-[11px] text-ink/70">
            {codes.map((code) => (
              <li key={code}>{code}</li>
            ))}
          </ul>
        </div>
      ) : (
        <button
          type="button"
          onClick={regenerate}
          disabled={!enabled || pending}
          className={buttonClass("secondary", "sm", "mt-4")}
        >
          {pending ? "Generating…" : "Generate new recovery codes"}
        </button>
      )}
    </section>
  );
}
