import React from "react";
import { Info, Eye, Lock } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { PARROT_CONCEPTS, type ParrotConcept } from "@/lib/reference";

export function ParrotLabView({ concepts = PARROT_CONCEPTS }: { concepts?: ParrotConcept[] }) {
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
          <b>Informational preview only.</b> Parrot tiers, egg production, and daily rates are
          visual concept definitions for reference. No real mining, deposits, investments, or
          automatic payouts are connected.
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
        {concepts.map((p) => (
          <article
            key={p.id}
            style={{ borderTopColor: p.colour }}
            className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] border-t-4 bg-[var(--card)] p-4 shadow-xs transition hover:-translate-y-0.5"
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
                <span>Fixed contiguous range</span>
                <b className="text-[var(--text)] tabular-nums">{p.recommendedContiguousRange}</b>
              </li>
              <li className="flex justify-between border-b border-dashed border-[var(--border)] pb-1">
                <span>Cycle duration</span>
                <b className="text-[var(--text)]">{p.days} days (sample)</b>
              </li>
              <li className="flex justify-between">
                <span>Payout status</span>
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
                  style={{ width: `${p.dailySamplePct * 10}%`, backgroundColor: p.colour }}
                />
              </div>
            </div>
          </article>
        ))}
      </div>

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold">Tier specification summary</h2>
            <p className="text-xs text-[var(--gray)]">
              Read-only reference showing original prototype ranges alongside corrected contiguous bounds
            </p>
          </div>
          <Badge variant="neu">
            <Eye className="h-3 w-3" /> Read-only
          </Badge>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] text-xs uppercase text-[var(--gray)]">
                <th className="py-2 pr-4">Tier</th>
                <th className="py-2 pr-4">Original range</th>
                <th className="py-2 pr-4">Contiguous fix</th>
                <th className="py-2 pr-4">Sample rate / day</th>
                <th className="py-2 pr-4">Cycle</th>
                <th className="py-2">Payout</th>
              </tr>
            </thead>
            <tbody>
              {concepts.map((p) => (
                <tr key={p.id} className="border-b border-[var(--border)] last:border-b-0">
                  <td className="py-2.5 pr-4 font-extrabold" style={{ color: p.colour }}>
                    {p.name}
                  </td>
                  <td className="py-2.5 pr-4 tabular-nums">
                    PKR {p.minPkr.toLocaleString("en-PK")} – {p.maxPkr.toLocaleString("en-PK")}
                  </td>
                  <td className="py-2.5 pr-4 tabular-nums">{p.recommendedContiguousRange}</td>
                  <td className="py-2.5 pr-4 font-bold tabular-nums">{p.dailySamplePct}%</td>
                  <td className="py-2.5 pr-4">{p.days} days</td>
                  <td className="py-2.5">
                    <Badge variant="neu">
                      <Lock className="h-3 w-3" /> Disabled
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
