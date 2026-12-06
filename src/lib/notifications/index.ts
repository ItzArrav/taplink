import "server-only";

import nodemailer from "nodemailer";
import { prisma } from "@/lib/db";

export type NotificationChannel = "email" | "sms";

export type DeliveryResult = {
  status: "sent" | "logged" | "failed" | "skipped";
  provider: string;
  providerMessageId?: string | null;
  error?: string | null;
};

type LogInput = {
  channel: NotificationChannel;
  recipient: string;
  template: string;
  result: DeliveryResult;
  venueId?: string | null;
  metadata?: Record<string, unknown> | null;
};

function smtpConfigured() {
  return Boolean(
    process.env.SMTP_HOST &&
      process.env.SMTP_PORT &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASSWORD,
  );
}

async function logNotification(input: LogInput) {
  try {
    await prisma.notificationLog.create({
      data: {
        channel: input.channel,
        recipient: input.recipient.slice(0, 320),
        template: input.template,
        status: input.result.status,
        provider: input.result.provider,
        providerMessageId: input.result.providerMessageId ?? null,
        error: input.result.error?.slice(0, 1000) ?? null,
        venueId: input.venueId ?? null,
        metadata: input.metadata
          ? (input.metadata as import("@prisma/client").Prisma.InputJsonValue)
          : undefined,
      },
    });
  } catch (error) {
    console.error("Notification log write failed", error);
  }
}

async function deliverEmail(input: {
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<DeliveryResult> {
  const configuredProvider = process.env.EMAIL_PROVIDER?.trim().toLowerCase();
  const provider =
    configuredProvider ||
    (process.env.RESEND_API_KEY
      ? "resend"
      : smtpConfigured()
        ? "smtp"
        : "log");

  if (provider === "resend") {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      console.warn("EMAIL_PROVIDER=resend but RESEND_API_KEY is missing.");
      return { status: "logged", provider: "log" };
    }

    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from:
            process.env.EMAIL_FROM ??
            process.env.NOTIFICATION_EMAIL_FROM ??
            process.env.SMTP_FROM ??
            "TapLink <no-reply@taplink.app>",
          to: [input.to],
          subject: input.subject,
          text: input.text,
          html: input.html,
        }),
      });

      if (!response.ok) {
        const body = await response.text();
        return {
          status: "failed",
          provider: "resend",
          error: `Resend ${response.status}: ${body.slice(0, 400)}`,
        };
      }

      const data = (await response.json()) as { id?: string };
      return {
        status: "sent",
        provider: "resend",
        providerMessageId: data.id ?? null,
      };
    } catch (error) {
      return {
        status: "failed",
        provider: "resend",
        error: error instanceof Error ? error.message : "send failed",
      };
    }
  }

  if (provider === "smtp") {
    if (!smtpConfigured()) {
      console.warn("EMAIL_PROVIDER=smtp but SMTP settings are incomplete.");
      return { status: "logged", provider: "log" };
    }

    try {
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT),
        secure: process.env.SMTP_SECURE === "true",
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASSWORD,
        },
      });

      const info = await transporter.sendMail({
        from:
          process.env.SMTP_FROM ??
          `TapLink <${process.env.SMTP_USER ?? "no-reply@taplink.app"}>`,
        to: input.to,
        subject: input.subject,
        text: input.text,
        html: input.html,
      });

      return {
        status: "sent",
        provider: "smtp",
        providerMessageId: info.messageId ?? null,
      };
    } catch (error) {
      return {
        status: "failed",
        provider: "smtp",
        error: error instanceof Error ? error.message : "send failed",
      };
    }
  }

  console.info("[notification:email:log]", {
    to: input.to,
    subject: input.subject,
    text: input.text,
  });
  return { status: "logged", provider: "log" };
}

