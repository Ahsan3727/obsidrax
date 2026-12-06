"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Calculator,
  CheckCircle2,
  Coins,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useToast } from "@/components/Providers";
import { Badge } from "@/components/ui/Badge";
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

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Parrot tiers", String(activeForKpi.length)],
          ["Daily tier rates", minRate === maxRate ? `${minRate}%` : `${minRate}% – ${maxRate}%`],
          ["Cycle duration", minDays === maxDays ? `${minDays} days` : `${minDays}–${maxDays} days`],
          ["Starting tier", `PKR ${minStart.toLocaleString("en-PK")}`],
        ].map(([label, val]) => (
          <div
            key={label}
            className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-xs"
          >
            <div className="text-xl font-extrabold tabular-nums">{val}</div>
            <div className="text-xs font-medium text-[var(--gray)]">{label}</div>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-4 rounded-2xl border border-[var(--border)] bg-gradient-to-r from-amber-500/10 via-pink-500/10 to-sky-500/10 p-4">
        <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-amber-500/30 bg-amber-500/15 text-2xl">
          🥚
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-extrabold">Every Parrot carries its own tier egg</div>
          <div className="text-xs text-[var(--gray)]">
            Select any tier below to inspect its PKR bracket and {selected.days}-day schedule in the calculator.
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {visibleConcepts.map((p) => {
          const isPicked = selected.id === p.id;
          return (
            <article
              key={p.id}
              onClick={() => {
                setSelectedId(p.id);
                setAmount(p.minPkr);
              }}
              style={{ borderTopColor: p.colour }}
              className={`flex cursor-pointer flex-col gap-3 rounded-2xl border border-[var(--border)] border-t-4 bg-[var(--card)] p-4 shadow-xs transition hover:-translate-y-0.5 ${
                isPicked ? "ring-2 ring-[var(--primary)]" : ""
              } ${p.enabled === false ? "opacity-55" : ""}`}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-extrabold" style={{ color: p.colour }}>
                  {p.name}
                </h2>
                <span className="rounded-full bg-[var(--light)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--gray)]">
                  {p.enabled === false ? "Hidden" : `${p.days}d Cycle`}
                </span>
              </div>

              <div
                className="relative flex h-28 items-center justify-center gap-4 rounded-xl border border-[var(--border)] bg-[var(--light)]"
                aria-hidden="true"
              >
                <span className="text-5xl">{p.parrotEmoji}</span>
                <span className="text-4xl">{p.eggEmoji}</span>
                <span className="absolute bottom-1.5 right-2.5 text-[10px] font-extrabold tracking-widest text-[var(--gray)]">
                  PARROT EGG
                </span>
              </div>

              <div className="text-2xl font-extrabold tabular-nums" style={{ color: p.colour }}>
                {p.dailySamplePct}%{" "}
                <span className="text-xs font-semibold text-[var(--gray)]">egg rate / day</span>
              </div>

              <ul className="flex flex-col gap-1.5 text-xs text-[var(--gray)]">
                <li className="flex justify-between border-b border-dashed border-[var(--border)] pb-1">
                  <span>Tier range</span>
                  <b className="text-[var(--text)] tabular-nums">{formatTierRange(p.minPkr, p.maxPkr)}</b>
                </li>
                <li className="flex justify-between border-b border-dashed border-[var(--border)] pb-1">
                  <span>Cycle duration</span>
                  <b className="text-[var(--text)]">{p.days} days</b>
                </li>
                <li className="flex justify-between">
                  <span>Cycle rate total</span>
                  <b className="text-[var(--text)]">{(p.dailySamplePct * p.days).toFixed(0)}%</b>
                </li>
              </ul>

              <div className="mt-auto rounded-xl border border-[var(--border)] bg-[var(--light)] p-3">
                <div className="mb-1.5 flex items-center justify-between text-xs font-bold">
                  <span className="text-[var(--gray)]">🥚 Egg rate</span>
                  <span style={{ color: p.colour }}>{p.dailySamplePct}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[var(--border)]">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.min(100, (p.dailySamplePct / Math.max(10, maxRate)) * 100)}%`,
                      backgroundColor: p.colour,
                    }}
                  />
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-extrabold">
              <Calculator className="h-4 w-4 text-[var(--primary)]" /> {selected.name}{" "}
              {isMemberView ? "Purchase & Yield Calculator" : "Projection Calculator"}
            </h2>
            <p className="text-xs text-[var(--gray)]">
              Calculate daily yields and {isMemberView ? "activate this tier directly from your deposit balance." : `${selected.days}-day figures for your selected tier.`}
            </p>
          </div>
          {isMemberView && wallet && (
            <div className="rounded-xl bg-[var(--light)] px-3 py-1.5 text-right text-xs">
              <div className="text-[10px] font-bold uppercase text-[var(--gray)]">Wallet Balance</div>
              <div className="font-extrabold text-[var(--primary)] tabular-nums">{formatPkr(wallet.balancePaisa)}</div>
            </div>
          )}
        </div>

        <form onSubmit={handleActivateTier} className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-bold">Amount (PKR)</label>
            <input
              type="number"
              min={selected.minPkr}
              max={selected.maxPkr}
              value={amount}
              onChange={(e) => setAmount(Math.max(0, Number(e.target.value) || 0))}
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm font-bold tabular-nums"
            />
          </div>
          <div className="rounded-xl bg-[var(--light)] p-3">
            <div className="text-xs text-[var(--gray)]">Daily yield ({selected.dailySamplePct}%)</div>
            <div className="mt-1 text-lg font-extrabold tabular-nums">
              PKR {dailyEstimate.toLocaleString("en-PK")}
            </div>
          </div>
          <div className="rounded-xl bg-[var(--light)] p-3">
            <div className="text-xs text-[var(--gray)]">{selected.days}-day total return</div>
            <div className="mt-1 text-lg font-extrabold text-[var(--primary)] tabular-nums">
              PKR {cycleTotal.toLocaleString("en-PK")}
            </div>
          </div>

          {isMemberView && parrotEngine && parrotEngine.mode !== "disabled" && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-3 sm:col-span-3">
              <div className="flex flex-col gap-0.5 text-xs text-[var(--gray)]">
                <span>
                  Mode:{" "}
                  <b className="text-[var(--text)]">
                    {parrotEngine.principalReturn ? "Principal Returns at Maturity" : "Package Consumed (Yield Only)"}
                  </b>{" "}
                  ·{" "}
                  <b className="text-[var(--text)]">
                    {parrotEngine.settlementMode === "auto_accrual"
                      ? "Auto-accrual 24h (Manual Collect to Balance)"
                      : "Daily Check-in Claim"}
                  </b>
                </span>
                {parrotEngine.requireRealDeposit && (
                  <span>
                    Remaining approved deposit capacity:{" "}
                    <b className="text-[var(--ok-t)] tabular-nums">{formatPkr(remainingDepositCapPaisa)}</b>
                  </span>
                )}
              </div>
              <button
                type="submit"
                disabled={activating || selected.enabled === false}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-[var(--primary)] px-5 text-xs font-extrabold text-[var(--on-primary)] disabled:opacity-60"
              >
                <Sparkles className="h-4 w-4" />
                {activating ? "Activating Tier..." : `Activate ${selected.name} (${formatPkr(amount * 100)})`}
              </button>
            </div>
          )}
        </form>

        <p className="mt-3 text-[11px] text-[var(--gray)]">
          {parrotEngine?.mode === "disabled"
            ? "Parrot Lab activations are currently paused by the Owner."
            : parrotEngine?.mode === "reward_points"
              ? "Active mode credits non-withdrawable Reward Credits every 24h when you click Collect."
              : "Yields accrue automatically at your tier every 24 hours; click Collect to transfer accrued PKR directly into your wallet balance."}
        </p>
      </section>

      {isMemberView && (
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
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
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[var(--ok-t)] px-4 text-xs font-extrabold text-white disabled:opacity-60"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {collectingId === "all"
                  ? "Collecting..."
                  : `Collect All Ready (+${formatPkr(totalClaimablePaisa)})`}
              </button>
            )}
          </div>

          {enrichedPositions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border)] p-6 text-center text-xs text-[var(--gray)]">
              You have no active Parrot tiers yet. Choose any tier above and click <b>Activate</b> using your deposit balance.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {enrichedPositions.map(({ pos, accrual }) => (
                <div
                  key={pos.id}
                  style={{ borderLeftColor: pos.tierColour }}
                  className="flex flex-col gap-3 rounded-xl border border-[var(--border)] border-l-4 bg-[var(--light)] p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="text-2xl">{pos.parrotEmoji}</span>
                      <div>
                        <div className="text-sm font-extrabold">
                          {pos.tierName} · {formatPkr(pos.amountPaisa)}
                        </div>
                        <div className="text-[11px] text-[var(--gray)]">
                          {pos.dailyRatePct}%/day ({formatPkr(pos.dailyPayoutPaisa)}/d) ·{" "}
                          {pos.principalAction === "return" ? "Principal Returns" : "Package Consumed"}
                        </div>
                      </div>
                    </div>
                    <Badge
                      variant={
                        pos.status === "completed" ? "ok" : pos.status === "cancelled" ? "bad" : "info"
                      }
                    >
                      {pos.status}
                    </Badge>
                  </div>

                  <div>
                    <div className="mb-1 flex justify-between text-[11px] font-bold">
                      <span>
                        Collected {pos.daysClaimed}/{pos.totalDays}d · Accrued {accrual.daysEarned}/{pos.totalDays}d
                      </span>
                      <span className="text-[var(--gray)]">
                        {pos.status === "active"
                          ? accrual.claimableDays > 0
                            ? `${accrual.claimableDays}d ready`
                            : `Next yield in ${formatCountdown(accrual.nextYieldAt, nowTick)}`
                          : pos.completedAt
                            ? `Ended ${new Date(pos.completedAt).toLocaleDateString("en-GB")}`
                            : ""}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-[var(--border)]">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${accrual.progressPct}%`,
                          backgroundColor: pos.tierColour,
                        }}
                      />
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
                        className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-extrabold ${
                          accrual.claimablePaisa > 0
                            ? "bg-[var(--ok-t)] text-white"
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
              ))}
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
