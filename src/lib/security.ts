import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";

const BCRYPT_ROUNDS = 12;

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, BCRYPT_ROUNDS);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  if (!plain || !hash) return false;
  return bcrypt.compare(plain, hash);
}

interface Bucket {
  hits: number[];
}

const limitStore = (() => {
  const g = globalThis as { __obsidraxRateLimits?: Map<string, Bucket> };
  if (!g.__obsidraxRateLimits) g.__obsidraxRateLimits = new Map();
  return g.__obsidraxRateLimits;
})();

/** Sliding-window rate limiter for auth, registration, and sensitive API endpoints. */
export function checkRateLimit(
  key: string,
  maxAttempts: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - windowMs;
  const entry = limitStore.get(key) ?? { hits: [] };
  entry.hits = entry.hits.filter((ts) => ts > cutoff);

  if (entry.hits.length >= maxAttempts) {
    const oldest = entry.hits[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    limitStore.set(key, entry);
    return { allowed: false, retryAfterSec };
  }

  entry.hits.push(now);
  limitStore.set(key, entry);

  if (limitStore.size > 5000) {
    for (const [k, b] of limitStore.entries()) {
      if (!b.hits.some((ts) => ts > cutoff)) limitStore.delete(k);
    }
  }

  return { allowed: true, retryAfterSec: 0 };
}

export function getClientIp(req: NextRequest | Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) {
    const first = fwd.split(",")[0]?.trim();
    if (first) return first;
  }
  return req.headers.get("x-real-ip")?.trim() || "127.0.0.1";
}

/** Reject cross-origin state-changing requests as defense-in-depth alongside SameSite cookies. */
export function assertSameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!host) return false;
  try {
    const parsed = new URL(origin);
    return parsed.host === host;
  } catch {
    return false;
  }
}

export function safeError(status: number, message: string, details?: unknown) {
  return NextResponse.json(
    details ? { error: message, details } : { error: message },
    { status }
  );
}
