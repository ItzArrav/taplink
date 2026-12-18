import type { Metadata } from "next";
import Link from "next/link";
import { requireAdminProfile } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getBaseUrl } from "@/lib/app-url";
import {
  DYNAMIC_QR_CATEGORIES,
  displayQrCode,
  getDynamicQrCategory,
  isDynamicQrCategory,
  parseQrCodeNumber,
} from "@/lib/qr-suite";
import { buttonClass } from "@/components/ui/styles";
import { cn } from "@/lib/cn";
import { DynamicQrGenerator } from "./qr-generator";
import type { DynamicQrCard } from "./actions";

export const metadata: Metadata = {
  title: "Dynamic QR",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminQrPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; all?: string }>;
}) {
  await requireAdminProfile();
  const params = await searchParams;
  const categoryKey = isDynamicQrCategory(params.type)
    ? params.type
    : "whatsapp";
  const category = getDynamicQrCategory(categoryKey)!;
  const showAll = params.all === "1";

  const [allQrCards, visibleCards, baseUrl] = await Promise.all([
    prisma.card.findMany({
      where: { qrCategory: { not: null } },
      select: { code: true, qrCategory: true },
      take: 5000,
    }),
    prisma.card.findMany({
      where: {
        qrCategory: showAll ? { not: null } : categoryKey,
      },
      orderBy: { createdAt: "desc" },
      take: 200,
      select: {
        id: true,
        code: true,
        qrCategory: true,
        label: true,
        destinationUrl: true,
        editPin: true,
        _count: { select: { scans: true } },
      },
    }),
    getBaseUrl(),
  ]);

  const base = baseUrl.replace(/\/+$/, "");
  const shortUrl = (code: string) => `${base}/c/${code.toLowerCase()}`;

  const counts = new Map<string, number>();
  let highest = 0;
  for (const row of allQrCards) {
    const key = row.qrCategory ?? "";
    counts.set(key, (counts.get(key) ?? 0) + 1);
    if (key === categoryKey) {
      const number = parseQrCodeNumber(categoryKey, row.code);
      if (number > highest) highest = number;
    }
  }
  const nextNumbers = [highest + 1, highest + 2, highest + 3];
  const nextCodes = nextNumbers.map((number) => `${category.prefix}${number}`);

  const cards: DynamicQrCard[] = visibleCards.map((row) => {
    const rowCategory = getDynamicQrCategory(row.qrCategory);
    return {
      id: row.id,
      code: row.code,
      displayCode: displayQrCode(row.code),
      category: (row.qrCategory ?? categoryKey) as DynamicQrCard["category"],
      categoryLabel: rowCategory?.label ?? "Dynamic QR",
      label: row.label,
      destination: row.destinationUrl,
      pin: row.editPin,
      shortUrl: shortUrl(row.code),
      scans: row._count.scans,
    };
  });

  return (
    <div className="py-2">
      <p className="font-mono text-xs text-ink/40">QR &amp; Menu Suite</p>
      <div className="mt-2 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl leading-tight text-ink sm:text-4xl">
            Dynamic QR
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-ink/50">
            Pick a type, choose 5, 10 or 20 codes with an optional default
            link, then download PNGs or CSV and share each 4-digit PIN.
          </p>
        </div>
        <Link href="/admin/cards" className={buttonClass("secondary", "sm")}>
          All cards
        </Link>
      </div>

      <section className="mt-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-medium text-ink">
            <span className="mr-2 font-mono text-xs font-normal text-ink/40">
              Step 1
            </span>
            Pick a QR type
          </h2>
          <span className="text-xs text-ink/40">
            {cards.length} {showAll ? "codes across all types" : `${category.label} codes`}
          </span>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {DYNAMIC_QR_CATEGORIES.map((entry) => {
            const active = entry.key === categoryKey;
            const count = counts.get(entry.key) ?? 0;
            return (
              <Link
                key={entry.key}
                href={`/admin/qr?type=${entry.key}${showAll ? "&all=1" : ""}`}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-col justify-between gap-3 rounded-xl border p-3.5 transition",
                  active
                    ? "border-forest bg-forest text-cream"
                    : "border-ink/10 bg-paper text-ink hover:border-forest/30",
                )}
              >
                <span className="text-sm font-medium">{entry.label}</span>
                <span
                  className={cn(
                    "flex items-center justify-between gap-2 font-mono text-[0.68rem]",
                    active ? "text-cream/65" : "text-ink/40",
                  )}
                >
                  <span>{entry.prefix}1…</span>
                  <span>{count}</span>
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      <DynamicQrGenerator
        key={`${categoryKey}-${showAll ? "all" : "current"}`}
        categoryKey={categoryKey}
        categoryLabel={category.label}
        prefix={category.prefix}
        description={category.description}
        inputLabel={category.inputLabel}
        placeholder={category.placeholder}
        nextCodes={nextCodes}
        cards={cards}
        showAll={showAll}
      />
    </div>
  );
}
