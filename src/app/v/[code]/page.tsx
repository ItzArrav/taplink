import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { parseVcardData, profileInitials } from "@/lib/profiles";
import {
  ArrowUpRightIcon,
  DownloadIcon,
  MailIcon,
  SmartphoneIcon,
} from "@/components/icons";

export const dynamic = "force-dynamic";

async function getProfile(code: string) {
  const card = await prisma.card.findUnique({
    where: { code: code.toLowerCase() },
    select: {
      status: true,
      linkType: true,
      vcardData: true,
      label: true,
    },
  });

  if (!card || card.status !== "active" || card.linkType !== "vcard") {
    return null;
  }

  const profile = parseVcardData(card.vcardData);
  if (!profile) return null;

  return { profile, label: card.label };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  const data = await getProfile(code);
  if (!data) return { title: "Contact card" };

  return {
    title: `${data.profile.name} — contact card`,
    description:
      data.profile.title ||
      data.profile.company ||
      "Save this contact to your phone.",
    robots: { index: false, follow: false },
  };
}

export default async function VCardPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const data = await getProfile(code);
  if (!data) notFound();

  const { profile } = data;
  const vcfHref = `/v/${code.toLowerCase()}/contact.vcf`;
  const subtitle = [profile.title, profile.company].filter(Boolean).join(" · ");

  return (
    <main className="container-page flex min-h-[100dvh] max-w-lg flex-col justify-center py-10">
      <div className="overflow-hidden rounded-[2rem] border border-ink/10 bg-paper shadow-lift">
        <div className="relative overflow-hidden bg-forest-deep px-6 pb-16 pt-8 text-cream">
          <div className="pointer-events-none absolute inset-0 bg-dot-grid-light opacity-20" />
          <div className="pointer-events-none absolute -right-16 -top-16 h-52 w-52 rounded-full bg-lime/15 blur-3xl" />
          <p className="relative text-[0.62rem] font-bold uppercase tracking-[0.18em] text-lime/70">
            Contact card
          </p>
        </div>

        <div className="relative -mt-11 px-6 pb-7">
          <div className="grid h-22 w-22 place-items-center rounded-full border-4 border-paper bg-lime font-display text-2xl text-forest-deep shadow-md">
            {profileInitials(profile.name)}
          </div>
          <h1 className="mt-4 font-display text-3xl leading-tight text-ink">
            {profile.name}
          </h1>
          {subtitle && (
            <p className="mt-1 text-sm leading-relaxed text-ink/55">{subtitle}</p>
          )}

          <div className="mt-5 grid gap-2">
            <a
              href={vcfHref}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-cream transition hover:bg-forest-deep active:scale-[0.96] motion-reduce:active:scale-100"
            >
              <DownloadIcon className="h-4 w-4" />
              Save contact
            </a>
            <div className="grid grid-cols-2 gap-2">
              {profile.phone && (
                <a
                  href={`tel:${profile.phone.replace(/[^\d+]/g, "")}`}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-ink/15 bg-white/60 text-sm font-semibold text-ink transition hover:border-ink/25 hover:bg-white active:scale-[0.96] motion-reduce:active:scale-100"
                >
                  <SmartphoneIcon className="h-4 w-4" />
                  Call
                </a>
              )}
              {profile.email && (
                <a
                  href={`mailto:${profile.email}`}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-ink/15 bg-white/60 text-sm font-semibold text-ink transition hover:border-ink/25 hover:bg-white active:scale-[0.96] motion-reduce:active:scale-100"
                >
                  <MailIcon className="h-4 w-4" />
                  Email
                </a>
              )}
            </div>
            {profile.website && (
              <a
                href={profile.website}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-ink/15 bg-white/60 text-sm font-semibold text-ink transition hover:border-ink/25 hover:bg-white active:scale-[0.96] motion-reduce:active:scale-100"
              >
                <ArrowUpRightIcon className="h-4 w-4" />
                Website
              </a>
            )}
          </div>

          {(profile.phone || profile.email || profile.address) && (
            <dl className="mt-6 space-y-3 border-t border-ink/10 pt-5 text-sm">
              {profile.phone && (
                <div>
                  <dt className="text-[0.62rem] font-bold uppercase tracking-[0.14em] text-ink/35">
                    Phone
                  </dt>
                  <dd className="mt-0.5 text-ink/70">{profile.phone}</dd>
                </div>
              )}
              {profile.email && (
                <div>
                  <dt className="text-[0.62rem] font-bold uppercase tracking-[0.14em] text-ink/35">
                    Email
                  </dt>
                  <dd className="mt-0.5 break-all text-ink/70">{profile.email}</dd>
                </div>
              )}
              {profile.address && (
                <div>
                  <dt className="text-[0.62rem] font-bold uppercase tracking-[0.14em] text-ink/35">
                    Address
                  </dt>
                  <dd className="mt-0.5 text-ink/70">{profile.address}</dd>
                </div>
              )}
            </dl>
          )}
        </div>
      </div>

      <p className="mt-5 text-center text-[0.65rem] font-semibold text-ink/35">
        TapLink · one permanent tap
      </p>
    </main>
  );
}
