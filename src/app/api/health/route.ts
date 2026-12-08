import { NextResponse } from "next/server";
import { getEnvStatus } from "@/lib/env";
import { Store } from "@/lib/store";

export async function GET() {
  const status = getEnvStatus();
  let activeMode: "mongodb" | "sandbox" = status.storageMode;
  let parrotLabMode: "disabled" | "reward_points" | "wallet_pkr" = "wallet_pkr";
  let networkTrigger: "none" | "deposit" | "parrot_activation" = "deposit";
  let signupBonusPkr = 0;
  try {
    activeMode = await Store.mode();
    const settings = await Store.getSettings();
    parrotLabMode = settings.parrotLabMode;
    networkTrigger = settings.networkTrigger;
    signupBonusPkr = settings.signupBonusPkr;
  } catch {
    activeMode = "sandbox";
  }

  return NextResponse.json({
    ok: true,
    service: "obsidrax",
    storageMode: activeMode,
    mongoConfigured: status.mongoConfigured,
    dbName: status.mongoDbName,
    dbIsolatedGuardTriggered: Boolean(status.dbBlockedReason),
    dbNotice: status.dbBlockedReason,
    cloudinaryConfigured: status.cloudinaryConfigured,
    walletLedgerActive: true,
    parrotLabMode,
    networkTrigger,
    signupBonusPkr,
    automatedRoiPayoutsDisabled: parrotLabMode === "disabled" && networkTrigger === "none",
  });
}
