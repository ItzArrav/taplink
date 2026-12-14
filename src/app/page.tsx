import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { TapCardVisual } from "@/components/tap-card";
import { ScanChart, type ChartPoint } from "@/components/scan-chart";
import { PricingSection } from "@/components/pricing-section";
import { CountUp } from "@/components/ui/count-up";
import { buildShortUrl, getConfiguredBaseUrl } from "@/lib/app-url";
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  BotIcon,
  ChartIcon,
  CheckIcon,
  GoogleIcon,
  MonitorIcon,
  NfcIcon,
  SmartphoneIcon,
  SparkleIcon,
  StarIcon,
} from "@/components/icons";
import { buttonClass } from "@/components/ui/styles";
import { Reveal } from "@/components/ui/reveal";
import { LinkTypeMark } from "@/components/ui/badges";
import type { LinkType } from "@/types/database";

export const metadata = {
  title: "TapLink — one tap to what matters now",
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
  example: string;
  accent: "google" | "normal";
}> = [
  {
    type: "google_review",
    title: "Google Review",
    description:
      "Turn the moment after a great meal into a five-star review. Paste a Google review link, Maps link, or Place ID — direct links are used as-is and Place IDs are converted automatically.",
    example: "g.page/r/.../review",
    accent: "google",
  },
  {
    type: "whatsapp",
    title: "WhatsApp",
    description:
      "Open a chat with the right number and a message already written.",
    example: "wa.me/14155550132",
    accent: "normal",
  },
  {
    type: "instagram",
    title: "Instagram",
    description:
      "Send new guests to the feed, the reels, or tonight's special.",
    example: "instagram.com/cafelumen",
    accent: "normal",
  },
  {
    type: "menu",
    title: "Menu or PDF",
    description:
      "Link to a menu page or a printable PDF that you can update anytime.",
    example: "cafelumen.com/menu",
    accent: "normal",
  },
  {
    type: "custom",
    title: "Custom URL",
    description:
      "Booking page, newsletter, gift cards, or anything else you dream up.",
    example: "cafelumen.com/book",
    accent: "normal",
  },
];

const steps = [
  {
    number: "01",
    title: "Tap or scan",
    body: "A guest holds their phone near the NFC card or scans the QR code. No app, no account, no friction.",
    icon: <NfcIcon className="h-5 w-5" />,
  },
  {
    number: "02",
    title: "Arrive exactly where you want",
    body: "The permanent /c/ link resolves on the Edge and sends them to your live destination in a blink.",
    icon: <ArrowRightIcon className="h-5 w-5" />,
  },
  {
    number: "03",
    title: "Change it anytime",
    body: "New menu, new location, new campaign? Update the destination in your dashboard. The card stays the same.",
    icon: <SparkleIcon className="h-5 w-5" />,
  },
];

const faqs = [
  {
    question: "Do I have to reprint cards when the link changes?",
    answer:
      "Never. The QR code and NFC tag point to a permanent /c/ short link. You change where that short link goes from the dashboard, and the next scan follows the new destination.",
  },
  {
    question: "How does the Google Review flow work?",
    answer:
      "Paste a direct Google review link (like g.page/.../review), a Google Maps link, or a Place ID. Direct links are used as-is; Place IDs are converted to Google's official write-a-review URL. You can test it before saving, then change it whenever you like.",
  },
  {
    question: "What happens to a card if I disable it?",
    answer:
      "Disabled cards stop redirecting immediately. Visitors see a friendly page instead, and you can restore the card from the admin panel whenever you're ready.",
  },
  {
    question: "Do guests need an app or an account?",
    answer:
      "No. Any phone with a browser can tap or scan. The card opens your destination directly — no app download, no sign-in, no friction.",
  },
  {
    question: "How fast do destination changes take effect?",
    answer:
      "Instantly. Every redirect is a 302 with no-store caching, so the next scan always follows the destination you just saved.",
  },
  {
    question: "Can I see who scanned my card?",
    answer:
      "Yes. The dashboard shows every scan with the time, device type, and country, so you can spot busy hours and repeat visitors without asking anyone.",
  },
  {
    question: "What if a guest scans an unclaimed card?",
    answer:
      "They land on a short claim page. Once you sign in with the magic link, the card becomes yours and you can set the destination immediately.",
  },
];

const demoSeries = makeDemoSeries();

