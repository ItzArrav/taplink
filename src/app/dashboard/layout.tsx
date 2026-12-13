import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { requireProfile } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Dashboard",
  robots: { index: false, follow: false },
};

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { profile } = await requireProfile();

  if (profile.role === "reseller") {
    redirect("/reseller");
  }

  return (
    <div className="min-h-screen bg-cream">
      <AppHeader profile={profile} />
      <main id="main">{children}</main>
      <footer className="border-t border-ink/[0.07] py-6">
        <div className="container-page flex flex-col gap-1.5 text-[0.68rem] text-ink/35 sm:flex-row sm:items-center sm:justify-between">
          <span>© {new Date().getFullYear()} TapLink</span>
          <span>Cards that keep up with the business.</span>
        </div>
      </footer>
    </div>
  );
}
