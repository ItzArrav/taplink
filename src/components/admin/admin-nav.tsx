"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChartIcon, LinkIcon, PlusIcon, QrCodeIcon, SparkleIcon } from "@/components/icons";
import { cn } from "@/lib/cn";

const LINKS = [
  { href: "/admin", label: "Overview", icon: ChartIcon, exact: true },
  { href: "/admin/cards", label: "Cards", icon: QrCodeIcon, exact: false },
  {
    href: "/admin/cards/generate",
    label: "Generate",
    icon: PlusIcon,
    exact: false,
  },
  {
    href: "/admin/hardware",
    label: "Hardware",
    icon: SparkleIcon,
    exact: false,
  },
  {
    href: "/admin/resellers",
    label: "Resellers",
    icon: LinkIcon,
    exact: false,
  },
];

export function AdminNav() {
  const pathname = usePathname();

  return (
    <nav
      className="flex items-center gap-1 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      aria-label="Admin navigation"
    >
      {LINKS.map((link) => {
        const active = link.exact
          ? pathname === link.href
          : link.href === "/admin/cards"
            ? pathname === "/admin/cards" ||
              (pathname.startsWith("/admin/cards/") &&
                !pathname.startsWith("/admin/cards/generate"))
            : pathname.startsWith(link.href);

        return (
          <Link
            key={link.href}
            href={link.href}
            className={cn(
              "inline-flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold transition",
              active
                ? "bg-cream/10 text-lime"
                : "text-cream/45 hover:bg-cream/[0.06] hover:text-cream/80",
            )}
          >
            <link.icon className="h-3.5 w-3.5" />
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
