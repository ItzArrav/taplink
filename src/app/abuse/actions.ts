"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { clientIpFromHeaders } from "@/lib/device";
import { notifyOps } from "@/lib/ops-alerts";
import { checkPublicWriteLimit } from "@/lib/rate-limit";
import { firstZodError } from "@/lib/validation";

export type AbuseState =
  | { status: "idle" }
  | { status: "success" }
  | { status: "error"; message: string };

const abuseSchema = z.object({
  url: z
    .string()
    .trim()
    .min(1, "Paste the link you want to report.")
    .url("Enter the full link, including https://.")
    .max(2048),
  code: z.string().trim().max(24).optional().default(""),
  reason: z.enum(["phishing", "malware", "spam", "impersonation", "other"]),
  email: z
    .union([z.literal(""), z.string().email("Enter a valid email.")])
    .optional()
    .default(""),
  message: z.string().trim().max(1000).optional().default(""),
});

export async function reportAbuse(
  _previous: AbuseState,
  formData: FormData,
): Promise<AbuseState> {
  const ip = clientIpFromHeaders(await headers());
  const limit = await checkPublicWriteLimit("abuse", ip, 5, 600);
  if (!limit.success) {
    return {
      status: "error",
      message: "Too many reports from this connection. Please try again later.",
    };
  }

  const parsed = abuseSchema.safeParse({
    url: formData.get("url") ?? "",
    code: formData.get("code") ?? "",
    reason: formData.get("reason") ?? "other",
    email: formData.get("email") ?? "",
    message: formData.get("message") ?? "",
  });

  if (!parsed.success) {
    return { status: "error", message: firstZodError(parsed.error) };
  }

  await prisma.abuseReport.create({
    data: {
      url: parsed.data.url,
      code: parsed.data.code || null,
      reason: parsed.data.reason,
      email: parsed.data.email || null,
      message: parsed.data.message || null,
    },
  });

  await notifyOps("abuse_report", {
    url: parsed.data.url,
    reason: parsed.data.reason,
  });

  return { status: "success" };
}
