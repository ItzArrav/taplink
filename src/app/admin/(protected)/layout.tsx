import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { AdminNav } from "@/components/admin/admin-nav";
import { LogOutIcon, ShieldIcon } from "@/components/icons";
import { buttonClass } from "@/components/ui/styles";
import { requireAdminProfile } from "@/lib/auth";

export const metadata: Metadata = {
  title: {
    default: "Admin",
    template: "%s · TapLink Admin",
  },
  robots: { index: false, follow: false },
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await requireAdminProfile();

  return (
    <div className="min-h-screen bg-[#f3eee4]">
      <header className="sticky top-0 z-40 bg-forest-deep text-cream shadow-[0_14px_40px_-28px_rgba(18,59,43,0.7)]">
        <div className="pointer-events-none absolute inset-0 bg-dot-grid-light opacity-20" />
        <div className="container-page relative flex h-[4.2rem] items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Logo tone="light" />
            <span className="hidden h-5 w-px bg-cream/15 sm:block" />
            <span className="hidden items-center gap-1.5 rounded-full border border-lime/25 bg-lime/10 px-2.5 py-1 text-[0.6rem] font-bold uppercase tracking-[0.12em] text-lime sm:inline-flex">
              <ShieldIcon className="h-3 w-3" />
              Superadmin
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="hidden rounded-full px-3 py-2 text-xs font-semibold text-cream/45 transition hover:bg-cream/[0.06] hover:text-cream sm:block"
            >
              View site
            </Link>
            <span className="hidden max-w-[15rem] truncate text-xs font-semibold text-cream/40 md:block">
              {profile.email}
            </span>
            <form action="/auth/signout?next=/admin/login" method="post">
              <button
                type="submit"
                className={buttonClass(
                  "dark-outline",
                  "sm",
                  "h-9 border-cream/15 px-3 text-cream/70",
                )}
              >
                <LogOutIcon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </form>
          </div>
        </div>
        <div className="container-page relative border-t border-cream/10 py-2">
          <AdminNav />
        </div>
      </header>

      <main id="main" className="container-page py-7 sm:py-9">
        {children}
      </main>

      <footer className="container-page border-t border-ink/[0.08] py-6 text-[0.65rem] text-ink/30">
        TapLink superadmin · Role checks enforced · actions audited server-side
      </footer>
    </div>
  );
}
