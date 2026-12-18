import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { TapCardVisual } from "@/components/tap-card";
import { ScanChart, type ChartPoint } from "@/components/scan-chart";
import { PricingSection } from "@/components/pricing-section";
import { LiveServiceDemo } from "@/components/live-service-demo";
import { buildShortUrl, getConfiguredBaseUrl } from "@/lib/app-url";
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  GoogleIcon,
  NfcIcon,
  SparkleIcon,
  StarIcon,
} from "@/components/icons";
import { buttonClass } from "@/components/ui/styles";
import { LinkTypeMark } from "@/components/ui/badges";
import type { LinkType } from "@/types/database";

export const metadata = {
  title: "TapLink — NFC and QR cards for cafes and restaurants",
};

const appBase = getConfiguredBaseUrl() ?? "https://taplink.app";
const demoShortUrl = buildShortUrl(appBase, "lumen");

function makeDemoSeries(): ChartPoint[] {
  const values = [
    6, 11, 9, 18, 15, 13, 22, 28, 19, 24, 34, 26, 31, 38, 29, 33, 41, 36, 44,
    52, 39, 47, 56, 48, 61, 57, 68, 63, 74, 82,
  ];
  const today = new Date();
  return values.map((count, index) => {
    const date = new Date(today);
    date.setUTCDate(today.getUTCDate() - (values.length - 1 - index));
    return {
      day: date.toISOString().slice(0, 10),
      count,
    };
  });
}

const destinationCards: Array<{
  type: LinkType;
  title: string;
  description: string;
  label: string;
  accent: "google" | "normal";
}> = [
  {
    type: "google_review",
    title: "Google Review",
    description:
      "Turn a great meal into a five-star review. Paste a review link, Maps link or Place ID and it opens Google's official review form.",
    label: "Uses your Google review link",
    accent: "google",
  },
  {
    type: "whatsapp",
    title: "WhatsApp",
    description: "Opens a chat with your number and a message already written.",
    label: "Opens a WhatsApp chat",
    accent: "normal",
  },
  {
    type: "instagram",
    title: "Instagram",
    description: "Sends new guests to your feed, reels or tonight's special.",
    label: "Opens your Instagram profile",
    accent: "normal",
  },
  {
    type: "menu",
    title: "Menu or PDF",
    description:
      "Points to a menu page or a printable PDF you can update anytime.",
    label: "Opens your menu page",
    accent: "normal",
  },
  {
    type: "vcard",
    title: "Virtual Card",
    description:
      "A tap-to-open digital visiting card with your name, phone, email and website.",
    label: "Opens your vCard profile",
    accent: "normal",
  },
  {
    type: "hub",
    title: "Link Hub",
    description:
      "One clean TapLink page for all your links, socials, menus and offers.",
    label: "Opens your Link Hub",
    accent: "normal",
  },
  {
    type: "custom",
    title: "Custom URL",
    description:
      "Booking page, newsletter or gift cards. Any safe https link works.",
    label: "Opens any https link",
    accent: "normal",
  },
];

const steps = [
  {
    number: "01",
    title: "Tap or scan",
    body: "A guest taps the NFC card or scans the QR code. No app, no account, no friction.",
    icon: <NfcIcon className="h-4 w-4" />,
  },
  {
    number: "02",
    title: "Arrive at your destination",
    body: "The permanent /c/ link resolves at the edge and opens your live destination in a blink.",
    icon: <ArrowRightIcon className="h-4 w-4" />,
  },
  {
    number: "03",
    title: "Change the link anytime",
    body: "New menu, new location, new campaign? Update the destination in your dashboard. The card stays the same.",
    icon: <SparkleIcon className="h-4 w-4" />,
  },
];

