import "server-only";

import { headers } from "next/headers";
import { clientIpFromHeaders } from "@/lib/device";

export type RequestContext = {
  ip: string;
  userAgent: string | null;
};

export async function getRequestContext(): Promise<RequestContext> {
  const headerStore = await headers();
  const userAgent = headerStore.get("user-agent")?.trim().slice(0, 300) ?? null;
  return {
    ip: clientIpFromHeaders(headerStore),
    userAgent,
  };
}
