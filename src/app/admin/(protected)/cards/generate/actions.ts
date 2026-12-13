"use server";

import { revalidatePath } from "next/cache";
import { getBaseUrl, buildShortUrl } from "@/lib/app-url";
import { getCurrentProfile } from "@/lib/auth";
import { notifyOps } from "@/lib/ops-alerts";
import {
  adminGenerateCards,
  CardGenerationError,
} from "@/lib/admin-service";
import { firstZodError, generateCardsSchema } from "@/lib/validation";

export type GeneratedCard = {
  id: string;
  code: string;
  shortUrl: string;
};

export type GenerateState =
  | { status: "idle" }
  | { status: "success"; cards: GeneratedCard[] }
  | { status: "error"; message: string };

export async function generateCards(
  _previous: GenerateState,
  formData: FormData,
): Promise<GenerateState> {
  const profile = await getCurrentProfile();
  if (!profile || profile.role !== "superadmin") {
    return {
      status: "error",
      message: "Your session is not authorized to generate cards.",
    };
  }

  const parsed = generateCardsSchema.safeParse({
    quantity: formData.get("quantity"),
    startNumber: formData.get("startNumber"),
  });

  if (!parsed.success) {
    return { status: "error", message: firstZodError(parsed.error) };
  }

  let created: Awaited<ReturnType<typeof adminGenerateCards>>;
  try {
    created = await adminGenerateCards({
      quantity: parsed.data.quantity,
      startNumber: parsed.data.startNumber,
    });
  } catch (error) {
    console.error("Card generation failed", error);
    if (error instanceof CardGenerationError) {
      return { status: "error", message: error.message };
    }
    return {
      status: "error",
      message: "We couldn't generate those cards. Please try again.",
    };
  }

  const baseUrl = await getBaseUrl();
  const cards: GeneratedCard[] = created.map((card) => ({
    id: card.id,
    code: card.code,
    shortUrl: buildShortUrl(baseUrl, card.code),
  }));

  await notifyOps("admin_bulk_generate", { count: created.length });

  revalidatePath("/admin");
  revalidatePath("/admin/cards");

  return { status: "success", cards };
}
