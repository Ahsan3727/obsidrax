import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/api-guard";
import { safeError } from "@/lib/security";
import { Store } from "@/lib/store";

const CreatePromoSchema = z.object({
  code: z.string().trim().regex(/^[A-Z0-9]{4,16}$/i, "Use 4–16 alphanumeric characters"),
  title: z.string().trim().min(3).max(60),
  type: z.enum(["fixed", "percent"]),
  value: z.number().int().min(1).max(10000),
  cap: z.number().int().min(0).max(50000).default(0),
  minDepositPkr: z.number().int().min(0).max(1000000).default(0),
  audience: z.enum(["all", "new", "depositors"]).default("all"),
  perUser: z.number().int().min(1).max(20).default(1),
  limit: z.number().int().min(1).max(100000),
  daysValid: z.number().int().min(1).max(365).default(30),
});

const EditPromoSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(3).max(60).optional(),
  type: z.enum(["fixed", "percent"]).optional(),
  value: z.number().int().min(1).max(10000).optional(),
  cap: z.number().int().min(0).max(50000).optional(),
  minDepositPkr: z.number().int().min(0).max(1000000).optional(),
  audience: z.enum(["all", "new", "depositors"]).optional(),
  perUser: z.number().int().min(1).max(20).optional(),
  limit: z.number().int().min(1).max(100000).optional(),
  daysValid: z.number().int().min(1).max(365).optional(),
});

const PatchPromoSchema = z.object({
  id: z.string().min(1),
  action: z.literal("togglePause"),
});

const DeletePromoSchema = z.object({ id: z.string().min(1) });

export async function GET() {
  const auth = await requireAdmin("promo");
  if (!auth.ok) return auth.res;
  const [promos, redemptions] = await Promise.all([
    Store.listPromos(),
    Store.listPromoRedemptions(),
  ]);
  return NextResponse.json({ promos, redemptions });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin("promo", req);
  if (!auth.ok) return auth.res;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return safeError(400, "Invalid JSON payload.");
  }

  const parsed = CreatePromoSchema.safeParse(body);
  if (!parsed.success) return safeError(400, parsed.error.issues[0]?.message || "Validation failed.");

  const res = await Store.createPromo(parsed.data, { name: auth.ctx.name, role: auth.ctx.role });
  if (!res.ok) return safeError(409, res.error);
  return NextResponse.json({ promo: res.promo }, { status: 201 });
}

export async function PUT(req: NextRequest) {
  const auth = await requireAdmin("promo", req);
  if (!auth.ok) return auth.res;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return safeError(400, "Invalid JSON payload.");
  }

  const parsed = EditPromoSchema.safeParse(body);
  if (!parsed.success) return safeError(400, parsed.error.issues[0]?.message || "Validation failed.");

  const { id, ...patch } = parsed.data;
  const promo = await Store.updatePromo(id, patch, { name: auth.ctx.name, role: auth.ctx.role });
  if (!promo) return safeError(404, "Promo code not found.");
  return NextResponse.json({ promo });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin("promo", req);
  if (!auth.ok) return auth.res;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return safeError(400, "Invalid JSON payload.");
  }

  const parsed = PatchPromoSchema.safeParse(body);
  if (!parsed.success) return safeError(400, "Validation failed.");

  const promo = await Store.togglePromoPause(parsed.data.id, { name: auth.ctx.name, role: auth.ctx.role });
  if (!promo) return safeError(404, "Promo code not found.");
  return NextResponse.json({ promo });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdmin("promo", req);
  if (!auth.ok) return auth.res;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return safeError(400, "Invalid JSON payload.");
  }
  const parsed = DeletePromoSchema.safeParse(body);
  if (!parsed.success) return safeError(400, "Promo ID required.");

  const ok = await Store.deletePromo(parsed.data.id, { name: auth.ctx.name, role: auth.ctx.role });
  if (!ok) return safeError(404, "Promo code not found.");
  return NextResponse.json({ ok: true });
}
