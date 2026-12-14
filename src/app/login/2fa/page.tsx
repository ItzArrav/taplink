import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { Logo } from "@/components/logo";
import { buttonClass } from "@/components/ui/styles";
import { prisma } from "@/lib/db";
import { getPending2fa, clearPending2faCookie } from "@/lib/two-factor";
import { buildOtpAuthUrl, decryptTotpSecret, isTotpConfigured } from "@/lib/totp";
import { beginTotpEnrollment } from "./actions";
import { TwoFactorForm } from "./two-factor-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Two-factor verification | TapLink",
  robots: { index: false, follow: false },
};

export default async function TwoFactorPage() {
  const pending = await getPending2fa();
  if (!pending) redirect("/login?error=2fa-expired");

  const user = await prisma.user.findUnique({
    where: { id: pending.userId },
    select: {
      id: true,
      email: true,
      role: true,
      deletedAt: true,
      totpSecret: true,
      totpEnabledAt: true,
    },
  });

  if (
    !user ||
    user.deletedAt ||
    user.role !== "superadmin" ||
    !isTotpConfigured()
  ) {
    await clearPending2faCookie();
    redirect("/login?error=2fa-unavailable");
  }

  const enrolling = !user.totpEnabledAt;
  let otpauth: string | null = null;
  let secretForManualEntry: string | null = null;

  if (enrolling && user.totpSecret) {
    try {
      const secret = decryptTotpSecret(user.totpSecret);
      otpauth = buildOtpAuthUrl(user.email, secret);
      secretForManualEntry = secret;
    } catch {
      otpauth = null;
    }
  }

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
            {enrolling ? "Set up two-factor authentication" : "Enter your code"}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink/55">
            {enrolling
              ? "Scan this QR with an authenticator app, then enter the 6-digit code to turn on 2FA. This is required before the admin session starts."
              : "Open your authenticator app and enter the current 6-digit code for TapLink."}
          </p>

          {enrolling && !otpauth && (
            <form action={beginTotpEnrollment} className="mt-6">
              <p className="mb-3 text-xs text-ink/45">
                The deployment key is configured, but this account has no
                authenticator secret yet.
              </p>
              <button
                type="submit"
                className={buttonClass("primary", "md", "w-full")}
              >
                Set up authenticator
              </button>
            </form>
          )}

          {enrolling && otpauth && (
            <div className="mt-6">
              <div className="mx-auto w-fit rounded-lg border border-ink/10 bg-white p-3">
                <Image
                  src={`/api/qr?value=${encodeURIComponent(otpauth)}&format=png&size=440`}
                  alt="Authenticator setup QR code"
                  width={220}
                  height={220}
                  unoptimized
                />
              </div>
              {secretForManualEntry && (
                <p className="mt-3 break-all text-center font-mono text-[11px] text-ink/45">
                  {secretForManualEntry}
                </p>
              )}
            </div>
          )}

          <TwoFactorForm
            enrolling={enrolling}
            ready={!enrolling || Boolean(otpauth)}
          />

          <p className="mt-5 text-center text-[11px] leading-relaxed text-ink/35">
            Lost your authenticator? Use a recovery code. Recovery codes can
            be generated from Account security after signing in.
          </p>
        </div>
      </div>
    </main>
  );
}
