import { z } from "zod";
import { normalizeDietary, normalizeMenuTags } from "@/lib/menu-details";
import { STAFF_PERMISSIONS, STAFF_ROLES } from "@/lib/staff";

export const guestOrderItemSchema = z.object({
  itemId: z.string().uuid("Pick a valid menu item."),
  quantity: z
    .number()
    .int()
    .min(1, "Quantity must be at least 1.")
    .max(50),
  notes: z.string().trim().max(200).optional().default(""),
});

export const guestOrderSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter your name.")
    .max(80, "Keep your name under 80 characters."),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s()]{7,20}$/, "Enter a valid mobile number.")
    .transform((value) => value.replace(/\D/g, ""))
    .refine((value) => value.length >= 7 && value.length <= 15, {
      message: "Enter a valid mobile number with country code.",
    }),
  notes: z.string().trim().max(500).optional().default(""),
  items: z.array(guestOrderItemSchema).min(1, "Add something to your cart.").max(50),
});

export const platformOrderSchema = z.object({
  source: z.enum([
    "swiggy",
    "zomato",
    "magicpin",
    "ondc",
    "phone",
    "website",
    "other",
  ]),
  customerName: z
    .string()
    .trim()
    .min(1, "Enter the customer name.")
    .max(80, "Keep the customer name under 80 characters."),
  customerPhone: z
    .string()
    .trim()
    .max(20)
    .optional()
    .default("")
    .transform((value) => value.replace(/\D/g, ""))
    .refine((value) => !value || (value.length >= 7 && value.length <= 15), {
      message: "Enter a valid mobile number with country code.",
    }),
  notes: z.string().trim().max(500).optional().default(""),
  paymentStatus: z.enum(["unpaid", "paid"]).default("unpaid"),
  items: z
    .array(guestOrderItemSchema)
    .min(1, "Add at least one item.")
    .max(50),
});

export const serviceRequestSchema = z.enum([
  "water",
  "bill",
  "waiter",
  "clean_table",
  "other",
]);

export const markPaidSchema = z.object({
  orderId: z.string().uuid(),
  utr: z.string().trim().max(64).optional().default(""),
});

export const settleBillSchema = z.object({
  sessionId: z.string().uuid(),
  taxAmount: z.coerce.number().min(0).max(1_000_000),
  discountAmount: z.coerce.number().min(0).max(1_000_000),
  paymentMethod: z.enum(["cash", "upi", "card"]),
});

export const guestMessageSchema = z.object({
  body: z.string().trim().min(1).max(1000),
});

export const staffMessageSchema = z.object({
  sessionId: z.string().uuid(),
  body: z.string().trim().min(1).max(1000),
});

export const menuCategorySchema = z.object({
  id: z.string().uuid().optional(),
  name: z
    .string()
    .trim()
    .min(1, "Enter a category name.")
    .max(60, "Keep the category name under 60 characters."),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
});

export const menuItemSchema = z.object({
  id: z.string().uuid().optional(),
  name: z
    .string()
    .trim()
    .min(1, "Enter an item name.")
    .max(100, "Keep the item name under 100 characters."),
  description: z.string().trim().max(500).optional().default(""),
  price: z.coerce.number().min(0).max(1_000_000),
  categoryId: z.string().uuid().nullable().optional(),
  imageUrl: z
    .string()
    .trim()
    .max(500)
    .optional()
    .default("")
    .refine(
      (value) =>
        !value ||
        (value.startsWith("/") && !value.startsWith("//")) ||
        /^https:\/\/images\.unsplash\.com\//.test(value),
      "Use an images.unsplash.com URL or a local /image path.",
    ),
  dietary: z
    .unknown()
    .optional()
    .transform((value) => normalizeDietary(value)),
  tags: z
    .unknown()
    .optional()
    .transform((value) => normalizeMenuTags(value)),
  available: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
});

export const uuidSchema = z.string().uuid();

export const staffRoleSchema = z.enum(STAFF_ROLES);

export const staffPermissionSchema = z.enum(STAFF_PERMISSIONS);

export const staffMemberSchema = z.object({
  id: z.string().uuid().optional(),
  name: z
    .string()
    .trim()
    .min(1, "Enter the staff member's name.")
    .max(80, "Keep the name under 80 characters."),
  email: z
    .string()
    .trim()
    .max(160)
    .optional()
    .default("")
    .refine(
      (value) => !value || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value),
      "Enter a valid email address.",
    ),
  phone: z.string().trim().max(25).optional().default(""),
  role: staffRoleSchema.default("waiter"),
  permissions: z.array(staffPermissionSchema).max(10).default([]),
  password: z
    .string()
    .max(128, "Keep the password under 128 characters.")
    .optional()
    .default("")
    .refine(
      (value) => !value || value.length >= 8,
      "Password must be at least 8 characters.",
    ),
  pin: z
    .string()
    .trim()
    .optional()
    .default("")
    .refine(
      (value) => !value || /^\d{4,8}$/.test(value),
      "PIN must be 4–8 digits.",
    ),
  active: z.boolean().default(true),
});