async function deliverSms(input: {
  to: string;
  body: string;
}): Promise<DeliveryResult> {
  const configuredProvider = process.env.SMS_PROVIDER?.trim().toLowerCase();
  const provider =
    configuredProvider ||
    (process.env.TWILIO_ACCOUNT_SID ? "twilio" : "log");

  if (provider === "twilio") {
    const sid = process.env.TWILIO_ACCOUNT_SID;
    const token = process.env.TWILIO_AUTH_TOKEN;
    const from = process.env.TWILIO_FROM_NUMBER;
    if (!sid || !token || !from) {
      console.warn("SMS_PROVIDER=twilio but Twilio env vars are incomplete.");
      return { status: "logged", provider: "log" };
    }

    try {
      const body = new URLSearchParams({
        To: input.to,
        From: from,
        Body: input.body.slice(0, 1000),
      });
      const response = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body,
        },
      );

      if (!response.ok) {
        const text = await response.text();
        return {
          status: "failed",
          provider: "twilio",
          error: `Twilio ${response.status}: ${text.slice(0, 400)}`,
        };
      }

      const data = (await response.json()) as { sid?: string };
      return {
        status: "sent",
        provider: "twilio",
        providerMessageId: data.sid ?? null,
      };
    } catch (error) {
      return {
        status: "failed",
        provider: "twilio",
        error: error instanceof Error ? error.message : "send failed",
      };
    }
  }

  if (provider === "msg91") {
    const key = process.env.MSG91_AUTH_KEY;
    if (!key) {
      console.warn("SMS_PROVIDER=msg91 but MSG91_AUTH_KEY is missing.");
      return { status: "logged", provider: "log" };
    }

    try {
      const response = await fetch("https://control.msg91.com/api/v5/flow/", {
        method: "POST",
        headers: {
          authkey: key,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          sender: process.env.MSG91_SENDER_ID ?? "TAPLNK",
          mobiles: input.to.replace(/\D/g, ""),
          message: input.body.slice(0, 1000),
        }),
      });

      if (!response.ok) {
        const text = await response.text();
        return {
          status: "failed",
          provider: "msg91",
          error: `MSG91 ${response.status}: ${text.slice(0, 400)}`,
        };
      }

      const data = (await response.json()) as { message?: string; request_id?: string };
      return {
        status: "sent",
        provider: "msg91",
        providerMessageId: data.request_id ?? data.message ?? null,
      };
    } catch (error) {
      return {
        status: "failed",
        provider: "msg91",
        error: error instanceof Error ? error.message : "send failed",
      };
    }
  }

  console.info("[notification:sms:log]", { to: input.to, body: input.body });
  return { status: "logged", provider: "log" };
}

export async function sendEmail(input: {
  to: string;
  subject: string;
  text: string;
  html?: string;
  template: string;
  venueId?: string | null;
  metadata?: Record<string, unknown> | null;
}) {
  const to = input.to.trim();
  if (!to) return { status: "skipped" as const, provider: "none" };

  const result = await deliverEmail({
    to,
    subject: input.subject,
    text: input.text,
    html: input.html ?? `<p>${input.text.replace(/\n/g, "<br />")}</p>`,
  });
  await logNotification({
    channel: "email",
    recipient: to,
    template: input.template,
    result,
    venueId: input.venueId,
    metadata: input.metadata,
  });
  return result;
}

export async function sendSms(input: {
  to: string;
  body: string;
  template: string;
  venueId?: string | null;
  metadata?: Record<string, unknown> | null;
}) {
  const to = input.to.trim();
  if (!to) return { status: "skipped" as const, provider: "none" };

  const result = await deliverSms({ to, body: input.body });
  await logNotification({
    channel: "sms",
    recipient: to,
    template: input.template,
    result,
    venueId: input.venueId,
    metadata: input.metadata,
  });
  return result;
}

function currencyLabel(value: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(value);
  } catch {
    return `${currency} ${value.toFixed(0)}`;
  }
}

async function venueOwnerEmail(venueId: string): Promise<{ email: string; name: string } | null> {
  const venue = await prisma.venue.findUnique({
    where: { id: venueId },
    select: {
      name: true,
      owner: { select: { email: true } },
    },
  });
  if (!venue?.owner?.email) return null;
  return { email: venue.owner.email, name: venue.name };
}

