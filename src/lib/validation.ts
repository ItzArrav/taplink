import { z } from "zod";
import { REDIRECT_LINK_TYPES } from "@/lib/links";
import { isSafeHttpUrl } from "@/lib/urls";

export const emailSchema = z
  .string()
  .trim()
  .min(1, "Enter your email address.")
  .email("Enter a valid email address.")
  .max(254);

export const loginSchema = z.object({
  email: emailSchema,
  next: z.string().optional().default("/dashboard"),
});

export const passwordLoginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password.").max(256),
  next: z.string().optional().default("/dashboard"),
});

export const staffLoginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, "Enter your email or mobile number.")
    .max(254),
  credential: z
    .string()
    .min(1, "Enter your password or PIN.")
    .max(256),
  next: z.string().optional().default("/venue"),
});

export const generateCardsSchema = z.object({
  quantity: z.coerce
    .number()
    .int("Quantity must be a whole number.")
    .min(1, "Generate at least one card.")
    .max(100, "Generate at most 100 cards at a time."),
  startNumber: z.preprocess(
    (value) =>
      typeof value === "string" && value.trim() === "" ? undefined : value,
    z.coerce
      .number()
      .int("Starting number must be a whole number.")
      .min(1, "Starting number must be at least 1.")
      .max(999_999_999, "Starting number is too large.")
      .optional(),
  ),
});

const labelSchema = z
  .string()
  .trim()
  .max(80, "Keep the label under 80 characters.")
  .optional()
  .default("");

export const cardLinkFormSchema = z.discriminatedUnion("linkType", [
  z.object({
    linkType: z.literal("google_review"),
    label: labelSchema,
    placeIdOrUrl: z
      .string()
      .trim()
      .min(1, "Paste a Google review link, Maps link, or Place ID.")
      .max(2048, "That input is too long."),
  }),
  z.object({
    linkType: z.literal("whatsapp"),
    label: labelSchema,
    phone: z.string().trim().min(1, "Enter a WhatsApp phone number."),
    message: z
      .string()
      .trim()
      .max(1000, "Keep the message under 1,000 characters.")
      .optional()
      .default(""),
  }),
  z.object({
    linkType: z.literal("instagram"),
    label: labelSchema,
    username: z.string().trim().min(1, "Enter an Instagram username."),
  }),
  z.object({
    linkType: z.literal("menu"),
    label: labelSchema,
    url: z.string().trim().min(1, "Enter a menu URL."),
  }),
  z.object({
    linkType: z.literal("vcard"),
    label: labelSchema,
    vcardName: z.string().trim().min(1, "Add a contact name.").max(80),
    vcardTitle: z.string().trim().max(120).optional().default(""),
    vcardCompany: z.string().trim().max(120).optional().default(""),
    vcardPhone: z.string().trim().max(40).optional().default(""),
    vcardEmail: z.string().trim().max(254).optional().default(""),
    vcardWebsite: z.string().trim().max(2048).optional().default(""),
    vcardAddress: z.string().trim().max(300).optional().default(""),
  }),
  z.object({
    linkType: z.literal("hub"),
    label: labelSchema,
    hubTitle: z.string().trim().min(1, "Add a hub title.").max(80),
    hubLinks: z.string().max(8000).optional().default("[]"),
  }),
  z.object({
    linkType: z.literal("custom"),
    label: labelSchema,
    url: z.string().trim().min(1, "Enter a destination URL."),
  }),
]);

export const adminCardFormSchema = z.object({
  ownerEmail: z
    .string()
    .trim()
    .max(254)
    .refine(
      (value) => value === "" || z.string().email().safeParse(value).success,
      "Enter a valid owner email or leave it empty.",
    )
    .optional()
    .default(""),
  status: z.enum(["unassigned", "active", "disabled"]),
  linkType: z
    .union([z.enum(REDIRECT_LINK_TYPES), z.literal("")])
    .transform((value) => (value === "" ? null : value)),
  destinationUrl: z
    .string()
    .trim()
    .max(2048)
    .optional()
    .default("")
    .refine(
      (value) => value === "" || isSafeHttpUrl(value),
      "Destination must be a valid http(s) URL.",
    ),
  label: labelSchema,
});

export const claimCodeSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^(?:\d{1,12}|[a-z0-9]{6,8})$/, "Invalid card code.");

export const cardIdSchema = z.string().uuid("Invalid card id.");

export function firstZodError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Please check the form and try again.";
}
