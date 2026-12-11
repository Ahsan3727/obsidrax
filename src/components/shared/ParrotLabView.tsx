"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Calculator,
  CheckCircle2,
  Clock,
  Coins,
  Flame,
  Layers,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";
import { useToast } from "@/components/Providers";
import { Badge } from "@/components/ui/Badge";
import { launchConfetti } from "@/components/ui/confetti";
import { CycleProgressRing, ParrotHabitatArt } from "@/components/shared/ParrotArtwork";
import {
  PARROT_CONCEPTS,
  computeParrotAccrualState,
  formatPkr,
  formatTierRange,
  type ParrotConcept,
} from "@/lib/reference";
import type { ParrotPositionDTO, WalletDTO } from "@/lib/store";

export interface ParrotEngineInfo {
  mode: "disabled" | "reward_points" | "wallet_pkr";
  principalReturn: boolean;
  settlementMode: "auto_accrual" | "manual_claim";
  requireRealDeposit: boolean;
  networkTrigger: "none" | "deposit" | "parrot_activation";
  networkRequireActiveSponsor: boolean;
}

function formatCountdown(targetIso: string | null, nowMs: number): string {
  if (!targetIso) return "Cycle matured";
  const diff = new Date(targetIso).getTime() - nowMs;
  if (diff <= 0) return "Ready now";
  const hours = Math.floor(diff / 3_600_000);
  const mins = Math.floor((diff % 3_600_000) / 60_000);
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    return `${days}d ${hours % 24}h`;
  }
  return hours > 0 ? `${hours}h ${mins}m` : `${Math.max(1, mins)}m`;
}

