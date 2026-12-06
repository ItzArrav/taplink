"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRightIcon } from "@/components/icons";
import { buttonClass, inputClass } from "@/components/ui/styles";

export function CodeJumpForm({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalized = code.trim().toLowerCase().replace(/^\/?c\//, "");
    if (!/^(?:\d{1,12}|[a-z0-9]{6,8})$/.test(normalized)) {
      setError("Enter the card number or code printed on your card.");
      return;
    }
    setError(null);
    router.push(`/c/${normalized}`);
  }

  return (
    <form onSubmit={handleSubmit} className="w-full">
      <div className={compact ? "flex gap-2" : "flex flex-col gap-2 sm:flex-row"}>
        <input
          value={code}
          onChange={(event) => setCode(event.target.value)}
          placeholder="Card number or code, e.g. 001"
          aria-label="Card number or code"
          maxLength={12}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className={`${inputClass} font-mono tracking-wide`}
        />
        <button
          type="submit"
          className={buttonClass("primary", "md", "shrink-0")}
        >
          Claim card
          <ArrowRightIcon className="h-4 w-4" />
        </button>
      </div>
      {error && <p className="mt-2 text-xs text-coral-deep">{error}</p>}
    </form>
  );
}
