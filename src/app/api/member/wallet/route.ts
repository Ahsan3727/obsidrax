import { NextResponse } from "next/server";
import { requireUser } from "@/lib/api-guard";
import { Store } from "@/lib/store";

export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.res;

  const [wallet, deposits, withdrawals, ledger, settings] = await Promise.all([
    Store.getWallet(auth.ctx.userId),
    Store.listDeposits(auth.ctx.userId),
    Store.listWithdrawals(auth.ctx.userId),
    Store.listLedger(auth.ctx.userId),
    Store.getSettings(),
  ]);

  return NextResponse.json({
    wallet,
    deposits,
    withdrawals,
    ledger,
    limits: {
      minDepositPkr: settings.minDepositPkr,
      maxDepositPkr: settings.maxDepositPkr,
      minWithdrawPkr: settings.minWithdrawPkr,
      depositFeePct: settings.depositFeePct,
    },
  });
}
