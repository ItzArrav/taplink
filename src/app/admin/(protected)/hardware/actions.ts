"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireProfile } from "@/lib/auth";

const statusSchema = z.object({
  orderId: z.string().uuid(),
  status: z.enum(["new", "confirmed", "shipped", "delivered", "cancelled"]),
});

export async function updateHardwareStatus(formData: FormData) {
  await requireProfile();

  const parsed = statusSchema.safeParse({
    orderId: formData.get("orderId"),
    status: formData.get("status"),
  });

  if (!parsed.success) return;

  await prisma.hardwareOrder.update({
    where: { id: parsed.data.orderId },
    data: { status: parsed.data.status },
  });

  revalidatePath("/admin/hardware");
}
