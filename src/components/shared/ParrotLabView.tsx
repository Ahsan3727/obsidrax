"use client";

import React, { useMemo, useState } from "react";
import { Calculator, Info } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { PARROT_CONCEPTS, type ParrotConcept } from "@/lib/reference";

export function ParrotLabView({ concepts = PARROT_CONCEPTS }: { concepts?: ParrotConcept[] }) {
  const [selectedId, setSelectedId] = useState<number>(concepts[0]?.id ?? 1);
  const [sampleAmount, setSampleAmount] = useState<number>(concepts[0]?.minPkr ?? 1000);

  const selected = useMemo(
    () => concepts.find((c) => c.id === selectedId) ?? concepts[0]!,
    [concepts, selectedId]
  );

  const sampleDaily = Math.round((sampleAmount * selected.dailySamplePct) / 100);
  const sampleCycleTotal = sampleDaily * selected.days;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Parrot Lab</h1>
          <p className="text-sm text-[var(--gray)]">
            Informational overview of Parrot &amp; egg tiers and sample daily rates.
          </p>
        </div>
        <Badge variant="info">
          <Info className="h-3.5 w-3.5" />
          Information only
        </Badge>
      </div>

      <div
        role="note"
        className="flex items-start gap-3 rounded-xl bg-[var(--info-bg)] p-4 text-sm text-[var(--text)]"
      >
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--info-t)]" />
        <div>
          <b>Informational showcase only.</b> Parrot tiers, egg production, and daily rates are
          concept definitions and calculator previews for reference only—no automated daily yield
          or investment purchasing runs on wallet balances.
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Parrot tiers", String(concepts.length)],
          ["Sample daily rates", "5% – 8.5%"],
          ["Cycle duration", "30 days"],
          ["Lowest sample tier", "PKR 350"],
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
          <div className="font-extrabold">Every Parrot lays its own egg</div>
          <div className="text-xs text-[var(--gray)]">
            Each egg carries the sample rate assigned to its Parrot tier for reference display.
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
                setSampleAmount(p.minPkr);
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
                <Badge variant="neu">Info only</Badge>
              </div>

              <div
                className="relative flex h-28 items-center justify-center gap-4 rounded-xl border border-[var(--border)] bg-[var(--light)]"
                aria-hidden="true"
              >
                <span className="text-5xl">{p.parrotEmoji}</span>
                <span className="text-4xl">{p.eggEmoji}</span>
                <span className="absolute bottom-1.5 right-2.5 text-[10px] font-extrabold tracking-widest text-[var(--gray)]">
                  YOUR PARROT EGG
                </span>
              </div>

              <div className="text-2xl font-extrabold tabular-nums" style={{ color: p.colour }}>
                {p.dailySamplePct}%{" "}
                <span className="text-xs font-semibold text-[var(--gray)]">sample egg rate / day</span>
              </div>

              <ul className="flex flex-col gap-1.5 text-xs text-[var(--gray)]">
                <li className="flex justify-between border-b border-dashed border-[var(--border)] pb-1">
                  <span>Original display range</span>
                  <b className="text-[var(--text)] tabular-nums">
                    PKR {p.minPkr.toLocaleString("en-PK")} – {p.maxPkr.toLocaleString("en-PK")}
                  </b>
                </li>
                <li className="flex justify-between border-b border-dashed border-[var(--border)] pb-1">
                  <span>Contiguous spec</span>
                  <b className="text-[var(--text)] tabular-nums">{p.recommendedContiguousRange}</b>
                </li>
                <li className="flex justify-between border-b border-dashed border-[var(--border)] pb-1">
                  <span>Cycle duration</span>
                  <b className="text-[var(--text)]">{p.days} days (sample)</b>
                </li>
                <li className="flex justify-between">
                  <span>Live payout status</span>
                  <b className="text-[var(--text)]">Disabled</b>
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
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-extrabold">
              <Calculator className="h-4 w-4 text-[var(--primary)]" /> Sample Concept Calculator (Preview Only)
            </h2>
            <p className="text-xs text-[var(--gray)]">
              Click any Parrot tier above and enter a reference amount to preview math — does not move money.
            </p>
          </div>
          <Badge variant="neu">Non-executing preview</Badge>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-bold">Sample amount (PKR)</label>
            <input
              type="number"
              min={selected.minPkr}
              max={selected.maxPkr}
              value={sampleAmount}
              onChange={(e) => setSampleAmount(Math.max(0, Number(e.target.value) || 0))}
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm font-bold tabular-nums"
            />
          </div>
          <div className="rounded-xl bg-[var(--light)] p-3">
            <div className="text-xs text-[var(--gray)]">Sample daily estimate ({selected.dailySamplePct}%)</div>
            <div className="mt-1 text-lg font-extrabold tabular-nums">
              PKR {sampleDaily.toLocaleString("en-PK")}
            </div>
          </div>
          <div className="rounded-xl bg-[var(--light)] p-3">
            <div className="text-xs text-[var(--gray)]">Sample {selected.days}-day estimate</div>
            <div className="mt-1 text-lg font-extrabold text-[var(--primary)] tabular-nums">
              PKR {sampleCycleTotal.toLocaleString("en-PK")}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
