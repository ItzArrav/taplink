import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { ArrowRightIcon } from "@/components/icons";
import { buttonClass } from "@/components/ui/styles";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-cream">
      <header className="container-page flex h-20 items-center justify-between">
        <Logo />
        <Link
          href="/"
          className="text-xs font-bold uppercase tracking-[0.12em] text-ink/40 transition hover:text-ink"
        >
          Home
        </Link>
      </header>
      <main id="main" className="container-page flex flex-1 items-center justify-center py-12">
        <div className="text-center">
          <p className="text-[0.68rem] font-bold uppercase tracking-[0.2em] text-coral">
            404
          </p>
          <h1 className="mt-3 font-display text-5xl text-ink sm:text-6xl">
            This page tapped out.
          </h1>
          <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-ink/50">
            The page you&apos;re looking for doesn&apos;t exist. Your cards are
            still exactly where you left them.
          </p>
          <Link href="/" className={buttonClass("primary", "md", "mt-7")}>
            Back home
            <ArrowRightIcon className="h-4 w-4" />
          </Link>
        </div>
      </main>
    </div>
  );
}
