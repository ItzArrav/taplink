/**
 * Lightweight server-error reporting. Set ERROR_WEBHOOK_URL to a Discord or
 * Slack incoming webhook to receive alerts; without it, errors are logged.
 */
export async function onRequestError(
  error: unknown,
  request: { path: string; method: string },
  context: {
    routerKind: string;
    routePath: string;
    routeType: string;
    renderSource?: string;
    revalidateReason?: string;
  },
) {
  const message = error instanceof Error ? error.message : String(error);
  const payload = {
    app: "taplink",
    path: request.path,
    method: request.method,
    routePath: context.routePath,
    routeType: context.routeType,
    routerKind: context.routerKind,
    renderSource: context.renderSource ?? null,
    message: message.slice(0, 800),
    timestamp: new Date().toISOString(),
  };

  console.error("[request-error]", JSON.stringify(payload));

  const webhook = process.env.ERROR_WEBHOOK_URL?.trim();
  if (!webhook) return;

  const text = [
    "TapLink request error",
    `${request.method} ${request.path}`,
    `route: ${context.routePath}`,
    `message: ${payload.message}`,
    `time: ${payload.timestamp}`,
  ].join("\n");

  const body = /discord(app)?\.com/i.test(webhook)
    ? { content: text }
    : { text };

  try {
    await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(5_000),
    });
  } catch (reportError) {
    console.error("Could not send error webhook", reportError);
  }
}
