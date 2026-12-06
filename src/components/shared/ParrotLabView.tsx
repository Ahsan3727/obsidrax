"use client";

import React, { useMemo, useState } from "react";
import { Calculator } from "lucide-react";
import { PARROT_CONCEPTS, type ParrotConcept } from "@/lib/reference";

export function ParrotLabView({ concepts = PARROT_CONCEPTS }: { concepts?: ParrotConcept[] }) {
  const [selectedId, setSelectedId] = useState<number>(concepts[0]?.id ?? 1);
  const [amount, setAmount] = useState<number>(concepts[0]?.minPkr ?? 1000);

  const selected = useMemo(
    () => concepts.find((c) => c.id === selectedId) ?? concepts[0]!,
    [concepts, selectedId]
  );

  const dailyEstimate = Math.round((amount * selected.dailySamplePct) / 100);
  const cycleTotal = dailyEstimate * selected.days;

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Parrot Lab</h1>
        <p className="text-sm text-[var(--gray)]">
          Explore Parrot &amp; egg tiers, daily rate schedules, and 30-day cycle projections.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Parrot tiers", String(concepts.length)],
          ["Daily tier rates", "5% – 8.5%"],
          ["Cycle duration", "30 days"],
          ["Starting tier", "PKR 350"],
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
            Select any tier below to inspect its PKR bracket and 30-day schedule in the calculator.
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {concepts.map((p) => {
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
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-extrabold" style={{ color: p.colour }}>
                  {p.name}
                </h2>
                <span className="rounded-full bg-[var(--light)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--gray)]">
                  {p.days}d Cycle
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
                  <b className="text-[var(--text)] tabular-nums">{p.recommendedContiguousRange}</b>
                </li>
                <li className="flex justify-between border-b border-dashed border-[var(--border)] pb-1">
                  <span>Cycle duration</span>
                  <b className="text-[var(--text)]">{p.days} days</b>
                </li>
                <li className="flex justify-between">
                  <span>30-day rate total</span>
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
                      width: `${Math.min(100, (p.dailySamplePct / 10) * 100)}%`,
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
          Schedule projections are informational; automated daily balance credits are not active.
        </p>
      </section>
    </div>
  );
}
