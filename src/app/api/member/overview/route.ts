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
  ]);

  const me = users.find((u) => u.id === auth.ctx.userId);
  const referrals = me?.referralCode ? await Store.listDirectReferrals(me.referralCode) : [];

  const openGiveaways = giveaways
    .filter((g) => !g.draft)
    .map((g) => ({
      id: g.id,
      title: g.title,
      prize: g.prize,
      winnersCount: g.winnersCount,
      closesAt: g.closesAt,
      drawnAt: g.drawnAt,
      winnerNames: g.winnerNames,
      entriesCount: g.entriesCount,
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
    },
    announcements,
    giveaways: openGiveaways,
    tickets,
    parrotConcepts: settings.parrotTiers.filter((p) => p.enabled !== false),
    networkLevels: settings.networkLevels.filter((l) => l.enabled !== false),
    faq: FAQ_ITEMS,
  });
}
