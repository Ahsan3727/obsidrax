"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Calculator, Pencil, Plus, RotateCcw, Save, Sparkles, Trash2, X } from "lucide-react";
import { useToast } from "@/components/Providers";
import { PARROT_CONCEPTS, formatTierRange, type ParrotConcept } from "@/lib/reference";

export function ParrotLabView({
  concepts = PARROT_CONCEPTS,
  canEdit = false,
  onSaved,
}: {
  concepts?: ParrotConcept[];
  canEdit?: boolean;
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
        <div className="mb-3">
          <h2 className="flex items-center gap-2 text-base font-extrabold">
            <Calculator className="h-4 w-4 text-[var(--primary)]" /> {selected.name} Projection Calculator
          </h2>
          <p className="text-xs text-[var(--gray)]">
            Calculate estimated daily and {selected.days}-day figures for your selected tier.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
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
            <div className="text-xs text-[var(--gray)]">Daily rate ({selected.dailySamplePct}%)</div>
            <div className="mt-1 text-lg font-extrabold tabular-nums">
              PKR {dailyEstimate.toLocaleString("en-PK")}
            </div>
          </div>
          <div className="rounded-xl bg-[var(--light)] p-3">
            <div className="text-xs text-[var(--gray)]">{selected.days}-day cycle total</div>
            <div className="mt-1 text-lg font-extrabold text-[var(--primary)] tabular-nums">
              PKR {cycleTotal.toLocaleString("en-PK")}
            </div>
          </div>
        </div>
        <p className="mt-3 text-[11px] text-[var(--gray)]">
          Schedule projections reflect configured tier rates; automated daily balance credits are not active.
        </p>
      </section>
    </div>
  );
}
