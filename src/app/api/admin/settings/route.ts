import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/api-guard";
import { normalizeWhatsappCommunityUrl } from "@/lib/reference";
import { safeError } from "@/lib/security";
import { Store } from "@/lib/store";

const PatchSettingsSchema = z.object({
  siteName: z.string().trim().min(2).max(40).optional(),
  supportEmail: z.string().trim().email().optional(),
  supportHours: z.string().trim().min(2).max(60).optional(),
  maintenanceMode: z.boolean().optional(),
  allowRegistration: z.boolean().optional(),
  minDepositPkr: z.number().int().min(10).max(100000).optional(),
  maxDepositPkr: z.number().int().min(100).max(10000000).optional(),
  minWithdrawPkr: z.number().int().min(50).max(500000).optional(),
  depositFeePct: z.number().min(0).max(10).optional(),
  sessionTimeoutMin: z.number().int().min(5).max(240).optional(),
  requireAdmin2fa: z.boolean().optional(),
  parrotLabMode: z.enum(["disabled", "reward_points", "wallet_pkr"]).optional(),
  parrotPrincipalReturn: z.boolean().optional(),
  parrotSettlementMode: z.enum(["auto_accrual", "manual_claim"]).optional(),
  requireRealDepositForParrot: z.boolean().optional(),
  networkTrigger: z.enum(["none", "deposit", "parrot_activation"]).optional(),
  networkRequireActiveSponsor: z.boolean().optional(),
  maxActiveParrotLiabilityPkr: z.number().int().min(0).max(1_000_000_000).optional(),
  signupBonusPkr: z.number().min(0).max(100_000).optional(),
  signupBonusOnePerPhone: z.boolean().optional(),
  whatsappCommunityUrl: z.string().trim().max(300).optional(),
  whatsappCommunityTitle: z.string().trim().min(2, "Community headline must be at least 2 characters").max(80).optional(),
  whatsappCommunitySubtitle: z.string().trim().max(180).optional(),
  whatsappCommunityEnabled: z.boolean().optional(),
});

const InviteAdminSchema = z.object({
  name: z.string().trim().min(2).max(60),
  email: z.string().trim().email(),
  role: z.enum(["finance", "support"]),
  tempPassword: z.string().min(10, "Temporary password must be at least 10 characters"),
});

const ChangeRoleSchema = z.object({
  adminId: z.string().min(1),
  role: z.enum(["finance", "support"]),
});

const RemoveAdminSchema = z.object({ id: z.string().min(1) });

export async function GET(req: NextRequest) {
  const auth = await requireAdmin("settings");
  if (!auth.ok) return auth.res;

  if (req.nextUrl.searchParams.get("export") === "json") {
    const dump = await Store.exportPlatformJson({ name: auth.ctx.name, role: auth.ctx.role });
    return NextResponse.json(dump);
  }

  const [settings, allUsers] = await Promise.all([Store.getSettings(), Store.listUsers()]);
  const team = allUsers.filter((u) => u.role !== "member");
  return NextResponse.json({ settings, team });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin("settings", req);
  if (!auth.ok) return auth.res;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return safeError(400, "Invalid JSON payload.");
  }

  const roleChange = ChangeRoleSchema.safeParse(body);
  if (roleChange.success) {
    if (auth.ctx.role !== "owner") return safeError(403, "Only owners can change admin roles.");
    const updated = await Store.updateUser(
      roleChange.data.adminId,
      { role: roleChange.data.role },
      { name: auth.ctx.name, role: auth.ctx.role }
    );
    if (!updated) return safeError(404, "Admin not found.");
    return NextResponse.json({ admin: updated });
  }

  const parsed = PatchSettingsSchema.safeParse(body);
  if (!parsed.success) return safeError(400, parsed.error.issues[0]?.message || "Validation failed.");

  if (parsed.data.minDepositPkr !== undefined || parsed.data.maxDepositPkr !== undefined) {
    const current = await Store.getSettings();
    const nextMin = parsed.data.minDepositPkr ?? current.minDepositPkr;
    const nextMax = parsed.data.maxDepositPkr ?? current.maxDepositPkr;
    if (nextMax < nextMin) {
      return safeError(400, "Maximum deposit must be greater than or equal to minimum deposit.");
    }
  }

  const nextPatch = { ...parsed.data };
  if (nextPatch.whatsappCommunityUrl !== undefined) {
    const waCheck = normalizeWhatsappCommunityUrl(nextPatch.whatsappCommunityUrl);
    if (!waCheck.ok) {
      return safeError(400, waCheck.error);
    }
    nextPatch.whatsappCommunityUrl = waCheck.url;
  }

  const settings = await Store.updateSettings(nextPatch, { name: auth.ctx.name, role: auth.ctx.role });
  return NextResponse.json({ settings });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin("settings", req);
  if (!auth.ok) return auth.res;
  if (auth.ctx.role !== "owner") {
    return safeError(403, "Only owners can invite team admins.");
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return safeError(400, "Invalid JSON payload.");
  }
  const parsed = InviteAdminSchema.safeParse(body);
  if (!parsed.success) return safeError(400, parsed.error.issues[0]?.message || "Validation failed.");

  const res = await Store.inviteAdmin(parsed.data, { name: auth.ctx.name, role: auth.ctx.role });
  if (!res.ok) return safeError(409, res.error);
  return NextResponse.json({ admin: res.user }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdmin("settings", req);
  if (!auth.ok) return auth.res;
  if (auth.ctx.role !== "owner") {
    return safeError(403, "Only owners can remove admins.");
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return safeError(400, "Invalid JSON payload.");
  }
  const parsed = RemoveAdminSchema.safeParse(body);
  if (!parsed.success) return safeError(400, "Admin ID required.");

  const ok = await Store.deleteUser(parsed.data.id, { name: auth.ctx.name, role: auth.ctx.role });
  if (!ok) return safeError(404, "Admin cannot be removed or was not found.");
  return NextResponse.json({ ok: true });
}
