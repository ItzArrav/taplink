import type { Metadata, Viewport } from "next";
import "@fontsource-variable/manrope";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "TapLink — NFC and QR cards for cafes and restaurants",
    template: "%s · TapLink",
  },
  other: {
    "page-type": "software",
    "site-kind": "software",
  },
  description:
    "Dynamic NFC + QR cards for cafes, restaurants and local businesses. One permanent short link, a destination you can change anytime.",
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3001",
  ),
  openGraph: {
    title: "TapLink — NFC and QR cards for cafes and restaurants",
    description:
      "Turn a tap into a Google review, a WhatsApp chat, your menu, or anywhere else. Change the link anytime; the card never changes.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "TapLink",
    description: "One permanent tap. A destination you can change anytime.",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "TapLink",
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  themeColor: "#f2efe8",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-ink focus:px-5 focus:py-3 focus:text-sm focus:text-cream"
        >
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
