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

function emailCopy(link: string) {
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

async function sendViaSmtp(to: string, link: string) {
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT),
    secure: process.env.SMTP_SECURE === "true",
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASSWORD,
    },
  });

  const copy = emailCopy(link);
  await transporter.sendMail({
    from: fromAddress(),
    to,
    ...copy,
  });
}

async function sendViaResend(to: string, link: string) {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) throw new Error("Resend API key is missing");

  const copy = emailCopy(link);
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: fromAddress(),
      to: [to],
      ...copy,
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Resend ${response.status}: ${body.slice(0, 400)}`);
  }
}

export async function sendMagicLinkEmail({
  to,
  url,
  baseUrl,
}: MagicLinkEmail): Promise<MagicLinkEmailResult> {
  const link = new URL(url, baseUrl).toString();
  const errors: string[] = [];

  if (smtpConfigured()) {
    try {
      await sendViaSmtp(to, link);
      return { delivered: true, link, provider: "smtp" };
    } catch (error) {
      const message = error instanceof Error ? error.message : "SMTP send failed";
      errors.push(`smtp: ${message}`);
      console.error("SMTP magic link delivery failed", { to, error: message });
    }
  }

  if (resendConfigured()) {
    try {
      await sendViaResend(to, link);
      return { delivered: true, link, provider: "resend" };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Resend send failed";
      errors.push(`resend: ${message}`);
      console.error("Resend magic link delivery failed", { to, error: message });
    }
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
    error: errors.join(" | ") || undefined,
  };
}
