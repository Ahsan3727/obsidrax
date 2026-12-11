import { NextResponse } from "next/server";
import { requireUser } from "@/lib/api-guard";
import { getEnvStatus } from "@/lib/env";
import { BANK_OPTIONS, FAQ_ITEMS } from "@/lib/reference";
import { Store } from "@/lib/store";

export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.res;

  const [
    users,
    announcements,
    giveaways,
    tickets,
    settings,
    storageMode,
    wallet,
    deposits,
    withdrawals,
    ledger,
    promoRedemptions,
    parrotPositions,
    networkRewards,
    teamSummary,
    teamRewardSummary,
  ] = await Promise.all([
    Store.listUsers(),
    Store.listAnnouncements(true),
    Store.listGiveaways(),
    Store.listTickets(auth.ctx.userId),
    Store.getSettings(),
    Store.mode(),
    Store.getWallet(auth.ctx.userId),
    Store.listDeposits(auth.ctx.userId),
    Store.listWithdrawals(auth.ctx.userId),
    Store.listLedger(auth.ctx.userId),
    Store.listPromoRedemptions(auth.ctx.userId),
    Store.listParrotPositions(auth.ctx.userId),
    Store.listNetworkRewards(auth.ctx.userId),
    Store.getTeamNetworkSummary(auth.ctx.userId),
    Store.getTeamRewardProgress(auth.ctx.userId),
  ]);

  const me = users.find((u) => u.id === auth.ctx.userId);
  const referrals = me?.referralCode ? await Store.listDirectReferrals(me.referralCode) : [];

  const openGiveaways = giveaways
    .filter(
      (g) =>
        !g.draft &&
        (g.status !== "cancelled" || g.entryUserIds.includes(auth.ctx.userId))
    )
    .map((g) => ({
      id: g.id,
      title: g.title,
      prize: g.prize,
      prizeType: g.prizeType,
      creditAmount: g.creditAmount,
      eligibility: g.eligibility,
      participationMode: g.participationMode,
      entryFeePkr: g.entryFeePkr,
      minDepositPkr: g.minDepositPkr,
      requireRealDepositBalance: g.requireRealDepositBalance,
      maxEntries: g.maxEntries,
      maxTicketsPerUser: g.maxTicketsPerUser,
      status: g.status,
      winnersCount: g.winnersCount,
      closesAt: g.closesAt,
      drawnAt: g.drawnAt,
      cancelledAt: g.cancelledAt,
      winnerNames: g.winnerNames,
      entriesCount: g.entriesCount,
      ticketsCount: g.ticketsCount,
      paidPoolPaisa: g.paidPoolPaisa,
      userTickets: g.entryTicketCounts[auth.ctx.userId] ?? 0,
      entered: g.entryUserIds.includes(auth.ctx.userId),
    }));

  return NextResponse.json({
    storageMode,
    cloudinaryConfigured: getEnvStatus().cloudinaryConfigured,
    user: auth.ctx,
    referralCode: me?.referralCode ?? "",
    referrals,
    wallet,
    deposits,
    withdrawals,
    ledger,
    promoRedemptions,
    banks: [...BANK_OPTIONS],
    settings: {
      siteName: settings.siteName,
      supportEmail: settings.supportEmail,
      supportHours: settings.supportHours,
      maintenanceMode: settings.maintenanceMode,
      minDepositPkr: settings.minDepositPkr,
      maxDepositPkr: settings.maxDepositPkr,
      minWithdrawPkr: settings.minWithdrawPkr,
      depositFeePct: settings.depositFeePct,
      signupBonusPkr: settings.signupBonusPkr,
      whatsappCommunityUrl: settings.whatsappCommunityEnabled ? settings.whatsappCommunityUrl : "",
      whatsappCommunityTitle: settings.whatsappCommunityTitle,
      whatsappCommunitySubtitle: settings.whatsappCommunitySubtitle,
      whatsappCommunityEnabled:
        Boolean(settings.whatsappCommunityEnabled) && Boolean(settings.whatsappCommunityUrl),
    },
    depositAccounts: settings.depositAccounts.filter((a) => a.enabled),
    announcements,
    giveaways: openGiveaways,
    tickets,
    parrotConcepts: settings.parrotTiers.filter((p) => p.enabled !== false),
    networkLevels: settings.networkLevels.filter((l) => l.enabled !== false),
    parrotPositions,
    networkRewards,
    teamSummary,
    teamRewardSummary,
    parrotEngine: {
      mode: settings.parrotLabMode,
      principalReturn: settings.parrotPrincipalReturn,
      settlementMode: settings.parrotSettlementMode,
      requireRealDeposit: settings.requireRealDepositForParrot,
      networkTrigger: settings.networkTrigger,
      networkRequireActiveSponsor: settings.networkRequireActiveSponsor,
    },
    faq: FAQ_ITEMS,
  });
}
