"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireAdminProfile } from "@/lib/auth";
import { adminGenerateCards } from "@/lib/admin-service";
import { emailSchema } from "@/lib/validation";

export async function createReseller(formData: FormData) {
  await requireAdminProfile();

  const parsed = emailSchema.safeParse(formData.get("email"));
  if (!parsed.success) return;

  const email = parsed.data.toLowerCase();
  await prisma.user.upsert({
    where: { email },
    create: { email, role: "reseller" },
    update: { role: "reseller" },
  });

  revalidatePath("/admin/resellers");
}

export async function generateResellerCards(formData: FormData) {
  await requireAdminProfile();

  const resellerId = String(formData.get("resellerId") ?? "");
  const quantity = Number(formData.get("quantity"));
  if (!resellerId || !Number.isFinite(quantity)) return;

  const reseller = await prisma.user.findFirst({
    where: { id: resellerId, role: "reseller" },
    select: { id: true },
  });
  if (!reseller) return;

  await adminGenerateCards({
    quantity: Math.min(Math.max(Math.trunc(quantity), 1), 100),
    resellerId: reseller.id,
  });

  revalidatePath("/admin/resellers");
}
