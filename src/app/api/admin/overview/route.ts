import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/api-guard";
import { getEnvStatus } from "@/lib/env";
import { Store } from "@/lib/store";

export async function GET() {
  const auth = await requireAdmin("dash");
  if (!auth.ok) return auth.res;

  const [users, deposits, withdrawals, wallets, promos, giveaways, parrotPositions, networkRewards, teamRewardClaims, tickets, announcements, auditLogs, settings, storageMode] =
    await Promise.all([
      Store.listUsers(),
      Store.listDeposits(),
      Store.listWithdrawals(),
      Store.listAllWallets(),
      Store.listPromos(),
      Store.listGiveaways(),
      Store.listParrotPositions(),
      Store.listNetworkRewards(),
      Store.listTeamRewardClaims(),
      Store.listTickets(),
      Store.listAnnouncements(false),
      Store.listAuditLogs(),
      Store.getSettings(),
      Store.mode(),
    ]);

  const approvedDeps = deposits.filter((d) => d.status === "approved");
  const pendingDeps = deposits.filter((d) => d.status === "pending");
  const approvedWds = withdrawals.filter((w) => w.status === "approved");
  const pendingWds = withdrawals.filter((w) => w.status === "pending");

  const totalDepositedPaisa = approvedDeps.reduce((acc, d) => acc + d.netPaisa, 0);
  const totalWithdrawnPaisa = approvedWds.reduce((acc, w) => acc + w.amountPaisa, 0);
  const activeParrots = parrotPositions.filter((p) => p.status === "active");

  return NextResponse.json({
    storageMode,
    envStatus: getEnvStatus(),
    counts: {
      totalUsers: users.length,
      activeMembers: users.filter((u) => u.role === "member" && u.status === "active").length,
      suspendedUsers: users.filter((u) => u.status === "suspended").length,
      activePromos: promos.filter((p) => !p.paused && new Date(p.endAt).getTime() > Date.now()).length,
      openGiveaways: giveaways.filter((g) => !g.draft && !g.drawnAt).length,
      openTickets: tickets.filter((t) => t.status === "open").length,
      publishedAnnouncements: announcements.filter((a) => a.published).length,
      pendingDeposits: pendingDeps.length,
      pendingWithdrawals: pendingWds.length,
      totalDepositedPaisa,
      totalWithdrawnPaisa,
      activeParrotCount: activeParrots.length,
      totalParrotStakedPaisa: activeParrots.reduce((acc, p) => acc + p.amountPaisa, 0),
      totalParrotCreditedPaisa: parrotPositions.reduce((acc, p) => acc + p.totalCreditedPaisa, 0),
      totalNetworkBonusPaisa: networkRewards
        .filter((r) => r.status === "credited")
        .reduce((acc, r) => acc + r.rewardPaisa, 0),
      totalTeamRewardPaisa: teamRewardClaims.reduce((acc, c) => acc + c.rewardPaisa, 0),
    },
    wallets,
    recentDeposits: deposits.slice(0, 6),
    recentWithdrawals: withdrawals.slice(0, 6),
    recentAudit: auditLogs.slice(0, 8),
    settings,
    parrotTiers: settings.parrotTiers,
    networkLevels: settings.networkLevels,
    parrotPositions,
    networkRewards,
    teamRewardBasis: settings.teamRewardBasis,
    teamRewardTiers: settings.teamRewardTiers,
    teamRewardClaims,
  });
}