const faqs = [
  {
    question: "Do I have to reprint cards when the link changes?",
    answer:
      "No. The QR code and NFC tag point to a permanent /c/ short link. Change where it goes from your dashboard and the next scan follows the new destination.",
  },
  {
    question: "How does the Google Review flow work?",
    answer:
      "Paste a direct review link, a Google Maps link or a Place ID. Direct links are used as-is; Place IDs are converted to Google's official write-a-review URL.",
  },
  {
    question: "What happens if I disable a card?",
    answer:
      "A disabled card stops redirecting immediately and shows a friendly page instead. You can restore it from the dashboard whenever you're ready.",
  },
  {
    question: "Do guests need an app or an account?",
    answer:
      "No. Any phone with a browser can tap or scan and open your destination directly: no download, no sign-in, no friction.",
  },
  {
    question: "How fast do destination changes take effect?",
    answer:
      "Instantly. Every redirect is a 302 with no-store caching, so the next scan always follows the destination you just saved.",
  },
  {
    question: "Can I see who scanned my card?",
    answer:
      "Yes. The dashboard logs the time, device type and country of every scan, so you can spot busy hours without asking anyone.",
  },
  {
    question: "What if a guest scans an unclaimed card?",
    answer:
      "They land on a short claim page. Once you sign in, the card becomes yours and you can set its destination straight away.",
  },
];

const demoSeries = makeDemoSeries();

const demoStats = [
  { label: "Scans", value: "1,284" },
  { label: "Mobile", value: "82%" },
  { label: "Reviews", value: "196" },
];

