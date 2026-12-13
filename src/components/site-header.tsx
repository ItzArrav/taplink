import Link from "next/link";
import { buttonClass } from "@/components/ui/styles";
import { Logo } from "@/components/logo";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-ink/[0.06] bg-cream/85 backdrop-blur-xl">
      <div className="container-page flex h-[4.5rem] items-center justify-between">
        <Logo />
        <nav
          className="hidden items-center gap-7 text-sm font-semibold text-ink/60 md:flex"
          aria-label="Main navigation"
        >
          <Link className="transition hover:text-ink" href="/demo">
            Live demo
          </Link>
          <Link className="transition hover:text-ink" href="/#how-it-works">
            How it works
          </Link>
          <Link className="transition hover:text-ink" href="/#links">
            Link types
          </Link>
          <Link className="transition hover:text-ink" href="/shop">
            Hardware
          </Link>
          <Link className="transition hover:text-ink" href="/#analytics">
            Analytics
          </Link>
          <Link className="transition hover:text-ink" href="/#pricing">
            Pricing
          </Link>
        </nav>
        <div className="flex items-center gap-2">
          <Link
            href="/login"
            className={buttonClass("ghost", "sm", "hidden sm:inline-flex")}
          >
            Sign in
          </Link>
          <Link href="/login" className={buttonClass("primary", "sm")}>
            Get started
          </Link>
        </div>
      </div>
    </header>
  );
}
