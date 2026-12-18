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
import { DownloadIcon } from "@/components/icons";
import {
  DynamicQrGenerator,
} from "./qr-generator";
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
  const nextCodes = nextNumbers.map(
    (number) => `${category.prefix}${number}`,
  );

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
      <p className="font-mono text-xs text-ink/40">Platform</p>
      <div className="mt-2 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl leading-tight text-ink sm:text-4xl">
            Dynamic QR Generator
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-ink/50">
            Generate sequential QR codes in bulk, download individual or all
            files, and let end users edit destinations with their PIN.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href={`/api/admin/qr/export?type=${showAll ? "all" : categoryKey}`}
            className={buttonClass("secondary", "sm")}
          >
            <DownloadIcon className="h-3.5 w-3.5" />
            Export CSV
          </a>
          <Link href="/admin/cards" className={buttonClass("secondary", "sm")}>
            All cards
          </Link>
        </div>
      </div>

      <div className="mt-5 flex gap-1 overflow-x-auto border-b border-ink/10 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {DYNAMIC_QR_CATEGORIES.map((entry) => {
          const active = entry.key === categoryKey;
          return (
            <Link
              key={entry.key}
              href={`/admin/qr?type=${entry.key}${showAll ? "&all=1" : ""}`}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-10 shrink-0 items-center gap-2 border-b-2 px-3 pb-2 pt-1 text-[13px] transition",
                active
                  ? "border-forest font-medium text-ink"
                  : "border-transparent text-ink/50 hover:text-ink",
              )}
            >
              {entry.label}
              <span className="font-mono text-[0.68rem] text-ink/40">
                {entry.prefix}1…
              </span>
              <span
                className={cn(
                  "font-mono text-[0.68rem] tabular-nums",
                  active ? "text-forest" : "text-ink/35",
                )}
              >
                {counts.get(entry.key) ?? 0}
              </span>
            </Link>
          );
        })}
      </div>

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
