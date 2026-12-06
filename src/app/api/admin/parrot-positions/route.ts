import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/api-guard";
import { safeError } from "@/lib/security";
import { Store } from "@/lib/store";

const AdminParrotActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("cancel_position"),
    positionId: z.string().trim().min(1),
    reason: z.string().trim().min(3, "Provide a cancellation reason").max(160),
  }),
  z.object({
    action: z.literal("backfill_referrals"),
  }),
]);

export async function GET() {
  const auth = await requireAdmin("parrot");
  if (!auth.ok) return auth.res;

  const [positions, networkRewards, deposits, settings] = await Promise.all([
    Store.listParrotPositions(),
    Store.listNetworkRewards(),
    Store.listDeposits(),
    Store.getSettings(),
  ]);

  const activePositions = positions.filter((p) => p.status === "active");
  const totalApprovedDepositsPaisa = deposits
    .filter((d) => d.status === "approved")
    .reduce((acc, d) => acc + d.netPaisa, 0);
  const totalStakedPaisa = activePositions.reduce((acc, p) => acc + p.amountPaisa, 0);
  const totalCreditedYieldPaisa = positions.reduce((acc, p) => acc + p.totalCreditedPaisa, 0);
  const totalNetworkCreditedPaisa = networkRewards
    .filter((r) => r.status === "credited")
    .reduce((acc, r) => acc + r.rewardPaisa, 0);

  return NextResponse.json({
    positions,
    networkRewards,
    summary: {
      activeCount: activePositions.length,
      completedCount: positions.filter((p) => p.status === "completed").length,
      totalStakedPaisa,
      totalCreditedYieldPaisa,
      totalNetworkCreditedPaisa,
      totalApprovedDepositsPaisa,
      parrotLabMode: settings.parrotLabMode,
      networkTrigger: settings.networkTrigger,
    },
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin("settings", req);
  if (!auth.ok) return auth.res;
  if (auth.ctx.role !== "owner") {
    return safeError(403, "Only the Owner can execute Parrot position or referral tree actions.");
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return safeError(400, "Invalid JSON payload.");
  }

  const parsed = AdminParrotActionSchema.safeParse(body);
  if (!parsed.success) {
    return safeError(400, parsed.error.issues[0]?.message || "Unsupported action.");
  }

  if (parsed.data.action === "cancel_position") {
    const res = await Store.cancelParrotPosition(
      parsed.data.positionId,
      parsed.data.reason,
      { name: auth.ctx.name, role: auth.ctx.role }
    );
    if (!res.ok) return safeError(400, res.error);
    return NextResponse.json({ position: res.position });
  }

  const res = await Store.backfillReferralTree({ name: auth.ctx.name, role: auth.ctx.role });
  return NextResponse.json(res);
}
