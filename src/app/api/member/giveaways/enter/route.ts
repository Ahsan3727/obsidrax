import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/api-guard";
import { safeError } from "@/lib/security";
import { Store } from "@/lib/store";

const EnterSchema = z.object({
  giveawayId: z.string().min(1),
  tickets: z.number().int().min(1).max(20).default(1),
});

export async function POST(req: NextRequest) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth.res;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return safeError(400, "Invalid JSON payload.");
  }

  const parsed = EnterSchema.safeParse(body);
  if (!parsed.success) return safeError(400, "Invalid giveaway ID.");

  const res = await Store.enterGiveaway(
    parsed.data.giveawayId,
    auth.ctx.userId,
    parsed.data.tickets
  );
  if (!res.ok) return safeError(400, res.message);
  return NextResponse.json(res);
}
