import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PrintButton } from "@/components/print-button";
import { buttonClass } from "@/components/ui/styles";
import { getBaseUrl } from "@/lib/app-url";
import {
  canAccessVenue,
  getCurrentProfile,
  getVenueForProfile,
  hasVenuePermission,
} from "@/lib/auth";
import { prisma } from "@/lib/db";
import { staffLandingPath } from "@/lib/staff";

export const metadata: Metadata = {
  title: "Stand card | TapLink",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function StandCardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const profile = await getCurrentProfile();
  if (!profile) redirect(`/login?next=/venue/links/${id}/card`);
  if (!hasVenuePermission(profile, "menu")) {
    redirect(staffLandingPath(profile.permissions));
  }

  const venue = await getVenueForProfile(profile);
  if (!venue || !(await canAccessVenue(profile, venue.id, ["menu"]))) {
    notFound();
  }

  const link = await prisma.shortLink.findFirst({
    where: { id, venueId: venue.id },
    include: {
      table: { select: { name: true, code: true, zone: true } },
    },
  });
  if (!link) notFound();

  const baseUrl = await getBaseUrl();
  const url = `${baseUrl.replace(/\/+$/, "")}/s/${link.slug}`;
  const qrSrc = `/api/qr?value=${encodeURIComponent(url)}&format=png&size=1200`;
  const title =
    link.label?.trim() ||
    link.table?.name ||
    (link.table?.code ? `Table ${link.table.code}` : `Stand ${link.slug}`);

  return (
    <div className="min-h-screen bg-cream px-4 py-8 print:bg-white print:p-0">
      <style>{`
        @media print {
          body * { visibility: visible !important; }
          .no-print { display: none !important; }
          body { background: #fff !important; }
          .stand-card {
            box-shadow: none !important;
            border: 1px solid #d7d1c4 !important;
            break-inside: avoid;
          }
          @page { size: A5; margin: 10mm; }
        }
      `}</style>

      <div className="mx-auto flex max-w-md flex-col items-center gap-5">
        <div className="no-print flex w-full items-center justify-between gap-2">
          <Link
            href="/venue/settings"
            className={buttonClass("secondary", "sm")}
          >
            ← Settings
          </Link>
          <PrintButton />
        </div>

        <article className="stand-card flex w-full flex-col items-center rounded-[2rem] border border-ink/10 bg-paper px-7 py-9 text-center shadow-soft">
          <p className="text-[0.62rem] font-bold uppercase tracking-[0.22em] text-coral">
            {venue.name}
          </p>
          <h1 className="mt-2 font-display text-4xl leading-none text-ink">
            {title}
          </h1>
          {link.table?.zone && (
            <p className="mt-1 text-xs font-semibold uppercase tracking-[0.12em] text-ink/35">
              {link.table.zone}
            </p>
          )}

          <div className="mt-6 rounded-[1.4rem] border border-ink/10 bg-white p-3">
            <Image
              src={qrSrc}
              alt={`QR code for ${title}`}
              width={260}
              height={260}
              unoptimized
              priority
              className="h-[15rem] w-[15rem] sm:h-[17rem] sm:w-[17rem]"
            />
          </div>

          <p className="mt-6 font-display text-2xl leading-tight text-ink">
            Scan to view the menu & order
          </p>
          <p className="mt-2 max-w-[18rem] text-sm leading-relaxed text-ink/50">
            Point your camera at the code. No app needed — your table is
            remembered automatically.
          </p>

          <div className="mt-6 w-full border-t border-dashed border-ink/15 pt-4">
            <p className="text-[0.62rem] font-bold uppercase tracking-[0.16em] text-ink/35">
              Or open
            </p>
            <p className="mt-1 break-all text-xs font-semibold text-forest">
              {url.replace(/^https?:\/\//, "")}
            </p>
            {link.table?.code && (
              <p className="mt-2 text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-ink/35">
                Table code {link.table.code}
              </p>
            )}
          </div>
        </article>

        <p className="no-print max-w-sm text-center text-xs leading-relaxed text-ink/40">
          Tip: print on A5 or A6 card stock, trim the edges, and place it on the
          table. Links stay editable from settings.
        </p>
      </div>
    </div>
  );
}
