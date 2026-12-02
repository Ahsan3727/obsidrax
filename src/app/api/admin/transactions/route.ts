import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/api-guard";
import { safeError } from "@/lib/security";
import { Store } from "@/lib/store";

const ReviewSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("deposit"),
    id: z.string().min(1),
    decision: z.enum(["approve", "reject"]),
    note: z.string().trim().max(240).default(""),
  }),
  z.object({
    kind: z.literal("withdrawal"),
    id: z.string().min(1),
    decision: z.enum(["approve", "reject"]),
    payoutRef: z.string().trim().max(80).default(""),
    note: z.string().trim().max(240).default(""),
  }),
]);

const AdjustWalletSchema = z.object({
  userId: z.string().min(1),
  amountPkrSigned: z
    .number()
    .refine((v) => v !== 0 && Math.abs(v) <= 100000, "Adjustment must be between -100,000 and +100,000 PKR"),
  reason: z.string().trim().min(4, "Provide an audit reason (min 4 characters)").max(200),
});

export async function GET() {
  const auth = await requireAdmin("tx");
  if (!auth.ok) return auth.res;

  const [deposits, withdrawals, ledger, wallets] = await Promise.all([
    Store.listDeposits(),
    Store.listWithdrawals(),
    Store.listLedger(),
    Store.listAllWallets(),
  ]);

  return NextResponse.json({ deposits, withdrawals, ledger, wallets });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin("tx", req);
  if (!auth.ok) return auth.res;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return safeError(400, "Invalid JSON payload.");
  }

  const parsed = ReviewSchema.safeParse(body);
  if (!parsed.success) {
    return safeError(400, parsed.error.issues[0]?.message || "Invalid review payload.");
  }

  const actor = { name: auth.ctx.name, role: auth.ctx.role };

  if (parsed.data.kind === "deposit") {
    const res = await Store.reviewDeposit(
      parsed.data.id,
      parsed.data.decision,
      parsed.data.note,
      actor
    );
    if (!res.ok) return safeError(400, res.error);
    return NextResponse.json({ deposit: res.deposit });
  }

  const res = await Store.reviewWithdrawal(
    parsed.data.id,
    parsed.data.decision,
    parsed.data.payoutRef,
    parsed.data.note,
    actor
  );
  if (!res.ok) return safeError(400, res.error);
  return NextResponse.json({ withdrawal: res.withdrawal });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin("tx", req);
  if (!auth.ok) return auth.res;
  if (auth.ctx.role !== "owner") {
    return safeError(403, "Only owners can execute manual balance adjustments.");
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return safeError(400, "Invalid JSON payload.");
  }

  const parsed = AdjustWalletSchema.safeParse(body);
  if (!parsed.success) {
    return safeError(400, parsed.error.issues[0]?.message || "Validation failed.");
  }

  const res = await Store.adjustUserWallet(
    parsed.data.userId,
    parsed.data.amountPkrSigned,
    parsed.data.reason,
    { name: auth.ctx.name, role: auth.ctx.role }
  );
  if (!res.ok) return safeError(400, res.error);
  return NextResponse.json({ wallet: res.wallet });
}
