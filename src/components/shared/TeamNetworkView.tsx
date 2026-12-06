"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Check, Copy, Pencil, Plus, RotateCcw, Save, Trash2, Users, X } from "lucide-react";
import { useToast } from "@/components/Providers";
import { Badge } from "@/components/ui/Badge";
import { NETWORK_LEVELS, type NetworkLevelConcept } from "@/lib/reference";

export function TeamNetworkView({
  levels = NETWORK_LEVELS,
  referralCode,
  referrals,
  canEdit = false,
  onSaved,
}: {
  levels?: NetworkLevelConcept[];
  referralCode?: string;
  referrals?: Array<{ id: string; name: string; username: string; status: string; joinedAt: string }>;
  canEdit?: boolean;
  onSaved?: () => void;
}) {
  const { pushToast } = useToast();
  const [copied, setCopied] = useState(false);

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<NetworkLevelConcept[]>(levels);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(levels.map((l) => ({ ...l, enabled: l.enabled !== false })));
  }, [levels]);

  const visibleLevels = useMemo(
    () => (canEdit ? levels : levels.filter((l) => l.enabled !== false)),
    [canEdit, levels]
  );
  const activeLevels = useMemo(
    () => visibleLevels.filter((l) => l.enabled !== false),
    [visibleLevels]
  );

  const totalRate = Math.round(activeLevels.reduce((acc, l) => acc + l.sampleRatePct, 0) * 100) / 100;
  const maxRate = Math.max(...visibleLevels.map((l) => l.sampleRatePct), 1);

  const draftTotalRate =
    Math.round(
      draft
        .filter((l) => l.enabled !== false)
        .reduce((acc, l) => acc + (Number(l.sampleRatePct) || 0), 0) * 100
    ) / 100;

  function copyLink() {
    if (!referralCode || typeof window === "undefined") return;
    const url = `${window.location.origin}/signup?ref=${encodeURIComponent(referralCode)}`;
    navigator.clipboard.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  function addLevel() {
    if (draft.length >= 10) return;
    const n = draft.length + 1;
    setDraft((prev) => [
      ...prev,
      {
        level: `Level ${String(n).padStart(2, "0")}`,
        relationship: `${n}th-tier downline`,
        sampleRatePct: 1,
        sampleNodes: 1,
        enabled: true,
      },
    ]);
  }

  async function saveLevels(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/catalog", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ networkLevels: draft }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast(json.error || "Could not save Team Network levels.", "err");
        return;
      }
      pushToast("Team Network levels & rates updated.");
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
        pushToast("Restored default Team Network & Parrot tier settings.");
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
          <h1 className="text-2xl font-extrabold tracking-tight">Team Network</h1>
          <p className="text-sm text-[var(--gray)]">
            Invite new members with your referral code and track your {activeLevels.length}-level network structure.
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
              {editing ? "Close Editor" : "Edit Levels & Rates"}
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
          onSubmit={saveLevels}
          className="flex flex-col gap-4 rounded-2xl border border-[var(--primary)]/40 bg-[var(--card)] p-5 shadow-md"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
            <div>
              <h2 className="text-base font-extrabold">Owner Editor · Team Network Levels &amp; Rates</h2>
              <p className="text-xs text-[var(--gray)]">
                Add or remove referral levels (1–10) and adjust each level&apos;s percentage rate.
              </p>
            </div>
            <button
              type="button"
              disabled={draft.length >= 10}
              onClick={addLevel}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--light)] px-3 text-xs font-bold disabled:opacity-45"
            >
              <Plus className="h-3.5 w-3.5" /> Add Level
            </button>
          </div>

          <div className="flex flex-col gap-2.5">
            {draft.map((lvl, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--light)] p-3 sm:grid-cols-[100px_1fr_110px_auto_auto] sm:items-center"
              >
                <div className="text-xs font-extrabold">Level {String(idx + 1).padStart(2, "0")}</div>
                <input
                  required
                  value={lvl.relationship}
                  onChange={(e) => {
                    const next = [...draft];
                    next[idx] = { ...lvl, relationship: e.target.value };
                    setDraft(next);
                  }}
                  placeholder="Tier description"
                  className="h-9 rounded-lg border border-[var(--border)] bg-[var(--card)] px-2.5 text-xs"
                />
                <div className="flex items-center gap-1.5">
                  <input
                    required
                    type="number"
                    step="0.1"
                    min={0}
                    max={50}
                    value={lvl.sampleRatePct}
                    onChange={(e) => {
                      const next = [...draft];
                      next[idx] = { ...lvl, sampleRatePct: Number(e.target.value) || 0 };
                      setDraft(next);
                    }}
                    className="h-9 w-full rounded-lg border border-[var(--border)] bg-[var(--card)] px-2.5 text-xs font-bold tabular-nums"
                  />
                  <span className="text-xs font-bold text-[var(--gray)]">%</span>
                </div>
                <label className="flex items-center gap-1.5 text-xs font-bold">
                  <input
                    type="checkbox"
                    checked={lvl.enabled !== false}
                    onChange={(e) => {
                      const next = [...draft];
                      next[idx] = { ...lvl, enabled: e.target.checked };
                      setDraft(next);
                    }}
                  />
                  Active
                </label>
                {draft.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setDraft((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label={`Delete Level ${idx + 1}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--card)] text-[var(--bad-t)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span
              className={`text-xs font-extrabold ${
                draftTotalRate > 100 ? "text-[var(--bad-t)]" : "text-[var(--gray)]"
              }`}
            >
              Combined active rate: {draftTotalRate}% / 100% max
            </span>
            <button
              type="submit"
              disabled={saving || draftTotalRate > 100}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[var(--primary)] px-5 text-xs font-bold text-[var(--on-primary)] disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {saving ? "Saving Levels..." : "Save Network Levels"}
            </button>
          </div>
        </form>
      )}

      {referralCode && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
          <div>
            <div className="text-xs font-extrabold uppercase text-[var(--gray)]">Your Invite Code</div>
            <div className="mt-1 text-xl font-extrabold tracking-wider text-[var(--primary)]">
              {referralCode}
            </div>
            <div className="text-xs text-[var(--gray)]">
              Direct invited members: <b>{referrals?.length ?? 0}</b>
            </div>
          </div>
          <button
            type="button"
            onClick={copyLink}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-[var(--primary)] px-4 text-xs font-bold text-[var(--on-primary)]"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? "Copied Invite Link" : "Copy Invite Link"}
          </button>
        </section>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Active levels", String(activeLevels.length)],
          ["Level 01 rate", `${activeLevels[0]?.sampleRatePct ?? 0}%`],
          ["Combined depth rate", `${totalRate}%`],
          ["Direct invites", String(referrals?.length ?? 0)],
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
        <h2 className="mt-1 text-2xl font-extrabold">{activeLevels.length}-Level Referral Structure</h2>
        <p className="mt-1 text-sm opacity-90">
          Track direct referrals across Level 01 through Level {String(activeLevels.length).padStart(2, "0")} tiers.
        </p>
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
          <div className="mb-3">
            <h2 className="text-base font-extrabold">Network tier rates</h2>
            <p className="text-xs text-[var(--gray)]">Level 01 to Level {String(visibleLevels.length).padStart(2, "0")} breakdown</p>
          </div>
          <div className="divide-y divide-[var(--border)]">
            {visibleLevels.map((l) => (
              <div
                key={l.level}
                className={`grid grid-cols-[120px_1fr_48px] items-center gap-3 py-2.5 ${
                  l.enabled === false ? "opacity-50" : ""
                }`}
              >
                <div>
                  <div className="text-sm font-extrabold">
                    {l.level} {l.enabled === false ? "(Off)" : ""}
                  </div>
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
          <div className="mb-3">
            <h2 className="text-base font-extrabold">Your Level 01 Network</h2>
            <p className="text-xs text-[var(--gray)]">Members registered using your referral link</p>
          </div>
          <div className="flex flex-col items-center py-2">
            <span className="inline-flex items-center gap-2 rounded-full bg-[var(--primary)] px-4 py-1.5 text-xs font-extrabold text-[var(--on-primary)]">
              <Users className="h-3.5 w-3.5" /> YOU · LEVEL 00
            </span>
            <div className="h-4 w-0.5 bg-[var(--border)]" />
            {!referrals || referrals.length === 0 ? (
              <div className="w-full rounded-xl border border-dashed border-[var(--border)] p-4 text-center text-xs text-[var(--gray)]">
                {referralCode
                  ? "No direct referrals yet. Share your invite link to grow Level 01."
                  : "Signed-in members see their live invited referrals here."}
              </div>
            ) : (
              <div className="flex w-full flex-col gap-2">
                {referrals.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--light)] px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <b>{r.name}</b> <span className="text-[var(--gray)]">@{r.username}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={r.status === "active" ? "ok" : "bad"}>{r.status}</Badge>
                      <span className="text-[var(--gray)]">
                        {new Date(r.joinedAt).toLocaleDateString("en-GB")}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
