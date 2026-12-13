import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { prisma } from "@/lib/db";

export type RateLimitOptions = {
  limit: number;
  windowSeconds: number;
  prefix?: string;
};

export type RateLimitResult = {
  success: boolean;
  retryAfterSeconds?: number;
};

const limiters = new Map<string, Ratelimit | null>();
let warned = false;

function getLimiter(options: RateLimitOptions): Ratelimit | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!url || !token) {
    if (!warned) {
      console.warn(
        "Upstash Redis is not configured — using the Postgres rate-limit fallback.",
      );
      warned = true;
    }
    return null;
  }

  const cacheKey = `${options.prefix ?? "general"}:${options.limit}:${options.windowSeconds}`;
  if (limiters.has(cacheKey)) {
    return limiters.get(cacheKey) ?? null;
  }

  const limiter = new Ratelimit({
    redis: new Redis({ url, token }),
    limiter: Ratelimit.slidingWindow(
      options.limit,
      `${options.windowSeconds} s`,
    ),
    analytics: false,
    prefix: `taplink:${options.prefix ?? "general"}`,
    ephemeralCache: new Map(),
  });

  limiters.set(cacheKey, limiter);
  return limiter;
}

async function checkDatabaseRateLimit(
  identifier: string,
  options: RateLimitOptions,
): Promise<RateLimitResult> {
  const key = identifier.slice(0, 180);
  const rows = await prisma.$queryRaw<
    Array<{ count: number; reset_at: Date }>
  >(Prisma.sql`
    insert into "rate_limit_buckets" ("key", "count", "reset_at", "updated_at")
    values (
      ${key},
      1,
      now() + (${options.windowSeconds} * interval '1 second'),
      now()
    )
    on conflict ("key") do update set
      "count" = case
        when "rate_limit_buckets"."reset_at" <= now() then 1
        else "rate_limit_buckets"."count" + 1
      end,
      "reset_at" = case
        when "rate_limit_buckets"."reset_at" <= now()
          then now() + (${options.windowSeconds} * interval '1 second')
        else "rate_limit_buckets"."reset_at"
      end,
      "updated_at" = now()
    returning "count", "reset_at";
  `);

  const row = rows[0];
  if (!row) return { success: true };

  if (row.count > options.limit) {
    return {
      success: false,
      retryAfterSeconds: Math.max(
        1,
        Math.ceil((row.reset_at.getTime() - Date.now()) / 1000),
      ),
    };
  }

  if (Math.random() < 0.01) {
    await prisma.rateLimitBucket.deleteMany({
      where: { resetAt: { lt: new Date(Date.now() - 60 * 60 * 1000) } },
    });
  }

  return { success: true };
}

/**
 * Uses Upstash when configured, otherwise a Postgres fixed-window fallback.
 * Fail open if either backend is unavailable: a dead limiter must never take
 * the venue offline. Login still has its own password/PIN verification.
 */
export async function checkRateLimit(
  identifier: string,
  options: RateLimitOptions,
): Promise<RateLimitResult> {
  const instance = getLimiter(options);

  try {
    if (instance) {
      const result = await instance.limit(identifier);
      return {
        success: result.success,
        retryAfterSeconds: result.success
          ? undefined
          : Math.max(1, Math.ceil((result.reset - Date.now()) / 1000)),
      };
    }

    return await checkDatabaseRateLimit(identifier, options);
  } catch (error) {
    console.error("Rate limit check failed", error);
    return { success: true };
  }
}

export function hashRateLimitKey(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export async function checkRedirectRateLimit(
  identifier: string,
): Promise<RateLimitResult> {
  return checkRateLimit(`redirect:${identifier}`, {
    limit: 90,
    windowSeconds: 60,
    prefix: "redirect",
  });
}

/** Shared limiter for auth flows: per-IP plus an optional per-email key. */
export async function checkAuthRateLimit(
  ip: string,
  email?: string,
): Promise<RateLimitResult> {
  const byIp = await checkRateLimit(`auth-ip:${hashRateLimitKey(ip)}`, {
    limit: 15,
    windowSeconds: 600,
    prefix: "auth-ip",
  });
  if (!byIp.success) return byIp;

  if (email) {
    return checkRateLimit(`auth-email:${hashRateLimitKey(email)}`, {
      limit: 5,
      windowSeconds: 600,
      prefix: "auth-email",
    });
  }
  return { success: true };
}

/** One magic-link request per email per minute. */
export async function checkMagicLinkCooldown(
  email: string,
): Promise<RateLimitResult> {
  return checkRateLimit(`magic:${hashRateLimitKey(email)}`, {
    limit: 1,
    windowSeconds: 60,
    prefix: "magic",
  });
}

/** Generic limiter for public writes (orders, renewals, claims). */
export async function checkPublicWriteLimit(
  bucket: string,
  identifier: string,
  limit = 10,
  windowSeconds = 600,
): Promise<RateLimitResult> {
  return checkRateLimit(`${bucket}:${hashRateLimitKey(identifier)}`, {
    limit,
    windowSeconds,
    prefix: bucket,
  });
}