export default function LandingPage() {
  return (
    <div className="overflow-x-clip">
      <SiteHeader />

      <main id="main">
        {/* ---------------------------------------------------------------- */}
        {/* Hero: fills the first screen alone                              */}
        {/* ---------------------------------------------------------------- */}
        <section className="flex min-h-[calc(100svh-4.5rem)] flex-col">
          <div className="container-page grid flex-1 items-center gap-6 py-5 sm:gap-8 sm:py-8 lg:grid-cols-[1.04fr_0.96fr] lg:gap-16 lg:py-12">
            <div>
              <p className="enter-rise text-[13px] font-medium text-forest">
                TapLink for cafes and restaurants
              </p>

              <div className="enter-mask mt-3 overflow-hidden pb-2 sm:mt-4">
                <h1 className="-mb-2 max-w-2xl text-balance text-[2.05rem] font-medium leading-[1.04] tracking-[-0.035em] text-ink min-[400px]:text-[2.4rem] sm:text-[2.8rem] lg:text-[3.75rem]">
                  NFC and QR cards for cafes and restaurants.
                </h1>
              </div>

              <p className="enter-rise enter-d2 mt-4 max-w-lg text-pretty text-[15px] leading-relaxed text-ink/60 sm:mt-6 sm:text-[17px]">
                Guests tap or scan to open the menu, order and pay, or leave a
                review. One short link you can repoint anytime, with no
                reprints.
              </p>

              <div className="enter-rise enter-d3 mt-6 flex flex-col gap-3 sm:mt-7 sm:flex-row">
                <Link href="/dashboard" className={buttonClass("primary", "lg")}>
                  Open dashboard
                  <ArrowRightIcon className="arrow-step h-4 w-4" />
                </Link>
                <Link href="/demo" className={buttonClass("secondary", "lg")}>
                  Try the live demo
                </Link>
              </div>

              <p className="enter-rise enter-d4 mt-5 text-[13px] leading-relaxed text-ink/50 sm:mt-6">
                Plans from ₹59 a month. No app for guests; changes land on the
                next tap.
              </p>
            </div>

            <div className="enter-media relative mx-auto w-full max-w-md lg:max-w-none">
              <div className="relative overflow-hidden rounded-xl border border-cream/10 bg-forest-deep p-3 min-[400px]:p-4 sm:p-5 lg:p-7">
                <div className="relative mb-3 hidden items-center justify-between text-cream/50 sm:mb-4 sm:flex lg:mb-5">
                  <span className="text-[0.72rem] font-medium">
                    Cafe Lumen
                  </span>
                  <span className="font-mono text-[0.66rem] text-cream/40">
                    Demo workspace
                  </span>
                </div>

                <div className="relative">
                  <TapCardVisual
                    code="lumen"
                    qrValue={demoShortUrl}
                    label="Tap to open the live demo"
                  />
                </div>

                <div className="relative mt-4 hidden grid-cols-2 gap-3 sm:grid lg:mt-5">
                  <div className="rounded-lg border border-cream/10 bg-cream/[0.06] p-3">
                    <p className="text-[0.68rem] text-cream/45">
                      One card, seven destinations
                    </p>
                    <div className="mt-2 flex items-center gap-2 text-cream">
                      <GoogleIcon className="h-5 w-5 shrink-0" />
                      <span className="text-xs font-medium">
                        Review, menu, WhatsApp, vCard
                      </span>
                    </div>
                  </div>
                  <div className="rounded-lg bg-lime p-3 text-forest-deep">
                    <p className="text-[0.68rem] text-forest-deep/60">
                      This month
                    </p>
                    <p className="mt-1.5 font-mono text-xl leading-none">
                      412 scans
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Docked fact strip: part of the hero, hidden on phones */}
          <div className="hidden border-y border-ink/10 bg-paper/50 sm:block">
            <div className="container-page flex flex-wrap items-center justify-center gap-x-8 gap-y-2 py-4 text-[13px] text-ink/50 sm:gap-x-14">
              <span>Google Review ready</span>
              <span className="hidden h-1 w-1 rounded-full bg-ink/20 sm:block" />
              <span>Redirects resolve at the edge</span>
              <span className="hidden h-1 w-1 rounded-full bg-ink/20 sm:block" />
              <span>Live scan analytics</span>
            </div>
          </div>
        </section>

        {/* ---------------------------------------------------------------- */}
        {/* Destinations                                                     */}
        {/* ---------------------------------------------------------------- */}
        <section id="links" className="scroll-mt-24 py-20 sm:py-24 lg:min-h-screen lg:py-28">
          <div className="container-page">
            <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
              <div className="max-w-2xl">
                <p className="font-mono text-xs text-ink/40">01 / Destinations</p>
                <h2 className="mt-3 text-balance text-3xl leading-tight text-ink sm:text-4xl">
                  Seven destinations for one card.
                </h2>
              </div>
              <p className="max-w-sm text-sm leading-relaxed text-ink/55">
                Start with a review flow, switch to tonight&apos;s menu, share
                your virtual card or open a link hub. The same card follows
                your business.
              </p>
            </div>

            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {destinationCards.map((card, index) => {
                const featured = card.accent === "google";
                return (
                  <div
                    key={card.type}
                    className={[
                      "group relative flex flex-col overflow-hidden rounded-xl border p-6 transition duration-200",
                      featured
                        ? "border-transparent bg-forest-deep text-cream"
                        : "border-ink/10 bg-paper text-ink hover:-translate-y-0.5 hover:border-ink/25",
                    ].join(" ")}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <span
                        className={
                          featured
                            ? "grid h-10 w-10 place-items-center rounded-lg border border-cream/15 bg-cream/[0.06]"
                            : undefined
                        }
                      >
                        {featured ? (
                          <GoogleIcon className="h-5 w-5" />
                        ) : (
                          <LinkTypeMark
                            linkType={card.type}
                            className="h-10 w-10 rounded-lg"
                          />
                        )}
                      </span>
                      <span
                        className={[
                          "font-mono text-[0.7rem]",
                          featured ? "text-cream/45" : "text-ink/35",
                        ].join(" ")}
                      >
                        0{index + 1}
                      </span>
                    </div>

                    <div className="mt-8 flex-1">
                      <h3
                        className={[
                          "text-xl font-medium leading-snug",
                          featured ? "text-cream" : "text-ink",
                        ].join(" ")}
                      >
                        {card.title}
                      </h3>
                      <p
                        className={[
                          "mt-2 text-sm leading-relaxed",
                          featured ? "text-cream/60" : "text-ink/55",
                        ].join(" ")}
                      >
                        {card.description}
                      </p>
                    </div>

                    {featured ? (
                      <div className="mt-7 flex items-center justify-between gap-3 border-t border-cream/10 pt-4">
                        <span className="flex items-center gap-2">
                          <span className="flex text-[#e2b455]">
                            {[0, 1, 2, 3, 4].map((star) => (
                              <StarIcon key={star} className="h-3.5 w-3.5" />
                            ))}
                          </span>
                          <span className="font-mono text-[0.68rem] text-cream/55">
                            {card.label}
                          </span>
                        </span>
                        <ArrowUpRightIcon className="arrow-step h-4 w-4 shrink-0 text-cream/50" />
                      </div>
                    ) : (
                      <div className="mt-7 flex items-center justify-between gap-3 border-t border-ink/10 pt-4">
                        <span className="truncate font-mono text-[0.7rem] text-ink/40">
                          {card.label}
                        </span>
                        <ArrowUpRightIcon className="arrow-step h-4 w-4 shrink-0 text-ink/25 transition-colors duration-150 group-hover:text-forest" />
                      </div>
                    )}
                  </div>
                );
              })}

              <div className="lift group flex flex-col rounded-xl border border-dashed border-ink/20 p-6">
                <span className="grid h-10 w-10 place-items-center rounded-lg border border-ink/10 text-forest">
                  <SparkleIcon className="h-4 w-4" />
                </span>
                <div className="mt-8 flex-1">
                  <h3 className="text-xl font-medium leading-snug text-ink">
                    Something else?
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink/55">
                    Any safe https link works: booking page, newsletter, gift
                    cards or a campaign page.
                  </p>
                </div>
                <Link
                  href="/login"
                  className="link-draw mt-7 inline-flex items-center gap-1.5 self-start text-[13px] font-medium text-forest transition-colors duration-150 hover:text-forest-deep"
                >
                  Start with a review flow
                  <ArrowRightIcon className="arrow-step h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* ---------------------------------------------------------------- */}
        {/* How it works                                                     */}
        {/* ---------------------------------------------------------------- */}
        <section
          id="how-it-works"
          className="scroll-mt-24 bg-paper/50 py-20 sm:py-24 lg:min-h-screen lg:py-28"
        >
          <div className="container-page">
            <div className="grid gap-6 lg:grid-cols-[1fr_0.8fr] lg:items-end">
              <div>
                <p className="font-mono text-xs text-ink/40">02 / How it works</p>
                <h2 className="mt-3 max-w-xl text-balance text-3xl leading-tight text-ink sm:text-4xl">
                  The card is physical.
                  <br />
                  The link is not.
                </h2>
              </div>
              <p className="max-w-md text-sm leading-relaxed text-ink/55 lg:justify-self-end">
                No one has to download anything. The NFC tag and QR code both
                carry the same short URL, so it works on every phone, even the
                one with a cracked screen and 3% battery.
              </p>
            </div>

            <div className="mt-12 grid gap-x-10 gap-y-10 md:grid-cols-3">
              {steps.map((step) => (
                <div
                  key={step.number}
                  className="group border-t border-ink/15 pt-6"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[0.72rem] text-ink/40">
                      {step.number}
                    </span>
                    <span className="grid h-9 w-9 place-items-center rounded-lg border border-ink/10 bg-paper text-forest transition-colors duration-150 group-hover:border-forest group-hover:bg-forest group-hover:text-cream">
                      {step.icon}
                    </span>
                  </div>
                  <h3 className="mt-5 text-xl font-medium leading-snug text-ink">
                    {step.title}
                  </h3>
                  <p className="mt-2 max-w-sm text-sm leading-relaxed text-ink/55">
                    {step.body}
                  </p>
                </div>
              ))}
            </div>

            <p className="mt-10 inline-flex items-center gap-2.5 text-[13px] text-ink/50">
              <span className="grid h-7 w-7 place-items-center rounded-md bg-forest text-cream">
                <NfcIcon className="h-3.5 w-3.5" />
              </span>
              One destination. Two ways in: NFC for the tap, QR for the scan.
            </p>
          </div>
        </section>

        {/* ---------------------------------------------------------------- */}
        {/* Analytics                                                        */}
        {/* ---------------------------------------------------------------- */}
        <section id="analytics" className="scroll-mt-24 py-20 sm:py-24 lg:min-h-screen lg:py-28">
          <div className="container-page">
            <div className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:items-center lg:gap-16">
              <div>
                <p className="font-mono text-xs text-ink/40">03 / Analytics</p>
                <h2 className="mt-3 max-w-md text-balance text-3xl leading-[1.08] text-ink sm:text-4xl">
                  Know which tables bring people back.
                </h2>
                <p className="mt-5 max-w-md text-sm leading-relaxed text-ink/55">
                  Every scan is logged without slowing the redirect: timestamp,
                  country and device type. See what&apos;s working, then move the
                  link to what deserves the attention.
                </p>

                <div className="mt-8 space-y-2.5">
                  {[
                    "Total scans and the last 30 days",
                    "Scans per card, at a glance",
                    "Mobile, tablet, desktop and preview traffic",
                  ].map((item) => (
                    <p
                      key={item}
                      className="flex items-start gap-3 text-sm leading-relaxed text-ink/65"
                    >
                      <span className="mt-2.5 h-px w-4 shrink-0 bg-forest" />
                      {item}
                    </p>
                  ))}
                </div>

                <Link
                  href="/login"
                  className={buttonClass("primary", "md", "mt-8")}
                >
                  See your numbers
                  <ArrowRightIcon className="arrow-step h-4 w-4" />
                </Link>
              </div>

              <div className="ticket rounded-2xl p-4 sm:p-6">
                <div className="flex items-center justify-between gap-4 border-b border-ink/10 pb-4">
                  <div className="flex items-center gap-3">
                    <span className="grid h-8 w-8 place-items-center rounded-md bg-forest-deep text-cream">
                      <NfcIcon className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-[0.95rem] font-medium leading-tight text-ink">
                        Cafe Lumen
                      </p>
                      <p className="mt-0.5 font-mono text-[0.68rem] text-ink/40">
                        Demo workspace
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-[0.7rem] text-ink/40">
                    Last 30 days
                  </span>
                </div>

                <div className="grid grid-cols-3 divide-x divide-ink/10 border-b border-ink/10">
                  {demoStats.map((stat) => (
                    <div key={stat.label} className="px-3 py-4 first:pl-0 last:pr-0">
                      <p className="text-[1.75rem] leading-none tracking-[-0.03em] text-ink tabular-nums">
                        {stat.value}
                      </p>
                      <p className="mt-1.5 text-xs text-ink/45">{stat.label}</p>
                    </div>
                  ))}
                </div>

                <div className="mt-5 rounded-lg bg-cream/60 p-4">
                  <ScanChart data={demoSeries} />
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 font-mono text-[0.7rem] text-ink/45">
                  <span>1,052 mobile</span>
                  <span>168 desktop</span>
                  <span>64 preview</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ---------------------------------------------------------------- */}
        {/* Live demo: why the card is worth paying for                      */}
        {/* ---------------------------------------------------------------- */}
        <section
          id="live-demo"
          className="scroll-mt-24 bg-paper/50 py-20 sm:py-24 lg:min-h-screen lg:py-28"
        >
          <div className="container-page grid gap-10 lg:grid-cols-[0.78fr_1.22fr] lg:items-center lg:gap-14">
            <div>
              <p className="font-mono text-xs text-ink/40">04 / Live demo</p>
              <h2 className="mt-3 max-w-md text-balance text-3xl leading-[1.08] text-ink sm:text-4xl">
                From one tap to the kitchen pass.
              </h2>
              <p className="mt-5 max-w-md text-sm leading-relaxed text-ink/55">
                The card on the table opens the menu, takes the order and tells
                the guest when it&apos;s ready. Change the menu any time without
                reprinting a card.
              </p>

              <div className="mt-8 space-y-5">
                <div>
                  <p className="text-[0.95rem] font-medium text-ink">
                    Change the destination any time.
                  </p>
                  <p className="mt-1 max-w-md text-sm leading-relaxed text-ink/55">
                    A new menu, offer or review link goes live on the next tap.
                    The card already on the table keeps working.
                  </p>
                </div>
                <div>
                  <p className="text-[0.95rem] font-medium text-ink">
                    Orders go straight to the kitchen.
                  </p>
                  <p className="mt-1 max-w-md text-sm leading-relaxed text-ink/55">
                    Guests order from their phone and the ticket lands on the
                    pass with a live status stamp.
                  </p>
                </div>
                <div>
                  <p className="text-[0.95rem] font-medium text-ink">
                    Plans start at ₹59 a month.
                  </p>
                  <p className="mt-1 max-w-md text-sm leading-relaxed text-ink/55">
                    Starter covers 3 dynamic links. Restaurant, at ₹299 a month,
                    adds table ordering, the kitchen board and UPI bills.
                  </p>
                </div>
              </div>

              <Link
                href="#pricing"
                className={buttonClass("primary", "md", "mt-8")}
              >
                Compare plans
                <ArrowRightIcon className="arrow-step h-4 w-4" />
              </Link>
            </div>

            <LiveServiceDemo />
          </div>
        </section>

        {/* ---------------------------------------------------------------- */}
        {/* Pricing                                                          */}
        {/* ---------------------------------------------------------------- */}
        <PricingSection />

        {/* ---------------------------------------------------------------- */}
        {/* FAQ: every answer open                                           */}
        {/* ---------------------------------------------------------------- */}
        <section className="bg-paper/50 py-20 sm:py-24 lg:min-h-screen lg:py-28">
          <div className="container-page grid gap-10 lg:grid-cols-[0.72fr_1.28fr]">
            <div>
              <p className="font-mono text-xs text-ink/40">05 / Questions</p>
              <h2 className="mt-3 text-3xl leading-[1.08] text-ink sm:text-4xl">
                Questions before the first tap.
              </h2>
              <p className="mt-4 max-w-sm text-sm leading-relaxed text-ink/55">
                Everything you need to hand a card to a guest with confidence.
              </p>
            </div>
            <dl className="grid gap-x-10 gap-y-7 sm:grid-cols-2">
              {faqs.map((faq) => (
                <div key={faq.question} className="border-t border-ink/15 pt-4">
                  <dt className="text-[0.95rem] font-medium leading-snug text-ink">
                    {faq.question}
                  </dt>
                  <dd className="mt-2 text-sm leading-relaxed text-ink/55">
                    {faq.answer}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* ---------------------------------------------------------------- */}
        {/* Close                                                            */}
        {/* ---------------------------------------------------------------- */}
        <section className="container-page py-20 sm:py-24">
          <div className="rounded-2xl border border-ink/10 bg-paper px-6 py-10 sm:px-10 sm:py-12">
            <div className="grid items-end gap-8 lg:grid-cols-[1.2fr_0.8fr]">
              <div>
                <p className="font-mono text-xs text-ink/40">Ready when you are</p>
                <h2 className="mt-3 max-w-2xl text-balance text-3xl leading-[1.08] text-ink sm:text-4xl">
                  Your table is ready for its next tap.
                </h2>
                <p className="mt-3 max-w-lg text-sm leading-relaxed text-ink/55">
                  Set the destination once. Change it whenever the menu, the
                  offer or the season does.
                </p>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row lg:flex-col lg:items-stretch">
                <Link href="/dashboard" className={buttonClass("primary", "lg")}>
                  Open dashboard
                  <ArrowRightIcon className="arrow-step h-4 w-4" />
                </Link>
                <a href="#links" className={buttonClass("secondary", "lg")}>
                  See link types
                </a>
                <p className="text-center text-xs leading-relaxed text-ink/45 lg:text-left">
                  Unclaimed card? Scan it and sign in to make it yours.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
