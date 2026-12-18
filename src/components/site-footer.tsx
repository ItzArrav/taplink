import Link from "next/link";
import { Logo } from "@/components/logo";
import {
  LEGAL_ADDRESS,
  LEGAL_ENTITY,
  SUPPORT_EMAIL,
  SUPPORT_WHATSAPP,
  supportWhatsAppUrl,
} from "@/lib/contact";

export function SiteFooter() {
  const whatsappHref = supportWhatsAppUrl("Hi TapLink, I have a question.");
  return (
    <footer className="border-t border-ink/10 bg-cream">
      <div className="container-page py-10 sm:py-12">
        <div className="flex flex-col gap-8 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <Logo />
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-ink/55">
              One permanent tap for cafes, restaurants and the businesses people
              keep coming back to.
            </p>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-3 text-sm font-medium text-ink/55">
            <Link className="link-draw transition-colors duration-150 hover:text-ink" href="/login">
              Owner sign in
            </Link>
            <Link className="link-draw transition-colors duration-150 hover:text-ink" href="/admin/login">
              Admin
            </Link>
            <Link className="link-draw transition-colors duration-150 hover:text-ink" href="/#how-it-works">
              How it works
            </Link>
            <Link className="link-draw transition-colors duration-150 hover:text-ink" href="/shop">
              Hardware
            </Link>
            <Link className="link-draw transition-colors duration-150 hover:text-ink" href="/reseller">
              Resellers
            </Link>
            <Link className="link-draw transition-colors duration-150 hover:text-ink" href="/#pricing">
              Pricing
            </Link>
            <Link className="link-draw transition-colors duration-150 hover:text-ink" href="/privacy">
              Privacy
            </Link>
            <Link className="link-draw transition-colors duration-150 hover:text-ink" href="/terms">
              Terms
            </Link>
            <Link className="link-draw transition-colors duration-150 hover:text-ink" href="/refunds">
              Refunds
            </Link>
            <Link className="link-draw transition-colors duration-150 hover:text-ink" href="/abuse">
              Report abuse
            </Link>
          </div>
        </div>
        <div className="mt-10 flex flex-col gap-2 border-t border-ink/10 pt-6 text-xs text-ink/40 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} {LEGAL_ENTITY}
            {LEGAL_ADDRESS ? ` · ${LEGAL_ADDRESS}` : ""}
          </p>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <a
              className="transition-colors duration-150 hover:text-ink"
              href={`mailto:${SUPPORT_EMAIL}`}
            >
              {SUPPORT_EMAIL}
            </a>
            {whatsappHref && SUPPORT_WHATSAPP && (
              <a
                className="transition-colors duration-150 hover:text-ink"
                href={whatsappHref}
                target="_blank"
                rel="noreferrer"
              >
                WhatsApp {SUPPORT_WHATSAPP}
              </a>
            )}
            <span>NFC + QR links for hospitality</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
