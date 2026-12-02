import { NextResponse } from "next/server";
import { requireUser } from "@/lib/api-guard";
import { FAQ_ITEMS, NETWORK_LEVELS, PARROT_CONCEPTS } from "@/lib/reference";
import { Store } from "@/lib/store";

export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.res;

  const [announcements, giveaways, tickets, settings, storageMode] = await Promise.all([
    Store.listAnnouncements(true),
    Store.listGiveaways(),
    Store.listTickets(auth.ctx.userId),
    Store.getSettings(),
    Store.mode(),
  ]);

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
    user: auth.ctx,
    settings: {
      siteName: settings.siteName,
      supportEmail: settings.supportEmail,
      supportHours: settings.supportHours,
      maintenanceMode: settings.maintenanceMode,
    },
    announcements,
    giveaways: openGiveaways,
    tickets,
    parrotConcepts: PARROT_CONCEPTS,
    networkLevels: NETWORK_LEVELS,
    faq: FAQ_ITEMS,
    phase5FinancialModulesGated: true,
  });
}