export async function notifyOrderPlaced(input: {
  venueId: string;
  orderNo: number;
  total: number;
  currency: string;
  customerName: string | null;
  customerPhone: string | null;
}) {
  const money = currencyLabel(input.total, input.currency);
  const owner = await venueOwnerEmail(input.venueId).catch(() => null);

  const tasks: Array<Promise<unknown>> = [];
  if (owner) {
    tasks.push(
      sendEmail({
        to: owner.email,
        subject: `New order #${input.orderNo} · ${owner.name}`,
        text: `A new order #${input.orderNo} for ${money} just landed${
          input.customerName ? ` from ${input.customerName}` : ""
        }. Open the venue board to accept it.`,
        template: "order_placed_owner",
        venueId: input.venueId,
        metadata: { orderNo: input.orderNo },
      }),
    );
  }
  if (input.customerPhone) {
    tasks.push(
      sendSms({
        to: input.customerPhone,
        body: `Order #${input.orderNo} received (${money}). We'll keep you posted.`,
        template: "order_placed_guest",
        venueId: input.venueId,
        metadata: { orderNo: input.orderNo },
      }),
    );
  }

  await Promise.allSettled(tasks);
}

export async function notifyBillSettled(input: {
  venueId: string;
  billNumber: number;
  grandTotal: number;
  currency: string;
  paymentMethod: string;
  customerPhone: string | null;
  receiptUrl?: string | null;
}) {
  const money = currencyLabel(input.grandTotal, input.currency);
  const owner = await venueOwnerEmail(input.venueId).catch(() => null);

  const tasks: Array<Promise<unknown>> = [];
  if (owner) {
    tasks.push(
      sendEmail({
        to: owner.email,
        subject: `Bill #${input.billNumber} settled · ${owner.name}`,
        text: `Bill #${input.billNumber} for ${money} was settled via ${input.paymentMethod}.${
          input.receiptUrl ? `\nReceipt: ${input.receiptUrl}` : ""
        }`,
        template: "bill_settled_owner",
        venueId: input.venueId,
        metadata: { billNumber: input.billNumber },
      }),
    );
  }
  if (input.customerPhone) {
    tasks.push(
      sendSms({
        to: input.customerPhone,
        body: `Thanks for dining with us. Bill #${input.billNumber} · ${money} paid via ${input.paymentMethod}.${
          input.receiptUrl ? ` Receipt: ${input.receiptUrl}` : ""
        }`,
        template: "bill_settled_guest",
        venueId: input.venueId,
        metadata: { billNumber: input.billNumber },
      }),
    );
  }

  await Promise.allSettled(tasks);
}

export async function notifyAggregatorOrder(input: {
  venueId: string;
  provider: string;
  orderNo: number;
  total: number;
  currency: string;
  customerName: string | null;
  customerPhone: string | null;
}) {
  const money = currencyLabel(input.total, input.currency);
  const tasks: Array<Promise<unknown>> = [];
  const owner = await venueOwnerEmail(input.venueId).catch(() => null);
  if (owner) {
    tasks.push(
      sendEmail({
        to: owner.email,
        subject: `New ${input.provider} order #${input.orderNo} · ${money}`,
        text: `A new ${input.provider} order #${input.orderNo} for ${money} arrived and is on the kitchen board.`,
        template: "aggregator_order_owner",
        venueId: input.venueId,
        metadata: { provider: input.provider, orderNo: input.orderNo },
      }),
    );
  }
  if (input.customerPhone) {
    tasks.push(
      sendSms({
        to: input.customerPhone,
        body: `Your ${input.provider} order #${input.orderNo} has reached the kitchen (${money}).`,
        template: "aggregator_order_guest",
        venueId: input.venueId,
        metadata: { provider: input.provider, orderNo: input.orderNo },
      }),
    );
  }
  await Promise.allSettled(tasks);
}
