"use client";

import React, { useState } from "react";
import { BarChart3, Table as TableIcon } from "lucide-react";

export function Sparkline({ values }: { values: number[] }) {
  const safe = values.length > 1 ? values : [0, ...(values.length ? values : [0])];
  const w = 96;
  const h = 30;
  const max = Math.max(...safe, 1);
  const min = Math.min(...safe, 0);
  const span = max - min || 1;
  const path = safe
    .map((v, i) => {
      const x = (i / (safe.length - 1)) * w;
      const y = h - 3 - ((v - min) / span) * (h - 8);
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg className="h-8 w-24 shrink-0 overflow-visible" viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <path d={`${path} L${w} ${h} L0 ${h}Z`} fill="var(--primary)" opacity={0.12} />
      <path d={path} fill="none" stroke="var(--primary)" strokeWidth={2} strokeLinecap="round" />
    </svg>
  );
}

export interface BarSeries {
  name: string;
  color: string;
  values: number[];
}

export function GroupedBarChart({
  title,
  subtitle,
  labels,
  series,
}: {
  title: string;
  subtitle: string;
  labels: string[];
  series: BarSeries[];
}) {
  const [tableView, setTableView] = useState(false);
  const maxVal = Math.max(...series.flatMap((s) => s.values), 1);

  return (
    <section className="animate-dash-in dash-stat-card rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-xs">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold">{title}</h2>
          <p className="text-xs text-[var(--gray)]">{subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => setTableView((v) => !v)}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border)] px-3 text-xs font-bold hover:bg-[var(--light)]"
        >
          {tableView ? <BarChart3 className="h-3.5 w-3.5" /> : <TableIcon className="h-3.5 w-3.5" />}
          {tableView ? "Chart view" : "Table view"}
        </button>
      </div>

      <div className="mb-3 flex flex-wrap gap-4 text-xs font-bold">
        {series.map((s) => (
          <span key={s.name} className="inline-flex items-center gap-1.5">
            <i className="h-2.5 w-2.5 rounded-xs" style={{ backgroundColor: s.color }} />
            {s.name}
          </span>
        ))}
      </div>

      {!tableView ? (
        <div className="flex h-52 items-end gap-2 border-b border-[var(--border)] pt-4 pb-2">
          {labels.map((lab, idx) => (
            <div key={lab} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
              <div className="flex h-full w-full items-end justify-center gap-1">
                {series.map((s) => {
                  const v = s.values[idx] ?? 0;
                  const pct = v > 0 ? Math.max((v / maxVal) * 100, 4) : 0;
                  return (
                    <div
                      key={s.name}
                      title={`${lab} · ${s.name}: ${v}`}
                      style={{
                        height: `${pct}%`,
                        backgroundColor: s.color,
                        animationDelay: `${idx * 45}ms`,
                      }}
                      className="animate-bar-rise w-full max-w-[20px] rounded-t-md transition-all duration-300 hover:brightness-110"
                    />
                  );
                })}
              </div>
              <span className="text-[11px] font-semibold text-[var(--gray)]">{lab}</span>
            </div>
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] text-xs uppercase text-[var(--gray)]">
                <th className="py-2 pr-4">Period</th>
                {series.map((s) => (
                  <th key={s.name} className="py-2 pr-4">
                    {s.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {labels.map((lab, idx) => (
                <tr key={lab} className="border-b border-[var(--border)] transition-colors hover:bg-[var(--light)]/40 last:border-b-0">
                  <td className="py-2 pr-4 font-semibold">{lab}</td>
                  {series.map((s) => (
                    <td key={s.name} className="py-2 pr-4 tabular-nums">
                      {s.values[idx] ?? 0}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export interface DonutSlice {
  label: string;
  value: number;
  color: string;
}

export function DonutChart({
  title,
  subtitle,
  unit = "Accounts",
  slices,
}: {
  title: string;
  subtitle: string;
  unit?: string;
  slices: DonutSlice[];
}) {
  const total = slices.reduce((s, x) => s + x.value, 0);
  const denom = total || 1;
  const r = 60;
  const circ = 2 * Math.PI * r;
  let offset = 0;

  return (
    <section className="animate-dash-in dash-stat-card rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-xs">
      <div className="mb-4">
        <h2 className="text-base font-extrabold">{title}</h2>
        <p className="text-xs text-[var(--gray)]">{subtitle}</p>
      </div>
      <div className="flex flex-wrap items-center gap-6">
        <div className="relative h-40 w-40 shrink-0">
          <svg viewBox="0 0 170 170" className="h-full w-full -rotate-90" role="img" aria-label={title}>
            <circle cx="85" cy="85" r={r} fill="none" stroke="var(--light)" strokeWidth="22" />
            {slices.map((s) => {
              const len = (s.value / denom) * circ;
              const gap = slices.filter((x) => x.value > 0).length > 1 ? 3 : 0;
              const seg =
                s.value > 0 ? (
                  <circle
                    key={s.label}
                    cx="85"
                    cy="85"
                    r={r}
                    fill="none"
                    stroke={s.color}
                    strokeWidth="22"
                    strokeDasharray={`${Math.max(len - gap, 0).toFixed(2)} ${circ.toFixed(2)}`}
                    strokeDashoffset={(-offset).toFixed(2)}
                    className="transition-all duration-700"
                  />
                ) : null;
              offset += len;
              return seg;
            })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-[11px] text-[var(--gray)]">Total</span>
            <span className="text-xl font-extrabold tabular-nums">{total}</span>
            <span className="text-[11px] text-[var(--gray)]">{unit}</span>
          </div>
        </div>

        <div className="flex min-w-[160px] flex-1 flex-col gap-2.5 text-sm">
          {slices.map((s) => (
            <div key={s.label} className="flex items-center gap-2.5">
              <span className="h-3 w-3 shrink-0 rounded-xs" style={{ backgroundColor: s.color }} />
              <span className="flex-1">{s.label}</span>
              <b className="tabular-nums">
                {s.value} ({Math.round((s.value / denom) * 100)}%)
              </b>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function OutcomeStack({
  label,
  segments,
}: {
  label: string;
  segments: Array<{ label: string; value: number; color: string }>;
}) {
  const total = segments.reduce((s, x) => s + x.value, 0);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between text-sm">
        <b>{label}</b>
        <span className="text-xs text-[var(--gray)]">{total} total</span>
      </div>
      <div className="flex h-3.5 gap-0.5 overflow-hidden rounded-full bg-[var(--light)]">
        {segments.map((s) =>
          s.value > 0 ? (
            <div
              key={s.label}
              title={`${s.label}: ${s.value}`}
              style={{ flex: s.value, backgroundColor: s.color }}
              className="animate-bar-reveal h-full min-w-[4px] transition-all duration-700"
            />
          ) : null
        )}
      </div>
      <div className="flex flex-wrap gap-4 text-xs font-bold">
        {segments.map((s) => (
          <span key={s.label} className="inline-flex items-center gap-1.5">
            <i className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.color }} />
            {s.label}: <span className="tabular-nums">{s.value}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
