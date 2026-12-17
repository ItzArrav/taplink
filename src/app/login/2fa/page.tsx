import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/logo";
import { prisma } from "@/lib/db";
import { getPending2fa, clearPending2faCookie } from "@/lib/two-factor";
import {
  getSuperadminOtpEmail,
  isAdminOtpConfigured,
} from "@/lib/admin-otp";
import { TwoFactorForm } from "./two-factor-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Email verification | TapLink",
  robots: { index: false, follow: false },
};

export default async function TwoFactorPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; sent?: string }>;
}) {
  const params = await searchParams;
  const pending = await getPending2fa();
  if (!pending) redirect("/login?error=2fa-expired");

  const user = await prisma.user.findUnique({
    where: { id: pending.userId },
    select: {
      id: true,
      email: true,
      role: true,
      deletedAt: true,
    },
  });

  if (
    !user ||
    user.deletedAt ||
    user.role !== "superadmin" ||
    !isAdminOtpConfigured()
  ) {
    await clearPending2faCookie();
    redirect("/login?error=2fa-unavailable");
  }

  const sentTo = getSuperadminOtpEmail();
  const initialError =
    params.error === "send-failed"
      ? "We couldn't send the verification code. Choose “Send a new code” to try again."
      : null;

  return (
    <main className="min-h-screen bg-cream">
      <div className="container-page flex min-h-16 items-center justify-between py-4">
        <Logo />
        <Link
          href="/login"
          className="text-xs font-medium text-ink/45 transition hover:text-ink"
        >
          Back to sign in
        </Link>
      </div>

      <div className="container-page py-8">
        <div className="mx-auto w-full max-w-md rounded-xl border border-ink/10 bg-paper p-6 sm:p-8">
          <p className="text-xs font-medium text-coral">Superadmin security</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink">
            Check your email
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink/55">
            We sent a 6-digit verification code to{" "}
            <span className="font-medium text-ink">{sentTo}</span>. Enter it
            below to finish signing in.
          </p>

          <TwoFactorForm initialError={initialError} />

          <p className="mt-5 text-center text-[11px] leading-relaxed text-ink/40">
            The code expires in 10 minutes and works once. Never share it with
            anyone.
          </p>
        </div>
      </div>
    </main>
  );
}
