import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/api-guard";
import { checkRateLimit, getClientIp, safeError } from "@/lib/security";
import { Store } from "@/lib/store";

const ActivateSchema = z.object({
  tierId: z.number().int().min(1).max(100),
  amountPkr: z.number().positive("Enter a valid PKR amount").max(100_000_000),
});

export async function POST(req: NextRequest) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth.res;

  const ip = getClientIp(req);
  const limit = checkRateLimit(`parrot-activate:${auth.ctx.userId}:${ip}`, 10, 60 * 1000);
  if (!limit.allowed) {
    return safeError(429, `Too many activation attempts. Try again in ${limit.retryAfterSec}s.`);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return safeError(400, "Invalid JSON payload.");
  }

  const parsed = ActivateSchema.safeParse(body);
  if (!parsed.success) {
    return safeError(400, parsed.error.issues[0]?.message || "Invalid Parrot activation details.");
  }

  const res = await Store.activateParrotTier({
    userId: auth.ctx.userId,
    tierId: parsed.data.tierId,
    amountPkr: parsed.data.amountPkr,
  });

  if (!res.ok) return safeError(400, res.error);
  return NextResponse.json({ position: res.position, wallet: res.wallet }, { status: 201 });
}
