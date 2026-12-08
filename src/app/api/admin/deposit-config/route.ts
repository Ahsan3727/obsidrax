import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/api-guard";
import { DepositAccountsArraySchema, normalizeDepositAccounts } from "@/lib/reference";
import { safeError } from "@/lib/security";
import { Store } from "@/lib/store";

const DepositConfigSchema = z
  .object({
    depositAccounts: DepositAccountsArraySchema.optional(),
    minDepositPkr: z.number().int().min(10, "Minimum deposit must be at least PKR 10").max(100_000).optional(),
    maxDepositPkr: z.number().int().min(100, "Maximum deposit must be at least PKR 100").max(10_000_000).optional(),
    depositFeePct: z.number().min(0).max(10).optional(),
  })
  .refine(
    (v) =>
      v.depositAccounts !== undefined ||
      v.minDepositPkr !== undefined ||
      v.maxDepositPkr !== undefined ||
      v.depositFeePct !== undefined,
    { message: "Provide deposit settings or accounts to update." }
  );

export async function GET() {
  const auth = await requireAdmin("tx");
  if (!auth.ok) return auth.res;

  const settings = await Store.getSettings();
  return NextResponse.json({
    depositAccounts: settings.depositAccounts,
    minDepositPkr: settings.minDepositPkr,
    maxDepositPkr: settings.maxDepositPkr,
    depositFeePct: settings.depositFeePct,
  });
}

export async function PUT(req: NextRequest) {
  const auth = await requireAdmin("tx", req);
  if (!auth.ok) return auth.res;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return safeError(400, "Invalid JSON payload.");
  }

  const parsed = DepositConfigSchema.safeParse(body);
  if (!parsed.success) {
    return safeError(400, parsed.error.issues[0]?.message || "Invalid deposit configuration.");
  }

  const current = await Store.getSettings();
  const nextMin = parsed.data.minDepositPkr ?? current.minDepositPkr;
  const nextMax = parsed.data.maxDepositPkr ?? current.maxDepositPkr;
  if (nextMax < nextMin) {
    return safeError(400, "Maximum deposit must be greater than or equal to minimum deposit.");
  }

  const updated = await Store.updateDepositConfig(
    {
      ...(parsed.data.depositAccounts !== undefined
        ? { depositAccounts: normalizeDepositAccounts(parsed.data.depositAccounts) }
        : {}),
      ...(parsed.data.minDepositPkr !== undefined ? { minDepositPkr: parsed.data.minDepositPkr } : {}),
      ...(parsed.data.maxDepositPkr !== undefined ? { maxDepositPkr: parsed.data.maxDepositPkr } : {}),
      ...(parsed.data.depositFeePct !== undefined ? { depositFeePct: parsed.data.depositFeePct } : {}),
    },
    { name: auth.ctx.name, role: auth.ctx.role }
  );

  return NextResponse.json({
    depositAccounts: updated.depositAccounts,
    minDepositPkr: updated.minDepositPkr,
    maxDepositPkr: updated.maxDepositPkr,
    depositFeePct: updated.depositFeePct,
  });
}
