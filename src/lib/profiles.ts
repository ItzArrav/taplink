import { z } from "zod";
import { LinkInputError } from "@/lib/links";
import { normalizeHttpUrl } from "@/lib/urls";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const vcardProfileSchema = z.object({
  name: z.string().trim().min(1).max(80),
  title: z.string().trim().max(120).default(""),
  company: z.string().trim().max(120).default(""),
  phone: z.string().trim().max(40).default(""),
  email: z.string().trim().max(254).default(""),
  website: z.string().trim().max(2048).default(""),
  address: z.string().trim().max(300).default(""),
});

export type VcardProfile = z.infer<typeof vcardProfileSchema>;

export const hubLinkSchema = z.object({
  label: z.string().trim().min(1).max(60),
  url: z.string().trim().min(1).max(2048),
});

export const hubProfileSchema = z.object({
  title: z.string().trim().min(1).max(80),
  links: z.array(hubLinkSchema).min(1).max(12),
});

export type HubProfile = z.infer<typeof hubProfileSchema>;

export function parseVcardData(value: unknown): VcardProfile | null {
  const parsed = vcardProfileSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export function parseHubData(value: unknown): HubProfile | null {
  const parsed = hubProfileSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export function buildVcardProfile(input: {
  name: string;
  title?: string;
  company?: string;
  phone?: string;
  email?: string;
  website?: string;
  address?: string;
}): VcardProfile {
  const name = input.name.trim();
  if (!name) {
    throw new LinkInputError("Add the name that should appear on the card.");
  }

  const email = (input.email ?? "").trim();
  if (email && !EMAIL_RE.test(email)) {
    throw new LinkInputError("Enter a valid contact email address.");
  }

  let website = (input.website ?? "").trim();
  if (website) {
    const normalized = normalizeHttpUrl(website);
    if (!normalized) {
      throw new LinkInputError(
        "Enter a valid website URL, or leave it empty.",
      );
    }
    website = normalized;
  }

  const phone = (input.phone ?? "").trim();
  if (!phone && !email && !website) {
    throw new LinkInputError(
      "Add at least one contact method: phone, email, or website.",
    );
  }

  return {
    name,
    title: (input.title ?? "").trim(),
    company: (input.company ?? "").trim(),
    phone,
    email,
    website,
    address: (input.address ?? "").trim(),
  };
}

export function buildHubProfile(input: {
  title: string;
  links: Array<{ label?: string; url?: string }>;
}): HubProfile {
  const title = input.title.trim();
  if (!title) {
    throw new LinkInputError("Add a title for the social hub page.");
  }

  const links = input.links
    .map((link) => ({
      label: (link.label ?? "").trim(),
      url: (link.url ?? "").trim(),
    }))
    .filter((link) => link.label || link.url);

  if (links.length === 0) {
    throw new LinkInputError("Add at least one link to the hub.");
  }
  if (links.length > 12) {
    throw new LinkInputError("Keep the hub to 12 links or fewer.");
  }

  const normalized = links.map((link) => {
    if (!link.label) {
      throw new LinkInputError("Every hub link needs a label.");
    }
    const url = normalizeHttpUrl(link.url);
    if (!url) {
      throw new LinkInputError(
        `The link "${link.label}" is not a valid http(s) URL.`,
      );
    }
    return { label: link.label, url };
  });

  return { title, links: normalized };
}

function escapeVcard(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

export function buildVcardFile(profile: VcardProfile): string {
  const parts = profile.name.split(/\s+/).filter(Boolean);
  const first = parts.shift() ?? "";
  const last = parts.join(" ");

  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `N:${escapeVcard(last)};${escapeVcard(first)};;;`,
    `FN:${escapeVcard(profile.name)}`,
  ];

  if (profile.company) lines.push(`ORG:${escapeVcard(profile.company)}`);
  if (profile.title) lines.push(`TITLE:${escapeVcard(profile.title)}`);
  if (profile.phone) lines.push(`TEL;TYPE=CELL:${escapeVcard(profile.phone)}`);
  if (profile.email) lines.push(`EMAIL;TYPE=WORK:${escapeVcard(profile.email)}`);
  if (profile.website) lines.push(`URL:${escapeVcard(profile.website)}`);
  if (profile.address) {
    lines.push(`ADR;TYPE=WORK:;;${escapeVcard(profile.address)};;;;`);
  }

  lines.push("END:VCARD");
  return `${lines.join("\r\n")}\r\n`;
}

export function vcardFilename(profile: VcardProfile): string {
  const slug = profile.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return `${slug || "contact"}.vcf`;
}

export function profileInitials(name: string): string {
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "T";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
