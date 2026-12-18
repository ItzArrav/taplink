"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { getCurrentProfile } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getBaseUrl } from "@/lib/app-url";
import { LinkInputError } from "@/lib/links";
import {
  getDynamicQrCategory,
  isDynamicQrCategory,
  parseQrCodeNumber,
  type DynamicQrCategoryKey,
} from "@/lib/qr-suite";
import {
  buildQrShortUrl,
  normalizeDynamicQrDestination,
} from "@/lib/qr-suite-server";

export type DynamicQrCard = {
  id: string;
  code: string;
  displayCode: string;
  category: DynamicQrCategoryKey;
  categoryLabel: string;
  label: string | null;
  destination: string | null;
  pin: string | null;
  shortUrl: string;
  scans: number;
};

export type GenerateQrState =
  | { status: "idle" }
  | { status: "success"; message: string; cards: DynamicQrCard[] }
  | { status: "error"; message: string };

export async function generateDynamicQr(
  _previous: GenerateQrState,
  formData: FormData,
): Promise<GenerateQrState> {
  const profile = await getCurrentProfile();
  if (!profile || profile.role !== "superadmin") {
    return { status: "error", message: "Superadmin access is required." };
  }

  const categoryValue = String(formData.get("category") ?? "");
  if (!isDynamicQrCategory(categoryValue)) {
    return { status: "error", message: "Choose a QR category." };
  }
  const category = getDynamicQrCategory(categoryValue)!;

  const quantityRaw = Number(formData.get("quantity"));
  if (!Number.isFinite(quantityRaw)) {
    return { status: "error", message: "Choose a quantity between 1 and 50." };
  }
  const quantity = Math.min(Math.max(Math.trunc(quantityRaw), 1), 50);

  const label = String(formData.get("label") ?? "").trim().slice(0, 60) || null;

  let destination: string | null;
  try {
    destination = await normalizeDynamicQrDestination(
      categoryValue,
      String(formData.get("destination") ?? ""),
    );
  } catch (error) {
    if (error instanceof LinkInputError) {
      return { status: "error", message: error.message };
    }
    return {
      status: "error",
      message: "That destination doesn't look right. Check it and try again.",
    };
  }

  const prefix = category.prefix.toLowerCase();

  let created: Array<{
    id: string;
    code: string;
    label: string | null;
    destinationUrl: string | null;
    editPin: string | null;
  }>;

  try {
    created = await prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`select pg_advisory_xact_lock(918273646)`;

        const existing = await tx.card.findMany({
          where: { code: { startsWith: prefix } },
          select: { code: true },
        });
        let highest = 0;
        for (const row of existing) {
          const number = parseQrCodeNumber(categoryValue, row.code);
          if (number > highest) highest = number;
        }

        const rows: typeof created = [];
        for (let index = 1; index <= quantity; index += 1) {
          const code = `${prefix}${highest + index}`;
          const pin = String(randomInt(1000, 10000));
          const row = await tx.card.create({
            data: {
              code,
              cardNumber: null,
              ownerId: null,
              resellerId: null,
              status: "active",
              linkType: category.linkType,
              destinationUrl: destination,
              label,
              qrCategory: categoryValue,
              editPin: pin,
            },
            select: {
              id: true,
              code: true,
              label: true,
              destinationUrl: true,
              editPin: true,
            },
          });
          rows.push(row);
        }
        return rows;
      },
      { maxWait: 5_000, timeout: 30_000 },
    );
  } catch (error) {
    console.error("Dynamic QR generation failed", error);
    return {
      status: "error",
      message: "We couldn't generate those QR codes. Please try again.",
    };
  }

  const baseUrl = await getBaseUrl();
  const cards: DynamicQrCard[] = created.map((row) => ({
    id: row.id,
    code: row.code,
    displayCode: row.code.toUpperCase(),
    category: categoryValue,
    categoryLabel: category.label,
    label: row.label,
    destination: row.destinationUrl,
    pin: row.editPin,
    shortUrl: buildQrShortUrl(baseUrl, row.code),
    scans: 0,
  }));

  revalidatePath("/admin");
  revalidatePath("/admin/qr");
  revalidatePath("/admin/cards");

  return {
    status: "success",
    message: `${cards.length} ${category.label} QR code${cards.length === 1 ? "" : "s"} generated.`,
    cards,
  };
}
