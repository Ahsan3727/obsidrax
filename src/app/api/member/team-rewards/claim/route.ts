import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/api-guard";
import { checkRateLimit, getClientIp, safeError } from "@/lib/security";
import { Store } from "@/lib/store";

const ClaimSchema = z.object({
  milestoneId: z.string().trim().min(1).max(64),
});

export async function POST(req: NextRequest) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth.res;

  const ip = getClientIp(req);
  const limit = checkRateLimit(`team-reward-claim:${auth.ctx.userId}:${ip}`, 15, 60 * 1000);
  if (!limit.allowed) {
    return safeError(429, `Too many claim requests. Try again in ${limit.retryAfterSec}s.`);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return safeError(400, "Invalid JSON payload.");
  }

  const parsed = ClaimSchema.safeParse(body);
  if (!parsed.success) {
    return safeError(400, parsed.error.issues[0]?.message || "Invalid milestone ID.");
  }

  const res = await Store.claimTeamRewardMilestone(auth.ctx.userId, parsed.data.milestoneId);
  if (!res.ok) return safeError(400, res.error);
  return NextResponse.json(res);
}
