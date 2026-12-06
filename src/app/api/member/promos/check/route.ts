import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/api-guard";
import { checkRateLimit, getClientIp, safeError } from "@/lib/security";
import { Store } from "@/lib/store";

const CheckPromoSchema = z.object({
  code: z.string().trim().min(2).max(24),
  depositAmountPkr: z.number().positive().max(10_000_000).optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth.res;

  const ip = getClientIp(req);
  const limit = checkRateLimit(`promo-check:${auth.ctx.userId}:${ip}`, 20, 60 * 1000);
  if (!limit.allowed) return safeError(429, "Too many promo checks. Please slow down.");

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return safeError(400, "Invalid JSON payload.");
  }

  const parsed = CheckPromoSchema.safeParse(body);
  if (!parsed.success) return safeError(400, "Enter a valid promo code.");

  const result = await Store.checkPromoCode(
    parsed.data.code,
    auth.ctx.userId,
    parsed.data.depositAmountPkr
  );
  return NextResponse.json(result);
}
