"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { prisma } from "@/lib/db";
import {
  createMagicLink,
  createSession,
  verifyPassword,
} from "@/lib/auth";
import { clientIpFromHeaders } from "@/lib/device";
import { notifyOps } from "@/lib/ops-alerts";
import {
  checkAuthRateLimit,
  checkMagicLinkCooldown,
} from "@/lib/rate-limit";
import { sendMagicLinkEmail } from "@/lib/email";
import {
  clearPending2faCookie,
  setPending2faCookie,
} from "@/lib/two-factor";
import { isAdminOtpConfigured, issueAdminEmailOtp } from "@/lib/admin-otp";
import { getBaseUrl } from "@/lib/app-url";
import { sanitizeNextPath } from "@/lib/safe-next";
import {
  firstZodError,
  loginSchema,
  passwordLoginSchema,
} from "@/lib/validation";

export type LoginState =
  | { status: "idle" }
  | { status: "sent"; email: string }
  | { status: "error"; message: string };

export async function sendMagicLink(
  _previous: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    next: formData.get("next") ?? "/dashboard",
  });

  if (!parsed.success) {
    return { status: "error", message: firstZodError(parsed.error) };
  }

  const next = sanitizeNextPath(parsed.data.next, "/dashboard");
  const baseUrl = await getBaseUrl();
  const email = parsed.data.email.trim().toLowerCase();

  const ip = clientIpFromHeaders(await headers());
  const authLimit = await checkAuthRateLimit(ip, email);
  if (!authLimit.success) {
    return {
      status: "error",
      message: "Too many requests. Please try again in a few minutes.",
    };
  }

  const cooldown = await checkMagicLinkCooldown(email);
  if (!cooldown.success) {
    return {
      status: "error",
      message: "Please wait a minute before requesting another link.",
    };
  }

  try {
    const magicLink = await createMagicLink(email);
    const callbackPath = new URL(magicLink.url, baseUrl);
    callbackPath.searchParams.set("next", next);

    const result = await sendMagicLinkEmail({
      to: email,
      url: callbackPath.toString(),
      baseUrl,
    });

    if (!result.delivered) {
      console.error("Magic link email could not be delivered", {
        to: email,
        provider: result.provider,
        reason: result.reason,
        error: result.error,
      });

      const showDebugLink =
        process.env.MAGIC_LINK_DEBUG === "true" ||
        process.env.NODE_ENV !== "production";

      if (result.reason === "not_configured") {
        return {
          status: "error",
          message: showDebugLink
            ? `Email delivery is not configured. Development sign-in link: ${result.link}`
            : "Email delivery is not configured. Ask the administrator to set SMTP or RESEND_API_KEY.",
        };
      }

      return {
        status: "error",
        message: showDebugLink
          ? `We couldn't send the sign-in email. Development sign-in link: ${result.link}`
          : "We couldn't send the sign-in email. Please try again in a moment.",
      };
    }

    return { status: "sent", email: parsed.data.email };
  } catch (error) {
    console.error("Magic link exception", error);
    if (error instanceof z.ZodError) {
      return { status: "error", message: firstZodError(error) };
    }
    return {
      status: "error",
      message:
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again.",
    };
  }
}

/**
 * Optional password sign-in for local testing. It is disabled unless
 * NEXT_PUBLIC_ENABLE_PASSWORD_LOGIN=true, so production stays magic-link-first.
 */
export async function signInWithPassword(
  _previous: LoginState,
  formData: FormData,
): Promise<LoginState> {
  if (process.env.NEXT_PUBLIC_ENABLE_PASSWORD_LOGIN !== "true") {
    return {
      status: "error",
      message: "Password sign-in is not enabled for this environment.",
    };
  }

  const parsed = passwordLoginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    next: formData.get("next") ?? "/dashboard",
  });

  if (!parsed.success) {
    return { status: "error", message: firstZodError(parsed.error) };
  }

  const next = sanitizeNextPath(parsed.data.next, "/dashboard");
  const email = parsed.data.email.trim().toLowerCase();

  const ip = clientIpFromHeaders(await headers());
  const authLimit = await checkAuthRateLimit(ip, email);
  if (!authLimit.success) {
    return {
      status: "error",
      message: "Too many sign-in attempts. Please try again in a few minutes.",
    };
  }

  let pending2fa = false;

  try {
    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user || !user.passwordHash || user.deletedAt) {
      return {
        status: "error",
        message: "Email or password is incorrect.",
      };
    }

    const valid = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!valid) {
      return {
        status: "error",
        message: "Email or password is incorrect.",
      };
    }

    if (user.role === "superadmin") {
      if (!isAdminOtpConfigured()) {
        return {
          status: "error",
          message:
            "Admin verification is not configured for this deployment.",
        };
      }
      const pendingSet = await setPending2faCookie(user.id, next);
      if (!pendingSet) {
        return {
          status: "error",
          message: "Could not start two-factor verification. Please try again.",
        };
      }

      const delivery = await issueAdminEmailOtp(user.id);
      if (!delivery.delivered) {
        await clearPending2faCookie();
        console.error("Admin verification code could not be sent", {
          userId: user.id,
          provider: delivery.provider,
          error: delivery.error,
        });
        return {
          status: "error",
          message:
            "We couldn't send your verification code. Please try again in a moment.",
        };
      }

      await notifyOps("admin_2fa_pending", {
        email: user.email,
        method: "email_otp",
      });
      pending2fa = true;
    } else {
      await createSession(user.id);
    }
  } catch (error) {
    console.error("Password sign-in exception", error);
    return {
      status: "error",
      message: "Something went wrong. Please try again.",
    };
  }

  redirect(pending2fa ? "/login/2fa?sent=1" : next);
}
