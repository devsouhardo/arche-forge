import { ActionError } from 'astro:actions';
import type { APIContext } from 'astro';
import { sql } from 'drizzle-orm';

import { db } from '../db/client';
import { rateLimits } from '../db/schema';

interface RateLimitConfig {
  /** Requests allowed per window. */
  limit: number;
  windowMs: number;
}

type RateLimitContext = Pick<APIContext, 'clientAddress' | 'locals'>;

/** Signed-in user id when available (stabler than IP behind NAT/shared IPs), else client IP. */
function identityFor(context: RateLimitContext): string {
  if (context.locals.user) return context.locals.user.id;
  try {
    return context.clientAddress;
  } catch {
    return 'unknown';
  }
}

/**
 * Fixed-window rate limiter backed by the `rate_limits` table (not an in-process Map, so
 * the count is shared across serverless instances). `action` identifies the call site —
 * pass a scope suffix (e.g. a project id) to key a single action's limit more narrowly than
 * per-identity, such as trackProjectClick's per-project dedup.
 *
 * Throws ActionError({ code: 'TOO_MANY_REQUESTS' }) once `limit` is exceeded within the window.
 */
export async function enforceRateLimit(
  action: string,
  context: RateLimitContext,
  { limit, windowMs }: RateLimitConfig,
): Promise<void> {
  const key = `${action}:${identityFor(context)}`;
  const windowStart = new Date(Math.floor(Date.now() / windowMs) * windowMs);

  const [row] = await db
    .insert(rateLimits)
    .values({ key, windowStart, count: 1 })
    .onConflictDoUpdate({
      target: [rateLimits.key, rateLimits.windowStart],
      set: { count: sql`${rateLimits.count} + 1` },
    })
    .returning({ count: rateLimits.count });

  if ((row?.count ?? 0) > limit) {
    throw new ActionError({
      code: 'TOO_MANY_REQUESTS',
      message: 'Too many requests — please slow down.',
    });
  }
}
