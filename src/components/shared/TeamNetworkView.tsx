"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Check,
  Coins,
  Copy,
  ExternalLink,
  Link2,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Share2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  X,
  Zap,
} from "lucide-react";
import { useToast } from "@/components/Providers";
import { Badge } from "@/components/ui/Badge";
import { NETWORK_LEVELS, formatPkr, type NetworkLevelConcept } from "@/lib/reference";
import type { NetworkRewardDTO, TeamNetworkSummaryDTO } from "@/lib/store";

export function TeamNetworkView({
  levels = NETWORK_LEVELS,
  referralCode,
  referrals,
  teamSummary,
  networkRewards,
  networkTrigger,
  networkRequireActiveSponsor,
  canEdit = false,
  onSaved,
}: {
  levels?: NetworkLevelConcept[];
  referralCode?: string;
  referrals?: Array<{ id: string; name: string; username: string; status: string; joinedAt: string }>;
  teamSummary?: TeamNetworkSummaryDTO;
  networkRewards?: NetworkRewardDTO[];
  networkTrigger?: "none" | "deposit" | "parrot_activation";
  networkRequireActiveSponsor?: boolean;
  canEdit?: boolean;
  onSaved?: () => void;
}) {
  const { pushToast } = useToast();
  const [copiedMode, setCopiedMode] = useState<"none" | "link" | "code" | "invite_msg">("none");
  const [origin, setOrigin] = useState("https://obsidrax.store");

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<NetworkLevelConcept[]>(levels);
  const [saving, setSaving] = useState(false);
  const [selectedLevelNum, setSelectedLevelNum] = useState<number>(1);

  useEffect(() => {
    if (typeof window !== "undefined" && window.location?.origin) {
      setOrigin(window.location.origin);
    }
  }, []);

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

  const inviteUrl = referralCode ? `${origin}/signup?ref=${encodeURIComponent(referralCode)}` : "";

  async function copyValue(mode: "link" | "code" | "invite_msg") {
    if (!referralCode) return;
    const text =
      mode === "code"
        ? referralCode
        : mode === "invite_msg"
          ? `Join my OBSIDRAX team using my official invite link: ${inviteUrl}`
          : inviteUrl;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMode(mode);
      pushToast(
        mode === "code"
          ? `Invite code ${referralCode} copied!`
          : mode === "invite_msg"
            ? "Ready-to-share invite message copied!"
            : "Full invite link copied!"
      );
      setTimeout(() => setCopiedMode("none"), 2000);
    } catch {
      pushToast("Could not access clipboard — copy manually from the box.", "err");
    }
  }

  async function shareInvite() {
    if (!inviteUrl) return;
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: "Join my OBSIDRAX Team Network",
          text: `Register on OBSIDRAX with my invite code ${referralCode}:`,
          url: inviteUrl,
        });
        return;
      } catch {
        // Fallback to copy if share dialog dismissed or unsupported
      }
    }
    await copyValue("link");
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
        <section
          aria-label="Referral Invite Link Portal"
          className="animate-dash-in relative overflow-hidden rounded-3xl border border-indigo-400/35 bg-gradient-to-br from-[#0e1230] via-[#261759] to-[#112a46] p-5 text-white shadow-[0_22px_55px_-16px_rgba(99,102,241,0.45)] sm:p-7"
        >
          {/* Top animated shimmer border */}
          <div
            aria-hidden="true"
            className="animate-bar-shimmer pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-cyan-400 via-indigo-400 to-fuchsia-400"
          />

          {/* Ambient floating orbs */}
          <div
            aria-hidden="true"
            className="animate-orb pointer-events-none absolute -left-12 -top-14 h-48 w-48 rounded-full bg-indigo-500/25 blur-2xl"
          />
          <div
            aria-hidden="true"
            className="animate-orb pointer-events-none absolute -bottom-16 right-8 h-52 w-52 rounded-full bg-fuchsia-500/20 blur-2xl"
            style={{ animationDelay: "-3.5s" }}
          />

          <div className="relative z-10 grid grid-cols-1 gap-6 lg:grid-cols-[1.35fr_0.9fr] lg:items-center">
            {/* Left: Full Link Display + Interactive Copy Controls */}
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-300/35 bg-cyan-400/15 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-cyan-200">
                  <Sparkles className="h-3.5 w-3.5" /> Your Referral Portal
                </span>
                {teamSummary && (
                  <Badge variant={teamSummary.isQualifiedSponsor ? "ok" : "wait"}>
                    {teamSummary.isQualifiedSponsor
                      ? "Qualified for Commissions"
                      : "Requires Active Deposit / Parrot to Earn"}
                  </Badge>
                )}
              </div>

              <div>
                <h2 className="text-xl font-extrabold tracking-tight sm:text-2xl">
                  Share Your Direct Invite Link
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-indigo-100/80 sm:text-sm">
                  Every member who signs up through your unique link joins your{" "}
                  <b className="text-white">Level 01</b> frontline and unlocks up to{" "}
                  <b className="text-cyan-300">{activeLevels.length} tiers</b> of automated team commissions.
                </p>
              </div>

              {/* Visible URL Terminal + Inline Copy */}
              <div className="rounded-2xl border border-white/15 bg-black/30 p-3 backdrop-blur-md">
                <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-indigo-200/80">
                  <span className="inline-flex items-center gap-1.5">
                    <Link2 className="h-3.5 w-3.5 text-cyan-300" /> Personal Invite Link
                  </span>
                  <span className="inline-flex items-center gap-1 text-emerald-300">
                    <ShieldCheck className="h-3 w-3" /> Auto-tracked
                  </span>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <input
                    readOnly
                    aria-label="Your referral invite link"
                    value={inviteUrl}
                    onClick={(e) => e.currentTarget.select()}
                    className="h-10 flex-1 rounded-xl border border-white/15 bg-white/10 px-3 font-mono text-xs font-semibold text-cyan-100 outline-none selection:bg-cyan-400 selection:text-slate-950"
                  />
                  <button
                    type="button"
                    onClick={() => copyValue("link")}
                    className={`inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl px-4 text-xs font-extrabold transition ${
                      copiedMode === "link"
                        ? "bg-emerald-400 text-slate-950 shadow-[0_0_24px_rgba(52,211,153,0.6)]"
                        : "bg-gradient-to-r from-cyan-400 to-indigo-400 text-slate-950 shadow-[0_8px_24px_rgba(56,189,248,0.35)] hover:-translate-y-0.5 hover:brightness-110"
                    }`}
                  >
                    {copiedMode === "link" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    {copiedMode === "link" ? "Link Copied!" : "Copy Invite Link"}
                  </button>
                </div>
              </div>

              {/* Secondary Copy Code / Share / Copy Message Bar */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => copyValue("code")}
                  className="inline-flex h-9 items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3.5 text-xs font-extrabold text-white backdrop-blur-xs transition hover:bg-white/20"
                >
                  {copiedMode === "code" ? (
                    <Check className="h-3.5 w-3.5 text-emerald-300" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-cyan-300" />
                  )}
                  Code: <span className="font-mono tracking-wider text-cyan-200">{referralCode}</span>
                </button>
                <button
                  type="button"
                  onClick={() => copyValue("invite_msg")}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 text-xs font-bold text-white backdrop-blur-xs transition hover:bg-white/20"
                >
                  {copiedMode === "invite_msg" ? (
                    <Check className="h-3.5 w-3.5 text-emerald-300" />
                  ) : (
                    <Zap className="h-3.5 w-3.5 text-amber-300" />
                  )}
                  {copiedMode === "invite_msg" ? "Message Copied!" : "Copy Share Text"}
                </button>
                <button
                  type="button"
                  onClick={shareInvite}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 text-xs font-bold text-white backdrop-blur-xs transition hover:bg-white/20"
                >
                  <Share2 className="h-3.5 w-3.5 text-fuchsia-300" /> Share
                </button>
                <a
                  href={`/signup?ref=${encodeURIComponent(referralCode)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/15 px-3 text-xs font-semibold text-indigo-100/85 transition hover:bg-white/10 hover:text-white"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Preview
                </a>
              </div>
            </div>

            {/* Right: Animated Network Ripple Constellation Card */}
            <div className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-white/15 bg-white/5 p-5 backdrop-blur-md">
              <div className="relative grid h-36 w-36 place-items-center" aria-hidden="true">
                <span className="animate-net-ripple absolute inset-2 rounded-full border border-cyan-300/45" />
                <span
                  className="animate-net-ripple absolute inset-2 rounded-full border border-fuchsia-300/40"
                  style={{ animationDelay: "-1.4s" }}
                />
                <div className="absolute inset-4 rounded-full border border-dashed border-white/20" />

                {/* Orbiting Downline Nodes */}
                <span className="absolute -top-0.5 left-1/2 -translate-x-1/2 rounded-full border border-cyan-300/50 bg-[#0f1f3f] px-2 py-0.5 text-[10px] font-extrabold text-cyan-200 shadow-md">
                  L01 · {activeLevels[0]?.sampleRatePct ?? 0}%
                </span>
                <span className="absolute bottom-1 left-0 rounded-full border border-indigo-300/50 bg-[#1a1848] px-2 py-0.5 text-[10px] font-extrabold text-indigo-200 shadow-md">
                  L02 · {activeLevels[1]?.sampleRatePct ?? 0}%
                </span>
                <span className="absolute bottom-1 right-0 rounded-full border border-fuchsia-300/50 bg-[#2c1545] px-2 py-0.5 text-[10px] font-extrabold text-fuchsia-200 shadow-md">
                  L03+
                </span>

                {/* Center YOU node */}
                <div className="relative grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-cyan-400 via-indigo-500 to-fuchsia-500 text-center shadow-[0_0_28px_rgba(99,102,241,0.7)] ring-2 ring-white/30">
                  <div>
                    <div className="text-[10px] font-extrabold uppercase opacity-90">YOU</div>
                    <div className="text-xs font-extrabold tabular-nums">
                      {teamSummary?.totalTeamMembers ?? (referrals?.length ?? 0)} Team
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid w-full grid-cols-2 gap-2 text-center text-xs">
                <div className="rounded-xl border border-white/10 bg-black/25 px-3 py-2">
                  <div className="text-base font-extrabold text-cyan-300 tabular-nums">
                    {referrals?.length ?? 0}
                  </div>
                  <div className="text-[11px] text-indigo-100/75">Direct Level 01</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/25 px-3 py-2">
                  <div className="text-base font-extrabold text-fuchsia-300 tabular-nums">
                    {teamSummary?.totalTeamMembers ?? (referrals?.length ?? 0)}
                  </div>
                  <div className="text-[11px] text-indigo-100/75">Full Downline</div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Active levels", String(activeLevels.length)],
          ["Combined depth rate", `${totalRate}%`],
          [
            teamSummary ? "Team deposit volume" : "Direct invites",
            teamSummary ? formatPkr(teamSummary.totalDepositedPaisa) : String(referrals?.length ?? 0),
          ],
          [
            teamSummary ? "Network earned" : "Commission trigger",
            teamSummary
              ? formatPkr(teamSummary.totalEarnedPaisa)
              : networkTrigger === "parrot_activation"
                ? "Parrot Activation"
                : networkTrigger === "none"
                  ? "Paused"
                  : "Deposit Approval",
          ],
        ].map(([label, val], idx) => (
          <div
            key={label}
            className="animate-dash-in dash-stat-card rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-xs"
            style={{ animationDelay: `${60 + idx * 55}ms` }}
          >
            <div className="text-xl font-extrabold tabular-nums">{val}</div>
            <div className="text-xs font-medium text-[var(--gray)]">{label}</div>
          </div>
        ))}
      </div>

      <section
        className="animate-dash-in relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#243b80] via-[#6941a5] to-[#b23b75] p-6 text-white shadow-md"
        style={{ animationDelay: "180ms" }}
      >
        <div
          aria-hidden="true"
          className="animate-bar-shimmer pointer-events-none absolute inset-x-0 top-0 h-1 opacity-75"
        />
        <div className="text-xs font-extrabold uppercase tracking-widest opacity-80">
          OBSIDRAX TEAM NETWORK
        </div>
        <h2 className="mt-1 text-2xl font-extrabold">{activeLevels.length}-Level Referral Structure</h2>
        <p className="mt-1 text-sm opacity-90">
          {networkTrigger === "none"
            ? "Referral tracking is active; automated referral commissions are currently paused."
            : networkTrigger === "parrot_activation"
              ? "Commissions trigger automatically when referrals commit verified funds into a Parrot tier."
              : "Commissions trigger automatically when referrals' approved bank deposits settle."}
          {networkRequireActiveSponsor
            ? " Uplines must hold an approved deposit or active Parrot tier to qualify."
            : ""}
        </p>
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section
          className="animate-dash-in rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5"
          style={{ animationDelay: "220ms" }}
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold">Network tier rates</h2>
              <p className="text-xs text-[var(--gray)]">
                Level 01 to Level {String(visibleLevels.length).padStart(2, "0")} breakdown · Click a row to inspect downline
              </p>
            </div>
          </div>
          <div className="divide-y divide-[var(--border)]">
            {visibleLevels.map((l, idx) => {
              const levelNum = Number(l.level.replace(/\D/g, "")) || idx + 1;
              const lvlStats = teamSummary?.levels.find((s) => s.levelNumber === levelNum) ?? teamSummary?.levels[idx];
              const isSelected = selectedLevelNum === levelNum;
              return (
                <button
                  key={l.level}
                  type="button"
                  onClick={() => setSelectedLevelNum(levelNum)}
                  className={`grid w-full grid-cols-[135px_1fr_56px] items-center gap-3 rounded-xl px-2 py-2.5 text-left transition ${
                    l.enabled === false ? "opacity-50" : "hover:bg-[var(--light)]/70"
                  } ${isSelected && teamSummary ? "bg-[var(--tint)]/60" : ""}`}
                >
                  <div>
                    <div className="text-sm font-extrabold">
                      {l.level} {l.enabled === false ? "(Off)" : ""}
                    </div>
                    <div className="text-xs text-[var(--gray)]">
                      {lvlStats
                        ? `${lvlStats.memberCount} member(s) · ${formatPkr(lvlStats.depositedPaisa)}`
                        : l.relationship}
                    </div>
                  </div>
                  <div className="relative h-2.5 overflow-hidden rounded-full bg-[var(--light)]">
                    <div
                      className="animate-bar-reveal relative h-full rounded-full bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500"
                      style={{
                        width: `${(l.sampleRatePct / maxRate) * 100}%`,
                        animationDelay: `${idx * 70}ms`,
                      }}
                    >
                      <div className="animate-bar-shimmer absolute inset-0" />
                    </div>
                  </div>
                  <div className="text-right text-sm font-extrabold tabular-nums">
                    {l.sampleRatePct}%
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section
          className="animate-dash-in rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5"
          style={{ animationDelay: "260ms" }}
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold">
                {teamSummary
                  ? `Level ${String(selectedLevelNum).padStart(2, "0")} Downline`
                  : "Your Level 01 Network"}
              </h2>
              <p className="text-xs text-[var(--gray)]">
                {teamSummary
                  ? "Inspect multi-level invited members & their deposit activity"
                  : "Members registered using your referral link"}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--primary)] px-3 py-1 text-[11px] font-extrabold text-[var(--on-primary)]">
              <Users className="h-3 w-3" /> YOU · L00
            </span>
          </div>

          {teamSummary && teamSummary.levels.length > 0 ? (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap gap-1.5">
                {teamSummary.levels.map((lvl) => (
                  <button
                    key={lvl.levelNumber}
                    type="button"
                    onClick={() => setSelectedLevelNum(lvl.levelNumber)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold ${
                      selectedLevelNum === lvl.levelNumber
                        ? "bg-[var(--primary)] text-[var(--on-primary)]"
                        : "border border-[var(--border)] bg-[var(--light)] text-[var(--gray)]"
                    }`}
                  >
                    L{String(lvl.levelNumber).padStart(2, "0")} ({lvl.memberCount})
                  </button>
                ))}
              </div>
              {(() => {
                const picked =
                  teamSummary.levels.find((l) => l.levelNumber === selectedLevelNum) ??
                  teamSummary.levels[0];
                if (!picked || picked.members.length === 0) {
                  return (
                    <div className="rounded-xl border border-dashed border-[var(--border)] p-4 text-center text-xs text-[var(--gray)]">
                      No members in {picked?.level || "this level"} yet. Share your invite link to expand your team.
                    </div>
                  );
                }
                return (
                  <div className="flex max-h-64 flex-col gap-2 overflow-y-auto pr-1">
                    {picked.members.map((m) => (
                      <div
                        key={m.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--light)] px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <b>{m.name}</b> <span className="text-[var(--gray)]">@{m.username}</span>
                          <div className="text-[11px] text-[var(--gray)]">
                            Deposits: <b>{formatPkr(m.depositedPaisa)}</b> · Active Parrots: <b>{m.activeParrots}</b>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant={m.status === "active" ? "ok" : "bad"}>{m.status}</Badge>
                          <span className="text-[var(--gray)]">
                            {new Date(m.joinedAt).toLocaleDateString("en-GB")}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          ) : (
            <div className="flex flex-col items-center py-2">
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
          )}
        </section>
      </div>

      {networkRewards && (
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-base font-extrabold">
                <Coins className="h-4 w-4 text-[var(--primary)]" /> Network Commission History
              </h2>
              <p className="text-xs text-[var(--gray)]">
                Automated upline commissions credited &amp; qualification audit records
              </p>
            </div>
          </div>
          {networkRewards.length === 0 ? (
            <p className="text-xs text-[var(--gray)]">No network commission events recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border)] text-[var(--gray)]">
                  <tr>
                    <th className="py-2 pr-3">Date</th>
                    <th className="py-2 pr-3">Level</th>
                    <th className="py-2 pr-3">Referral</th>
                    <th className="py-2 pr-3">Event</th>
                    <th className="py-2 pr-3 text-right">Reward</th>
                    <th className="py-2 text-right">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {networkRewards.slice(0, 25).map((r) => (
                    <tr key={r.id} className="border-b border-[var(--border)]/60">
                      <td className="py-2 pr-3 text-[var(--gray)]">
                        {new Date(r.createdAt).toLocaleString("en-GB")}
                      </td>
                      <td className="py-2 pr-3 font-bold">
                        L{String(r.level).padStart(2, "0")} ({r.ratePct}%)
                      </td>
                      <td className="py-2 pr-3 font-semibold">{r.sourceHandle}</td>
                      <td className="py-2 pr-3 text-[var(--gray)]">
                        {r.sourceEventType === "deposit_approve" ? "Deposit Approval" : "Parrot Activation"} ·{" "}
                        {formatPkr(r.baseAmountPaisa)}
                      </td>
                      <td className="py-2 pr-3 text-right font-extrabold text-[var(--ok-t)] tabular-nums">
                        +{formatPkr(r.rewardPaisa)}
                      </td>
                      <td className="py-2 text-right">
                        <Badge variant={r.status === "credited" ? "ok" : "wait"}>
                          {r.status === "credited" ? "credited" : r.skipReason || r.status}
                        </Badge>
                      </td>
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