export function ParrotLabView({
  concepts = PARROT_CONCEPTS,
  canEdit = false,
  wallet,
  positions,
  parrotEngine,
  totalApprovedDepositsPaisa,
  onSaved,
}: {
  concepts?: ParrotConcept[];
  canEdit?: boolean;
  wallet?: WalletDTO;
  positions?: ParrotPositionDTO[];
  parrotEngine?: ParrotEngineInfo;
  totalApprovedDepositsPaisa?: number;
  onSaved?: () => void;
}) {
  const { pushToast } = useToast();
  const visibleConcepts = useMemo(
    () => (canEdit ? concepts : concepts.filter((c) => c.enabled !== false)),
    [canEdit, concepts]
  );

  const [selectedId, setSelectedId] = useState<number>(visibleConcepts[0]?.id ?? 1);
  const [amount, setAmount] = useState<number>(visibleConcepts[0]?.minPkr ?? 1000);

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<ParrotConcept[]>(concepts);
  const [saving, setSaving] = useState(false);
  const [activating, setActivating] = useState(false);
  const [collectingId, setCollectingId] = useState<string>("");
  const [nowTick, setNowTick] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!positions || !positions.some((p) => p.status === "active")) return;
    const t = setInterval(() => setNowTick(Date.now()), 30_000);
    return () => clearInterval(t);
  }, [positions]);

  useEffect(() => {
    setDraft(concepts.map((c) => ({ ...c, enabled: c.enabled !== false })));
  }, [concepts]);

  useEffect(() => {
    if (!visibleConcepts.some((c) => c.id === selectedId) && visibleConcepts[0]) {
      setSelectedId(visibleConcepts[0].id);
      setAmount(visibleConcepts[0].minPkr);
    }
  }, [selectedId, visibleConcepts]);

  const selected = useMemo(
    () => visibleConcepts.find((c) => c.id === selectedId) ?? visibleConcepts[0] ?? PARROT_CONCEPTS[0]!,
    [visibleConcepts, selectedId]
  );

  const activeForKpi = useMemo(
    () => visibleConcepts.filter((c) => c.enabled !== false),
    [visibleConcepts]
  );
  const minRate = activeForKpi.length ? Math.min(...activeForKpi.map((c) => c.dailySamplePct)) : 0;
  const maxRate = activeForKpi.length ? Math.max(...activeForKpi.map((c) => c.dailySamplePct)) : 0;
  const minDays = activeForKpi.length ? Math.min(...activeForKpi.map((c) => c.days)) : 0;
  const maxDays = activeForKpi.length ? Math.max(...activeForKpi.map((c) => c.days)) : 0;
  const minStart = activeForKpi.length ? Math.min(...activeForKpi.map((c) => c.minPkr)) : 0;

  const dailyEstimate = Math.round((amount * selected.dailySamplePct) / 100);
  const cycleTotal = dailyEstimate * selected.days;

  function addTier() {
    if (draft.length >= 12) return;
    const sorted = [...draft].sort((a, b) => a.maxPkr - b.maxPkr);
    const last = sorted[sorted.length - 1];
    const nextMin = last ? last.maxPkr + 1 : 500;
    const nextMax = nextMin + 50000;
    setDraft((prev) => [
      ...prev,
      {
        id: prev.length + 1,
        name: `Parrot ${String(prev.length + 1).padStart(2, "0")}`,
        minPkr: nextMin,
        maxPkr: nextMax,
        recommendedContiguousRange: formatTierRange(nextMin, nextMax),
        dailySamplePct: 9,
        days: 30,
        colour: "#4361ee",
        parrotEmoji: "🦜",
        eggEmoji: "🥚",
        tierLabel: "Custom tier",
        enabled: true,
      },
    ]);
  }

  function snapContiguous() {
    const sorted = [...draft].sort((a, b) => a.minPkr - b.minPkr);
    for (let i = 1; i < sorted.length; i++) {
      const prev = sorted[i - 1]!;
      const cur = sorted[i]!;
      const span = Math.max(100, cur.maxPkr - cur.minPkr);
      cur.minPkr = prev.maxPkr + 1;
      if (cur.maxPkr <= cur.minPkr) cur.maxPkr = cur.minPkr + span;
    }
    setDraft(sorted);
    pushToast("Adjusted tier ranges to be contiguous with zero gaps.");
  }

  async function saveTiers(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/catalog", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ parrotTiers: draft }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast(json.error || "Could not save Parrot tiers.", "err");
        return;
      }
      pushToast("Parrot tiers, prices, daily rates & cycle durations updated.");
      setEditing(false);
      onSaved?.();
    } finally {
      setSaving(false);
    }
  }

  async function resetDefaults() {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/catalog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset" }),
      });
      if (res.ok) {
        pushToast("Restored default Parrot tiers & network levels.");
        setEditing(false);
        onSaved?.();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleActivateTier(e: React.FormEvent) {
    e.preventDefault();
    if (!wallet || !selected) return;
    setActivating(true);
    try {
      const res = await fetch("/api/member/parrot/activate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tierId: selected.id, amountPkr: Number(amount) }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast(json.error || "Could not activate Parrot tier.", "err");
        return;
      }
      pushToast(`${selected.name} activated for ${formatPkr(json.position.amountPaisa)}!`);
      launchConfetti();
      onSaved?.();
    } finally {
      setActivating(false);
    }
  }

  async function handleCollect(positionId?: string) {
    setCollectingId(positionId || "all");
    try {
      const res = await fetch("/api/member/parrot/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(positionId ? { positionId } : { collectAll: true }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast(json.error || "Could not collect yields yet.", "err");
        return;
      }
      const amt = json.collectedPaisa ?? json.totalCollectedPaisa ?? 0;
      pushToast(`Collected ${formatPkr(amt)} directly into your wallet balance!`);
      launchConfetti();
      onSaved?.();
    } finally {
      setCollectingId("");
    }
  }

  async function handleAdminCancelPosition(positionId: string) {
    const reason = window.prompt("Enter cancellation reason for audit log:");
    if (!reason || reason.trim().length < 3) return;
    setCollectingId(positionId);
    try {
      const res = await fetch("/api/admin/parrot-positions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel_position", positionId, reason: reason.trim() }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast(json.error || "Could not cancel position.", "err");
        return;
      }
      pushToast("Parrot position cancelled.");
      onSaved?.();
    } finally {
      setCollectingId("");
    }
  }

  const isMemberView = Boolean(wallet);
  const remainingDepositCapPaisa = wallet
    ? Math.max(0, wallet.totalDepositedPaisa - (wallet.totalParrotStakedRealPaisa ?? 0))
    : 0;
  const enrichedPositions = useMemo(
    () =>
      (positions ?? []).map((p) => ({
        pos: p,
        accrual: computeParrotAccrualState(p, nowTick),
      })),
    [positions, nowTick]
  );
  const totalClaimablePaisa = enrichedPositions.reduce(
    (acc, x) => (x.pos.status === "active" ? acc + x.accrual.claimablePaisa : acc),
    0
  );
  const activePositionsCount = enrichedPositions.filter((x) => x.pos.status === "active").length;
  const clampedAmount = Math.min(selected.maxPkr, Math.max(selected.minPkr, amount || selected.minPkr));
  const amountPresetPcts = [
    { label: "Min", val: selected.minPkr },
    { label: "25%", val: Math.round(selected.minPkr + (selected.maxPkr - selected.minPkr) * 0.25) },
    { label: "50%", val: Math.round(selected.minPkr + (selected.maxPkr - selected.minPkr) * 0.5) },
    { label: "Max", val: selected.maxPkr },
  ];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Parrot Lab</h1>
          <p className="text-sm text-[var(--gray)]">
            Explore Parrot &amp; egg tiers, daily rate schedules, and cycle projections.
          </p>
        </div>

        {canEdit && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[var(--primary)] px-3.5 text-xs font-bold text-[var(--on-primary)]"
            >
              {editing ? <X className="h-3.5 w-3.5" /> : <Pencil className="h-3.5 w-3.5" />}
              {editing ? "Close Editor" : "Edit Tiers & Prices"}
            </button>
            {editing && (
              <button
                type="button"
                disabled={saving}
                onClick={resetDefaults}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-xs font-bold"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset Defaults
              </button>
            )}
          </div>
        )}
      </div>

      {canEdit && editing && (
        <form
          onSubmit={saveTiers}
          className="flex flex-col gap-4 rounded-2xl border border-[var(--primary)]/40 bg-[var(--card)] p-5 shadow-md"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
            <div>
              <h2 className="text-base font-extrabold">Owner Editor · Parrot Tiers &amp; Pricing</h2>
              <p className="text-xs text-[var(--gray)]">
                Configure tier names, PKR min/max brackets, daily %, cycle days, colours &amp; visibility.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={snapContiguous}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--light)] px-3 text-xs font-bold"
              >
                <Sparkles className="h-3.5 w-3.5" /> Snap Ranges
              </button>
              <button
                type="button"
                disabled={draft.length >= 12}
                onClick={addTier}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--light)] px-3 text-xs font-bold disabled:opacity-45"
              >
                <Plus className="h-3.5 w-3.5" /> Add Tier
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-3">
            {draft.map((t, idx) => (
              <div
                key={idx}
                className="grid grid-cols-2 gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--light)] p-3.5 sm:grid-cols-4 lg:grid-cols-8 lg:items-end"
              >
                <div className="col-span-2 sm:col-span-2 lg:col-span-2">
                  <label className="mb-1 block text-[11px] font-bold">Tier Name</label>
                  <input
                    required
                    value={t.name}
                    onChange={(e) => {
                      const next = [...draft];
                      next[idx] = { ...t, name: e.target.value };
                      setDraft(next);
                    }}
                    className="h-9 w-full rounded-lg border border-[var(--border)] bg-[var(--card)] px-2.5 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold">Min PKR</label>
                  <input
                    required
                    type="number"
                    min={100}
                    value={t.minPkr}
                    onChange={(e) => {
                      const next = [...draft];
                      next[idx] = { ...t, minPkr: Number(e.target.value) || 0 };
                      setDraft(next);
                    }}
                    className="h-9 w-full rounded-lg border border-[var(--border)] bg-[var(--card)] px-2.5 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold">Max PKR</label>
                  <input
                    required
                    type="number"
                    min={101}
                    value={t.maxPkr}
                    onChange={(e) => {
                      const next = [...draft];
                      next[idx] = { ...t, maxPkr: Number(e.target.value) || 0 };
                      setDraft(next);
                    }}
                    className="h-9 w-full rounded-lg border border-[var(--border)] bg-[var(--card)] px-2.5 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold">Daily Rate %</label>
                  <input
                    required
                    type="number"
                    step="0.1"
                    min={0.1}
                    max={50}
                    value={t.dailySamplePct}
                    onChange={(e) => {
                      const next = [...draft];
                      next[idx] = { ...t, dailySamplePct: Number(e.target.value) || 0 };
                      setDraft(next);
                    }}
                    className="h-9 w-full rounded-lg border border-[var(--border)] bg-[var(--card)] px-2.5 text-xs font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold">Cycle (Days)</label>
                  <input
                    required
                    type="number"
                    min={1}
                    max={3650}
                    value={t.days}
                    onChange={(e) => {
                      const next = [...draft];
                      next[idx] = { ...t, days: Number(e.target.value) || 1 };
                      setDraft(next);
                    }}
                    className="h-9 w-full rounded-lg border border-[var(--border)] bg-[var(--card)] px-2.5 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold">Color / Icons</label>
                  <div className="flex gap-1">
                    <input
                      type="color"
                      value={t.colour}
                      onChange={(e) => {
                        const next = [...draft];
                        next[idx] = { ...t, colour: e.target.value };
                        setDraft(next);
                      }}
                      className="h-9 w-9 cursor-pointer rounded-lg border border-[var(--border)] bg-[var(--card)] p-0.5"
                    />
                    <input
                      value={t.parrotEmoji}
                      onChange={(e) => {
                        const next = [...draft];
                        next[idx] = { ...t, parrotEmoji: e.target.value };
                        setDraft(next);
                      }}
                      aria-label="Parrot emoji"
                      className="h-9 w-10 rounded-lg border border-[var(--border)] bg-[var(--card)] text-center text-sm"
                    />
                    <input
                      value={t.eggEmoji}
                      onChange={(e) => {
                        const next = [...draft];
                        next[idx] = { ...t, eggEmoji: e.target.value };
                        setDraft(next);
                      }}
                      aria-label="Egg emoji"
                      className="h-9 w-10 rounded-lg border border-[var(--border)] bg-[var(--card)] text-center text-sm"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1 lg:justify-end">
                  <label className="flex items-center gap-1.5 text-xs font-bold">
                    <input
                      type="checkbox"
                      checked={t.enabled !== false}
                      onChange={(e) => {
                        const next = [...draft];
                        next[idx] = { ...t, enabled: e.target.checked };
                        setDraft(next);
                      }}
                    />
                    Active
                  </label>
                  {draft.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setDraft((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label={`Delete ${t.name}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--card)] text-[var(--bad-t)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-xs text-[var(--gray)]">
              Changes apply immediately to Admin &amp; Member portals without code redeploy.
            </span>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[var(--primary)] px-5 text-xs font-bold text-[var(--on-primary)] disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving ? "Saving Tiers..." : "Save Parrot Tiers"}
            </button>
          </div>
        </form>
      )}

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          {
            label: "Parrot tiers",
            val: String(activeForKpi.length),
            sub: "Active hatchery brackets",
            icon: Layers,
            tone: "text-[var(--primary)] bg-[var(--tint)]",
          },
          {
            label: "Daily tier rates",
            val: minRate === maxRate ? `${minRate}%` : `${minRate}% – ${maxRate}%`,
            sub: "24h egg yield rate",
            icon: TrendingUp,
            tone: "text-[var(--ok-t)] bg-[var(--ok-bg)]",
          },
          {
            label: "Cycle duration",
            val: minDays === maxDays ? `${minDays} days` : `${minDays}–${maxDays} days`,
            sub: "Incubation length",
            icon: Clock,
            tone: "text-amber-500 bg-amber-500/15",
          },
          {
            label: "Starting tier",
            val: `PKR ${minStart.toLocaleString("en-PK")}`,
            sub: isMemberView && activePositionsCount > 0 ? `${activePositionsCount} live right now` : "Minimum entry stake",
            icon: Flame,
            tone: "text-pink-500 bg-pink-500/15",
          },
        ].map((card, idx) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="animate-dash-in dash-stat-card flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-xs"
              style={{ animationDelay: `${idx * 55}ms` }}
            >
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${card.tone}`}>
                <Icon className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <div className="truncate text-lg font-extrabold tabular-nums sm:text-xl">{card.val}</div>
                <div className="text-xs font-bold text-[var(--text)]">{card.label}</div>
                <div className="truncate text-[11px] text-[var(--gray)]">{card.sub}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Ready-to-Collect Top Banner (only when active yields are claimable) */}
      {isMemberView && totalClaimablePaisa > 0 && (
        <div
          className="animate-dash-in relative overflow-hidden rounded-2xl border border-emerald-400/40 bg-gradient-to-r from-[#072a20] via-[#0c4a38] to-[#0a2538] p-4 text-white shadow-lg"
          style={{ animationDelay: "100ms" }}
        >
          <div
            aria-hidden="true"
            className="animate-bar-shimmer pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-300 via-[#25D366] to-cyan-300"
          />
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="relative flex h-3 w-3 shrink-0" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-3 w-3 rounded-full bg-emerald-400" />
              </span>
              <div>
                <div className="text-sm font-extrabold">
                  {formatPkr(totalClaimablePaisa)} in Parrot Yields Ready to Collect
                </div>
                <div className="text-xs text-emerald-100/80">
                  Convert all accrued yields directly into your withdrawable wallet balance in one tap.
                </div>
              </div>
            </div>
            <button
              type="button"
              disabled={collectingId === "all"}
              onClick={() => handleCollect()}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-400 px-4 text-xs font-extrabold text-slate-950 shadow-[0_8px_24px_rgba(52,211,153,0.45)] transition hover:-translate-y-0.5 hover:bg-emerald-300 disabled:opacity-60"
            >
              <CheckCircle2 className="h-4 w-4" />
              {collectingId === "all" ? "Collecting..." : `Collect All (+${formatPkr(totalClaimablePaisa)})`}
            </button>
          </div>
        </div>
      )}

      {/* Split-Screen Designer Studio: Tier Collectible Gallery (Left) + Sticky Incubator Console (Right) */}
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[1.28fr_0.92fr]">
        {/* Left Stage: Collectible Realistic Habitat Tier Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {visibleConcepts.map((p, idx) => {
            const isPicked = selected.id === p.id;
            const totalCyclePct = (p.dailySamplePct * p.days).toFixed(0);
            const activeForTier = enrichedPositions.filter(
              (x) => x.pos.status === "active" && x.pos.tierId === p.id
            ).length;

            return (
              <article
                key={p.id}
                onClick={() => {
                  setSelectedId(p.id);
                  setAmount(p.minPkr);
                }}
                style={{
                  animationDelay: `${130 + idx * 55}ms`,
                  borderColor: isPicked ? p.colour : undefined,
                  boxShadow: isPicked ? `0 18px 36px -18px ${p.colour}88` : undefined,
                }}
                className={`animate-dash-in dash-stat-card group flex cursor-pointer flex-col overflow-hidden rounded-3xl border bg-[var(--card)] transition ${
                  isPicked ? "border-2" : "border-[var(--border)]"
                } ${p.enabled === false ? "opacity-55" : ""}`}
              >
                {/* Obsidian Glass Showcase Stage */}
                <div
                  className="relative flex flex-col items-center justify-between overflow-hidden bg-gradient-to-b from-[#081224] via-[#0e1a33] to-[#08101f] px-4 pt-3.5 pb-2 text-white"
                  style={{
                    borderBottom: `2px solid ${p.colour}66`,
                  }}
                >
                  <div className="relative z-10 flex w-full items-center justify-between gap-2">
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-widest text-slate-200 backdrop-blur-xs"
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: p.colour }}
                      />
                      Tier {String(idx + 1).padStart(2, "0")}
                    </span>

                    <div className="flex items-center gap-1.5">
                      {activeForTier > 0 && (
                        <span className="rounded-full bg-emerald-400/20 px-2 py-0.5 text-[10px] font-extrabold text-emerald-300">
                          {activeForTier} Owned
                        </span>
                      )}
                      <span
                        className="rounded-full px-2.5 py-0.5 text-[10px] font-extrabold"
                        style={
                          isPicked
                            ? { backgroundColor: p.colour, color: "#ffffff" }
                            : { backgroundColor: "rgba(255,255,255,0.12)", color: "#e2e8f0" }
                        }
                      >
                        {p.enabled === false ? "Hidden" : isPicked ? "Selected" : `${p.days}d`}
                      </span>
                    </div>
                  </div>

                  {/* Layered 3D-Shaded Parrot + Nesting Egg Artwork */}
                  <div className="relative flex w-full items-center justify-center py-1 transition-transform duration-300 group-hover:scale-[1.03]">
                    <ParrotHabitatArt
                      colour={p.colour}
                      selected={isPicked}
                      active={activeForTier > 0}
                      className="h-36 w-52"
                    />
                  </div>
                </div>

                {/* Card Details Body */}
                <div className="flex flex-1 flex-col gap-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-base font-extrabold tracking-tight" style={{ color: p.colour }}>
                        {p.name}
                      </h2>
                      <div className="text-[11px] font-semibold text-[var(--gray)]">
                        {p.tierLabel || "Official Hatchery Tier"} · {p.days}-day incubation
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-xl font-extrabold leading-none tabular-nums" style={{ color: p.colour }}>
                        {p.dailySamplePct}%
                      </div>
                      <div className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--gray)]">
                        Per Day
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-xl bg-[var(--light)] px-3 py-2">
                      <div className="text-[10px] font-bold uppercase text-[var(--gray)]">Bracket</div>
                      <div className="mt-0.5 font-extrabold text-[var(--text)] tabular-nums">
                        {formatTierRange(p.minPkr, p.maxPkr)}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[var(--light)] px-3 py-2">
                      <div className="text-[10px] font-bold uppercase text-[var(--gray)]">Cycle Total</div>
                      <div className="mt-0.5 font-extrabold text-[var(--ok-t)] tabular-nums">
                        +{totalCyclePct}% ROI
                      </div>
                    </div>
                  </div>

                  {/* Yield Power Bar */}
                  <div className="mt-auto">
                    <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-[var(--gray)]">
                      <span>Egg Yield Strength</span>
                      <span className="tabular-nums" style={{ color: p.colour }}>
                        {p.dailySamplePct}% / 24h
                      </span>
                    </div>
                    <div className="relative h-2 overflow-hidden rounded-full bg-[var(--light)]">
                      <div
                        className="animate-bar-reveal relative h-full rounded-full"
                        style={{
                          width: `${Math.min(100, (p.dailySamplePct / Math.max(10, maxRate)) * 100)}%`,
                          backgroundColor: p.colour,
                          animationDelay: `${idx * 65}ms`,
                        }}
                      >
                        <div className="animate-bar-shimmer absolute inset-0" />
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Right Sticky Dock: Live Incubation Preview + Stake Calculator + Activate */}
        <aside
          className="animate-dash-in overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--card)] shadow-xl xl:sticky xl:top-24"
          style={{ animationDelay: "200ms" }}
        >
          {/* Dark Incubator Spotlight Header */}
          <div
            className="relative overflow-hidden bg-gradient-to-br from-[#071426] via-[#102344] to-[#1a1339] p-5 text-white"
            style={{ borderBottom: `2px solid ${selected.colour}` }}
          >
            <div
              aria-hidden="true"
              className="animate-orb pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full blur-2xl"
              style={{ backgroundColor: `${selected.colour}45` }}
            />
            <div className="relative z-10 flex items-center justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-cyan-200">
                  <Sparkles className="h-3 w-3 text-amber-300" />
                  Live Hatchery Dock
                </span>
                <h2 className="mt-2 text-xl font-extrabold tracking-tight">{selected.name}</h2>
                <p className="text-xs text-slate-300">
                  {selected.dailySamplePct}% daily egg rate · {selected.days} days cycle
                </p>
              </div>
              <CycleProgressRing
                percent={Math.min(100, (selected.dailySamplePct / Math.max(10, maxRate)) * 100)}
                colour={selected.colour}
                size={68}
                strokeWidth={6}
                label={`${(selected.dailySamplePct * selected.days).toFixed(0)}%`}
              />
            </div>

            <div className="relative z-10 mt-2 flex items-center justify-center rounded-2xl border border-white/10 bg-black/25 py-2 backdrop-blur-xs">
              <ParrotHabitatArt colour={selected.colour} selected active className="h-36 w-56" />
            </div>
          </div>

          {/* Allocation & Projection Form */}
          <form onSubmit={handleActivateTier} className="flex flex-col gap-4 p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-extrabold">
                <Calculator className="h-4 w-4 text-[var(--primary)]" />
                {isMemberView ? "Configure Stake & Activate" : "Yield Projection Calculator"}
              </h3>
              {isMemberView && wallet && (
                <div className="rounded-xl border border-[var(--border)] bg-[var(--light)] px-3 py-1 text-right text-[11px]">
                  <span className="text-[var(--gray)]">Wallet: </span>
                  <b className="text-[var(--primary)] tabular-nums">{formatPkr(wallet.balancePaisa)}</b>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="parrot-stake-input" className="font-bold">
                  Stake Amount (PKR)
                </label>
                <span className="font-bold text-[var(--gray)] tabular-nums">
                  {formatTierRange(selected.minPkr, selected.maxPkr)}
                </span>
              </div>
              <input
                id="parrot-stake-input"
                type="number"
                min={selected.minPkr}
                max={selected.maxPkr}
                value={amount}
                onChange={(e) => setAmount(Math.max(0, Number(e.target.value) || 0))}
                className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--light)] px-3.5 text-base font-extrabold tabular-nums outline-none focus:border-[var(--primary)]"
              />
              <input
                type="range"
                aria-label="Tier stake amount slider"
                min={selected.minPkr}
                max={selected.maxPkr}
                step={Math.max(50, Math.round((selected.maxPkr - selected.minPkr) / 50))}
                value={clampedAmount}
                onChange={(e) => setAmount(Number(e.target.value))}
                className="h-2 w-full cursor-pointer accent-[var(--primary)]"
              />
              <div className="grid grid-cols-4 gap-1.5">
                {amountPresetPcts.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setAmount(preset.val)}
                    className={`h-8 rounded-xl text-[11px] font-extrabold transition ${
                      amount === preset.val
                        ? "bg-[var(--primary)] text-[var(--on-primary)]"
                        : "border border-[var(--border)] bg-[var(--light)] text-[var(--gray)] hover:text-[var(--text)]"
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Live Yield Projection Breakdown */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--light)] p-3.5">
                <div className="text-[11px] font-semibold text-[var(--gray)]">
                  Every 24h ({selected.dailySamplePct}%)
                </div>
                <div className="mt-1 text-lg font-extrabold tabular-nums" style={{ color: selected.colour }}>
                  +PKR {dailyEstimate.toLocaleString("en-PK")}
                </div>
              </div>
              <div className="rounded-2xl border border-[var(--primary)]/25 bg-[var(--tint)]/45 p-3.5">
                <div className="text-[11px] font-semibold text-[var(--gray)]">
                  {selected.days}-Day Total Return
                </div>
                <div className="mt-1 text-lg font-extrabold text-[var(--primary)] tabular-nums">
                  +PKR {cycleTotal.toLocaleString("en-PK")}
                </div>
              </div>
            </div>

            {isMemberView && parrotEngine && parrotEngine.mode !== "disabled" && (
              <div className="flex flex-col gap-3 border-t border-[var(--border)] pt-3">
                <div className="space-y-1 text-xs text-[var(--gray)]">
                  <div className="flex items-center justify-between gap-2">
                    <span>Principal policy</span>
                    <b className="text-[var(--text)]">
                      {parrotEngine.principalReturn ? "Returns at Maturity" : "Package Consumed"}
                    </b>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span>Yield mode</span>
                    <b className="text-[var(--text)]">
                      {parrotEngine.settlementMode === "auto_accrual" ? "Auto 24h + Collect" : "Daily Check-in"}
                    </b>
                  </div>
                  {parrotEngine.requireRealDeposit && (
                    <div className="flex items-center justify-between gap-2">
                      <span>Deposit capacity left</span>
                      <b className="text-[var(--ok-t)] tabular-nums">{formatPkr(remainingDepositCapPaisa)}</b>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={activating || selected.enabled === false}
                  style={
                    selected.enabled !== false && !activating
                      ? { backgroundColor: selected.colour }
                      : undefined
                  }
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--primary)] px-5 text-sm font-extrabold text-white shadow-lg transition hover:-translate-y-0.5 hover:brightness-110 disabled:opacity-60"
                >
                  <Sparkles className="h-4 w-4" />
                  {activating ? "Activating Parrot..." : `Activate ${selected.name} (${formatPkr(amount * 100)})`}
                </button>
              </div>
            )}

            <p className="text-[11px] leading-relaxed text-[var(--gray)]">
              {parrotEngine?.mode === "disabled"
                ? "Parrot Lab activations are currently paused by the Owner."
                : parrotEngine?.mode === "reward_points"
                  ? "Active mode credits Reward Credits every 24h when you click Collect."
                  : "Yields accrue automatically at your tier every 24 hours; click Collect to transfer accrued PKR directly into your wallet balance."}
            </p>
          </form>
        </aside>
      </div>

      {/* Active Hatchery & Collected Yields Grid */}
      {isMemberView && (
        <section
          className="animate-dash-in rounded-3xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-xs"
          style={{ animationDelay: "280ms" }}
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-extrabold">
                <Coins className="h-4 w-4 text-[var(--primary)]" /> My Active Parrots &amp; Collected Yields
              </h2>
              <p className="text-xs text-[var(--gray)]">
                {activePositionsCount} active tier{activePositionsCount === 1 ? "" : "s"} ·{" "}
                Accrued yields convert straight into your PKR balance when you click Collect.
              </p>
            </div>
            {totalClaimablePaisa > 0 && (
              <button
                type="button"
                disabled={collectingId === "all"}
                onClick={() => handleCollect()}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[var(--ok-t)] px-4 text-xs font-extrabold text-white shadow-md transition hover:-translate-y-0.5 disabled:opacity-60"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {collectingId === "all"
                  ? "Collecting..."
                  : `Collect All Ready (+${formatPkr(totalClaimablePaisa)})`}
              </button>
            )}
          </div>

          {enrichedPositions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border)] p-6 text-center text-xs text-[var(--gray)]">
              You have no active Parrot tiers yet. Select any habitat above and click <b>Activate</b> using your deposit balance.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {enrichedPositions.map(({ pos, accrual }, idx) => {
                const canClaimNow = pos.status === "active" && accrual.claimablePaisa > 0;
                return (
                  <div
                    key={pos.id}
                    style={{
                      borderLeftColor: pos.tierColour,
                      animationDelay: `${idx * 60}ms`,
                    }}
                    className={`animate-dash-in dash-stat-card flex flex-col gap-3 rounded-2xl border border-[var(--border)] border-l-4 bg-[var(--light)] p-4 ${
                      canClaimNow ? "ring-1 ring-emerald-400/50" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="relative shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-[#081224] p-1">
                          <ParrotHabitatArt
                            colour={pos.tierColour}
                            active={pos.status === "active"}
                            className="h-14 w-20"
                          />
                          {canClaimNow && (
                            <span className="absolute right-1.5 top-1.5 flex h-2.5 w-2.5">
                              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
                            </span>
                          )}
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-extrabold">{pos.tierName}</span>
                            <Badge
                              variant={
                                pos.status === "completed" ? "ok" : pos.status === "cancelled" ? "bad" : "info"
                              }
                            >
                              {pos.status}
                            </Badge>
                          </div>
                          <div className="mt-0.5 text-xs font-extrabold text-[var(--primary)] tabular-nums">
                            {formatPkr(pos.amountPaisa)}
                          </div>
                          <div className="text-[11px] text-[var(--gray)]">
                            {pos.dailyRatePct}%/day ({formatPkr(pos.dailyPayoutPaisa)}/d) ·{" "}
                            {pos.principalAction === "return" ? "Principal Returns" : "Consumed"}
                          </div>
                        </div>
                      </div>

                      <CycleProgressRing
                        percent={accrual.progressPct}
                        colour={pos.tierColour}
                        size={56}
                        strokeWidth={5}
                        label={`${pos.daysClaimed}/${pos.totalDays}d`}
                      />
                    </div>

                    <div>
                      <div className="mb-1.5 flex justify-between text-[11px] font-bold">
                        <span>
                          Accrued {accrual.daysEarned}/{pos.totalDays}d · Collected {pos.daysClaimed}/{pos.totalDays}d
                        </span>
                        <span className={canClaimNow ? "text-[var(--ok-t)]" : "text-[var(--gray)]"}>
                          {pos.status === "active"
                            ? accrual.claimableDays > 0
                              ? `${accrual.claimableDays}d ready now`
                              : `Next yield in ${formatCountdown(accrual.nextYieldAt, nowTick)}`
                            : pos.completedAt
                              ? `Ended ${new Date(pos.completedAt).toLocaleDateString("en-GB")}`
                              : ""}
                        </span>
                      </div>
                      <div className="relative h-2.5 overflow-hidden rounded-full bg-[var(--border)]">
                        <div
                          className="animate-bar-reveal relative h-full rounded-full transition-all"
                          style={{
                            width: `${accrual.progressPct}%`,
                            backgroundColor: pos.tierColour,
                          }}
                        >
                          {pos.status === "active" && <div className="animate-bar-shimmer absolute inset-0" />}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-2.5 text-xs">
                      <div>
                        <span className="text-[var(--gray)]">Collected so far: </span>
                        <b className="tabular-nums">{formatPkr(pos.totalCreditedPaisa)}</b>
                      </div>
                      {pos.status === "active" && (
                        <button
                          type="button"
                          disabled={accrual.claimablePaisa <= 0 || collectingId === pos.id}
                          onClick={() => handleCollect(pos.id)}
                          className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-extrabold transition ${
                            accrual.claimablePaisa > 0
                              ? "bg-[var(--ok-t)] text-white shadow-sm hover:-translate-y-0.5 hover:brightness-110"
                              : "border border-[var(--border)] bg-[var(--card)] text-[var(--gray)]"
                          } disabled:opacity-60`}
                        >
                          {collectingId === pos.id
                            ? "Converting..."
                            : accrual.claimablePaisa > 0
                              ? `Collect +${formatPkr(accrual.claimablePaisa)} → Balance`
                              : "Wait 24h for Next Yield"}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {!isMemberView && positions && (
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold">Member Parrot Positions &amp; Exposure</h2>
              <p className="text-xs text-[var(--gray)]">
                Live contracts across all members ({positions.length} total · {activePositionsCount} active)
                {typeof totalApprovedDepositsPaisa === "number"
                  ? ` · Approved Deposits Pool: ${formatPkr(totalApprovedDepositsPaisa)}`
                  : ""}
              </p>
            </div>
          </div>
          {positions.length === 0 ? (
            <p className="text-xs text-[var(--gray)]">No customer Parrot activations yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border)] text-[var(--gray)]">
                  <tr>
                    <th className="py-2 pr-3">Member</th>
                    <th className="py-2 pr-3">Tier</th>
                    <th className="py-2 pr-3 text-right">Amount</th>
                    <th className="py-2 pr-3">Progress</th>
                    <th className="py-2 pr-3 text-right">Collected</th>
                    <th className="py-2 pr-3">Status</th>
                    {canEdit && <th className="py-2 text-right">Action</th>}
                  </tr>
                </thead>
                <tbody>
                  {enrichedPositions.slice(0, 25).map(({ pos, accrual }) => (
                    <tr key={pos.id} className="border-b border-[var(--border)]/60">
                      <td className="py-2 pr-3 font-bold">
                        {pos.userName || pos.userId}{" "}
                        {pos.userHandle && <span className="font-normal text-[var(--gray)]">{pos.userHandle}</span>}
                      </td>
                      <td className="py-2 pr-3">
                        {pos.parrotEmoji} {pos.tierName} ({pos.dailyRatePct}%)
                      </td>
                      <td className="py-2 pr-3 text-right font-bold tabular-nums">{formatPkr(pos.amountPaisa)}</td>
                      <td className="py-2 pr-3 tabular-nums">
                        {pos.daysClaimed}/{pos.totalDays}d ({accrual.claimableDays}d ready)
                      </td>
                      <td className="py-2 pr-3 text-right font-extrabold text-[var(--ok-t)] tabular-nums">
                        {formatPkr(pos.totalCreditedPaisa)}
                      </td>
                      <td className="py-2 pr-3">
                        <Badge variant={pos.status === "completed" ? "ok" : pos.status === "cancelled" ? "bad" : "info"}>
                          {pos.status}
                        </Badge>
                      </td>
                      {canEdit && (
                        <td className="py-2 text-right">
                          {pos.status === "active" && (
                            <button
                              type="button"
                              disabled={collectingId === pos.id}
                              onClick={() => handleAdminCancelPosition(pos.id)}
                              className="rounded-lg border border-[var(--border)] px-2.5 py-1 text-[11px] font-bold text-[var(--bad-t)]"
                            >
                              Cancel
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
