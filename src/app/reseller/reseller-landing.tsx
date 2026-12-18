import Link from "next/link";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import {
  ArrowRightIcon,
  CheckIcon,
  QrCodeIcon,
} from "@/components/icons";
import { buttonClass } from "@/components/ui/styles";
import { formatInr } from "@/lib/billing/plans";
import { SUPPORT_EMAIL, supportWhatsAppUrl } from "@/lib/contact";
import { listHardwareProducts } from "@/lib/hardware";

const APPLY_SUBJECT = "TapLink reseller application";
const APPLY_BODY = [
  "Business name:",
  "City:",
  "Type of business (print shop / agency / stationery / other):",
  "Approx. cards per month:",
  "Website or Instagram:",
  "Phone / WhatsApp:",
].join("\n");

const STEPS = [
  {
    title: "Apply by email",
    body: "Tell us about your shop, your city and the businesses you already supply. We reply with partner terms.",
  },
  {
    title: "Get approved",
    body: "We create your reseller account and share wholesale pricing for cards, standees, tags and 25-card packs.",
  },
  {
    title: "Stock and generate",
    body: "Order your hardware stock and generate each card batch inside the reseller panel. Every card gets a permanent /c/ link and QR code.",
  },
  {
    title: "Hand over and earn",
    body: "Your customer scans the card, claims it and sets their own destination. You keep the margin on the hardware you supplied.",
  },
];

const PANEL_FEATURES = [
  "Generate stock cards in batches under your own reseller account.",
  "See which cards are ready to hand out and which customers have claimed them.",
  "Download a print-ready QR PNG for every card.",
  "Track scan totals across all the stock you supplied.",
  "Each card keeps one permanent /c/ link that the customer controls after claiming.",
];

const AUDIENCE = [
  "Print and signage shops",
  "Digital marketing agencies",
  "Stationery and gifting stores",
  "IT and office suppliers",
  "Event planners and consultants",
];

const FAQS = [
  {
    question: "How do I earn as a TapLink reseller?",
    answer:
      "You buy hardware at partner wholesale pricing and sell it at your own price. The difference is your margin. Any one-time setup you offer your customer is yours to charge separately.",
  },
  {
    question: "Do I need to hold a lot of stock?",
    answer:
      "No. Start with a single 25-card pack or a small order of standees and reorder as you sell. Larger volumes and white-label runs are quoted on request.",
  },
  {
    question: "Who owns the customer's card and dashboard?",
    answer:
      "Your customer claims the card by scanning it and manages their own TapLink dashboard. The card's /c/ link stays permanent, so you are not stuck managing their menu or redirects.",
  },
  {
    question: "Can I sell under my own brand?",
    answer:
      "White-label and co-branded rollouts are available on request for larger volumes. Standard reseller stock uses TapLink codes and the TapLink panel.",
  },
  {
    question: "Is there a monthly fee to be a reseller?",
    answer:
      "Reseller accounts are approved manually. Terms, including any fees, are shared in writing before you place your first stock order.",
  },
];

