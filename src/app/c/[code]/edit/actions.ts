"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { LinkInputError } from "@/lib/links";
import { checkRateLimit } from "@/lib/rate-limit";
import { clientIpFromHeaders } from "@/lib/device";
import { getDynamicQrCategory } from "@/lib/qr-suite";
import {
  isQrEditUnlocked,
  normalizeDynamicQrDestination,
  safePinEqual,
  setQrEditUnlock,
} from "@/lib/qr-suite-server";

export type QrEditState =
  | { status: "idle" }
  | { status: "success"; message: string }
  | { status: "error"; message: string };

export async function unlockQrEdit(
  _previous: QrEditState,
  formData: FormData,
): Promise<QrEditState> {
  const code = String(formData.get("code") ?? "").trim().toLowerCase();
  const pin = String(formData.get("pin") ?? "").trim();

  if (!code) return { status: "error", message: "Missing card code." };
  if (!/^\d{4,8}$/.test(pin)) {
    return { status: "error", message: "Enter the PIN printed with this QR." };
  }

  const ip = clientIpFromHeaders(await headers());
  const limit = await checkRateLimit(`qr-edit:${code}:${ip}`, {
    limit: 10,
    windowSeconds: 300,
    prefix: "auth",
  });
  if (!limit.success) {
    return {
      status: "error",
      message: "Too many attempts. Try again in a few minutes.",
    };
  }

  const card = await prisma.card.findUnique({
    where: { code },
    select: { id: true, status: true, editPin: true, qrCategory: true },
  });

  if (
    !card ||
    card.status !== "active" ||
    !card.editPin ||
    !getDynamicQrCategory(card.qrCategory) ||
    !safePinEqual(card.editPin, pin)
  ) {
    return { status: "error", message: "That PIN is incorrect." };
  }

  const unlocked = await setQrEditUnlock(code, card.id);
  if (!unlocked) {
    return {
      status: "error",
      message: "QR editing is not configured for this deployment.",
    };
  }

  redirect(`/c/${code}/edit`);
}

export async function saveQrDestination(
  _previous: QrEditState,
  formData: FormData,
): Promise<QrEditState> {
  const code = String(formData.get("code") ?? "").trim().toLowerCase();
  const destinationInput = String(formData.get("destination") ?? "");
  const label = String(formData.get("label") ?? "").trim().slice(0, 60);

  const card = await prisma.card.findUnique({
    where: { code },
    select: { id: true, status: true, editPin: true, qrCategory: true },
  });
  if (!card || card.status !== "active") {
    return { status: "error", message: "This QR code is not available." };
  }
  const category = getDynamicQrCategory(card.qrCategory);
  if (!category || !card.editPin) {
    return { status: "error", message: "This QR code cannot be edited here." };
  }
  if (!(await isQrEditUnlocked(code, card.id))) {
    return { status: "error", message: "Unlock with your PIN first." };
  }

  let destination: string | null;
  try {
    destination = await normalizeDynamicQrDestination(
      category.key,
      destinationInput,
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

  if (!destination) {
    return { status: "error", message: "Enter a destination for this QR." };
  }

  await prisma.card.update({
    where: { id: card.id },
    data: {
      destinationUrl: destination,
      label: label || null,
    },
  });

  revalidatePath(`/c/${code}`);
  revalidatePath("/admin/qr");
  revalidatePath("/admin/cards");

  return {
    status: "success",
    message: "Saved. Scanning this QR now opens the new destination.",
  };
}
