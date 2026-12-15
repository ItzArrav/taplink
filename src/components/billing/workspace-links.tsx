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
          <h2 className="text-2xl font-medium text-ink">Dynamic links</h2>
          <p className="mt-1 text-xs text-ink/45">
            {links.length} {links.length === 1 ? "link" : "links"} · each one
            resolves rules at tap time
          </p>
        </div>
        <Link
          href="/demo"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-forest transition hover:text-forest-deep"
        >
          Build another in the demo
          <ArrowUpRightIcon className="h-3.5 w-3.5" />
        </Link>
      </div>

      {links.length === 0 ? (
        <div className={cardClass + " flex flex-col items-start gap-3 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"}>
          <div className="flex items-start gap-3">
            <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-md border border-ink/10 text-forest">
              <QrCodeIcon className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-medium text-ink">
                Your first dynamic link lands here.
              </p>
              <p className="mt-0.5 max-w-md text-xs leading-relaxed text-ink/50">
                Build a cafe, clinic or retail setup in the demo, then claim it.
                After Razorpay confirms payment, TapLink creates the link
                automatically — no copy-paste step.
              </p>
            </div>
          </div>
          <Link
            href="/demo"
            className="shrink-0 rounded-lg bg-forest-deep px-4 py-2 text-xs font-medium text-cream transition hover:bg-forest"
          >
            Try the demo
          </Link>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-ink/10 bg-paper">
          {links.map((link) => {
            const url = `${cleanBase}/${link.slug}`;
            return (
              <div
                key={link.id}
                className="flex flex-col gap-3 border-b border-ink/[0.07] p-4 last:border-b-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-md border border-ink/10 text-forest">
                    <LinkIcon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-medium text-ink">
                        {link.label ?? "Dynamic link"}
                      </p>
                      {!link.is_active && (
                        <span className="stamp text-coral-deep">Paused</span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate font-mono text-[0.72rem] text-ink/45">
                      {url.replace(/^https?:\/\//, "")}
                    </p>
                    <p className="mt-1 text-[0.72rem] text-ink/40">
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
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-ink/15 bg-white/60 px-3.5 text-xs font-medium text-ink/60 transition hover:border-ink/25 hover:text-ink"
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
