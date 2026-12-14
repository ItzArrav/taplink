import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";
import {
  ArrowRightIcon,
  LockIcon,
  ShieldIcon,
  SparkleIcon,
} from "@/components/icons";
import { buttonClass } from "@/components/ui/styles";
import { getPublicLink } from "@/lib/billing/workspace-service";
import { parseDemoConfig } from "@/lib/demo/schema";
import { isSafeHttpUrl } from "@/lib/urls";

export const metadata: Metadata = {
  title: "TapLink paused",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function PausedPage({
  searchParams,
}: {
  searchParams: Promise<{ slug?: string }>;
}) {
  const params = await searchParams;
  const slug = params.slug?.trim().toLowerCase() ?? "";
  const link = slug ? await getPublicLink(slug) : null;
  const config = link ? parseDemoConfig(link.rules) : null;

  const businessName =
    config?.businessName ?? link?.label ?? link?.workspace.name ?? "This business";
  const fallback =
    config?.fallbackUrl && isSafeHttpUrl(config.fallbackUrl)
      ? config.fallbackUrl
      : null;

  return (
    <div className="flex min-h-screen flex-col bg-cream">
      <header className="container-page flex h-20 items-center justify-between">
        <Logo />
        <Link
          href="/"
          className="text-xs font-semibold text-ink/40 transition hover:text-ink"
        >
          Back to TapLink
        </Link>
      </header>

      <main
        id="main"
        className="container-page flex flex-1 items-center justify-center py-12"
      >
        <div className="w-full max-w-lg">
          <div className="relative overflow-hidden rounded-xl border border-ink/10 bg-paper/90 p-7 text-center shadow-sm sm:p-10">
            <span className="relative mx-auto grid h-16 w-16 place-items-center rounded-lg bg-forest/10 text-forest">
              <LockIcon className="h-7 w-7" />
            </span>
            <p className="relative mt-5 text-[0.66rem] font-semibold text-ink/35">
              TapLink paused
            </p>
            <h1 className="relative mt-2 text-balance text-3xl leading-tight text-ink sm:text-4xl">
              {businessName}&apos;s link is taking a short break.
            </h1>
            <p className="relative mx-auto mt-3 max-w-sm text-sm leading-relaxed text-ink/50">
              The business is updating its TapLink subscription. Their links and
              tap history are safe — this page will redirect again as soon as the
              plan is active.
            </p>

            <div className="relative mt-6 flex flex-col justify-center gap-2.5 sm:flex-row">
              {fallback && (
                <a
                  href={fallback}
                  className={buttonClass("primary", "md")}
                  rel="noreferrer"
                >
                  Visit {businessName}
                  <ArrowRightIcon className="h-4 w-4" />
                </a>
              )}
              <Link href="/" className={buttonClass("secondary", "md")}>
                <SparkleIcon className="h-4 w-4" />
                Explore TapLink
              </Link>
            </div>

            <div className="relative mt-7 flex items-start gap-2.5 rounded-2xl border border-ink/10 bg-cream/50 p-4 text-left">
              <ShieldIcon className="mt-0.5 h-4 w-4 shrink-0 text-forest" />
              <p className="text-xs leading-relaxed text-ink/45">
                Run this business? Sign in to your dashboard to update billing.
                Nothing has been deleted.
              </p>
            </div>
          </div>

          <p className="mt-5 text-center text-xs text-ink/35">
            <Link
              href="/login?next=/dashboard"
              className="font-semibold text-coral transition hover:text-coral-deep"
            >
              Owner sign in
            </Link>{" "}
            · TapLink keeps your destinations live when you are.
          </p>
        </div>
      </main>
    </div>
  );
}
