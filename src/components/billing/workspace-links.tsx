import Link from "next/link";
import { CopyButton } from "@/components/ui/copy-button";
import { ArrowUpRightIcon, LinkIcon, QrCodeIcon } from "@/components/icons";
import { cardClass } from "@/components/ui/styles";
import { formatNumber } from "@/lib/format";
import type { LinkRow } from "@/types/billing";

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
  }).format(new Date(value));
}

export function WorkspaceLinks({
  links,
  baseUrl,
}: {
  links: LinkRow[];
  baseUrl: string;
}) {
  const cleanBase = baseUrl.replace(/\/+$/, "");

  return (
    <section className="mt-8">
      <div className="mb-3 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <h2 className="font-display text-3xl text-ink">Dynamic links</h2>
          <p className="mt-0.5 text-xs text-ink/40">
            {links.length} {links.length === 1 ? "link" : "links"} · each one
            resolves rules at tap time
          </p>
        </div>
        <Link
          href="/demo"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-coral transition hover:gap-2.5"
        >
          Build another in the demo
          <ArrowUpRightIcon className="h-3.5 w-3.5" />
        </Link>
      </div>

      {links.length === 0 ? (
        <div className={cardClass + " flex flex-col items-start gap-3 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"}>
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-forest/10 text-forest">
              <QrCodeIcon className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-bold text-ink">
                Your first dynamic link lands here.
              </p>
              <p className="mt-0.5 max-w-md text-xs leading-relaxed text-ink/45">
                Build a café, clinic or retail setup in the demo, then claim it.
                After Razorpay confirms payment, TapLink creates the link
                automatically — no copy-paste step.
              </p>
            </div>
          </div>
          <Link
            href="/demo"
            className="shrink-0 rounded-full bg-ink px-4 py-2 text-xs font-bold text-cream transition hover:bg-forest-deep"
          >
            Try the demo
          </Link>
        </div>
      ) : (
        <div className="space-y-2.5">
          {links.map((link) => {
            const url = `${cleanBase}/${link.slug}`;
            return (
              <div
                key={link.id}
                className="flex flex-col gap-3 rounded-2xl border border-ink/10 bg-paper/90 p-4 shadow-[0_18px_50px_-38px_rgba(24,36,28,0.4)] sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-forest/10 text-forest">
                    <LinkIcon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-bold text-ink">
                        {link.label ?? "Dynamic link"}
                      </p>
                      {!link.is_active && (
                        <span className="rounded-full bg-coral/10 px-2 py-0.5 text-[0.55rem] font-bold uppercase tracking-[0.1em] text-coral-deep">
                          paused
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate font-mono text-[0.65rem] text-ink/40">
                      {url.replace(/^https?:\/\//, "")}
                    </p>
                    <p className="mt-1 text-[0.62rem] text-ink/35">
                      {formatNumber(link.tap_count)} taps
                      {link.last_tap_at
                        ? ` · last ${formatDate(link.last_tap_at)}`
                        : " · waiting for first tap"}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <CopyButton value={url} label="Copy link" />
                  <a
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-ink/15 bg-white/60 px-3.5 text-xs font-bold text-ink/60 transition hover:border-ink/25 hover:text-ink"
                  >
                    Open
                    <ArrowUpRightIcon className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
