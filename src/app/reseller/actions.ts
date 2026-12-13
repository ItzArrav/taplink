"use server";

import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/auth";
import { adminGenerateCards } from "@/lib/admin-service";

export async function generateResellerCards(formData: FormData) {
  const { profile } = await requireProfile();
  if (profile.role !== "reseller") return;

  const quantity = Number(formData.get("quantity"));
  if (!Number.isFinite(quantity)) return;

  await adminGenerateCards({
    quantity: Math.min(Math.max(Math.trunc(quantity), 1), 50),
    resellerId: profile.id,
  });

  revalidatePath("/reseller");
}
