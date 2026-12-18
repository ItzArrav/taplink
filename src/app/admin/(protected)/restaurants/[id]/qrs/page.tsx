import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminProfile } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getBaseUrl } from "@/lib/app-url";
import { cardStyleOption, qrCardClasses } from "@/lib/menu-themes";
import { buttonClass } from "@/components/ui/styles";
import { cn } from "@/lib/cn";
import { DownloadIcon } from "@/components/icons";
import { openRestaurantPanel } from "../../actions";

export const metadata: Metadata = {
  title: "Table QR codes",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function RestaurantTableQrPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdminProfile();
  const { id } = await params;

  const [venue, baseUrl] = await Promise.all([
    prisma.venue.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        slug: true,
        phone: true,
        storeCategory: true,
        cardStyle: true,
        branch: { select: { address: true } },
        tables: {
          orderBy: { name: "asc" },
          select: { id: true, name: true, code: true, zone: true },
        },
        _count: { select: { menuItems: true } },
      },
    }),
    getBaseUrl(),
  ]);

  if (!venue) notFound();
  const base = baseUrl.replace(/\/+$/, "");
  const cardTheme = qrCardClasses(venue.cardStyle);
  const cardStyleLabel = cardStyleOption(venue.cardStyle).label;

  return (
    <div className="py-2">
      <Link
        href="/admin/restaurants"
        className="inline-flex min-h-9 items-center text-xs font-medium text-ink/50 transition hover:text-ink"
      >
        ← Back to Menu Card
      </Link>
      <div className="mt-3 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-xs text-ink/40">
            Table QRs · {venue.storeCategory ?? "Restaurant"}
          </p>
          <h1 className="mt-2 text-3xl leading-tight text-ink sm:text-4xl">
            {venue.name}
          </h1>
          <p className="mt-2 text-sm text-ink/50">
            {venue.tables.length} tables · {venue._count.menuItems} menu items
            · {cardStyleLabel}
            {venue.branch?.address ? ` · ${venue.branch.address}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {venue.tables[0] && (
            <a
              href={`/t/${venue.tables[0].code}`}
              target="_blank"
              rel="noreferrer"
              className={buttonClass("secondary", "sm")}
            >
              Open customer menu
            </a>
          )}
          <form action={openRestaurantPanel}>
            <input type="hidden" name="venueId" value={venue.id} />
            <button className={buttonClass("primary", "sm")}>
              Open owner panel
            </button>
          </form>
        </div>
      </div>

      {venue.tables.length === 0 ? (
        <div className="mt-6 rounded-xl border border-ink/10 bg-paper px-6 py-12 text-center text-sm text-ink/50">
          No tables yet for this restaurant.
        </div>
      ) : (
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {venue.tables.map((table) => {
            const menuUrl = `${base}/t/${table.code}`;
            return (
              <article key={table.id} className={cardTheme.card}>
                <div className="flex items-center justify-between gap-2">
                  <span className={cardTheme.badge}>{table.name}</span>
                  {table.zone && (
                    <span
                      className={cn("truncate text-[0.7rem]", cardTheme.meta)}
                    >
                      {table.zone}
                    </span>
                  )}
                </div>
                <div className="mx-auto mt-3 w-full max-w-[10rem] rounded-lg border border-ink/10 bg-white p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/api/qr?value=${encodeURIComponent(menuUrl)}&format=svg`}
                    alt={`QR code for ${table.name}`}
                    className="aspect-square w-full"
                  />
                </div>
                <p
                  className={cn(
                    "mt-3 truncate text-center font-mono text-[0.68rem]",
                    cardTheme.sub,
                  )}
                >
                  /t/{table.code}
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <a
                    href={`/api/qr?value=${encodeURIComponent(menuUrl)}&format=png&download=1&size=1024`}
                    className={buttonClass("secondary", "sm", "px-3")}
                  >
                    <DownloadIcon className="h-3.5 w-3.5" />
                    PNG
                  </a>
                  <a
                    href={`/t/${table.code}`}
                    target="_blank"
                    rel="noreferrer"
                    className={buttonClass("secondary", "sm", "px-3")}
                  >
                    Menu
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
