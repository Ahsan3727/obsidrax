import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/api-guard";
import { checkRateLimit, getClientIp, safeError } from "@/lib/security";
import { Store } from "@/lib/store";

const RedeemSchema = z.object({
  code: z.string().trim().min(2).max(24),
});

export async function POST(req: NextRequest) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth.res;

  const ip = getClientIp(req);
  const limit = checkRateLimit(`promo-redeem:${auth.ctx.userId}:${ip}`, 10, 10 * 60 * 1000);
  if (!limit.allowed) return safeError(429, "Too many redemption attempts. Please slow down.");

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return safeError(400, "Invalid JSON payload.");
  }

  const parsed = RedeemSchema.safeParse(body);
  if (!parsed.success) return safeError(400, "Enter a valid promo code.");

  const res = await Store.redeemPromoCode(parsed.data.code, auth.ctx.userId);
  if (!res.ok) return safeError(400, res.message);
  return NextResponse.json(res);
}
