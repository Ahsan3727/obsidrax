import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/api-guard";
import { getEnvStatus } from "@/lib/env";
import { Store } from "@/lib/store";

export async function GET() {
  const auth = await requireAdmin("dash");
  if (!auth.ok) return auth.res;

  const [users, promos, giveaways, tickets, announcements, auditLogs, settings, storageMode] =
    await Promise.all([
      Store.listUsers(),
      Store.listPromos(),
      Store.listGiveaways(),
      Store.listTickets(),
      Store.listAnnouncements(false),
      Store.listAuditLogs(),
      Store.getSettings(),
      Store.mode(),
    ]);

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
    },
    recentAudit: auditLogs.slice(0, 8),
    settings,
  });
}
