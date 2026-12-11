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
  Trophy,
  Users,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { DonutChart, GroupedBarChart, OutcomeStack, Sparkline } from "@/components/ui/Charts";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { useToast } from "@/components/Providers";
import { ParrotLabView } from "@/components/shared/ParrotLabView";
import { TeamNetworkView } from "@/components/shared/TeamNetworkView";
import { TeamRewardsView } from "@/components/shared/TeamRewardsView";
import { can, type AdminRole, type Permission } from "@/lib/rbac";
import {
  NETWORK_LEVELS,
  PARROT_CONCEPTS,
  formatPkr,
  type NetworkLevelConcept,
  type ParrotConcept,
  type TeamRewardMilestoneConfig,
} from "@/lib/reference";
import type {
  AnnouncementDTO,
  AuditLogDTO,
  DepositDTO,
  GiveawayDTO,
  LedgerEntryDTO,
  NetworkRewardDTO,
  ParrotPositionDTO,
  PlatformSettingsDTO,
  PromoDTO,
  PromoRedemptionDTO,
  SupportTicketDTO,
  TeamRewardClaimDTO,
  UserDTO,
  WalletDTO,
  WithdrawalDTO,
} from "@/lib/store";
import {
  AnnouncementsSection,
  AuditSection,
  GiveawaysSection,
  PromosSection,
  SettingsSection,
  SupportSection,
  TransactionsSection,
  UsersSection,
  type SettingsTab,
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
  | "team-rewards"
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
    group: "Money & Users",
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
    group: "Modules",
    items: [
      { id: "parrot-lab", label: "Parrot Lab", perm: "parrot", icon: Feather },
      { id: "team-network", label: "Team Network", perm: "network", icon: Users },
      { id: "team-rewards", label: "Team Rewards", perm: "network", icon: Trophy },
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
  const [settingsInitialTab, setSettingsInitialTab] = useState<SettingsTab>("general");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState("");

  const [counts, setCounts] = useState<Record<string, number>>({});
  const [users, setUsers] = useState<UserDTO[]>([]);
  const [wallets, setWallets] = useState<Record<string, WalletDTO>>({});
  const [deposits, setDeposits] = useState<DepositDTO[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalDTO[]>([]);
  const [ledger, setLedger] = useState<LedgerEntryDTO[]>([]);
  const [anaDays, setAnaDays] = useState<7 | 30 | 90>(30);
  const [promos, setPromos] = useState<PromoDTO[]>([]);
  const [promoRedemptions, setPromoRedemptions] = useState<PromoRedemptionDTO[]>([]);
  const [giveaways, setGiveaways] = useState<GiveawayDTO[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementDTO[]>([]);
  const [tickets, setTickets] = useState<SupportTicketDTO[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogDTO[]>([]);
  const [settings, setSettings] = useState<PlatformSettingsDTO | null>(null);
  const [team, setTeam] = useState<UserDTO[]>([]);
  const [parrotTiers, setParrotTiers] = useState<ParrotConcept[]>(() => [...PARROT_CONCEPTS]);
  const [networkLevels, setNetworkLevels] = useState<NetworkLevelConcept[]>(() => [...NETWORK_LEVELS]);
  const [parrotPositions, setParrotPositions] = useState<ParrotPositionDTO[]>([]);
  const [networkRewards, setNetworkRewards] = useState<NetworkRewardDTO[]>([]);
  const [teamRewardBasis, setTeamRewardBasis] = useState<"approved_deposits" | "parrot_activations">("approved_deposits");
  const [teamRewardTiers, setTeamRewardTiers] = useState<TeamRewardMilestoneConfig[]>([]);
  const [teamRewardClaims, setTeamRewardClaims] = useState<TeamRewardClaimDTO[]>([]);

  const loadAll = useCallback(async () => {
    try {
      const ovRes = await fetch("/api/admin/overview", { cache: "no-store" });
      if (ovRes.ok) {
        const ov = await ovRes.json();
        setCounts(ov.counts || {});
        setSettings(ov.settings || null);
        if (Array.isArray(ov.parrotTiers)) setParrotTiers(ov.parrotTiers);
        if (Array.isArray(ov.networkLevels)) setNetworkLevels(ov.networkLevels);
        if (Array.isArray(ov.parrotPositions)) setParrotPositions(ov.parrotPositions);
        if (Array.isArray(ov.networkRewards)) setNetworkRewards(ov.networkRewards);
        if (ov.teamRewardBasis) setTeamRewardBasis(ov.teamRewardBasis);
        if (Array.isArray(ov.teamRewardTiers)) setTeamRewardTiers(ov.teamRewardTiers);
        if (Array.isArray(ov.teamRewardClaims)) setTeamRewardClaims(ov.teamRewardClaims);
        setAuditLogs(ov.recentAudit || []);
        if (ov.wallets) setWallets(ov.wallets);
        if (ov.recentDeposits) setDeposits(ov.recentDeposits);
        if (ov.recentWithdrawals) setWithdrawals(ov.recentWithdrawals);
      }

      const calls: Array<Promise<void>> = [];
      if (can(actor.role, "users")) {
        calls.push(
          fetch("/api/admin/users", { cache: "no-store" })
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => d?.users && setUsers(d.users))
        );
      }
      if (can(actor.role, "tx")) {
        calls.push(
          fetch("/api/admin/transactions", { cache: "no-store" })
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => {
              if (!d) return;
              if (d.deposits) setDeposits(d.deposits);
              if (d.withdrawals) setWithdrawals(d.withdrawals);
              if (d.ledger) setLedger(d.ledger);
              if (d.wallets) setWallets(d.wallets);
            })
        );
      }
      if (can(actor.role, "promo")) {
        calls.push(
          fetch("/api/admin/promos", { cache: "no-store" })
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => {
              if (d?.promos) setPromos(d.promos);
              if (d?.redemptions) setPromoRedemptions(d.redemptions);
            })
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
              if (d?.settings) {
                setSettings(d.settings);
                if (Array.isArray(d.settings.parrotTiers)) setParrotTiers(d.settings.parrotTiers);
                if (Array.isArray(d.settings.networkLevels)) setNetworkLevels(d.settings.networkLevels);
              }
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
  const pendDeps = deposits.filter((d) => d.status === "pending").length || (counts.pendingDeposits ?? 0);
  const pendWds = withdrawals.filter((w) => w.status === "pending").length || (counts.pendingWithdrawals ?? 0);
  const txPendingCount = pendDeps + pendWds;

  const bankColors = ["#4361ee", "#f72585", "#12a97d", "#e8a317", "#4cc9f0", "#7c3aed"];
  const bankTotalsMap = new Map<string, number>();
  for (const d of deposits) {
    bankTotalsMap.set(d.bankName, (bankTotalsMap.get(d.bankName) ?? 0) + Math.round(d.amountPaisa / 100));
  }
  const bankSlices = [...bankTotalsMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([label, value], i) => ({ label, value, color: bankColors[i % bankColors.length]! }));

  const cutoffMs = Date.now() - anaDays * 86_400_000;
  const bucketLabels = Array.from({ length: 6 }, (_, idx) => `B${idx + 1}`);
  const bucketDepVals = Array(6).fill(0);
  const bucketWdVals = Array(6).fill(0);
  const spanMs = anaDays * 86_400_000;
  for (const d of deposits) {
    const t = new Date(d.createdAt).getTime();
    if (t >= cutoffMs) {
      const idx = Math.min(5, Math.max(0, Math.floor(((t - cutoffMs) / spanMs) * 6)));
      bucketDepVals[idx] += Math.round(d.netPaisa / 100);
    }
  }
  for (const w of withdrawals) {
    const t = new Date(w.createdAt).getTime();
    if (t >= cutoffMs) {
      const idx = Math.min(5, Math.max(0, Math.floor(((t - cutoffMs) / spanMs) * 6)));
      bucketWdVals[idx] += Math.round(w.amountPaisa / 100);
    }
  }

  const topDepositors = users
    .filter((u) => u.role === "member")
    .map((u) => ({ user: u, w: wallets[u.id] }))
    .sort((a, b) => (b.w?.totalDepositedPaisa ?? 0) - (a.w?.totalDepositedPaisa ?? 0))
    .slice(0, 6);

  const memberJoinSpark = Array.from({ length: 6 }, (_, idx) => {
    const end = cutoffMs + ((idx + 1) / 6) * spanMs;
    return users.filter((u) => u.role === "member" && new Date(u.joinedAt).getTime() <= end).length;
  });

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
                      {item.id === "transactions" && txPendingCount > 0 && (
                        <span className="rounded-full bg-[var(--wait-bg)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--wait-t)]">
                          {txPendingCount}
                        </span>
                      )}
                      {item.id === "support" && (openTicketCount || counts.openTickets || 0) > 0 && (
                        <span className="rounded-full bg-[var(--bad-bg)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--bad-t)]">
                          {openTicketCount || counts.openTickets}
                        </span>
                      )}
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
            <Badge variant="ok">Live</Badge>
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
                <h1 className="text-2xl font-extrabold tracking-tight">Welcome back, {actor.name}</h1>
                <p className="text-sm text-[var(--gray)]">
                  Live overview across wallet deposits, withdrawals, members, promos, and support.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  {
                    label: "Approved deposits",
                    val: formatPkr(counts.totalDepositedPaisa ?? 0),
                    sp: bucketDepVals,
                  },
                  {
                    label: "Settled withdrawals",
                    val: formatPkr(counts.totalWithdrawnPaisa ?? 0),
                    sp: bucketWdVals,
                  },
                  {
                    label: "Pending tx queue",
                    val: txPendingCount,
                    sp: [pendDeps, pendWds, txPendingCount],
                  },
                  {
                    label: "Active members",
                    val: counts.activeMembers ?? activeUsersCount,
                    sp: memberJoinSpark,
                  },
                  {
                    label: "Open tickets",
                    val: counts.openTickets ?? openTicketCount,
                    sp: [openTicketCount, pendingTicketCount, resolvedTicketCount],
                  },
                  {
                    label: "Active promos",
                    val: counts.activePromos ?? 0,
                    sp: [
                      promos.filter((p) => p.paused).length,
                      promos.filter((p) => !p.paused).length,
                      promos.length,
                    ],
                  },
                ].map((k, idx) => (
                  <div
                    key={k.label}
                    style={{ animationDelay: `${idx * 55}ms` }}
                    className="animate-dash-in dash-stat-card flex items-end justify-between rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-xs"
                  >
                    <div>
                      <div className="text-xs font-bold text-[var(--gray)]">{k.label}</div>
                      <div className="mt-2 text-2xl font-extrabold tabular-nums">{k.val}</div>
                    </div>
                    <Sparkline values={k.sp} />
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.45fr_1fr]">
                <GroupedBarChart
                  title="Deposits vs withdrawals"
                  subtitle="Recent transaction flow (PKR across time buckets)"
                  labels={bucketLabels}
                  series={[
                    { name: "Deposits (PKR)", color: "#4361ee", values: bucketDepVals },
                    { name: "Withdrawals (PKR)", color: "#f72585", values: bucketWdVals },
                  ]}
                />

                <div className="flex flex-col gap-5">
                  <section
                    className="animate-dash-in dash-stat-card rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-xs"
                    style={{ animationDelay: "180ms" }}
                  >
                    <h2 className="mb-3 font-extrabold">Needs attention</h2>
                    <div className="flex flex-col gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => can(actor.role, "tx") && setRoute("transactions")}
                        className="flex items-center justify-between rounded-xl bg-[var(--light)] px-3.5 py-2.5 text-left font-semibold transition hover:bg-[var(--tint)]"
                      >
                        <span>Pending deposit reviews</span>
                        <Badge variant={pendDeps > 0 ? "wait" : "ok"}>{pendDeps}</Badge>
                      </button>
                      <button
                        type="button"
                        onClick={() => can(actor.role, "tx") && setRoute("transactions")}
                        className="flex items-center justify-between rounded-xl bg-[var(--light)] px-3.5 py-2.5 text-left font-semibold transition hover:bg-[var(--tint)]"
                      >
                        <span>Pending withdrawal payouts</span>
                        <Badge variant={pendWds > 0 ? "wait" : "ok"}>{pendWds}</Badge>
                      </button>
                      <button
                        type="button"
                        onClick={() => can(actor.role, "support") && setRoute("support")}
                        className="flex items-center justify-between rounded-xl bg-[var(--light)] px-3.5 py-2.5 text-left font-semibold transition hover:bg-[var(--tint)]"
                      >
                        <span>Open support tickets</span>
                        <Badge variant={(counts.openTickets ?? 0) > 0 ? "bad" : "ok"}>
                          {counts.openTickets ?? openTicketCount}
                        </Badge>
                      </button>
                    </div>
                  </section>

                  <section
                    className="animate-dash-in dash-stat-card rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-xs"
                    style={{ animationDelay: "230ms" }}
                  >
                    <h2 className="mb-3 font-extrabold">Quick actions</h2>
                    <div className="flex flex-wrap gap-2">
                      {can(actor.role, "tx") && (
                        <button
                          type="button"
                          onClick={() => setRoute("transactions")}
                          className="rounded-xl bg-[var(--primary)] px-3 py-2 text-xs font-bold text-[var(--on-primary)] transition hover:-translate-y-0.5 hover:bg-[var(--primary-2)]"
                        >
                          Review Transactions
                        </button>
                      )}
                      {can(actor.role, "users") && (
                        <button
                          type="button"
                          onClick={() => setRoute("users")}
                          className="rounded-xl border border-[var(--border)] bg-[var(--light)] px-3 py-2 text-xs font-bold transition hover:border-[var(--primary)]"
                        >
                          Manage Users
                        </button>
                      )}
                      {can(actor.role, "promo") && (
                        <button
                          type="button"
                          onClick={() => setRoute("promos")}
                          className="rounded-xl border border-[var(--border)] bg-[var(--light)] px-3 py-2 text-xs font-bold transition hover:border-[var(--primary)]"
                        >
                          Promo Codes
                        </button>
                      )}
                      {can(actor.role, "announce") && (
                        <button
                          type="button"
                          onClick={() => setRoute("announcements")}
                          className="rounded-xl border border-[var(--border)] bg-[var(--light)] px-3 py-2 text-xs font-bold transition hover:border-[var(--primary)]"
                        >
                          Announcements
                        </button>
                      )}
                      {can(actor.role, "settings") && (
                        <button
                          type="button"
                          onClick={() => {
                            setSettingsInitialTab("community");
                            setRoute("settings");
                          }}
                          className="rounded-xl border border-emerald-500/40 bg-[var(--ok-bg)] px-3 py-2 text-xs font-bold text-[var(--ok-t)] transition hover:-translate-y-0.5"
                        >
                          WhatsApp Community
                        </button>
                      )}
                    </div>
                  </section>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <section
                  className="animate-dash-in dash-stat-card rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-xs"
                  style={{ animationDelay: "280ms" }}
                >
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="font-extrabold">Recent activity</h2>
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
                  {auditLogs.length === 0 ? (
                    <p className="py-4 text-xs text-[var(--gray)]">No activity recorded yet.</p>
                  ) : (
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
                  )}
                </section>

                <section
                  className="animate-dash-in dash-stat-card rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-xs"
                  style={{ animationDelay: "330ms" }}
                >
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="font-extrabold">Platform settings</h2>
                    {can(actor.role, "settings") && (
                      <button
                        type="button"
                        onClick={() => setRoute("settings")}
                        className="text-xs font-bold text-[var(--primary)]"
                      >
                        Configure →
                      </button>
                    )}
                  </div>
                  {settings && (
                    <dl className="grid grid-cols-2 gap-3 text-xs">
                      <div className="rounded-xl bg-[var(--light)] p-3">
                        <dt className="text-[var(--gray)]">Min / Max Deposit</dt>
                        <dd className="mt-1 font-extrabold">
                          PKR {settings.minDepositPkr.toLocaleString()} – {settings.maxDepositPkr.toLocaleString()}
                        </dd>
                      </div>
                      <div className="rounded-xl bg-[var(--light)] p-3">
                        <dt className="text-[var(--gray)]">Min Withdraw / Fee</dt>
                        <dd className="mt-1 font-extrabold">
                          PKR {settings.minWithdrawPkr.toLocaleString()} · {settings.depositFeePct}% dep fee
                        </dd>
                      </div>
                      <div className="rounded-xl bg-[var(--light)] p-3">
                        <dt className="text-[var(--gray)]">Registration</dt>
                        <dd className="mt-1 font-extrabold">
                          {settings.allowRegistration ? "Open" : "Paused"}
                        </dd>
                      </div>
                      <div className="rounded-xl bg-[var(--light)] p-3">
                        <dt className="text-[var(--gray)]">Maintenance</dt>
                        <dd className="mt-1 font-extrabold">
                          {settings.maintenanceMode ? "Enabled" : "Live"}
                        </dd>
                      </div>
                      <div className="col-span-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--light)] p-3">
                        <div className="min-w-0">
                          <dt className="text-[var(--gray)]">WhatsApp Community</dt>
                          <dd className="mt-1 truncate font-extrabold">
                            {settings.whatsappCommunityEnabled && settings.whatsappCommunityUrl
                              ? settings.whatsappCommunityUrl
                              : "Not linked yet"}
                          </dd>
                        </div>
                        {can(actor.role, "settings") && (
                          <button
                            type="button"
                            onClick={() => {
                              setSettingsInitialTab("community");
                              setRoute("settings");
                            }}
                            className="shrink-0 rounded-lg bg-[var(--primary)] px-2.5 py-1 text-[11px] font-bold text-[var(--on-primary)]"
                          >
                            {settings.whatsappCommunityUrl ? "Edit Link" : "Set Link"}
                          </button>
                        )}
                      </div>
                    </dl>
                  )}
                </section>
              </div>
            </div>
          )}

          {route === "analytics" && (
            <div className="animate-dash-in flex flex-col gap-5">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-extrabold tracking-tight">Analytics</h1>
                  <p className="text-sm text-[var(--gray)]">
                    Cashflow breakdown, deposit banks, request outcomes, and top members.
                  </p>
                </div>
                <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--card)] p-1">
                  {([7, 30, 90] as const).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setAnaDays(d)}
                      className={`rounded-lg px-3 py-1 text-xs font-extrabold transition ${
                        anaDays === d
                          ? "bg-[var(--primary)] text-[var(--on-primary)] shadow-xs"
                          : "text-[var(--gray)] hover:text-[var(--text)]"
                      }`}
                    >
                      {d}d
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <GroupedBarChart
                  title="Deposits vs withdrawals"
                  subtitle={`Last ${anaDays} days across buckets`}
                  labels={bucketLabels}
                  series={[
                    { name: "Deposits (PKR)", color: "#4361ee", values: bucketDepVals },
                    { name: "Withdrawals (PKR)", color: "#f72585", values: bucketWdVals },
                  ]}
                />

                {bankSlices.length ? (
                  <DonutChart
                    title="Deposits by bank"
                    subtitle="Volume share across banking & wallet channels"
                    slices={bankSlices}
                  />
                ) : (
                  <section className="flex flex-col justify-center rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 text-center">
                    <h2 className="text-base font-extrabold">Deposits by bank</h2>
                    <p className="mt-1 text-xs text-[var(--gray)]">No deposits recorded yet.</p>
                  </section>
                )}

                <section className="animate-dash-in dash-stat-card flex flex-col gap-5 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-xs">
                  <div>
                    <h2 className="text-base font-extrabold">Request outcomes</h2>
                    <p className="text-xs text-[var(--gray)]">Deposits, withdrawals &amp; support</p>
                  </div>
                  <OutcomeStack
                    label="Deposit requests"
                    segments={[
                      { label: "Approved", value: deposits.filter((d) => d.status === "approved").length, color: "#12a97d" },
                      { label: "Pending", value: pendDeps, color: "#e8a317" },
                      { label: "Rejected", value: deposits.filter((d) => d.status === "rejected").length, color: "#e5384f" },
                    ]}
                  />
                  <OutcomeStack
                    label="Withdrawal requests"
                    segments={[
                      { label: "Approved", value: withdrawals.filter((w) => w.status === "approved").length, color: "#12a97d" },
                      { label: "Pending", value: pendWds, color: "#e8a317" },
                      { label: "Rejected", value: withdrawals.filter((w) => w.status === "rejected").length, color: "#e5384f" },
                    ]}
                  />
                  <OutcomeStack
                    label="Support tickets"
                    segments={[
                      { label: "Resolved", value: resolvedTicketCount, color: "#12a97d" },
                      { label: "Waiting", value: pendingTicketCount, color: "#e8a317" },
                      { label: "Open", value: openTicketCount, color: "#4361ee" },
                    ]}
                  />
                </section>

                <DonutChart
                  title="Accounts by status"
                  subtitle="Active, unverified, and suspended members"
                  slices={[
                    { label: "Active", value: activeUsersCount, color: "#12a97d" },
                    { label: "Unverified", value: unverifiedCount, color: "#e8a317" },
                    { label: "Suspended", value: suspendedCount, color: "#e5384f" },
                  ]}
                />
              </div>

              <section
                className="animate-dash-in rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-xs"
                style={{ animationDelay: "180ms" }}
              >
                <h2 className="mb-3 text-base font-extrabold">Top depositors</h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--border)] text-[var(--gray)]">
                      <tr>
                        <th className="py-2 pr-4">Member</th>
                        <th className="py-2 pr-4 text-right">Approved Deposits</th>
                        <th className="py-2 pr-4 text-right">Withdrawn</th>
                        <th className="py-2 text-right">Available Balance</th>
                      </tr>
                    </thead>
                    <tbody>
                      {topDepositors.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="py-5 text-center text-[var(--gray)]">
                            No member accounts yet.
                          </td>
                        </tr>
                      ) : (
                        topDepositors.map(({ user, w }) => (
                          <tr key={user.id} className="border-t border-[var(--border)] transition-colors hover:bg-[var(--light)]/40">
                            <td className="py-2.5 pr-4 font-bold">
                              {user.name} <span className="font-normal text-[var(--gray)]">@{user.username}</span>
                            </td>
                            <td className="py-2.5 pr-4 text-right font-semibold tabular-nums">
                              {formatPkr(w?.totalDepositedPaisa ?? 0)}
                            </td>
                            <td className="py-2.5 pr-4 text-right tabular-nums">
                              {formatPkr(w?.totalWithdrawnPaisa ?? 0)}
                            </td>
                            <td className="py-2.5 text-right font-extrabold text-[var(--primary)] tabular-nums">
                              {formatPkr(w?.balancePaisa ?? 0)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {route === "transactions" && (
            <TransactionsSection
              deposits={deposits}
              withdrawals={withdrawals}
              ledger={ledger}
              settings={settings}
              onRefresh={loadAll}
            />
          )}
          {route === "users" && (
            <UsersSection users={users} wallets={wallets} role={actor.role} onRefresh={loadAll} />
          )}
          {route === "promos" && (
            <PromosSection
              promos={promos}
              redemptions={promoRedemptions}
              users={users}
              onRefresh={loadAll}
            />
          )}
          {route === "giveaways" && <GiveawaysSection giveaways={giveaways} onRefresh={loadAll} />}
          {route === "announcements" && (
            <AnnouncementsSection announcements={announcements} onRefresh={loadAll} />
          )}
          {route === "support" && <SupportSection tickets={tickets} onRefresh={loadAll} />}
          {route === "parrot-lab" && (
            <ParrotLabView
              concepts={parrotTiers}
              canEdit={can(actor.role, "parrot.edit")}
              positions={parrotPositions}
              parrotEngine={
                settings
                  ? {
                      mode: settings.parrotLabMode,
                      principalReturn: settings.parrotPrincipalReturn,
                      settlementMode: settings.parrotSettlementMode,
                      requireRealDeposit: settings.requireRealDepositForParrot,
                      networkTrigger: settings.networkTrigger,
                      networkRequireActiveSponsor: settings.networkRequireActiveSponsor,
                    }
                  : undefined
              }
              totalApprovedDepositsPaisa={counts.totalDepositedPaisa ?? 0}
              onSaved={loadAll}
            />
          )}
          {route === "team-network" && (
            <TeamNetworkView
              levels={networkLevels}
              networkRewards={networkRewards}
              networkTrigger={settings?.networkTrigger}
              networkRequireActiveSponsor={settings?.networkRequireActiveSponsor}
              canEdit={can(actor.role, "network.edit")}
              onSaved={loadAll}
            />
          )}
          {route === "team-rewards" && (
            <TeamRewardsView
              adminTiers={teamRewardTiers}
              adminBasis={teamRewardBasis}
              adminClaims={teamRewardClaims}
              canEdit={can(actor.role, "network.edit")}
              onSaved={loadAll}
            />
          )}
          {route === "audit" && <AuditSection logs={auditLogs} />}
          {route === "settings" && settings && (
            <SettingsSection
              settings={settings}
              team={team}
              actorRole={actor.role}
              initialTab={settingsInitialTab}
              onRefresh={loadAll}
            />
          )}
        </main>
      </div>

      {paletteOpen && (
        <div
          className="animate-fade-in fixed inset-0 z-50 flex items-start justify-center bg-black/50 px-4 pt-24 backdrop-blur-xs"
          onClick={() => setPaletteOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            className="animate-dash-in w-full max-w-lg overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)] shadow-2xl"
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
