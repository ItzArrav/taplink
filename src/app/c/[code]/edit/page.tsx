import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Logo } from "@/components/logo";
import { getAuthUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { displayQrCode, getDynamicQrCategory } from "@/lib/qr-suite";
import { isQrEditUnlocked } from "@/lib/qr-suite-server";
import { QrDestinationForm, QrPinForm } from "./qr-edit-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Edit QR destination | TapLink",
  robots: { index: false, follow: false },
};

/**
 * Triple-tapping a card lands here. Card owners go to their dashboard editor;
 * holders of a dynamic QR unlock this page with the PIN printed with the QR.
 */
export default async function CardEditorEntry({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code: rawCode } = await params;
  const code = rawCode.toLowerCase();

  const card = await prisma.card.findUnique({
    where: { code },
    select: {
      id: true,
      code: true,
      status: true,
      ownerId: true,
      label: true,
      destinationUrl: true,
      qrCategory: true,
      editPin: true,
    },
  });

  if (!card || card.status !== "active") notFound();

  const user = await getAuthUser();
  if (user) {
    if (card.ownerId === user.id) {
      redirect(`/dashboard/cards/${card.id}`);
    }
    const profile = await prisma.user.findUnique({
      where: { id: user.id },
      select: { role: true },
    });
    if (profile?.role === "superadmin") {
      redirect(`/admin/cards/${card.id}`);
    }
  }

  const category = getDynamicQrCategory(card.qrCategory);
  if (!card.editPin || !category) notFound();

  const unlocked = await isQrEditUnlocked(code, card.id);

  return (
    <main className="min-h-screen bg-cream">
      <div className="container-page flex min-h-16 items-center justify-between py-4">
        <Logo />
        <span className="font-mono text-xs text-ink/40">
          {displayQrCode(code)}
        </span>
      </div>

      <div className="container-page py-8">
        <div className="mx-auto w-full max-w-md rounded-xl border border-ink/10 bg-paper p-6 sm:p-8">
          <p className="font-mono text-xs text-ink/40">
            {category.label} QR · {displayQrCode(code)}
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink">
            {unlocked ? "Change the destination" : "Edit this QR"}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink/55">
            {unlocked
              ? "Update where this QR points or rename it. The printed QR code never changes."
              : "This QR is protected with an edit PIN. Enter it to change where the QR points."}
          </p>

          {unlocked ? (
            <QrDestinationForm
              code={code}
              categoryLabel={category.label}
              inputLabel={category.inputLabel}
              placeholder={category.placeholder}
              initialDestination={card.destinationUrl ?? ""}
              initialLabel={card.label ?? ""}
            />
          ) : (
            <QrPinForm code={code} />
          )}

          <p className="mt-5 text-center text-[11px] leading-relaxed text-ink/40">
            {unlocked ? (
              <Link href={`/c/${code}`} className="underline-offset-2 hover:underline">
                Open the current destination
              </Link>
            ) : (
              "Keep this PIN safe. Anyone with it can change where this QR points."
            )}
          </p>
        </div>
      </div>
    </main>
  );
}
