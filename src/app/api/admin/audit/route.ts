import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/api-guard";
import { Store } from "@/lib/store";

export async function GET() {
  const auth = await requireAdmin("audit");
  if (!auth.ok) return auth.res;
  const auditLogs = await Store.listAuditLogs();
  return NextResponse.json({ auditLogs });
}
