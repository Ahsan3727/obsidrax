import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/api-guard";
import { safeError } from "@/lib/security";
import { Store } from "@/lib/store";

const TestSchema = z.object({
  code: z.string().trim().min(2).max(24),
  userId: z.string().min(1),
  depositAmountPkr: z.number().positive().max(10_000_000).optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requireAdmin("promo", req);
  if (!auth.ok) return auth.res;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return safeError(400, "Invalid JSON payload.");
  }

  const parsed = TestSchema.safeParse(body);
  if (!parsed.success) return safeError(400, "Provide promo code and member.");

  const result = await Store.checkPromoCode(
    parsed.data.code,
    parsed.data.userId,
    parsed.data.depositAmountPkr
  );
  return NextResponse.json(result);
}
