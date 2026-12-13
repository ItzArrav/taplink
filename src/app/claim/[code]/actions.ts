"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { getAuthUser } from "@/lib/auth";
import { clientIpFromHeaders } from "@/lib/device";
import { checkPublicWriteLimit } from "@/lib/rate-limit";
import { claimCard as claimCardForUser, type ClaimCardResult } from "@/lib/card-service";
import { claimCodeSchema } from "@/lib/validation";

export type ClaimState = { status: "idle" } | { status: "error"; message: string };

const ERROR_MESSAGES: Record<string, string> = {
  not_found: "We couldn't find that card. Check the code and try again.",
  already_claimed:
    "This card has already been claimed by another account. If that's a mistake, contact support.",
  disabled: "This card has been disabled. Contact the business that issued it.",
  not_available: "This card isn't available to claim right now.",
  not_signed_in: "Your session has expired. Please sign in again.",
};

export async function claimCard(
  _previous: ClaimState,
  formData: FormData,
): Promise<ClaimState> {
  const code = claimCodeSchema.safeParse(formData.get("code"));
  if (!code.success) {
    return { status: "error", message: "That card code isn't valid." };
  }

  const ip = clientIpFromHeaders(await headers());
  const limit = await checkPublicWriteLimit("claim", ip, 10, 600);
  if (!limit.success) {
    return {
      status: "error",
      message: "Too many claim attempts. Please try again in a few minutes.",
    };
  }

  const user = await getAuthUser();
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/claim/${code.data}`)}`);
  }

  let result: ClaimCardResult;
  try {
    result = await claimCardForUser(user.id, code.data);
  } catch (error) {
    console.error("Claim failed", error);
    return {
      status: "error",
      message: "We couldn't claim the card just now. Please try again in a moment.",
    };
  }

  if (!result.ok) {
    return {
      status: "error",
      message:
        ERROR_MESSAGES[result.error] ??
        "We couldn't claim that card. Please try again.",
    };
  }

  revalidatePath("/dashboard");
  revalidatePath("/admin/cards");
  redirect(`/dashboard/cards/${result.cardId}?claimed=1`);
}
