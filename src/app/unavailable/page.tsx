import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";
import {
  AlertIcon,
  ArrowRightIcon,
  HelpIcon,
  LockIcon,
  QrCodeIcon,
} from "@/components/icons";
import { buttonClass } from "@/components/ui/styles";

export const metadata: Metadata = {
  title: "Card unavailable",
  robots: { index: false, follow: false },
};

const REASONS = {
  disabled: {
    icon: <LockIcon className="h-7 w-7" />,
    eyebrow: "Card paused",
    title: "This card is taking a little break.",
    body: "The business has temporarily disabled this TapLink. Nothing is wrong with your phone — try again later or head to their main website.",
    accent: "bg-coral/10 text-coral",
  },
  unknown: {
    icon: <HelpIcon className="h-7 w-7" />,
    eyebrow: "Link not found",
    title: "This tap doesn't point anywhere yet.",
    body: "The card code may be mistyped, or the card hasn't been printed correctly. Check the code and try again.",
    accent: "bg-sand/70 text-ink/60",
  },
  setup: {
    icon: <AlertIcon className="h-7 w-7" />,
    eyebrow: "Almost ready",
    title: "This card is still being set up.",
    body: "The owner has claimed the card but hasn't chosen a destination yet. Check back in a moment.",
    accent: "bg-forest/10 text-forest",
  },
  rate: {
    icon: <AlertIcon className="h-7 w-7" />,
    eyebrow: "Too many taps",
    title: "Slow down for a second.",
    body: "We've seen a lot of requests from this connection. Give it a minute, then tap the card again.",
    accent: "bg-coral/10 text-coral",
  },
  table: {
    icon: <QrCodeIcon className="h-7 w-7" />,
    eyebrow: "Table not found",
    title: "This table link isn't active.",
    body: "Ask a staff member to check the table's QR stand, or scan the code again. The menu may have moved to a new table.",
    accent: "bg-coral/10 text-coral",
  },
  error: {
    icon: <AlertIcon className="h-7 w-7" />,
    eyebrow: "Temporary hiccup",
    title: "We couldn't complete that tap.",
    body: "Something went wrong on our side. Try once more — if it keeps happening, the business can check the card in their dashboard.",
    accent: "bg-coral/10 text-coral",
  },
} as const;

type ReasonKey = keyof typeof REASONS;

export default async function UnavailablePage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string; code?: string }>;
}) {
  const params = await searchParams;
  const reason: ReasonKey =
    params.reason && params.reason in REASONS
      ? (params.reason as ReasonKey)
      : "unknown";
  const content = REASONS[reason];
  const code = params.code?.replace(/[^a-z0-9]/gi, "").slice(0, 8);

  return (
    <div className="flex min-h-screen flex-col bg-cream">
      <header className="container-page flex h-20 items-center justify-between">
        <Logo />
        <Link
          href="/"
          className="text-xs font-bold uppercase tracking-[0.12em] text-ink/40 transition hover:text-ink"
        >
          Back to home
        </Link>
      </header>

      <main
        id="main"
        className="container-page flex flex-1 items-center justify-center py-12"
      >
        <div className="w-full max-w-lg">
          <div className="relative overflow-hidden rounded-[2rem] border border-ink/10 bg-paper/90 p-7 text-center shadow-soft sm:p-10">
            <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-lime/30 blur-3xl" />
            <span
              className={`relative mx-auto grid h-16 w-16 place-items-center rounded-[1.35rem] ${content.accent}`}
            >
              {content.icon}
            </span>
            <p className="relative mt-5 text-[0.66rem] font-bold uppercase tracking-[0.18em] text-ink/35">
              {content.eyebrow}
            </p>
            <h1 className="relative mt-2 text-balance font-display text-3xl leading-tight text-ink sm:text-4xl">
              {content.title}
            </h1>
            <p className="relative mx-auto mt-3 max-w-sm text-sm leading-relaxed text-ink/50">
              {content.body}
            </p>
            {code && (
              <p className="relative mt-4 inline-flex rounded-full border border-ink/10 bg-white/50 px-3 py-1 font-mono text-[0.65rem] text-ink/35">
                code {code}
              </p>
            )}

            <div className="relative mt-7 flex flex-col justify-center gap-2.5 sm:flex-row">
              <Link href="/" className={buttonClass("primary", "md")}>
                Go to TapLink
                <ArrowRightIcon className="h-4 w-4" />
              </Link>
              <Link
                href="/login?next=/dashboard"
                className={buttonClass("secondary", "md")}
              >
                Owner sign in
              </Link>
            </div>
          </div>

          <p className="mt-5 text-center text-xs text-ink/35">
            If you run this business, sign in to check the card&apos;s status.
          </p>
        </div>
      </main>
    </div>
  );
}
