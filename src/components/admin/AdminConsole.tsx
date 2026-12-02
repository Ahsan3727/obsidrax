"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { signOut } from "next-auth/react";
import {
  ArrowLeftRight,
  BarChart3,
  ClipboardList,
  Feather,
  Gift,
  Headphones,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Search,
  Settings,
  Ticket,
  Users,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { DonutChart, GroupedBarChart, OutcomeStack, Sparkline } from "@/components/ui/Charts";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { useToast } from "@/components/Providers";
import { ParrotLabView } from "@/components/shared/ParrotLabView";
import { TeamNetworkView } from "@/components/shared/TeamNetworkView";
import { can, type AdminRole, type Permission } from "@/lib/rbac";
import type {
  AnnouncementDTO,
  AuditLogDTO,
  GiveawayDTO,
  PlatformSettingsDTO,
  PromoDTO,
  SupportTicketDTO,
  UserDTO,
} from "@/lib/store";
import {
  AnnouncementsSection,
  AuditSection,
  GatedTransactionsSection,
  GiveawaysSection,
  PromosSection,
  SettingsSection,
  SupportSection,
  UsersSection,
} from "./AdminSections";

type AdminRoute =
  | "dashboard"
  | "analytics"
  | "transactions"
  | "users"
  | "promos"
  | "giveaways"
  | "announcements"
  | "support"
  | "parrot-lab"
  | "team-network"
  | "audit"
  | "settings";

interface NavItem {
  id: AdminRoute;
  label: string;
  perm: Permission;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_GROUPS: Array<{ group: string; items: NavItem[] }> = [
  {
    group: "Overview",
    items: [
      { id: "dashboard", label: "Dashboard", perm: "dash", icon: LayoutDashboard },
      { id: "analytics", label: "Analytics", perm: "analytics", icon: BarChart3 },
    ],
  },
  {
    group: "Money (Gated)",
    items: [
      { id: "transactions", label: "Transactions", perm: "tx", icon: ArrowLeftRight },
      { id: "users", label: "Users", perm: "users", icon: Users },
    ],
  },
  {
    group: "Growth",
    items: [
      { id: "promos", label: "Promo codes", perm: "promo", icon: Ticket },
      { id: "giveaways", label: "Giveaways", perm: "give", icon: Gift },
      { id: "announcements", label: "Announcements", perm: "announce", icon: Megaphone },
    ],
  },
  {
    group: "Support",
    items: [{ id: "support", label: "Support tickets", perm: "support", icon: Headphones }],
  },
  {
    group: "Reference",
    items: [
      { id: "parrot-lab", label: "Parrot Lab", perm: "parrot", icon: Feather },
      { id: "team-network", label: "Team Network", perm: "network", icon: Users },
    ],
  },
  {
    group: "System",
    items: [
      { id: "audit", label: "Audit log", perm: "audit", icon: ClipboardList },
      { id: "settings", label: "Settings", perm: "settings", icon: Settings },
    ],
  },
];

export function AdminConsole({
  actor,
}: {
  actor: { id: string; name: string; email: string; role: AdminRole };
}) {
  const { pushToast } = useToast();
  const [route, setRoute] = useState<AdminRoute>("dashboard");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState("");

  const [storageMode, setStorageMode] = useState<"mongodb" | "sandbox">("sandbox");
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [users, setUsers] = useState<UserDTO[]>([]);
  const [promos, setPromos] = useState<PromoDTO[]>([]);
  const [giveaways, setGiveaways] = useState<GiveawayDTO[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementDTO[]>([]);
  const [tickets, setTickets] = useState<SupportTicketDTO[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogDTO[]>([]);
  const [settings, setSettings] = useState<PlatformSettingsDTO | null>(null);
  const [team, setTeam] = useState<UserDTO[]>([]);

  const loadAll = useCallback(async () => {
    try {
      const ovRes = await fetch("/api/admin/overview", { cache: "no-store" });
      if (ovRes.ok) {
        const ov = await ovRes.json();
        setStorageMode(ov.storageMode);
        setCounts(ov.counts || {});
        setSettings(ov.settings || null);
        setAuditLogs(ov.recentAudit || []);
      }

      const calls: Array<Promise<void>> = [];
      if (can(actor.role, "users")) {
        calls.push(
          fetch("/api/admin/users", { cache: "no-store" })
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => d?.users && setUsers(d.users))
        );
      }
      if (can(actor.role, "promo")) {
        calls.push(
          fetch("/api/admin/promos", { cache: "no-store" })
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => d?.promos && setPromos(d.promos))
        );
      }
      if (can(actor.role, "give")) {
        calls.push(
          fetch("/api/admin/giveaways", { cache: "no-store" })
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => d?.giveaways && setGiveaways(d.giveaways))
        );
      }
      if (can(actor.role, "announce")) {
        calls.push(
          fetch("/api/admin/announcements", { cache: "no-store" })
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => d?.announcements && setAnnouncements(d.announcements))
        );
      }
      if (can(actor.role, "support")) {
        calls.push(
          fetch("/api/admin/support", { cache: "no-store" })
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => d?.tickets && setTickets(d.tickets))
        );
      }
      if (can(actor.role, "audit")) {
        calls.push(
          fetch("/api/admin/audit", { cache: "no-store" })
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => d?.auditLogs && setAuditLogs(d.auditLogs))
        );
      }
      if (can(actor.role, "settings")) {
        calls.push(
          fetch("/api/admin/settings", { cache: "no-store" })
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => {
              if (d?.team) setTeam(d.team);
              if (d?.settings) setSettings(d.settings);
            })
        );
      }
      await Promise.all(calls);
    } catch {
      pushToast("Failed to refresh admin data.", "err");
    }
  }, [actor.role, pushToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (e.key === "Escape") {
        setPaletteOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const visibleItems = NAV_GROUPS.flatMap((g) => g.items).filter((i) => can(actor.role, i.perm));
  const paletteItems = visibleItems.filter(
    (i) => !paletteQuery.trim() || i.label.toLowerCase().includes(paletteQuery.toLowerCase())
  );

  const activeUsersCount = users.filter((u) => u.status === "active").length;
  const unverifiedCount = users.filter((u) => u.status === "unverified").length;
  const suspendedCount = users.filter((u) => u.status === "suspended").length;
  const openTicketCount = tickets.filter((t) => t.status === "open").length;
  const pendingTicketCount = tickets.filter((t) => t.status === "pending").length;
  const resolvedTicketCount = tickets.filter((t) => t.status === "resolved").length;

  return (
    <div className="grid min-h-screen bg-[var(--bg)] text-[var(--text)] lg:grid-cols-[256px_minmax(0,1fr)]">
      {drawerOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/45 lg:hidden"
          onClick={() => setDrawerOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col gap-4 overflow-y-auto border-r border-[var(--border)] bg-[var(--card)] p-4 transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          drawerOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-[#4361ee] to-[#3f37c9] font-extrabold text-white">
              O
            </div>
            <div>
              <div className="text-sm font-extrabold">OBSIDRAX</div>
              <div className="text-[11px] text-[var(--gray)]">Admin console</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            className="rounded-lg p-1.5 text-[var(--gray)] lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex flex-1 flex-col gap-4" aria-label="Admin sections">
          {NAV_GROUPS.map((g) => {
            const allowed = g.items.filter((i) => can(actor.role, i.perm));
            if (!allowed.length) return null;
            return (
              <div key={g.group} className="flex flex-col gap-0.5">
                <div className="px-2.5 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-[var(--gray)]">
                  {g.group}
                </div>
                {allowed.map((item) => {
                  const Icon = item.icon;
                  const on = route === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setRoute(item.id);
                        setDrawerOpen(false);
                      }}
                      className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-semibold transition ${
                        on
                          ? "bg-[var(--tint)] font-extrabold text-[var(--primary)]"
                          : "text-[var(--gray)] hover:text-[var(--text)]"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="flex-1">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </nav>

        <div className="border-t border-[var(--border)] pt-3 text-xs">
          <div className="font-bold">{actor.name}</div>
          <div className="text-[var(--gray)]">Role: {actor.role}</div>
          <Link href="/dashboard" className="mt-2 inline-block font-bold text-[var(--primary)]">
            View Member Portal →
          </Link>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-[var(--border)] bg-[var(--bg)]/85 px-4 py-3 backdrop-blur-md sm:px-6">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open menu"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--card)] lg:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="flex h-10 max-w-sm flex-1 items-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-left text-sm text-[var(--gray)]"
          >
            <Search className="h-4 w-4 shrink-0" />
            <span className="flex-1 truncate">Search admin sections...</span>
            <kbd className="hidden rounded border border-[var(--border)] bg-[var(--light)] px-1.5 py-0.5 text-[10px] font-bold sm:inline">
              Ctrl K
            </kbd>
          </button>

          <div className="ml-auto flex items-center gap-2">
            <Badge variant={storageMode === "mongodb" ? "ok" : "info"}>
              {storageMode === "mongodb" ? "MongoDB" : "Sandbox"}
            </Badge>
            <ThemeToggle />
            <button
              type="button"
              onClick={() => signOut({ callbackUrl: "/login" })}
              aria-label="Sign out"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--card)] text-[var(--gray)] hover:text-[var(--bad-t)]"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          {route === "dashboard" && (
            <div className="flex flex-col gap-5">
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight">Dashboard</h1>
                <p className="text-sm text-[var(--gray)]">
                  Server-authenticated overview across OBSIDRAX neutral &amp; informational modules.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  { label: "Total accounts", val: counts.totalUsers ?? 0, sp: [2, 5, 9, 14, 19, counts.totalUsers ?? 0] },
                  { label: "Active members", val: counts.activeMembers ?? 0, sp: [1, 4, 7, 10, 15, counts.activeMembers ?? 0] },
                  { label: "Active promos", val: counts.activePromos ?? 0, sp: [1, 1, 2, 2, 3, counts.activePromos ?? 0] },
                  { label: "Open giveaways", val: counts.openGiveaways ?? 0, sp: [0, 1, 1, 1, 2, counts.openGiveaways ?? 0] },
                  { label: "Open tickets", val: counts.openTickets ?? 0, sp: [3, 2, 4, 2, 1, counts.openTickets ?? 0] },
                  { label: "Live announcements", val: counts.publishedAnnouncements ?? 0, sp: [1, 1, 2, 2, 2, counts.publishedAnnouncements ?? 0] },
                ].map((k) => (
                  <div
                    key={k.label}
                    className="flex items-end justify-between rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5"
                  >
                    <div>
                      <div className="text-xs font-bold text-[var(--gray)]">{k.label}</div>
                      <div className="mt-2 text-2xl font-extrabold tabular-nums">{k.val}</div>
                    </div>
                    <Sparkline values={k.sp} />
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.4fr_1fr]">
                <GroupedBarChart
                  title="Platform module breakdown"
                  subtitle="Current records across neutral operational modules"
                  labels={["Users", "Promos", "Giveaways", "Tickets", "Notices"]}
                  series={[
                    {
                      name: "Active / Open",
                      color: "#4361ee",
                      values: [
                        activeUsersCount || (counts.activeMembers ?? 0),
                        counts.activePromos ?? 0,
                        counts.openGiveaways ?? 0,
                        openTicketCount || (counts.openTickets ?? 0),
                        counts.publishedAnnouncements ?? 0,
                      ],
                    },
                    {
                      name: "Total Records",
                      color: "#f72585",
                      values: [
                        users.length || (counts.totalUsers ?? 0),
                        promos.length || (counts.activePromos ?? 0),
                        giveaways.length || (counts.openGiveaways ?? 0),
                        tickets.length || (counts.openTickets ?? 0),
                        announcements.length || (counts.publishedAnnouncements ?? 0),
                      ],
                    },
                  ]}
                />

                <section className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="font-extrabold">Recent Audit Activity</h2>
                    {can(actor.role, "audit") && (
                      <button
                        type="button"
                        onClick={() => setRoute("audit")}
                        className="text-xs font-bold text-[var(--primary)]"
                      >
                        Full log →
                      </button>
                    )}
                  </div>
                  <ul className="divide-y divide-[var(--border)] text-sm">
                    {auditLogs.slice(0, 6).map((l) => (
                      <li key={l.id} className="flex items-center justify-between gap-3 py-2.5">
                        <div>
                          <b>{l.action}</b>{" "}
                          <span className="text-xs text-[var(--gray)]">{l.target}</span>
                          <div className="text-xs text-[var(--gray)]">
                            {l.actorName} · {l.detail}
                          </div>
                        </div>
                        <span className="shrink-0 text-xs text-[var(--gray)]">
                          {new Date(l.createdAt).toLocaleDateString("en-GB")}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              </div>
            </div>
          )}

          {route === "analytics" && (
            <div className="flex flex-col gap-5">
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight">Analytics</h1>
                <p className="text-sm text-[var(--gray)]">
                  Operational metrics &amp; distributions (financial volume held for Phase 5).
                </p>
              </div>
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <DonutChart
                  title="Accounts by Status"
                  subtitle="Active, unverified, and suspended members"
                  slices={[
                    { label: "Active", value: activeUsersCount, color: "#12a97d" },
                    { label: "Unverified", value: unverifiedCount, color: "#e8a317" },
                    { label: "Suspended", value: suspendedCount, color: "#e5384f" },
                  ]}
                />
                <section className="flex flex-col gap-5 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
                  <div>
                    <h2 className="text-base font-extrabold">Resolution &amp; Campaign Stacks</h2>
                    <p className="text-xs text-[var(--gray)]">Support ticket &amp; promo code states</p>
                  </div>
                  <OutcomeStack
                    label="Support tickets"
                    segments={[
                      { label: "Resolved", value: resolvedTicketCount, color: "#12a97d" },
                      { label: "Waiting", value: pendingTicketCount, color: "#e8a317" },
                      { label: "Open", value: openTicketCount, color: "#4361ee" },
                    ]}
                  />
                  <OutcomeStack
                    label="Promo codes"
                    segments={[
                      { label: "Active", value: promos.filter((p) => !p.paused).length, color: "#12a97d" },
                      { label: "Paused", value: promos.filter((p) => p.paused).length, color: "#6c757d" },
                    ]}
                  />
                </section>
              </div>
            </div>
          )}

          {route === "transactions" && <GatedTransactionsSection />}
          {route === "users" && (
            <UsersSection users={users} role={actor.role} onRefresh={loadAll} />
          )}
          {route === "promos" && <PromosSection promos={promos} users={users} onRefresh={loadAll} />}
          {route === "giveaways" && <GiveawaysSection giveaways={giveaways} onRefresh={loadAll} />}
          {route === "announcements" && (
            <AnnouncementsSection announcements={announcements} onRefresh={loadAll} />
          )}
          {route === "support" && <SupportSection tickets={tickets} onRefresh={loadAll} />}
          {route === "parrot-lab" && <ParrotLabView />}
          {route === "team-network" && <TeamNetworkView />}
          {route === "audit" && <AuditSection logs={auditLogs} />}
          {route === "settings" && settings && (
            <SettingsSection
              settings={settings}
              team={team}
              actorRole={actor.role}
              onRefresh={loadAll}
            />
          )}
        </main>
      </div>

      {paletteOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 px-4 pt-24"
          onClick={() => setPaletteOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 border-b border-[var(--border)] px-4 py-3">
              <Search className="h-4 w-4 text-[var(--gray)]" />
              <input
                autoFocus
                value={paletteQuery}
                onChange={(e) => setPaletteQuery(e.target.value)}
                placeholder="Jump to admin section..."
                className="flex-1 bg-transparent text-sm outline-none"
              />
            </div>
            <div className="max-h-72 overflow-y-auto p-2">
              {paletteItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setRoute(item.id);
                      setPaletteOpen(false);
                      setPaletteQuery("");
                    }}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold hover:bg-[var(--tint)]"
                  >
                    <Icon className="h-4 w-4 text-[var(--primary)]" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