export default function LandingPage() {
  return (
    <div className="overflow-x-clip">
      <SiteHeader />

      <main id="main">
        {/* ---------------------------------------------------------------- */}
        {/* Hero                                                             */}
        {/* ---------------------------------------------------------------- */}
        <section className="relative">

          <div className="container-page grid items-center gap-14 pb-20 pt-12 sm:pt-16 lg:grid-cols-[1.03fr_0.97fr] lg:gap-16 lg:pb-28 lg:pt-20">
            <div className="">
              <h1 className="max-w-2xl text-balance text-[2.6rem] font-semibold leading-[1.05] tracking-[-0.03em] text-ink sm:text-[3.4rem] lg:text-[3.9rem]">
                One tap to what matters now.
              </h1>

              <p className="mt-6 max-w-xl text-balance text-base leading-relaxed text-ink/60 sm:text-lg">
                Dynamic NFC + QR cards for cafés, restaurants and offline
                businesses. One short link on the card. A destination you can
                change in seconds — without reprinting a thing.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link href="/dashboard" className={buttonClass("primary", "lg")}>
                  Open your dashboard
                  <ArrowRightIcon className="h-4 w-4" />
                </Link>
                <Link href="/demo" className={buttonClass("secondary", "lg")}>
                  Try the live demo
                  <ArrowRightIcon className="h-4 w-4" />
                </Link>
              </div>

              <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-semibold text-ink/45">
                {[
                  "No app for guests",
                  "No card reprints",
                  "302, so changes are instant",
                ].map((item) => (
                  <span key={item} className="inline-flex items-center gap-1.5">
                    <CheckIcon className="h-3.5 w-3.5 text-forest" />
                    {item}
                  </span>
                ))}
              </div>
            </div>

            <div className=" relative mx-auto w-full max-w-md lg:max-w-none">
              <div className="relative overflow-hidden rounded-xl border border-cream/10 bg-forest-deep p-5 sm:p-7">

                <div className="relative flex items-center justify-between text-cream/45">
                  <span className="text-[0.7rem] font-semibold">
                    Café Lumen
                  </span>
                </div>

                <div className="relative mt-5">
                  <TapCardVisual
                    code="lumen"
                    qrValue={demoShortUrl}
                    label="Tap to leave a review"
                    showStatus={false}
                  />
                </div>

                <div className="relative mt-5 grid grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-cream/10 bg-cream/[0.06] p-3">
                    <p className="text-[0.68rem] font-semibold text-cream/35">
                      Sends guests to
                    </p>
                    <div className="mt-2 flex items-center gap-2 text-cream">
                      <GoogleIcon className="h-5 w-5 shrink-0" />
                      <span className="text-xs font-semibold">Google Review</span>
                    </div>
                  </div>
                  <div className="rounded-2xl bg-lime p-3 text-forest-deep">
                    <p className="text-[0.68rem] font-semibold text-forest-deep/50">
                      This month
                    </p>
                    <p className="mt-1.5 text-2xl leading-none">
                      412 scans
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="border-y border-ink/10 bg-paper/45">
            <div className="container-page flex flex-wrap items-center justify-center gap-x-10 gap-y-3 py-5 text-xs font-semibold text-ink/35 sm:gap-x-16">
              <span>Google Review ready</span>
              <span className="hidden h-1 w-1 rounded-full bg-ink/20 sm:block" />
              <span>Edge-fast redirects</span>
              <span className="hidden h-1 w-1 rounded-full bg-ink/20 sm:block" />
              <span>Live scan analytics</span>
            </div>
          </div>
        </section>

        {/* ---------------------------------------------------------------- */}
        {/* Link types                                                       */}
        {/* ---------------------------------------------------------------- */}
        <section id="links" className="scroll-mt-24 py-20 sm:py-28">
          <div className="container-page">
            <Reveal>
              <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
                <div className="max-w-2xl">
                  <p className="text-xs font-semibold text-coral">
                    One card, five first impressions
                  </p>
                  <h2 className="mt-3 text-balance text-3xl leading-tight text-ink sm:text-4xl">
                    Pick the moment you want to own.
                  </h2>
                </div>
                <p className="max-w-sm text-sm leading-relaxed text-ink/50">
                  Start with a review flow, switch to tonight&apos;s menu, then
                  point it at your booking page. The same physical card follows
                  your business.
                </p>
              </div>
            </Reveal>

            <Reveal className="mt-10" delay={120}>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {destinationCards.map((card, index) => {
                const featured = card.accent === "google";
                return (
                  <div
                    key={card.type}
                    className={[
                      "group relative overflow-hidden rounded-xl border p-6 transition duration-300",
                      featured
                        ? "border-forest-deep bg-forest-deep text-cream sm:col-span-2"
                        : "border-ink/10 bg-paper text-ink hover:border-ink/25",
                    ].join(" ")}
                  >
                    <div className="relative flex items-start justify-between gap-4">
                      <span
                        className={
                          featured
                            ? "grid h-11 w-11 place-items-center rounded-2xl bg-cream/10"
                            : undefined
                        }
                      >
                        {featured ? (
                          <GoogleIcon className="h-6 w-6" />
                        ) : (
                          <LinkTypeMark
                            linkType={card.type}
                            className="h-11 w-11 rounded-2xl"
                          />
                        )}
                      </span>
                      <span
                        className={
                          featured
                            ? "rounded-md border border-cream/15 px-2 py-0.5 text-[0.7rem] font-medium text-cream/50"
                            : "rounded-md border border-ink/10 px-2 py-0.5 text-[0.7rem] font-medium text-ink/35"
                        }
                      >
                        0{index + 1}
                      </span>
                    </div>

                    <div
                      className={
                        featured ? "relative mt-9 max-w-md" : "relative mt-7"
                      }
                    >
                      <h3
                        className={[
                          "text-2xl",
                          featured
                            ? "text-cream sm:text-3xl"
                            : "text-xl text-ink",
                        ].join(" ")}
                      >
                        {card.title}
                      </h3>
                      <p
                        className={[
                          "mt-2.5 text-sm leading-relaxed",
                          featured ? "text-cream/55" : "text-ink/50",
                        ].join(" ")}
                      >
                        {card.description}
                      </p>
                    </div>

                    {featured ? (
                      <div className="relative mt-7 flex flex-col gap-4 border-t border-cream/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-2">
                          <span className="flex text-[#fbbc05]">
                            {[0, 1, 2, 3, 4].map((star) => (
                              <StarIcon key={star} className="h-4 w-4" />
                            ))}
                          </span>
                          <span className="text-xs font-semibold text-cream/50">
                            One tap → the official review form
                          </span>
                        </div>
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-lime">
                          The MVP flow
                          <ArrowRightIcon className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    ) : (
                      <div className="relative mt-7 flex items-center justify-between border-t border-ink/10 pt-4">
                        <span className="truncate font-mono text-[0.72rem] text-ink/35">
                          {card.example}
                        </span>
                        <ArrowUpRightIcon className="h-4 w-4 shrink-0 text-ink/20 transition group-hover:text-coral" />
                      </div>
                    )}
                  </div>
                );
              })}

              <div className="flex flex-col justify-between rounded-xl border border-dashed border-ink/20 bg-transparent p-6">
                <div>
                  <span className="grid h-11 w-11 place-items-center rounded-2xl border border-ink/10 bg-white/40 text-forest">
                    <SparkleIcon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-7 text-xl text-ink">Something else?</h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-ink/50">
                    The custom destination accepts any safe http(s) URL. If it
                    has a web address, your card can send people there.
                  </p>
                </div>
                <Link
                  href="/login"
                  className="mt-7 inline-flex items-center gap-1.5 text-xs font-semibold text-coral transition hover:gap-2.5"
                >
                  Start with a review flow
                  <ArrowRightIcon className="h-3.5 w-3.5" />
                </Link>
              </div>
              </div>
            </Reveal>
          </div>
        </section>

        {/* ---------------------------------------------------------------- */}
        {/* How it works                                                     */}
        {/* ---------------------------------------------------------------- */}
        <section
          id="how-it-works"
          className="scroll-mt-24 border-y border-ink/10 bg-paper/40 py-20 sm:py-28"
        >
          <div className="container-page">
            <div className="grid gap-12 lg:grid-cols-[0.82fr_1.18fr] lg:gap-20">
              <div className="lg:sticky lg:top-28 lg:self-start">
                <Reveal>
                  <p className="text-xs font-semibold text-coral">
                    Three seconds, start to finish
                  </p>
                  <h2 className="mt-3 text-balance text-3xl leading-tight text-ink sm:text-4xl">
                    The card is physical.
                    <br />
                    The link is not.
                  </h2>
                  <p className="mt-5 max-w-md text-sm leading-relaxed text-ink/50">
                    No one has to download anything. The NFC tag and QR code both
                    carry the same short URL, so the experience works on every
                    phone — including the one with a cracked screen and 3% battery.
                  </p>
                  <div className="mt-7 inline-flex items-center gap-3 rounded-2xl border border-ink/10 bg-cream/60 px-4 py-3">
                    <span className="grid h-9 w-9 place-items-center rounded-xl bg-forest text-lime">
                      <NfcIcon className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-xs font-semibold text-ink/70">
                        One destination. Two ways in.
                      </p>
                      <p className="text-xs text-ink/40">
                        NFC for the tap, QR for the scan.
                      </p>
                    </div>
                  </div>
                </Reveal>
              </div>

              <Reveal delay={120}>
                <div className="space-y-4">
                {steps.map((step, index) => (
                  <div
                    key={step.number}
                    className="group grid gap-4 rounded-xl border border-ink/10 bg-paper p-6 transition duration-300 hover:border-forest/25 sm:grid-cols-[auto_1fr_auto] sm:items-start sm:p-7"
                  >
                    <span className=" text-4xl leading-none text-ink/15">
                      {step.number}
                    </span>
                    <div>
                      <h3 className="text-xl text-ink">{step.title}</h3>
                      <p className="mt-2 max-w-lg text-sm leading-relaxed text-ink/50">
                        {step.body}
                      </p>
                    </div>
                    <span className="grid h-10 w-10 place-items-center rounded-2xl border border-ink/10 bg-cream/70 text-forest transition group-hover:bg-forest group-hover:text-cream">
                      {step.icon}
                    </span>
                    {index === steps.length - 1 && (
                      <span className="hidden text-[0.7rem] font-semibold text-coral sm:col-start-2">
                        That&apos;s it.
                      </span>
                    )}
                  </div>
                ))}
                </div>
              </Reveal>
            </div>
          </div>
        </section>

        {/* ---------------------------------------------------------------- */}
        {/* Analytics                                                        */}
        {/* ---------------------------------------------------------------- */}
        <section id="analytics" className="scroll-mt-24 py-20 sm:py-28">
          <div className="container-page">
            <div className="relative overflow-hidden rounded-xl bg-forest-deep text-cream shadow-sm">

              <div className="relative grid gap-10 p-6 sm:p-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16 lg:p-14">
                <Reveal className="flex flex-col justify-center">
                  <p className="text-xs font-semibold text-lime/70">
                    Quiet proof
                  </p>
                  <h2 className="mt-3 text-balance text-4xl leading-[1.02] text-cream sm:text-5xl">
                    Know which taps become regulars.
                  </h2>
                  <p className="mt-5 max-w-md text-sm leading-relaxed text-cream/50">
                    Every scan is logged without slowing the redirect: timestamp,
                    country and device type. See what&apos;s working, then move
                    the link to what deserves the attention.
                  </p>

                  <div className="mt-8 space-y-3">
                    {[
                      "Total scans and last 30 days",
                      "Scans per card, at a glance",
                      "Mobile, tablet, desktop and preview traffic",
                    ].map((item) => (
                      <div
                        key={item}
                        className="flex items-center gap-2.5 text-sm text-cream/65"
                      >
                        <span className="grid h-5 w-5 place-items-center rounded-full bg-lime/15 text-lime">
                          <CheckIcon className="h-3 w-3" />
                        </span>
                        {item}
                      </div>
                    ))}
                  </div>

                  <Link
                    href="/login"
                    className={buttonClass("lime", "md", "mt-8 self-start")}
                  >
                    See your numbers
                    <ArrowRightIcon className="h-4 w-4" />
                  </Link>
                </Reveal>

                <Reveal className="rounded-xl border border-cream/10 bg-cream/[0.06] p-4 sm:p-6" delay={120}>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[0.7rem] font-semibold text-cream/35">
                        Overview
                      </p>
                      <p className="mt-1 text-2xl text-cream">
                        Café Lumen
                      </p>
                    </div>
                    <span className="rounded-full border border-cream/10 px-3 py-1 text-[0.7rem] font-semibold text-cream/45">
                      Last 30 days
                    </span>
                  </div>

                  <div className="mt-5 grid grid-cols-3 gap-2.5">
                    {[
                      { label: "Scans", value: 1284, suffix: "", icon: <ChartIcon className="h-4 w-4" /> },
                      { label: "Mobile", value: 82, suffix: "%", icon: <SmartphoneIcon className="h-4 w-4" /> },
                      { label: "Reviews", value: 196, suffix: "", icon: <StarIcon className="h-4 w-4" /> },
                    ].map((stat) => (
                      <div
                        key={stat.label}
                        className="rounded-2xl bg-cream/[0.06] p-3"
                      >
                        <span className="text-cream/35">{stat.icon}</span>
                        <p className="mt-3 text-xl text-cream">
                          <CountUp value={stat.value} suffix={stat.suffix} />
                        </p>
                        <p className="mt-0.5 text-[0.68rem] font-semibold text-cream/35">
                          {stat.label}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="mt-5 rounded-2xl bg-forest-deep/55 p-4">
                    <ScanChart data={demoSeries} tone="dark" animate />
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[0.72rem] text-cream/35">
                    <span className="inline-flex items-center gap-1.5">
                      <SmartphoneIcon className="h-3.5 w-3.5" /> <CountUp value={1052} /> mobile
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MonitorIcon className="h-3.5 w-3.5" /> <CountUp value={168} /> desktop
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <BotIcon className="h-3.5 w-3.5" /> <CountUp value={64} /> preview
                    </span>
                  </div>
                </Reveal>
              </div>
            </div>
          </div>
        </section>

        {/* ---------------------------------------------------------------- */}
        {/* Pricing                                                          */}
        {/* ---------------------------------------------------------------- */}
        <PricingSection />

        {/* ---------------------------------------------------------------- */}
        {/* FAQ                                                              */}
        {/* ---------------------------------------------------------------- */}
        <section className="pb-20 sm:pb-28">
          <div className="container-page grid gap-10 lg:grid-cols-[0.75fr_1.25fr]">
            <Reveal>
              <div>
                <p className="text-xs font-semibold text-coral">
                  The practical bits
                </p>
                <h2 className="mt-3 text-4xl leading-[1.02] text-ink">
                  Questions before the first tap.
                </h2>
                <p className="mt-4 max-w-sm text-sm leading-relaxed text-ink/50">
                  Everything you need to hand a card to a guest with confidence.
                </p>
              </div>
            </Reveal>
            <Reveal delay={120}>
              <div className="divide-y divide-ink/10 border-y border-ink/10">
              {faqs.map((faq) => (
                <details key={faq.question} className="group py-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-left font-semibold text-ink [&::-webkit-details-marker]:hidden">
                    <span>{faq.question}</span>
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-ink/15 text-ink/40 transition group-open:rotate-45 group-open:border-coral/30 group-open:text-coral">
                      +
                    </span>
                  </summary>
                  <p className="max-w-2xl pt-3 text-sm leading-relaxed text-ink/50">
                    {faq.answer}
                  </p>
                </details>
              ))}
              </div>
            </Reveal>
          </div>
        </section>

        {/* ---------------------------------------------------------------- */}
        {/* CTA                                                              */}
        {/* ---------------------------------------------------------------- */}
        <section className="container-page pb-20 sm:pb-28">
          <Reveal>
            <div className="rounded-xl border border-ink/10 bg-forest-deep px-6 py-12 text-cream sm:px-12 sm:py-14">
            <div className="grid items-end gap-8 lg:grid-cols-[1.2fr_0.8fr]">
              <div>
                <h2 className="max-w-2xl text-balance text-3xl leading-[1.05] text-cream sm:text-4xl">
                  Your card already has a story. Give it a smarter next page.
                </h2>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row lg:flex-col lg:items-stretch">
                <Link
                  href="/dashboard"
                  className={buttonClass("lime", "lg")}
                >
                  Manage your TapLink
                  <ArrowRightIcon className="h-4 w-4" />
                </Link>
                <a
                  href="#links"
                  className={buttonClass("dark-outline", "lg")}
                >
                  Explore link types
                </a>
                <p className="text-center text-xs text-cream/55 lg:text-left">
                  Unclaimed card? Scan it and sign in to make it yours.
                </p>
              </div>
            </div>
            </div>
          </Reveal>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
