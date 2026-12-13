import "server-only";

/**
 * Posts operational events to a Discord/Slack-compatible webhook. Failure is
 * swallowed: alerting must never break the action that triggered it.
 */
export async function notifyOps(
  event: string,
  details?: Record<string, unknown>,
) {
  const text = `[TapLink] ${event}${
    details ? ` ${JSON.stringify(details)}` : ""
  }`;
  console.warn(text);

  const url = process.env.ERROR_WEBHOOK_URL?.trim();
  if (!url) return;

  try {
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: text, text }),
    });
  } catch (error) {
    console.error("Ops alert failed", error);
  }
}
