import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/api-guard";
import { safeError } from "@/lib/security";
import { Store } from "@/lib/store";

const CreateGiveawaySchema = z
  .object({
    title: z.string().trim().min(3).max(60),
    prize: z.string().trim().min(2).max(80),
    prizeType: z.enum(["item", "credit"]).default("item"),
    creditAmount: z.number().int().min(0).max(5_000_000).default(0),
    winnersCount: z.number().int().min(1).max(20).default(1),
    daysOpen: z.number().int().min(1).max(90).default(14),
    draft: z.boolean().default(false),
    eligibility: z.enum(["all", "active30"]).default("all"),
    participationMode: z.enum(["free", "deposit_qualified", "paid_balance"]).default("free"),
    entryFeePkr: z.number().int().min(0).max(500_000).default(0),
    minDepositPkr: z.number().int().min(0).max(5_000_000).default(0),
    requireRealDepositBalance: z.boolean().default(true),
    maxEntries: z.number().int().min(0).max(100_000).default(0),
    maxTicketsPerUser: z.number().int().min(1).max(20).default(1),
  })
  .superRefine((v, ctx) => {
    if (v.prizeType === "credit" && v.creditAmount < 50) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Wallet prize credit amount must be at least PKR 50.",
      });
    }
    if (v.participationMode === "paid_balance" && v.entryFeePkr < 10) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Paid entry fee must be at least PKR 10.",
      });
    }
    if (v.participationMode === "deposit_qualified" && v.minDepositPkr < 100) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Deposit-qualified draw requires at least PKR 100 minimum deposit.",
      });
    }
  });

const ActionSchema = z.object({
  id: z.string().min(1),
  action: z.enum(["draw", "open", "close", "cancel_refund"]),
});

const DeleteSchema = z.object({ id: z.string().min(1) });

export async function GET() {
  const auth = await requireAdmin("give");
  if (!auth.ok) return auth.res;
  const giveaways = await Store.listGiveaways();
  return NextResponse.json({ giveaways });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin("give", req);
  if (!auth.ok) return auth.res;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return safeError(400, "Invalid JSON payload.");
  }
  const parsed = CreateGiveawaySchema.safeParse(body);
  if (!parsed.success) return safeError(400, parsed.error.issues[0]?.message || "Validation failed.");

  const giveaway = await Store.createGiveaway(parsed.data, { name: auth.ctx.name, role: auth.ctx.role });
  return NextResponse.json({ giveaway }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin("give", req);
  if (!auth.ok) return auth.res;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return safeError(400, "Invalid JSON payload.");
  }
  const parsed = ActionSchema.safeParse(body);
  if (!parsed.success) return safeError(400, "Validation failed.");

  if (parsed.data.action === "draw") {
    const res = await Store.drawGiveawayWinners(parsed.data.id, { name: auth.ctx.name, role: auth.ctx.role });
    if (!res.ok) return safeError(400, res.error);
    return NextResponse.json({ giveaway: res.giveaway });
  }

  if (parsed.data.action === "cancel_refund") {
    const res = await Store.cancelGiveawayAndRefund(parsed.data.id, { name: auth.ctx.name, role: auth.ctx.role });
    if (!res.ok) return safeError(400, res.error);
    return NextResponse.json({
      ok: true,
      refundedEntries: res.refundedEntries,
      refundedPaisa: res.refundedPaisa,
    });
  }

  const res = await Store.updateGiveaway(parsed.data.id, parsed.data.action, { name: auth.ctx.name, role: auth.ctx.role });
  if (!res.ok) return safeError(400, res.error || "Update failed.");
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdmin("give", req);
  if (!auth.ok) return auth.res;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return safeError(400, "Invalid JSON payload.");
  }
  const parsed = DeleteSchema.safeParse(body);
  if (!parsed.success) return safeError(400, "Giveaway ID required.");

  const res = await Store.updateGiveaway(parsed.data.id, "delete", { name: auth.ctx.name, role: auth.ctx.role });
  if (!res.ok) {
    const msg = res.error || "Giveaway not found.";
    return safeError(msg.includes("not found") ? 404 : 400, msg);
  }
  return NextResponse.json({ ok: true });
}
