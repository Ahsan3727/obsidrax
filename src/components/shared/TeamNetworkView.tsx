import React from "react";
import { Eye, EyeOff, Info, Users } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { NETWORK_LEVELS, type NetworkLevelConcept } from "@/lib/reference";

export function TeamNetworkView({ levels = NETWORK_LEVELS }: { levels?: NetworkLevelConcept[] }) {
  const totalRate = levels.reduce((acc, l) => acc + l.sampleRatePct, 0);
  const maxRate = Math.max(...levels.map((l) => l.sampleRatePct), 1);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Team Network</h1>
          <p className="text-sm text-[var(--gray)]">
            Informational overview of the 5-level referral structure and sample display rates.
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
          <b>Informational reference only.</b> Sample percentages (11%, 4%, 3%, 2%, 1%) and the
          tree hierarchy are display concepts only. No multi-level cash commissions are calculated or
          disbursed.
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Network levels", String(levels.length)],
          ["Level 01 rate", "11%"],
          ["Combined rate", `${totalRate}%`],
          ["Commission payouts", "Display only"],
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

      <section className="rounded-2xl bg-gradient-to-r from-[#243b80] via-[#6941a5] to-[#b23b75] p-6 text-white shadow-md">
        <div className="text-xs font-extrabold uppercase tracking-widest opacity-80">
          OBSIDRAX TEAM NETWORK
        </div>
        <h2 className="mt-1 text-2xl font-extrabold">5-Level Structure</h2>
        <p className="mt-1 text-sm opacity-90">
          Sample commission percentages — display only, no cash commission is paid.
        </p>
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold">5-Level commission rates</h2>
              <p className="text-xs text-[var(--gray)]">Illustrative percentage display</p>
            </div>
            <Badge variant="neu">Display only</Badge>
          </div>
          <div className="divide-y divide-[var(--border)]">
            {levels.map((l) => (
              <div key={l.level} className="grid grid-cols-[112px_1fr_44px] items-center gap-3 py-2.5">
                <div>
                  <div className="text-sm font-extrabold">{l.level}</div>
                  <div className="text-xs text-[var(--gray)]">{l.relationship}</div>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-[var(--light)]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-pink-500"
                    style={{ width: `${(l.sampleRatePct / maxRate) * 100}%` }}
                  />
                </div>
                <div className="text-right text-sm font-extrabold tabular-nums">
                  {l.sampleRatePct}%
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold">Sample team tree</h2>
              <p className="text-xs text-[var(--gray)]">Illustrative 5-tier hierarchy</p>
            </div>
            <Badge variant="info">Sample tree</Badge>
          </div>
          <div className="flex flex-col items-center py-2">
            <span className="inline-flex items-center gap-2 rounded-full bg-[var(--primary)] px-4 py-1.5 text-xs font-extrabold text-[var(--on-primary)]">
              <Users className="h-3.5 w-3.5" /> YOU • TEAM LEADER
            </span>
            {levels.map((l) => (
              <React.Fragment key={l.level}>
                <div className="h-4 w-0.5 bg-[var(--border)]" />
                <div className="flex flex-wrap justify-center gap-2">
                  {Array.from({ length: l.sampleNodes }, (_, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--light)] px-3 py-1 text-xs font-bold"
                    >
                      {l.level} <span className="font-extrabold text-[var(--primary)]">{l.sampleRatePct}%</span>
                    </span>
                  ))}
                </div>
              </React.Fragment>
            ))}
          </div>
        </section>
      </div>

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold">Level breakdown reference</h2>
            <p className="text-xs text-[var(--gray)]">Read-only specification for each tier</p>
          </div>
          <Badge variant="neu">
            <Eye className="h-3 w-3" /> Read-only
          </Badge>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] text-xs uppercase text-[var(--gray)]">
                <th className="py-2 pr-4">Level</th>
                <th className="py-2 pr-4">Relationship</th>
                <th className="py-2 pr-4">Sample rate</th>
                <th className="py-2 pr-4">Share of {totalRate}% total</th>
                <th className="py-2">Payout status</th>
              </tr>
            </thead>
            <tbody>
              {levels.map((l) => (
                <tr key={l.level} className="border-b border-[var(--border)] last:border-b-0">
                  <td className="py-2.5 pr-4 font-extrabold">{l.level}</td>
                  <td className="py-2.5 pr-4">{l.relationship}</td>
                  <td className="py-2.5 pr-4 font-bold tabular-nums">{l.sampleRatePct}%</td>
                  <td className="py-2.5 pr-4 tabular-nums">
                    {((l.sampleRatePct / totalRate) * 100).toFixed(1)}%
                  </td>
                  <td className="py-2.5">
                    <Badge variant="neu">
                      <EyeOff className="h-3 w-3" /> Display only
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
