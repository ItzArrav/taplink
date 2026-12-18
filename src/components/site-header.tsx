import Link from "next/link";
import { buttonClass } from "@/components/ui/styles";
import { Logo } from "@/components/logo";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-ink/[0.07] bg-cream/90 backdrop-blur-md">
      <div className="container-page flex h-[4.5rem] items-center justify-between">
        <Logo />
        <nav
          className="hidden items-center gap-4 whitespace-nowrap text-[13px] font-medium text-ink/60 lg:flex lg:gap-6 xl:gap-7 lg:text-sm"
          aria-label="Main navigation"
        >
          <Link className="nav-link transition-colors duration-150 hover:text-ink" href="/demo">
            Live demo
          </Link>
          <Link className="nav-link transition-colors duration-150 hover:text-ink" href="/#how-it-works">
            How it works
          </Link>
          <Link className="nav-link transition-colors duration-150 hover:text-ink" href="/#links">
            Link types
          </Link>
          <Link className="nav-link transition-colors duration-150 hover:text-ink" href="/shop">
            Hardware
          </Link>
          <Link className="nav-link transition-colors duration-150 hover:text-ink" href="/reseller">
            Resellers
          </Link>
          <Link className="nav-link transition-colors duration-150 hover:text-ink" href="/#analytics">
            Analytics
          </Link>
          <Link className="nav-link transition-colors duration-150 hover:text-ink" href="/#pricing">
            Pricing
          </Link>
        </nav>
        <div className="flex items-center gap-2">
          <span className="hidden lg:block">
            <Link href="/login" className={buttonClass("ghost", "sm")}>
              Sign in
            </Link>
          </span>
          <Link href="/dashboard" className={buttonClass("primary", "sm")}>
            Open dashboard
          </Link>
        </div>
      </div>
    </header>
  );
}
