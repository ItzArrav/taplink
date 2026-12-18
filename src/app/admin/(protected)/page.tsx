import Link from "next/link";
import { requireAdminProfile } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  ArrowRightIcon,
  QrCodeIcon,
  NfcIcon,
} from "@/components/icons";
import { cn } from "@/lib/cn";

export default async function AdminOverviewPage() {
  await requireAdminProfile();

  const [restaurantCount, tableCount, dynamicQrCount] = await Promise.all([
    prisma.venue.count(),
    prisma.venueTable.count(),
    prisma.card.count({ where: { qrCategory: { not: null } } }),
  ]);

  const modules = [
    {
      href: "/admin/restaurants",
      eyebrow: "Menu Card",
      title: "Build a restaurant menu and table QRs",
      description:
        "One guided three-step flow: add the restaurant and menu, pick its venue type and theme, then get every table QR code and the owner login.",
      icon: NfcIcon,
      meta: `${restaurantCount} restaurants · ${tableCount} table QRs`,
      steps: [
        "Details & menu: manual, CSV or AI photo scan",
        "Category & theme: venue type, menu theme, accent, card style",
        "Output: all table QRs, owner login, test menu and owner panel",
      ],
      cta: "Open Menu Card",
      accent: "border-forest/25 bg-paper",
    },
    {
      href: "/admin/qr",
      eyebrow: "Dynamic QR",
      title: "Generate a batch of dynamic QR codes",
      description:
        "Pick a QR type, choose 5, 10 or 20 codes with an optional default link, then download PNGs or CSV and share each 4-digit PIN.",
      icon: QrCodeIcon,
      meta: `${dynamicQrCount} dynamic QRs generated`,
      steps: [
        "Pick a QR type: WhatsApp, Review, Contact, Virtual Card, Social or Bio",
        "Choose quantity and default destination",
        "Download PNGs / CSV and share the 4-digit end-user PIN",
      ],
      cta: "Open Dynamic QR",
      accent: "border-brass/40 bg-paper",
    },
  ] as const;

  return (
    <div>
      <p className="font-mono text-xs text-ink/40">QR &amp; Menu Suite</p>
      <h1 className="mt-2 text-3xl leading-tight text-ink sm:text-4xl">
        What do you want to create?
      </h1>
      <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-ink/50">
        Pick one of the two guided flows below. Each one walks you through to
        a finished output you can download and share.
      </p>

      <div className="mt-7 grid gap-5 lg:grid-cols-2">
        {modules.map((module) => (
          <Link
            key={module.href}
            href={module.href}
            className={cn(
              "group flex flex-col rounded-2xl border p-6 shadow-soft transition duration-200 hover:-translate-y-0.5 hover:shadow-lift sm:p-8",
              module.accent,
            )}
          >
            <div className="flex items-start justify-between gap-4">
              <span className="grid h-12 w-12 place-items-center rounded-xl border border-ink/10 bg-cream text-forest">
                <module.icon className="h-5 w-5" />
              </span>
              <span className="font-mono text-[0.68rem] text-ink/40">
                {module.meta}
              </span>
            </div>

            <p className="mt-6 font-mono text-xs font-semibold text-coral">
              {module.eyebrow}
            </p>
            <h2 className="mt-1.5 text-2xl font-medium leading-tight text-ink sm:text-3xl">
              {module.title}
            </h2>
            <p className="mt-3 max-w-lg text-sm leading-relaxed text-ink/55">
              {module.description}
            </p>

            <ol className="mt-6 flex-1 space-y-2.5 border-t border-ink/10 pt-5">
              {module.steps.map((step, index) => (
                <li
                  key={step}
                  className="flex items-start gap-2.5 text-[13px] leading-relaxed text-ink/65"
                >
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border border-ink/15 bg-paper font-mono text-[0.62rem] text-ink/50">
                    {index + 1}
                  </span>
                  {step}
                </li>
              ))}
            </ol>

            <span className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-forest">
              {module.cta}
              <ArrowRightIcon className="arrow-step h-4 w-4 transition group-hover:translate-x-0.5" />
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
