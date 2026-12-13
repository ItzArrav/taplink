import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { parseHubData, profileInitials } from "@/lib/profiles";
import { isSafeHttpUrl } from "@/lib/urls";
import { ArrowUpRightIcon } from "@/components/icons";

export const dynamic = "force-dynamic";

async function getHub(code: string) {
  const card = await prisma.card.findUnique({
    where: { code: code.toLowerCase() },
    select: {
      status: true,
      linkType: true,
      hubData: true,
      label: true,
    },
  });

  if (!card || card.status !== "active" || card.linkType !== "hub") {
    return null;
  }

  const hub = parseHubData(card.hubData);
  if (!hub) return null;

  const links = hub.links.filter((link) => isSafeHttpUrl(link.url));
  if (links.length === 0) return null;

  return { hub: { ...hub, links }, label: card.label };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  const data = await getHub(code);
  return {
    title: data ? `${data.hub.title} — links` : "Links",
    robots: { index: false, follow: false },
  };
}

export default async function HubPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const data = await getHub(code);
  if (!data) notFound();

  const { hub, label } = data;

  return (
    <main className="container-page flex min-h-[100dvh] max-w-md flex-col justify-center py-10">
      <div className="text-center">
        <div className="mx-auto grid h-20 w-20 place-items-center rounded-full border border-ink/10 bg-lime font-display text-2xl text-forest-deep shadow-sm">
          {profileInitials(hub.title)}
        </div>
        <h1 className="mt-4 font-display text-3xl leading-tight text-ink">
          {hub.title}
        </h1>
        {label && (
          <p className="mt-1.5 text-sm leading-relaxed text-ink/50">{label}</p>
        )}
      </div>

      <div className="mt-7 grid gap-2.5">
        {hub.links.map((link, index) => (
          <a
            key={`${link.url}-${index}`}
            href={link.url}
            target="_blank"
            rel="noreferrer noopener"
            className="group inline-flex min-h-12 items-center justify-between gap-3 rounded-2xl border border-ink/10 bg-paper px-4 py-3 text-sm font-semibold text-ink shadow-sm transition hover:-translate-y-0.5 hover:border-ink/20 hover:shadow-md active:translate-y-0 active:scale-[0.99] motion-reduce:transform-none"
          >
            <span className="truncate">{link.label}</span>
            <ArrowUpRightIcon className="h-4 w-4 shrink-0 text-ink/35 transition group-hover:text-forest" />
          </a>
        ))}
      </div>

      <p className="mt-6 text-center text-[0.65rem] font-semibold text-ink/35">
        TapLink · one permanent tap
      </p>
    </main>
  );
}
