import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/logo";
import { QrCodeIcon, ArrowRightIcon } from "@/components/icons";
import { buttonClass } from "@/components/ui/styles";
import { getGuestToken } from "@/lib/guest-session";
import { getGuestContext } from "@/lib/dine-service";
import type { GuestContext } from "@/types/database";
import { GuestMenu } from "./guest-menu";

export const metadata: Metadata = {
  title: "Table menu",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

function NoTable() {
  return (
    <div className="flex min-h-screen flex-col bg-cream">
      <header className="container-page flex h-20 items-center justify-between">
        <Logo />
        <Link
          href="/"
          className="text-xs font-bold uppercase tracking-[0.12em] text-ink/40 transition hover:text-ink"
        >
          Back to home
        </Link>
      </header>
      <main className="container-page flex flex-1 items-center justify-center py-12">
        <div className="w-full max-w-lg rounded-[2rem] border border-ink/10 bg-paper/90 p-8 text-center shadow-soft sm:p-10">
          <span className="mx-auto grid h-16 w-16 place-items-center rounded-[1.35rem] bg-forest/10 text-forest">
            <QrCodeIcon className="h-7 w-7" />
          </span>
          <p className="mt-5 text-[0.66rem] font-bold uppercase tracking-[0.18em] text-ink/35">
            Table menu
          </p>
          <h1 className="mt-2 font-display text-4xl leading-tight text-ink">
            Scan the stand on your table.
          </h1>
          <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-ink/50">
            The menu is linked to a specific table so the kitchen knows where
            to bring your order. Tap the NFC stand or scan its QR code to begin.
          </p>
          {process.env.NODE_ENV !== "production" && (
            <div className="mt-7 rounded-2xl border border-dashed border-forest/25 bg-forest/[0.04] p-4 text-left">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-forest/70">
                Local demo
              </p>
              <p className="mt-1 text-xs leading-relaxed text-ink/50">
                Open a seeded table to test the guest flow.
              </p>
              <Link
                href="/t/grand01"
                className={buttonClass("secondary", "sm", "mt-3")}
              >
                Table 1 at The Grand Hotel
                <ArrowRightIcon className="h-3.5 w-3.5" />
              </Link>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default async function MenuPage() {
  const token = await getGuestToken();
  if (!token) {
    return <NoTable />;
  }

  let context: GuestContext | null = null;
  try {
    context = await getGuestContext(token);
  } catch (error) {
    console.error("Guest context load failed", error);
  }

  if (!context?.ok) {
    redirect("/unavailable?reason=table");
  }

  return <GuestMenu context={context} />;
}
