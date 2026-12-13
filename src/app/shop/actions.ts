"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { createHardwareOrder } from "@/lib/hardware";
import { clientIpFromHeaders } from "@/lib/device";
import { checkPublicWriteLimit } from "@/lib/rate-limit";
import { firstZodError } from "@/lib/validation";

export type ShopState =
  | { status: "idle" }
  | { status: "success"; orderNo: number; total: number }
  | { status: "error"; message: string };

const itemSchema = z.object({
  productId: z.string().uuid(),
  quantity: z.coerce.number().int().min(1).max(999),
});

const orderSchema = z.object({
  customerName: z.string().trim().min(2, "Enter your name.").max(80),
  email: z
    .string()
    .trim()
    .min(1, "Enter your email.")
    .email("Enter a valid email address.")
    .max(254),
  phone: z.string().trim().min(6, "Enter a phone number.").max(20),
  company: z.string().trim().max(120).optional().default(""),
  address: z
    .string()
    .trim()
    .min(10, "Enter the full shipping address.")
    .max(500),
  notes: z.string().trim().max(500).optional().default(""),
  items: z.preprocess(
    (value) => {
      if (typeof value !== "string") return [];
      try {
        return JSON.parse(value);
      } catch {
        return [];
      }
    },
    z.array(itemSchema).min(1, "Choose at least one item."),
  ),
});

export async function placeHardwareOrder(
  _previous: ShopState,
  formData: FormData,
): Promise<ShopState> {
  const ip = clientIpFromHeaders(await headers());
  const limit = await checkPublicWriteLimit("shop", ip, 5, 600);
  if (!limit.success) {
    return {
      status: "error",
      message: "Too many orders from this connection. Please try again later.",
    };
  }

  const parsed = orderSchema.safeParse({
    customerName: formData.get("customerName") ?? "",
    email: formData.get("email") ?? "",
    phone: formData.get("phone") ?? "",
    company: formData.get("company") ?? "",
    address: formData.get("address") ?? "",
    notes: formData.get("notes") ?? "",
    items: formData.get("items") ?? "[]",
  });

  if (!parsed.success) {
    return { status: "error", message: firstZodError(parsed.error) };
  }

  try {
    const result = await createHardwareOrder(parsed.data);
    revalidatePath("/shop");
    revalidatePath("/admin/hardware");
    return { status: "success", ...result };
  } catch (error) {
    console.error("Hardware order failed", error);
    return {
      status: "error",
      message:
        error instanceof Error
          ? error.message
          : "We couldn't place the order. Please try again.",
    };
  }
}
