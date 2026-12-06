import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/api-guard";
import { checkRateLimit, getClientIp, safeError } from "@/lib/security";
import { Store } from "@/lib/store";

const CollectSchema = z
  .object({
    positionId: z.string().trim().min(1).max(80).optional(),
    collectAll: z.boolean().optional(),
  })
  .refine((v) => Boolean(v.positionId) || v.collectAll === true, {
    message: "Provide positionId or collectAll: true.",
  });

export async function POST(req: NextRequest) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth.res;

  const ip = getClientIp(req);
  const limit = checkRateLimit(`parrot-claim:${auth.ctx.userId}:${ip}`, 25, 60 * 1000);
  if (!limit.allowed) {
    return safeError(429, `Too many collect attempts. Try again in ${limit.retryAfterSec}s.`);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return safeError(400, "Invalid JSON payload.");
  }

  const parsed = CollectSchema.safeParse(body);
  if (!parsed.success) {
    return safeError(400, parsed.error.issues[0]?.message || "Invalid collect request.");
  }

  if (parsed.data.collectAll) {
    const res = await Store.collectAllParrotYields(auth.ctx.userId);
    if (!res.ok) return safeError(400, res.error);
    return NextResponse.json(res);
  }

  const res = await Store.collectParrotYield(auth.ctx.userId, parsed.data.positionId!);
  if (!res.ok) return safeError(400, res.error);
  return NextResponse.json(res);
}
