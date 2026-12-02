import { NextResponse } from "next/server";
import { getEnvStatus } from "@/lib/env";
import { Store } from "@/lib/store";

export async function GET() {
  const status = getEnvStatus();
  let activeMode: "mongodb" | "sandbox" = status.storageMode;
  try {
    activeMode = await Store.mode();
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
    automatedRoiPayoutsDisabled: true,
  });
}
