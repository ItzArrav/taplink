import "server-only";

import { LinkInputError } from "@/lib/links";

function blockedHosts(): string[] {
  return (process.env.BLOCKED_DOMAINS ?? "")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
}

export function isBlockedDestination(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return blockedHosts().some(
      (blocked) => host === blocked || host.endsWith(`.${blocked}`),
    );
  } catch {
    return false;
  }
}

/**
 * Optional Google Safe Browsing lookup. It only runs when an API key is set,
 * and fails open so a Google outage never blocks card edits.
 */
export async function isSafeBrowsingFlagged(url: string): Promise<boolean> {
  const key = process.env.GOOGLE_SAFE_BROWSING_API_KEY?.trim();
  if (!key) return false;

  try {
    const response = await fetch(
      `https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${encodeURIComponent(
        key,
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          client: { clientId: "taplink", clientVersion: "1.0" },
          threatInfo: {
            threatTypes: [
              "MALWARE",
              "SOCIAL_ENGINEERING",
              "UNWANTED_SOFTWARE",
              "POTENTIALLY_HARMFUL_APPLICATION",
            ],
            platformTypes: ["ANY_PLATFORM"],
            threatEntryTypes: ["URL"],
            threatEntries: [{ url }],
          },
        }),
      },
    );

    if (!response.ok) return false;
    const data = (await response.json()) as { matches?: unknown[] };
    return Array.isArray(data.matches) && data.matches.length > 0;
  } catch (error) {
    console.error("Safe Browsing check failed", error);
    return false;
  }
}

export async function assertDestinationSafe(url: string): Promise<void> {
  if (!url) return;
  if (isBlockedDestination(url)) {
    throw new LinkInputError(
      "This destination is blocked for abuse reasons. Contact support if this is a mistake.",
    );
  }
  if (await isSafeBrowsingFlagged(url)) {
    throw new LinkInputError(
      "Google Safe Browsing flagged this destination. Use a different URL.",
    );
  }
}
