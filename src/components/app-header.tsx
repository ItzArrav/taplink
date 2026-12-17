import Link from "next/link";
import { Logo } from "@/components/logo";
import { LogOutIcon, ShieldIcon } from "@/components/icons";
import { BranchSwitcher } from "@/components/branch-switcher";
import { buttonClass } from "@/components/ui/styles";
import {
  getActiveBranchId,
  getBranchesForProfile,
} from "@/lib/auth";
import { staffLandingPath } from "@/lib/staff";
import type { ProfileRow } from "@/types/database";

type NavItem = { href: string; label: string };

export async function AppHeader({ profile }: { profile: ProfileRow }) {
  const isStaff = profile.role === "staff";
  const can = (permission: ProfileRow["permissions"][number]) =>
    !isStaff || profile.permissions.includes(permission);
  const canOpenRestaurant = can("orders") || can("billing");
  const displayName = profile.name?.trim() || profile.email;
  const signOutNext = isStaff ? "/staff/login" : "/";

  const [branches, requestedBranchId] = await Promise.all([
    getBranchesForProfile(profile),
    getActiveBranchId(),
  ]);
  const activeBranchId =
    branches.find((branch) => branch.id === requestedBranchId)?.id ??
    branches[0]?.id ??
    null;

  const isReseller = profile.role === "reseller";
  const homeHref = isStaff
    ? staffLandingPath(profile.permissions)
    : profile.role === "superadmin"
      ? "/admin"
      : isReseller
        ? "/reseller"
        : "/dashboard";
  const navItems: NavItem[] = isReseller
    ? [
        { href: "/reseller", label: "Reseller panel" },
        { href: "/shop", label: "Hardware" },
      ]
    : [
        ...(!isStaff ? [{ href: "/dashboard", label: "Dashboard" }] : []),
        ...(canOpenRestaurant ? [{ href: "/venue", label: "Restaurant" }] : []),
        ...(can("kitchen") ? [{ href: "/venue/kitchen", label: "Kitchen" }] : []),
        ...(can("menu") ? [{ href: "/venue/menu", label: "Menu" }] : []),
        ...(can("team") ? [{ href: "/venue/team", label: "Team" }] : []),
        ...(can("team") ? [{ href: "/venue/activity", label: "Activity" }] : []),
        ...(!isStaff ? [{ href: "/venue/settings", label: "Settings" }] : []),
        ...(profile.role === "superadmin"
          ? [{ href: "/admin", label: "Admin" }]
          : []),
      ];

  const linkClass =
    "shrink-0 whitespace-nowrap text-sm font-medium text-ink/55 transition hover:text-ink";

  return (
    <header className="sticky top-0 z-40 border-b border-ink/[0.07] bg-cream/95 backdrop-blur-md">
      <div className="container-page flex h-[4.5rem] min-w-0 items-center justify-between gap-2 sm:gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-5">
          <Logo href={homeHref} className="shrink-0" />

          {navItems.length > 0 && (
            <nav
              aria-label="Primary"
              className="hidden min-w-0 flex-1 items-center gap-3 lg:flex xl:gap-4 2xl:gap-5"
            >
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={false}
                  className={linkClass}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {!isReseller && (
            <div className="hidden lg:flex">
              <BranchSwitcher
                branches={branches}
                activeBranchId={activeBranchId}
              />
            </div>
          )}

          <div className="hidden min-w-0 max-w-[13rem] items-center gap-2.5 rounded-lg border border-ink/10 bg-paper py-1.5 pl-1.5 pr-3 2xl:flex">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-forest text-[0.72rem] font-semibold text-cream">
              {displayName.slice(0, 2)}
            </span>
            <span className="truncate text-xs font-semibold text-ink/60">
              {displayName}
            </span>
          </div>

          <Link
            href="/account/security"
            className={buttonClass(
              "secondary",
              "sm",
              "shrink-0 whitespace-nowrap px-3",
            )}
            aria-label="Session security"
            title="Session security"
          >
            <ShieldIcon className="h-4 w-4" />
            <span className="hidden xl:inline">Sessions</span>
          </Link>

          <form
            action={`/auth/signout?next=${signOutNext}`}
            method="post"
            className="shrink-0"
          >
            <button
              type="submit"
              className={buttonClass("secondary", "sm", "whitespace-nowrap px-3")}
              aria-label="Sign out"
            >
              <LogOutIcon className="h-4 w-4" />
              <span className="hidden md:inline">Sign out</span>
            </button>
          </form>
        </div>
      </div>

      {navItems.length > 0 && (
        <div className="container-page border-t border-ink/[0.05] py-2 lg:hidden">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {!isReseller && (
              <BranchSwitcher
                branches={branches}
                activeBranchId={activeBranchId}
              />
            )}
            <nav
              aria-label="Primary mobile"
              className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1"
            >
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={false}
                  className="inline-flex min-h-10 shrink-0 items-center whitespace-nowrap text-xs font-medium text-ink/55 transition hover:text-ink"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
        </div>
      )}
    </header>
  );
}
