"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAuthUser } from "@/lib/auth";
import { setMyCard, type SetCardResult } from "@/lib/card-service";
import {
  buildCardDestination,
  LinkInputError,
  type CardLinkInput,
} from "@/lib/links";
import { buildHubProfile, buildVcardProfile } from "@/lib/profiles";
import { assertDestinationSafe } from "@/lib/link-safety";
import { cardIdSchema, cardLinkFormSchema, firstZodError } from "@/lib/validation";

export type SaveLinkState =
  | { status: "idle" }
  | {
      status: "success";
      message: string;
      destinationUrl: string;
    }
  | { status: "error"; message: string };

export async function updateCardLink(
  _previous: SaveLinkState,
  formData: FormData,
): Promise<SaveLinkState> {
  const cardId = cardIdSchema.safeParse(formData.get("cardId"));
  if (!cardId.success) {
    return { status: "error", message: "That card link is invalid." };
  }

  const user = await getAuthUser();
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/dashboard/cards/${cardId.data}`)}`);
  }

  const raw = {
    linkType: formData.get("linkType") ?? "",
    label: formData.get("label") ?? "",
    placeIdOrUrl: formData.get("placeIdOrUrl") ?? "",
    phone: formData.get("phone") ?? "",
    message: formData.get("message") ?? "",
    username: formData.get("username") ?? "",
    url: formData.get("url") ?? "",
    vcardName: formData.get("vcardName") ?? "",
    vcardTitle: formData.get("vcardTitle") ?? "",
    vcardCompany: formData.get("vcardCompany") ?? "",
    vcardPhone: formData.get("vcardPhone") ?? "",
    vcardEmail: formData.get("vcardEmail") ?? "",
    vcardWebsite: formData.get("vcardWebsite") ?? "",
    vcardAddress: formData.get("vcardAddress") ?? "",
    hubTitle: formData.get("hubTitle") ?? "",
    hubLinks: formData.get("hubLinks") ?? "[]",
  };

  const parsed = cardLinkFormSchema.safeParse(raw);
  if (!parsed.success) {
    return { status: "error", message: firstZodError(parsed.error) };
  }

  let linkInput: CardLinkInput;
  let vcardData = null;
  let hubData = null;

  if (parsed.data.linkType === "vcard") {
    try {
      vcardData = buildVcardProfile({
        name: parsed.data.vcardName,
        title: parsed.data.vcardTitle,
        company: parsed.data.vcardCompany,
        phone: parsed.data.vcardPhone,
        email: parsed.data.vcardEmail,
        website: parsed.data.vcardWebsite,
        address: parsed.data.vcardAddress,
      });
    } catch (error) {
      if (error instanceof LinkInputError) {
        return { status: "error", message: error.message };
      }
      throw error;
    }
    linkInput = { linkType: "vcard", name: vcardData.name };
  } else if (parsed.data.linkType === "hub") {
    let rows: unknown;
    try {
      rows = JSON.parse(parsed.data.hubLinks || "[]");
    } catch {
      return { status: "error", message: "The hub links are not valid." };
    }
    try {
      hubData = buildHubProfile({
        title: parsed.data.hubTitle,
        links: Array.isArray(rows) ? rows : [],
      });
    } catch (error) {
      if (error instanceof LinkInputError) {
        return { status: "error", message: error.message };
      }
      throw error;
    }
    linkInput = {
      linkType: "hub",
      title: hubData.title,
      links: hubData.links,
    };
  } else {
    linkInput = parsed.data as CardLinkInput;
  }

  let built: { linkType: string; destinationUrl: string };
  try {
    built = buildCardDestination(linkInput);
    if (built.destinationUrl) {
      await assertDestinationSafe(built.destinationUrl);
    }
  } catch (error) {
    if (error instanceof LinkInputError) {
      return { status: "error", message: error.message };
    }
    console.error("Could not build card destination", error);
    return {
      status: "error",
      message: "That destination doesn't look right. Check it and try again.",
    };
  }

  let result: SetCardResult;
  try {
    result = await setMyCard({
      userId: user.id,
      cardId: cardId.data,
      linkType: built.linkType as CardLinkInput["linkType"],
      destinationUrl: built.destinationUrl,
      label: parsed.data.label || null,
      vcardData,
      hubData,
    });
  } catch (error) {
    console.error("Saving card destination failed", error);
    return {
      status: "error",
      message: "We couldn't save that destination. Please try again.",
    };
  }

  if (!result.ok) {
    return {
      status: "error",
      message: result.error.includes("disabled")
        ? "This card is disabled. Ask a superadmin to re-enable it before changing the destination."
        : result.error.includes("belong")
          ? "This card doesn't belong to your account."
          : "We couldn't save that destination. Please try again.",
    };
  }

  revalidatePath("/dashboard");
  revalidatePath(`/dashboard/cards/${cardId.data}`);
  revalidatePath("/admin/cards");
  revalidatePath(`/admin/cards/${cardId.data}`);

  return {
    status: "success",
    message:
      parsed.data.linkType === "vcard" || parsed.data.linkType === "hub"
        ? "Saved. Your public page is live."
        : "Saved. The next tap will follow this destination.",
    destinationUrl: built.destinationUrl,
  };
}
