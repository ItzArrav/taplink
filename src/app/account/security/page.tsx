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
import { SessionList } from "./session-list";
import { TwoFactorSecurity } from "./two-factor-security";
import { DeleteAccountForm } from "./delete-account-form";

export const metadata: Metadata = {
  title: "Session security | TapLink",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AccountSecurityPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login?next=/account/security");

  const [sessions, token, securityUser] = await Promise.all([
    listSessionsForUser(profile.id),
    getCurrentSessionToken(),
    prisma.user.findUnique({
      where: { id: profile.id },
      select: { totpEnabledAt: true },
    }),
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
              <TwoFactorSecurity
                enabled={Boolean(securityUser?.totpEnabledAt)}
                enabledAt={
                  securityUser?.totpEnabledAt
                    ? securityUser.totpEnabledAt.toISOString().slice(0, 10)
                    : null
                }
              />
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
