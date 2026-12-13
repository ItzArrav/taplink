import type { CardStatus, DeviceType, LinkType } from "@/types/database";
import { badgeBase } from "@/components/ui/styles";
import {
  GoogleIcon,
  InstagramIcon,
  LinkIcon,
  MenuIcon,
  NfcIcon,
  WhatsAppIcon,
} from "@/components/icons";
import { cn } from "@/lib/cn";

export function StatusBadge({
  status,
  className,
}: {
  status: CardStatus;
  className?: string;
}) {
  return (
    <span
      className={cn(
        badgeBase,
        status === "active" && "bg-forest/10 text-forest",
        status === "unassigned" && "bg-sand/70 text-ink/55",
        status === "disabled" && "bg-coral/10 text-coral-deep",
        className,
      )}
    >
      <span
        className={cn(
          "h-1.5 w-1.5 rounded-full",
          status === "active" && "bg-forest",
          status === "unassigned" && "bg-ink/30",
          status === "disabled" && "bg-coral",
        )}
      />
      {status}
    </span>
  );
}

export function DeviceBadge({
  device,
  className,
}: {
  device: DeviceType;
  className?: string;
}) {
  return (
    <span
      className={cn(
        badgeBase,
        "border border-ink/10 bg-white/50 text-ink/55 normal-case tracking-normal",
        className,
      )}
    >
      {device}
    </span>
  );
}

export function LinkTypeMark({
  linkType,
  className,
}: {
  linkType: LinkType | null;
  className?: string;
}) {
  const styles =
    "grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-ink/10 bg-white/60";

  if (linkType === "google_review") {
    return (
      <span className={cn(styles, className)}>
        <GoogleIcon className="h-5 w-5" />
      </span>
    );
  }
  if (linkType === "whatsapp") {
    return (
      <span className={cn(styles, "text-[#1f9e57]", className)}>
        <WhatsAppIcon className="h-5 w-5" />
      </span>
    );
  }
  if (linkType === "instagram") {
    return (
      <span className={cn(styles, "text-[#c8378a]", className)}>
        <InstagramIcon className="h-5 w-5" />
      </span>
    );
  }
  if (linkType === "menu") {
    return (
      <span className={cn(styles, "text-forest", className)}>
        <MenuIcon className="h-5 w-5" />
      </span>
    );
  }
  if (linkType === "custom") {
    return (
      <span className={cn(styles, "text-forest", className)}>
        <LinkIcon className="h-5 w-5" />
      </span>
    );
  }
  if (linkType === "vcard") {
    return (
      <span className={cn(styles, "text-forest", className)}>
        <NfcIcon className="h-5 w-5" />
      </span>
    );
  }
  return (
    <span className={cn(styles, "text-ink/30", className)}>
      <LinkIcon className="h-5 w-5" />
    </span>
  );
}
