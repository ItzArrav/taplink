"use server";

import { revalidatePath } from "next/cache";
import { getCurrentProfile } from "@/lib/auth";
import { adminUpdateCard } from "@/lib/admin-service";
import {
  LinkInputError,
  resolveGoogleReviewDestination,
} from "@/lib/links";
import {
  adminCardFormSchema,
  cardIdSchema,
  firstZodError,
} from "@/lib/validation";

export type AdminCardState =
  | { status: "idle" }
  | { status: "success"; message: string }
  | { status: "error"; message: string };

export async function updateAdminCard(
  _previous: AdminCardState,
  formData: FormData,
): Promise<AdminCardState> {
  const profile = await getCurrentProfile();
  if (!profile || profile.role !== "superadmin") {
    return {
      status: "error",
      message: "Your session is not authorized to edit cards.",
    };
  }

  const cardId = cardIdSchema.safeParse(formData.get("cardId"));
  if (!cardId.success) {
    return { status: "error", message: "That card id is invalid." };
  }

  const rawLinkType = String(formData.get("linkType") ?? "");
  let rawDestinationUrl = String(formData.get("destinationUrl") ?? "").trim();

  if (rawLinkType === "google_review" && rawDestinationUrl) {
    try {
      rawDestinationUrl =
        resolveGoogleReviewDestination(rawDestinationUrl);
    } catch (error) {
      return {
        status: "error",
        message:
          error instanceof LinkInputError
            ? error.message
            : "Enter a valid Google review link or Place ID.",
      };
    }
  }

  const parsed = adminCardFormSchema.safeParse({
    ownerEmail: formData.get("ownerEmail") ?? "",
    status: formData.get("status") ?? "",
    linkType: rawLinkType,
    destinationUrl: rawDestinationUrl,
    label: formData.get("label") ?? "",
  });

  if (!parsed.success) {
    return { status: "error", message: firstZodError(parsed.error) };
  }

  let result: Awaited<ReturnType<typeof adminUpdateCard>>;
  try {
    result = await adminUpdateCard({
      cardId: cardId.data,
      ownerEmail: parsed.data.ownerEmail,
      status: parsed.data.status,
      linkType: parsed.data.linkType,
      destinationUrl: parsed.data.destinationUrl,
      label: parsed.data.label,
    });
  } catch (error) {
    console.error("Admin card update failed", error);
    return {
      status: "error",
      message: "We couldn't update that card. Check the fields and try again.",
    };
  }

  if (!result.ok) {
    console.error("Admin card update failed", result.error);
    return {
      status: "error",
      message: result.error.includes("No account found")
        ? result.error
        : result.error.includes("owner email")
          ? result.error
          : "We couldn't update that card. Check the fields and try again.",
    };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/cards");
  revalidatePath(`/admin/cards/${cardId.data}`);
  revalidatePath("/dashboard");

  const message =
    parsed.data.status === "unassigned"
      ? "Card unassigned. Its owner and destination were cleared."
      : "Card updated. The next tap follows the new settings.";

  return { status: "success", message };
}
