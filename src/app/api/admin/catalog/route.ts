import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { can } from "@/lib/rbac";
import { requireAdmin } from "@/lib/api-guard";
import {
  NetworkLevelsArraySchema,
  ParrotTiersArraySchema,
  normalizeNetworkLevels,
  normalizeParrotTiers,
} from "@/lib/reference";
import { safeError } from "@/lib/security";
import { Store } from "@/lib/store";

const UpdateCatalogSchema = z
  .object({
    parrotTiers: ParrotTiersArraySchema.optional(),
    networkLevels: NetworkLevelsArraySchema.optional(),
  })
  .refine((v) => v.parrotTiers !== undefined || v.networkLevels !== undefined, {
    message: "Provide parrotTiers or networkLevels to update.",
  });

const ActionSchema = z.object({
  action: z.literal("reset"),
});

export async function GET() {
  const auth = await requireAdmin("parrot");
  if (!auth.ok) return auth.res;

  const settings = await Store.getSettings();
  return NextResponse.json({
    parrotTiers: settings.parrotTiers,
    networkLevels: settings.networkLevels,
  });
}

export async function PUT(req: NextRequest) {
  const preAuth = await requireAdmin("parrot", req);
  if (!preAuth.ok) return preAuth.res;
  if (!can(preAuth.ctx.role, "parrot.edit") && !can(preAuth.ctx.role, "network.edit")) {
    return safeError(403, "Only the Owner can edit Parrot tiers or Team Network configuration.");
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return safeError(400, "Invalid JSON payload.");
  }

  const parsed = UpdateCatalogSchema.safeParse(body);
  if (!parsed.success) {
    return safeError(400, parsed.error.issues[0]?.message || "Invalid catalog configuration.");
  }

  let actorCtx: { name: string; role: string } | null = null;
  if (parsed.data.parrotTiers !== undefined) {
    const authParrot = await requireAdmin("parrot.edit", req);
    if (!authParrot.ok) return authParrot.res;
    actorCtx = { name: authParrot.ctx.name, role: authParrot.ctx.role };
  }
  if (parsed.data.networkLevels !== undefined) {
    const authNet = await requireAdmin("network.edit", req);
    if (!authNet.ok) return authNet.res;
    actorCtx = { name: authNet.ctx.name, role: authNet.ctx.role };
  }
  if (!actorCtx) return safeError(400, "Nothing to update.");

  const updated = await Store.updateCatalogConfig(
    {
      ...(parsed.data.parrotTiers ? { parrotTiers: normalizeParrotTiers(parsed.data.parrotTiers) } : {}),
      ...(parsed.data.networkLevels ? { networkLevels: normalizeNetworkLevels(parsed.data.networkLevels) } : {}),
    },
    actorCtx
  );

  return NextResponse.json({
    parrotTiers: updated.parrotTiers,
    networkLevels: updated.networkLevels,
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin("parrot.edit", req);
  if (!auth.ok) return auth.res;
  const authNet = await requireAdmin("network.edit", req);
  if (!authNet.ok) return authNet.res;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return safeError(400, "Invalid JSON payload.");
  }

  const parsed = ActionSchema.safeParse(body);
  if (!parsed.success) return safeError(400, "Unsupported action.");

  const updated = await Store.resetCatalogConfig({ name: auth.ctx.name, role: auth.ctx.role });
  return NextResponse.json({
    parrotTiers: updated.parrotTiers,
    networkLevels: updated.networkLevels,
  });
}
