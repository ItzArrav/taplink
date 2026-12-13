import Link from "next/link";
import { Logo } from "@/components/logo";

export function SiteFooter() {
  return (
    <footer className="border-t border-ink/10 bg-cream">
      <div className="container-page py-10 sm:py-12">
        <div className="flex flex-col gap-8 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <Logo />
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-ink/50">
              One permanent tap for cafés, restaurants and the businesses people
              keep coming back to.
            </p>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-3 text-sm font-semibold text-ink/55">
            <Link className="transition hover:text-ink" href="/login">
              Owner sign in
            </Link>
            <Link className="transition hover:text-ink" href="/admin/login">
              Admin
            </Link>
            <Link className="transition hover:text-ink" href="/#how-it-works">
              How it works
            </Link>
            <Link className="transition hover:text-ink" href="/shop">
              Hardware
            </Link>
            <Link className="transition hover:text-ink" href="/#pricing">
              Pricing
            </Link>
            <Link className="transition hover:text-ink" href="/privacy">
              Privacy
            </Link>
            <Link className="transition hover:text-ink" href="/terms">
              Terms
            </Link>
            <Link className="transition hover:text-ink" href="/refunds">
              Refunds
            </Link>
            <Link className="transition hover:text-ink" href="/abuse">
              Report abuse
            </Link>
          </div>
        </div>
        <div className="mt-10 flex flex-col gap-2 border-t border-ink/10 pt-6 text-xs text-ink/40 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} TapLink. Made for the corner of the internet that is actually on a corner.</p>
          <p>NFC + QR · 302 forever</p>
        </div>
      </div>
    </footer>
  );
}
