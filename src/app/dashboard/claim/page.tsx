import type { Metadata } from "next";
import Link from "next/link";
import { CodeJumpForm } from "@/components/dashboard/code-jump-form";
import { buttonClass } from "@/components/ui/styles";
import { ArrowRightIcon, QrCodeIcon } from "@/components/icons";

export const metadata: Metadata = {
  title: "Claim a card",
  robots: { index: false, follow: false },
};

export default function ClaimCardPage() {
  return (
    <div className="container-page py-10 sm:py-14">
      <div className="mx-auto max-w-xl">
        <Link
          href="/dashboard"
          className="text-xs font-bold text-ink/40 transition hover:text-ink"
        >
          ← Back to dashboard
        </Link>
        <div className="mt-5 rounded-[2rem] border border-ink/10 bg-paper/85 p-6 shadow-soft sm:p-9">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-forest text-lime">
            <QrCodeIcon className="h-5 w-5" />
          </span>
          <h1 className="mt-5 font-display text-3xl leading-tight text-ink sm:text-4xl">
            Claim another card.
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-ink/50">
            Enter the code printed next to the QR code on an unclaimed TapLink
            card. If it&apos;s still available, the next screen lets you attach it
            to your account.
          </p>
          <div className="mt-6">
            <CodeJumpForm />
          </div>
          <p className="mt-5 text-center text-xs text-ink/35">
            Don&apos;t have the code? Scan the QR code on the physical card.
          </p>
        </div>
        <div className="mt-5 flex justify-center">
          <Link href="/dashboard" className={buttonClass("ghost", "sm")}>
            Return to my cards
            <ArrowRightIcon className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
