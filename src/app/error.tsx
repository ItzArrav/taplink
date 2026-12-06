"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertIcon } from "@/components/icons";
import { buttonClass } from "@/components/ui/styles";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-cream px-5">
      <div className="w-full max-w-md rounded-[2rem] border border-ink/10 bg-paper p-8 text-center shadow-soft">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-coral/10 text-coral">
          <AlertIcon className="h-6 w-6" />
        </span>
        <h1 className="mt-5 font-display text-3xl text-ink">
          Something missed the tap.
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-ink/50">
          This page hit an unexpected error. You can try again, or head back
          home.
        </p>
        <div className="mt-6 flex justify-center gap-2">
          <button
            type="button"
            onClick={reset}
            className={buttonClass("primary", "md")}
          >
            Try again
          </button>
          <Link href="/" className={buttonClass("secondary", "md")}>
            Back home
          </Link>
        </div>
      </div>
    </div>
  );
}
