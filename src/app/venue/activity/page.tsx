import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { buttonClass } from "@/components/ui/styles";
import { getAuditLogs } from "@/lib/audit-log";
import {
  getCurrentProfile,
  getVenueForProfile,
  hasVenuePermission,
} from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { staffLandingPath } from "@/lib/staff";

export const metadata: Metadata = {
  title: "Activity log | TapLink",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

function actionLabel(action: string) {
  return action
    .replace(/\./g, " · ")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default async function VenueActivityPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login?next=/venue/activity");

  if (!hasVenuePermission(profile, "team")) {
    redirect(staffLandingPath(profile.permissions));
  }

  const venue = await getVenueForProfile(profile);
  if (!venue) {
    return (
      <div className="min-h-screen bg-cream">
        <AppHeader profile={profile} />
        <main className="container-page py-16">
          <div className="mx-auto max-w-lg rounded-xl border border-ink/10 bg-paper p-8 text-center shadow-sm">
            <p className="text-[0.66rem] font-semibold text-coral">
              Activity log
            </p>
            <h1 className="mt-2 text-4xl text-ink">
              No venue attached yet.
            </h1>
            <Link
              href="/venue"
              className={buttonClass("secondary", "md", "mt-6")}
            >
              Back to orders
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const logs = await getAuditLogs(venue.id, 120);

  return (
    <div className="min-h-screen bg-cream">
      <AppHeader profile={profile} />
      <main id="main" className="container-page py-7 sm:py-9">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[0.7rem] font-semibold text-coral">
              {venue.name}
            </p>
            <h1 className="mt-1 text-2xl leading-tight text-ink sm:text-3xl">
              Activity log.
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-ink/45">
              Server-side record of staff actions, logins, bills, menu changes,
              and session controls.
            </p>
          </div>
          <Link href="/venue/team" className={buttonClass("secondary", "sm")}>
            ← Back to team
          </Link>
        </div>

        <section className="mt-6 overflow-hidden rounded-lg border border-ink/10 bg-paper/80">
          {logs.length === 0 ? (
            <p className="px-5 py-14 text-center text-sm text-ink/40">
              No activity recorded yet.
            </p>
          ) : (
            <div className="divide-y divide-ink/5">
              {logs.map((log) => (
                <article
                  key={log.id}
                  className="grid gap-2 px-4 py-4 sm:grid-cols-[1.4fr_0.9fr_0.9fr] sm:items-start sm:px-5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink">
                      {actionLabel(log.action)}
                    </p>
                    <p className="mt-1 text-[0.72rem] text-ink/40">
                      {log.entityType}
                      {log.entityId ? ` · ${log.entityId}` : ""}
                    </p>
                  </div>
                  <div className="min-w-0 text-xs text-ink/45">
                    <p className="truncate">
                      {log.actorEmail ?? "Guest / system"}
                    </p>
                    <p className="mt-1 text-[0.7rem] text-ink/30">
                      {log.actorRole ?? "unknown role"}
                    </p>
                  </div>
                  <div className="text-xs text-ink/40 sm:text-right">
                    <p>{formatDateTime(log.createdAt)}</p>
                    <p className="mt-1 text-[0.7rem] text-ink/30">
                      {log.ipAddress ?? "No IP"}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