export async function ResellerLanding() {
  const applyHref = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
    APPLY_SUBJECT,
  )}&body=${encodeURIComponent(APPLY_BODY)}`;
  const whatsappHref = supportWhatsAppUrl(
    "Hi TapLink, I'd like to become a reseller.",
  );

  const products = await listHardwareProducts();
  const rows = products.map((product) => {
    const wholesale = product.wholesalePrice;
    const margin =
      wholesale !== null ? Math.round((product.price - wholesale) * 100) / 100 : null;
    const percent =
      wholesale !== null && wholesale > 0 && margin !== null && product.price > 0
        ? Math.round((margin / product.price) * 100)
        : null;
    return { product, wholesale, margin, percent };
  });
  const bestPercent = Math.max(0, ...rows.map((row) => row.percent ?? 0));
  const pack = rows.find((row) => row.product.slug === "bulk-pack-25");

  return (
    <div className="overflow-x-clip">
      <SiteHeader />
      <main id="main">
        {/* Hero */}
        <section className="py-14 sm:py-20 lg:py-24">
          <div className="container-page grid gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-16">
            <div>
              <p className="text-xs font-semibold text-coral">
                Reseller program
              </p>
              <h1 className="mt-3 max-w-2xl text-balance text-4xl leading-[1.06] tracking-[-0.03em] text-ink sm:text-5xl">
                Put TapLink at every counter you already serve.
              </h1>
              <p className="mt-5 max-w-xl text-pretty text-base leading-relaxed text-ink/60">
                Print shops, agencies and stationers: stock TapLink NFC cards,
                table standees and QR menus at partner pricing, hand them to
                cafes, restaurants, clinics and salons, and keep the margin on
                every unit.
              </p>
              <div className="mt-7 flex flex-col gap-2.5 sm:flex-row">
                <a href={applyHref} className={buttonClass("primary", "lg")}>
                  Apply for a reseller account
                  <ArrowRightIcon className="arrow-step h-4 w-4" />
                </a>
                <Link
                  href="/login?next=/reseller"
                  className={buttonClass("secondary", "lg")}
                >
                  Reseller sign in
                </Link>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-ink/40">
                Applications are reviewed by email at{" "}
                <a
                  href={`mailto:${SUPPORT_EMAIL}`}
                  className="font-medium text-ink/60 underline decoration-ink/20 underline-offset-2 transition hover:text-ink"
                >
                  {SUPPORT_EMAIL}
                </a>
                {whatsappHref ? (
                  <>
                    {" "}
                    or{" "}
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-ink/60 underline decoration-ink/20 underline-offset-2 transition hover:text-ink"
                    >
                      WhatsApp us
                    </a>
                  </>
                ) : null}
                . Approved partners get wholesale pricing and the reseller
                panel.
              </p>

              <dl className="mt-8 grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-ink/10 bg-ink/10">
                <div className="bg-paper p-4">
                  <dt className="text-[0.68rem] font-medium text-ink/45">
                    Margin per unit
                  </dt>
                  <dd className="mt-1.5 text-xl font-medium text-ink">
                    {bestPercent > 0 ? `up to ${bestPercent}%` : "Partner price"}
                  </dd>
                </div>
                <div className="bg-paper p-4">
                  <dt className="text-[0.68rem] font-medium text-ink/45">
                    25-card pack
                  </dt>
                  <dd className="mt-1.5 text-xl font-medium text-ink">
                    {pack ? formatInr(pack.product.price) : "On request"}
                  </dd>
                </div>
                <div className="bg-paper p-4">
                  <dt className="text-[0.68rem] font-medium text-ink/45">
                    Partner panel
                  </dt>
                  <dd className="mt-1.5 text-xl font-medium text-ink">
                    Included
                  </dd>
                </div>
              </dl>
            </div>

            <div className="relative">
              <div
                className="absolute -inset-5 rounded-3xl bg-brass/15 blur-3xl"
                aria-hidden="true"
              />
              <div className="relative grid grid-cols-2 gap-3">
                {products.map((product, index) => (
                  <figure
                    key={product.id}
                    className="overflow-hidden rounded-xl border border-ink/10 bg-paper p-2 shadow-sm"
                  >
                    {product.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        loading={index > 1 ? "lazy" : undefined}
                        className="aspect-[4/3] w-full rounded-lg object-cover"
                      />
                    ) : (
                      <div className="flex aspect-[4/3] w-full items-center justify-center rounded-lg bg-mist">
                        <QrCodeIcon className="h-8 w-8 text-ink/20" />
                      </div>
                    )}
                    <figcaption className="flex items-start justify-between gap-2 px-1.5 pb-0.5 pt-2">
                      <span className="text-[0.7rem] font-medium leading-tight text-ink/70">
                        {product.name}
                      </span>
                      <span className="shrink-0 font-mono text-[0.68rem] text-ink/45">
                        {formatInr(product.price)}
                      </span>
                    </figcaption>
                  </figure>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Margins */}
        <section className="border-y border-ink/10 bg-paper/60 py-14 sm:py-20 lg:py-20">
          <div className="container-page">
            <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
              <div className="max-w-xl">
                <p className="font-mono text-xs text-ink/40">
                  01 / Partner margins
                </p>
                <h2 className="mt-3 text-balance text-3xl leading-tight text-ink sm:text-4xl">
                  Wholesale price. Your price. The gap is yours.
                </h2>
              </div>
              <p className="max-w-sm text-sm leading-relaxed text-ink/55">
                Indicative partner pricing per unit. You set what your customer
                pays; the margin below is what you keep on every unit at the
                listed retail price.
              </p>
            </div>

            <div className="mt-8 overflow-x-auto rounded-xl border border-ink/10 bg-paper">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b border-ink/10 text-[0.66rem] uppercase tracking-[0.12em] text-ink/40">
                    <th className="px-4 py-3 font-semibold sm:px-6">
                      Hardware
                    </th>
                    <th className="px-4 py-3 text-right font-semibold">
                      Retail price
                    </th>
                    <th className="px-4 py-3 text-right font-semibold">
                      Your wholesale
                    </th>
                    <th className="px-4 py-3 text-right font-semibold">
                      You keep / unit
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink/[0.07]">
                  {rows.map(({ product, wholesale, margin, percent }) => (
                    <tr key={product.id}>
                      <td className="px-4 py-4 sm:px-6">
                        <p className="font-medium text-ink">{product.name}</p>
                        {product.description && (
                          <p className="mt-0.5 text-xs leading-relaxed text-ink/45">
                            {product.description}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-4 text-right font-mono text-ink/65">
                        {formatInr(product.price)}
                      </td>
                      <td className="px-4 py-4 text-right font-mono text-ink">
                        {wholesale !== null ? formatInr(wholesale) : "On request"}
                      </td>
                      <td className="px-4 py-4 text-right">
                        {margin !== null ? (
                          <span className="font-medium text-forest">
                            {formatInr(margin)}
                          </span>
                        ) : (
                          <span className="text-ink/40">On request</span>
                        )}
                        {percent !== null && (
                          <span className="ml-2 inline-flex rounded-full border border-forest/15 bg-forest/[0.06] px-2 py-0.5 font-mono text-[0.66rem] text-forest">
                            {percent}%
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-ink/40">
              Wholesale prices are per unit before shipping and taxes. Larger
              runs and white-label orders are quoted on request.
            </p>
          </div>
        </section>

        {/* How it works */}
        <section className="py-14 sm:py-20">
          <div className="container-page grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
            <div>
              <p className="font-mono text-xs text-ink/40">02 / How it works</p>
              <h2 className="mt-3 text-balance text-3xl leading-tight text-ink sm:text-4xl">
                From application to first stock order in four steps.
              </h2>
              <p className="mt-4 max-w-md text-sm leading-relaxed text-ink/55">
                You stock the cards and supply the businesses. We handle the
                links, redirects and dashboards your customers sign into.
              </p>
              <a
                href={applyHref}
                className={buttonClass("secondary", "md", "mt-6")}
              >
                Start an application
                <ArrowRightIcon className="arrow-step h-4 w-4" />
              </a>
            </div>

            <ol className="grid gap-3 sm:grid-cols-2">
              {STEPS.map((step, index) => (
                <li
                  key={step.title}
                  className="rounded-xl border border-ink/10 bg-paper p-5"
                >
                  <span className="font-mono text-[0.7rem] text-ink/35">
                    0{index + 1}
                  </span>
                  <h3 className="mt-2 text-lg font-medium leading-snug text-ink">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink/55">
                    {step.body}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Panel & fit */}
        <section className="border-y border-ink/10 bg-paper/60 py-14 sm:py-20 lg:py-20">
          <div className="container-page grid gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
            <div>
              <p className="font-mono text-xs text-ink/40">
                03 / The partner panel
              </p>
              <h2 className="mt-3 max-w-lg text-balance text-3xl leading-tight text-ink sm:text-4xl">
                Stock cards, QR codes and scans in one place.
              </h2>
              <ul className="mt-7 space-y-3">
                {PANEL_FEATURES.map((feature) => (
                  <li
                    key={feature}
                    className="flex items-start gap-2.5 text-sm leading-relaxed text-ink/65"
                  >
                    <CheckIcon className="mt-1 h-3.5 w-3.5 shrink-0 text-forest" />
                    {feature}
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-ink/10 bg-paper p-6 sm:p-7">
              <p className="font-mono text-xs text-ink/40">Good fit if you sell to</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {AUDIENCE.map((entry) => (
                  <span
                    key={entry}
                    className="rounded-full border border-ink/10 bg-cream/70 px-3 py-1.5 text-xs font-medium text-ink/60"
                  >
                    {entry}
                  </span>
                ))}
              </div>
              <div className="my-6 h-px bg-ink/10" />
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-medium text-ink">
                    White-label &amp; co-branded runs
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-ink/55">
                    Larger print shops and agencies can request white-label or
                    co-branded rollouts, quoted on volume and finish.
                  </p>
                </div>
                <div>
                  <h3 className="text-sm font-medium text-ink">
                    Setup service you can charge for
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-ink/55">
                    Many partners offer a one-time setup service, setting up the
                    customer&apos;s card profile or menu before handover. What
                    you charge for that is up to you.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="py-14 sm:py-20">
          <div className="container-page">
            <div className="max-w-xl">
              <p className="font-mono text-xs text-ink/40">04 / Questions</p>
              <h2 className="mt-3 text-balance text-3xl leading-tight text-ink sm:text-4xl">
                What partners usually ask.
              </h2>
            </div>
            <div className="mt-8 max-w-3xl space-y-2.5">
              {FAQS.map((faq) => (
                <details
                  key={faq.question}
                  className="group rounded-xl border border-ink/10 bg-paper px-5 py-4"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium text-ink marker:hidden [&::-webkit-details-marker]:hidden">
                    {faq.question}
                    <span
                      aria-hidden="true"
                      className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-ink/10 text-ink/40 transition group-open:rotate-45"
                    >
                      +
                    </span>
                  </summary>
                  <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink/55">
                    {faq.answer}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="pb-16 sm:pb-24">
          <div className="container-page">
            <div className="rounded-2xl border border-ink/10 bg-forest-deep px-6 py-10 text-cream sm:px-10 sm:py-12">
              <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
                <div>
                  <p className="font-mono text-xs text-lime/70">
                    Ready to stock TapLink?
                  </p>
                  <h2 className="mt-3 max-w-xl text-balance text-3xl leading-tight text-cream sm:text-4xl">
                    Tell us what you sell today. We&apos;ll help you add TapLink
                    to the counter.
                  </h2>
                  <p className="mt-3 max-w-lg text-sm leading-relaxed text-cream/55">
                    Applications are reviewed by email. Existing resellers can
                    sign in straight away to generate stock cards and download
                    QRs.
                  </p>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row lg:flex-col">
                  <a
                    href={applyHref}
                    className={buttonClass("lime", "lg")}
                  >
                    Apply for a reseller account
                    <ArrowRightIcon className="arrow-step h-4 w-4" />
                  </a>
                  <Link
                    href="/login?next=/reseller"
                    className={buttonClass(
                      "dark-outline",
                      "lg",
                      "border-cream/20",
                    )}
                  >
                    Reseller sign in
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
