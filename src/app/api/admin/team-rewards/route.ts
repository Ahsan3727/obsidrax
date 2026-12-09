import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/api-guard";
import { TeamRewardMilestonesArraySchema, normalizeTeamRewardMilestones } from "@/lib/reference";
import { safeError } from "@/lib/security";
import { Store } from "@/lib/store";

const UpdateTeamRewardsSchema = z
  .object({
    teamRewardBasis: z.enum(["approved_deposits", "parrot_activations"]).optional(),
    teamRewardTiers: TeamRewardMilestonesArraySchema.optional(),
  })
  .refine((v) => v.teamRewardBasis !== undefined || v.teamRewardTiers !== undefined, {
    message: "Provide teamRewardTiers or teamRewardBasis to update.",
  });

const ActionSchema = z.object({
  action: z.literal("evaluate_all"),
});

export async function GET() {
  const auth = await requireAdmin("network");
  if (!auth.ok) return auth.res;

  const [settings, claims] = await Promise.all([
    Store.getSettings(),
    Store.listTeamRewardClaims(),
  ]);

  return NextResponse.json({
    teamRewardBasis: settings.teamRewardBasis,
    teamRewardTiers: settings.teamRewardTiers,
    claims,
  });
}

export async function PUT(req: NextRequest) {
  const auth = await requireAdmin("network.edit", req);
  if (!auth.ok) return auth.res;
  if (auth.ctx.role !== "owner") {
    return safeError(403, "Only the Owner can edit Team Reward milestones.");
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return safeError(400, "Invalid JSON payload.");
  }

  const parsed = UpdateTeamRewardsSchema.safeParse(body);
  if (!parsed.success) {
    return safeError(400, parsed.error.issues[0]?.message || "Invalid Team Rewards configuration.");
  }

  const updated = await Store.updateTeamRewardsConfig(
    {
      ...(parsed.data.teamRewardBasis ? { teamRewardBasis: parsed.data.teamRewardBasis } : {}),
      ...(parsed.data.teamRewardTiers
        ? { teamRewardTiers: normalizeTeamRewardMilestones(parsed.data.teamRewardTiers) }
        : {}),
    },
    { name: auth.ctx.name, role: auth.ctx.role }
  );

  return NextResponse.json({
    teamRewardBasis: updated.teamRewardBasis,
    teamRewardTiers: updated.teamRewardTiers,
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin("network.edit", req);
  if (!auth.ok) return auth.res;
  if (auth.ctx.role !== "owner") {
    return safeError(403, "Only the Owner can evaluate Team Rewards.");
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return safeError(400, "Invalid JSON payload.");
  }

  const parsed = ActionSchema.safeParse(body);
  if (!parsed.success) return safeError(400, "Unsupported action.");

  const res = await Store.evaluateAllTeamRewards({ name: auth.ctx.name, role: auth.ctx.role });
  const claims = await Store.listTeamRewardClaims();
  return NextResponse.json({ awardedCount: res.awardedCount, claims });
}
