import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { buttonClass } from "@/components/ui/styles";
import {
  getCurrentProfile,
  getCurrentSessionToken,
  listSessionsForUser,
} from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getSuperadminOtpEmail } from "@/lib/admin-otp";
import { SessionList } from "./session-list";
import { DeleteAccountForm } from "./delete-account-form";

export const metadata: Metadata = {
  title: "Session security | TapLink",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AccountSecurityPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login?next=/account/security");

  const [sessions, token] = await Promise.all([
    listSessionsForUser(profile.id),
    getCurrentSessionToken(),
  ]);
  const current = token
    ? await prisma.session.findUnique({
        where: { token },
        select: { id: true },
      })
    : null;

  return (
    <div className="min-h-screen bg-cream">
      <AppHeader profile={profile} />
      <main id="main" className="container-page py-7 sm:py-9">
        <div className="mx-auto max-w-4xl">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <Link href="/venue" className={buttonClass("secondary", "sm")}>
              ← Back
            </Link>
            <form action="/auth/signout?next=/" method="post">
              <button
                type="submit"
                className="inline-flex min-h-10 items-center text-xs font-semibold text-ink/35 hover:text-ink"
              >
                Sign out of this device
              </button>
            </form>
            <Link
              href="/api/account/export"
              className="inline-flex min-h-10 items-center text-xs font-semibold text-forest hover:underline"
            >
              Download my data
            </Link>
          </div>
          <div className="mb-5 grid gap-4 lg:grid-cols-2">
            {profile.role === "superadmin" && (
              <section className="rounded-xl border border-ink/10 bg-paper p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-ink/40">Superadmin</p>
                    <h2 className="mt-1 text-lg font-semibold text-ink">
                      Sign-in verification
                    </h2>
                  </div>
                  <span className="stamp text-forest">Email code</span>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-ink/55">
                  Every superadmin sign-in asks for a fresh 6-digit code sent to{" "}
                  <span className="font-medium text-ink/75">
                    {getSuperadminOtpEmail()}
                  </span>
                  . Codes expire after 10 minutes and work once.
                </p>
              </section>
            )}
            {profile.role !== "superadmin" && profile.role !== "staff" && (
              <DeleteAccountForm />
            )}
          </div>

          <SessionList
            sessions={sessions.map((session) => ({
              id: session.id,
              createdAt: session.createdAt.toISOString(),
              lastSeenAt: session.lastSeenAt.toISOString(),
              expiresAt: session.expiresAt.toISOString(),
              ipAddress: session.ipAddress,
              userAgent: session.userAgent,
            }))}
            currentSessionId={current?.id ?? null}
          />
        </div>
      </main>
    </div>
  );
}
