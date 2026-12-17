import nodemailer from "nodemailer";

export type MagicLinkEmail = {
  to: string;
  url: string;
  baseUrl: string;
};

export type MagicLinkEmailResult = {
  delivered: boolean;
  link: string;
  provider: "smtp" | "resend" | "none";
  reason?: "not_configured" | "delivery_failed";
  error?: string;
};

type OutgoingEmail = {
  subject: string;
  text: string;
  html: string;
};

type DeliveryAttempt = {
  delivered: boolean;
  provider: "smtp" | "resend" | "none";
  errors: string[];
};

function smtpConfigured() {
  return Boolean(
    process.env.SMTP_HOST &&
      process.env.SMTP_PORT &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASSWORD,
  );
}

function resendConfigured() {
  return Boolean(process.env.RESEND_API_KEY?.trim());
}

function fromAddress() {
  return (
    process.env.EMAIL_FROM ??
    process.env.SMTP_FROM ??
    process.env.NOTIFICATION_EMAIL_FROM ??
    `TapLink <${process.env.SMTP_USER ?? "no-reply@taplink.app"}>`
  );
}

function debugLinkEnabled() {
  return (
    process.env.MAGIC_LINK_DEBUG === "true" ||
    process.env.NODE_ENV !== "production"
  );
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function emailCopy(link: string): OutgoingEmail {
  const safeLink = escapeHtml(link);
  return {
    subject: "Your TapLink sign-in link",
    text: `Sign in to TapLink:\n\n${link}\n\nThis link expires in 15 minutes.`,
    html: `
      <div style="font-family: system-ui, sans-serif; max-width: 480px;">
        <h1 style="font-size: 20px;">Sign in to TapLink</h1>
        <p>Click the button below to sign in. This link expires in 15 minutes.</p>
        <p>
          <a
            href="${safeLink}"
            style="display:inline-block;background:#1f5d43;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none;"
          >
            Sign in
          </a>
        </p>
        <p style="color:#666;font-size:12px;">
          If you didn&apos;t request this, you can ignore this email.
        </p>
      </div>
    `,
  };
}

function adminOtpCopy(code: string, ttlMinutes: number): OutgoingEmail {
  const safeCode = escapeHtml(code);
  return {
    subject: "Your TapLink admin verification code",
    text: `Your TapLink superadmin verification code is:\n\n${code}\n\nIt expires in ${ttlMinutes} minutes and works once. If you did not try to sign in, change your password and review your active sessions.`,
    html: `
      <div style="font-family: system-ui, sans-serif; max-width: 480px;">
        <h1 style="font-size: 20px;">TapLink admin verification</h1>
        <p>Enter this 6-digit code to finish signing in:</p>
        <p style="font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 30px; letter-spacing: 0.28em; font-weight: 600; color:#16382b; margin: 18px 0;">
          ${safeCode}
        </p>
        <p>It expires in ${ttlMinutes} minutes and works once.</p>
        <p style="color:#666;font-size:12px;">
          If you did not try to sign in, change your password and review your active sessions.
        </p>
      </div>
    `,
  };
}

async function sendViaSmtp(to: string, message: OutgoingEmail) {
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT),
    secure: process.env.SMTP_SECURE === "true",
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASSWORD,
    },
  });

  await transporter.sendMail({
    from: fromAddress(),
    to,
    ...message,
  });
}

async function sendViaResend(to: string, message: OutgoingEmail) {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) throw new Error("Resend API key is missing");

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: fromAddress(),
      to: [to],
      ...message,
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Resend ${response.status}: ${body.slice(0, 400)}`);
  }
}

async function deliverEmail(
  to: string,
  message: OutgoingEmail,
): Promise<DeliveryAttempt> {
  const errors: string[] = [];

  if (smtpConfigured()) {
    try {
      await sendViaSmtp(to, message);
      return { delivered: true, provider: "smtp", errors };
    } catch (error) {
      const reason = error instanceof Error ? error.message : "SMTP send failed";
      errors.push(`smtp: ${reason}`);
      console.error("SMTP email delivery failed", { to, error: reason });
    }
  }

  if (resendConfigured()) {
    try {
      await sendViaResend(to, message);
      return { delivered: true, provider: "resend", errors };
    } catch (error) {
      const reason =
        error instanceof Error ? error.message : "Resend send failed";
      errors.push(`resend: ${reason}`);
      console.error("Resend email delivery failed", { to, error: reason });
    }
  }

  return { delivered: false, provider: "none", errors };
}

export async function sendMagicLinkEmail({
  to,
  url,
  baseUrl,
}: MagicLinkEmail): Promise<MagicLinkEmailResult> {
  const link = new URL(url, baseUrl).toString();
  const attempt = await deliverEmail(to, emailCopy(link));

  if (attempt.delivered && attempt.provider !== "none") {
    return { delivered: true, link, provider: attempt.provider };
  }

  const reason = smtpConfigured() || resendConfigured()
    ? "delivery_failed"
    : "not_configured";

  if (reason === "not_configured") {
    console.warn(
      "No email provider configured. Set SMTP_* or RESEND_API_KEY to send magic links.",
      debugLinkEnabled() ? { to, link } : { to },
    );
  }

  return {
    delivered: false,
    link,
    provider: "none",
    reason,
    error: attempt.errors.join(" | ") || undefined,
  };
}

export async function sendAdminOtpEmail({
  to,
  code,
  ttlMinutes,
}: {
  to: string;
  code: string;
  ttlMinutes: number;
}): Promise<{
  delivered: boolean;
  provider: "smtp" | "resend" | "none";
  error?: string;
}> {
  const attempt = await deliverEmail(to, adminOtpCopy(code, ttlMinutes));
  return {
    delivered: attempt.delivered,
    provider: attempt.provider,
    error: attempt.errors.join(" | ") || undefined,
  };
}
