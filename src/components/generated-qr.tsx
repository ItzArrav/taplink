import QRCode from "qrcode";
import { cn } from "@/lib/cn";

/**
 * Server-rendered QR (SVG). Used in card previews and the landing page.
 */
export async function GeneratedQr({
  value,
  className,
  dark = "#18241c",
  light = "#fffaf2",
}: {
  value: string;
  className?: string;
  dark?: string;
  light?: string;
}) {
  const svg = await QRCode.toString(value, {
    type: "svg",
    errorCorrectionLevel: "M",
    margin: 0,
    width: 240,
    color: { dark, light },
  });

  return (
    <div
      role="img"
      aria-label={`QR code for ${value}`}
      className={cn("[&>svg]:h-full [&>svg]:w-full", className)}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
