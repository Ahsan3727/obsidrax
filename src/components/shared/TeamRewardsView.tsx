"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Award, CheckCircle2, Flame, Pencil, Plus, RefreshCw, Save, Sparkles, Trash2, Trophy, Users, X } from "lucide-react";
import { useToast } from "@/components/Providers";
import { Badge } from "@/components/ui/Badge";
import { launchConfetti } from "@/components/ui/confetti";
import { formatPkr, type TeamRewardMilestoneConfig } from "@/lib/reference";
import type { TeamRewardClaimDTO, TeamRewardProgressItem, TeamRewardSummaryDTO } from "@/lib/store";

function useAnimatedValue(target: number, durationMs = 900): number {
  const [val, setVal] = useState(0);

  useEffect(() => {
    const startVal = 0;
    const startTime = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const elapsed = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - elapsed, 3);
      setVal(Math.round(startVal + (target - startVal) * eased));
      if (elapsed < 1) {
        raf = requestAnimationFrame(tick);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, durationMs]);

  return val;
}

function AnimatedFillBar({
  percent,
  accentColour,
  tall = false,
  completed = false,
}: {
  percent: number;
  accentColour: string;
  tall?: boolean;
  completed?: boolean;
}) {
  const [mountedPct, setMountedPct] = useState(0);
  const clamped = Math.max(0, Math.min(100, percent));

  useEffect(() => {
    const id = requestAnimationFrame(() => setMountedPct(clamped));
    return () => cancelAnimationFrame(id);
  }, [clamped]);

  return (
    <div
      className={`relative w-full overflow-hidden rounded-full border border-white/15 bg-black/25 p-1 ${
        tall ? "h-8" : "h-4"
      }`}
    >
      <div
        className="relative flex h-full items-center justify-end overflow-hidden rounded-full transition-[width] duration-1000 ease-out"
        style={{
          width: `${mountedPct}%`,
          minWidth: clamped > 0 ? (tall ? "1.75rem" : "0.75rem") : "0%",
          background: completed
            ? "linear-gradient(90deg, #059669 0%, #10b981 50%, #34d399 100%)"
            : `linear-gradient(90deg, ${accentColour}cc 0%, ${accentColour} 60%, #4cc9f0 100%)`,
        }}
      >
        <div className="animate-bar-shimmer pointer-events-none absolute inset-0" />
        {tall && clamped >= 12 && (
          <span className="relative z-10 pr-2.5 text-xs font-extrabold text-white drop-shadow tabular-nums">
            {clamped.toFixed(1)}%
          </span>
        )}
        {clamped > 0 && clamped < 100 && (
          <span className="animate-bar-glow absolute right-0 top-1/2 h-3/4 w-2 -translate-y-1/2 rounded-full bg-white/90" />
        )}
      </div>
    </div>
  );
}

export function TeamRewardsView({
  summary,
  adminTiers = [],
  adminBasis = "approved_deposits",
  adminClaims = [],
  canEdit = false,
  onSaved,
}: {
  summary?: TeamRewardSummaryDTO;
  adminTiers?: TeamRewardMilestoneConfig[];
  adminBasis?: "approved_deposits" | "parrot_activations";
  adminClaims?: TeamRewardClaimDTO[];
  canEdit?: boolean;
  onSaved?: () => void;
}) {
  const { pushToast } = useToast();
  const [editing, setEditing] = useState(false);
  const [basisDraft, setBasisDraft] = useState<"approved_deposits" | "parrot_activations">(adminBasis);
  const [tiersDraft, setTiersDraft] = useState<TeamRewardMilestoneConfig[]>(adminTiers);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [claimingId, setClaimingId] = useState("");

  useEffect(() => {
    setBasisDraft(adminBasis);
    setTiersDraft(adminTiers.map((m) => ({ ...m, enabled: m.enabled !== false })));
  }, [adminBasis, adminTiers]);

  const activeBasis = summary?.basis ?? adminBasis;
  const totalInvPaisa = summary?.totalTeamInvestmentPaisa ?? 0;
  const animatedInvPaisa = useAnimatedValue(totalInvPaisa, 1000);

  const heroMilestone: TeamRewardProgressItem | null = useMemo(() => {
    if (summary?.nextMilestone) return summary.nextMilestone;
    return null;
  }, [summary]);

  const animatedHeroRemaining = useAnimatedValue(heroMilestone?.remainingPaisa ?? 0, 1000);
  const claimsList = summary?.claims ?? adminClaims;

  function addMilestone() {
    if (tiersDraft.length >= 15) return;
    const prevMax = tiersDraft.length
      ? Math.max(...tiersDraft.map((t) => t.targetTeamInvestmentPkr))
      : 0;
    const nextTarget = prevMax > 0 ? prevMax * 2 : 100000;
    const nextReward = Math.max(500, Math.round(nextTarget * 0.05));
    setTiersDraft((prev) => [
      ...prev,
      {
        id: `TR-${Date.now().toString(36).toUpperCase()}-${prev.length + 1}`,
        title: `Milestone ${String(prev.length + 1).padStart(2, "0")}`,
        targetTeamInvestmentPkr: nextTarget,
        rewardPkr: nextReward,
        maxLevelDepth: 0,
        colour: "#16a085",
        icon: "🏆",
        enabled: true,
      },
    ]);
  }

  async function saveRewards(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/team-rewards", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ teamRewardBasis: basisDraft, teamRewardTiers: tiersDraft }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast(json.error || "Could not save team rewards.", "err");
        return;
      }
      pushToast("Team reward milestones saved cleanly.");
      setEditing(false);
      onSaved?.();
    } finally {
      setSaving(false);
    }
  }

  async function syncAllQualified() {
    setSyncing(true);
    try {
      const res = await fetch("/api/admin/team-rewards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "evaluate_all" }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast(json.error || "Sync failed.", "err");
        return;
      }
      pushToast(`Synced team milestones: ${json.awardedCount ?? 0} reward(s) awarded.`);
      onSaved?.();
    } finally {
      setSyncing(false);
    }
  }

  async function handleClaimMilestone(milestoneId: string) {
    setClaimingId(milestoneId);
    try {
      const res = await fetch("/api/member/team-rewards/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ milestoneId }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast(json.error || "Could not claim milestone.", "err");
        return;
      }
      launchConfetti();
      pushToast("Milestone reward credited straight into your wallet balance!");
      onSaved?.();
    } finally {
      setClaimingId("");
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight">
            <Trophy className="h-6 w-6 text-amber-500" /> Team Rewards
          </h1>
          <p className="text-sm text-[var(--gray)]">
            Track your team&apos;s cumulative{" "}
            <b>{activeBasis === "parrot_activations" ? "Parrot tier investment" : "approved deposit volume"}</b> toward unlockable bonus milestones.
          </p>
        </div>

        {canEdit && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={syncing}
              onClick={syncAllQualified}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3.5 text-xs font-bold"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
              {syncing ? "Syncing..." : "Sync Qualified Members"}
            </button>
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[var(--primary)] px-3.5 text-xs font-bold text-[var(--on-primary)]"
            >
              {editing ? <X className="h-3.5 w-3.5" /> : <Pencil className="h-3.5 w-3.5" />}
              {editing ? "Close Editor" : "Configure Team Rewards"}
            </button>
          </div>
        )}
      </div>

      {canEdit && editing && (
        <form
          onSubmit={saveRewards}
          className="flex flex-col gap-4 rounded-2xl border-2 border-[var(--primary)]/35 bg-[var(--card)] p-5 shadow-md"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
            <div>
              <h2 className="text-sm font-extrabold">Owner Team Reward Milestones Editor</h2>
              <p className="text-xs text-[var(--gray)]">
                Set team investment targets &amp; cash rewards. When a member&apos;s team completes the target, the reward credits automatically into their wallet.
              </p>
            </div>
            <button
              type="button"
              onClick={addMilestone}
              className="inline-flex h-9 items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--light)] px-3 text-xs font-bold"
            >
              <Plus className="h-3.5 w-3.5" /> Add Milestone
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold">Count Team Investment From</label>
              <select
                value={basisDraft}
                onChange={(e) => setBasisDraft(e.target.value as "approved_deposits" | "parrot_activations")}
                className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-xs font-bold"
              >
                <option value="approved_deposits">Approved Downline Deposits (PKR)</option>
                <option value="parrot_activations">Downline Parrot Tier Activations (PKR)</option>
              </select>
            </div>
          </div>

          {tiersDraft.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border)] p-5 text-center text-xs text-[var(--gray)]">
              No team reward milestones configured yet. Click <b>+ Add Milestone</b> to create your first target (e.g. PKR 100,000 target → PKR 5,000 reward).
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {tiersDraft.map((m, idx) => (
                <div
                  key={m.id}
                  className="grid grid-cols-1 gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--light)] p-3 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr_150px_110px_auto]"
                >
                  <div>
                    <label className="mb-1 block text-[11px] font-bold">Milestone Title *</label>
                    <input
                      required
                      value={m.title}
                      onChange={(e) => {
                        const next = [...tiersDraft];
                        next[idx] = { ...m, title: e.target.value };
                        setTiersDraft(next);
                      }}
                      placeholder="e.g. Bronze 100K Leader"
                      className="h-9 w-full rounded-lg border border-[var(--border)] bg-[var(--card)] px-2.5 text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold">Target Investment (PKR) *</label>
                    <input
                      required
                      type="number"
                      min={100}
                      value={m.targetTeamInvestmentPkr}
                      onChange={(e) => {
                        const next = [...tiersDraft];
                        next[idx] = { ...m, targetTeamInvestmentPkr: Number(e.target.value) || 100 };
                        setTiersDraft(next);
                      }}
                      className="h-9 w-full rounded-lg border border-[var(--border)] bg-[var(--card)] px-2.5 text-xs font-bold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold">Reward Amount (PKR) *</label>
                    <input
                      required
                      type="number"
                      min={1}
                      value={m.rewardPkr}
                      onChange={(e) => {
                        const next = [...tiersDraft];
                        next[idx] = { ...m, rewardPkr: Number(e.target.value) || 1 };
                        setTiersDraft(next);
                      }}
                      className="h-9 w-full rounded-lg border border-[var(--border)] bg-[var(--card)] px-2.5 text-xs font-bold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold">Level Scope</label>
                    <select
                      value={m.maxLevelDepth}
                      onChange={(e) => {
                        const next = [...tiersDraft];
                        next[idx] = { ...m, maxLevelDepth: Number(e.target.value) || 0 };
                        setTiersDraft(next);
                      }}
                      className="h-9 w-full rounded-lg border border-[var(--border)] bg-[var(--card)] px-2 text-xs font-bold"
                    >
                      <option value={0}>All Active Levels</option>
                      <option value={1}>Level 01 Only</option>
                      <option value={2}>Levels 01–02</option>
                      <option value={3}>Levels 01–03</option>
                      <option value={5}>Levels 01–05</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold">Color / Icon</label>
                    <div className="flex gap-1">
                      <input
                        type="color"
                        value={m.colour}
                        onChange={(e) => {
                          const next = [...tiersDraft];
                          next[idx] = { ...m, colour: e.target.value };
                          setTiersDraft(next);
                        }}
                        className="h-9 w-9 cursor-pointer rounded-lg border border-[var(--border)] bg-[var(--card)] p-0.5"
                      />
                      <input
                        value={m.icon}
                        onChange={(e) => {
                          const next = [...tiersDraft];
                          next[idx] = { ...m, icon: e.target.value };
                          setTiersDraft(next);
                        }}
                        aria-label="Milestone emoji"
                        className="h-9 w-11 rounded-lg border border-[var(--border)] bg-[var(--card)] text-center text-sm"
                      />
                    </div>
                  </div>
                  <div className="flex items-end justify-end gap-2 pb-0.5">
                    <label className="flex items-center gap-1 text-xs font-bold">
                      <input
                        type="checkbox"
                        checked={m.enabled !== false}
                        onChange={(e) => {
                          const next = [...tiersDraft];
                          next[idx] = { ...m, enabled: e.target.checked };
                          setTiersDraft(next);
                        }}
                      />
                      Active
                    </label>
                    <button
                      type="button"
                      onClick={() => setTiersDraft((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label={`Remove ${m.title}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--card)] text-[var(--bad-t)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[var(--primary)] px-5 text-xs font-bold text-[var(--on-primary)] disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving ? "Saving..." : "Save Team Reward Milestones"}
            </button>
          </div>
        </form>
      )}

      {summary && (
        <>
          <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#071f24] via-[#0c4a46] to-[#11224e] p-6 text-white shadow-xl">
            <div
              aria-hidden="true"
              className="animate-orb pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-emerald-400/20 blur-xl"
            />
            <div
              aria-hidden="true"
              className="animate-orb pointer-events-none absolute -bottom-12 left-16 h-36 w-36 rounded-full bg-cyan-400/20 blur-xl"
              style={{ animationDelay: "-3.5s" }}
            />

            <div className="relative z-10 flex flex-col gap-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-emerald-300">
                    <Flame className="h-3.5 w-3.5" />
                    {heroMilestone
                      ? `${heroMilestone.icon} ${heroMilestone.title}`
                      : "Live Team Investment Gauge"}
                  </div>
                  <div className="mt-2.5 text-3xl font-extrabold tracking-tight tabular-nums sm:text-4xl">
                    {formatPkr(animatedInvPaisa)}
                  </div>
                  <p className="mt-1 text-xs text-slate-300">
                    Cumulative team investment across your network (
                    {activeBasis === "parrot_activations" ? "Parrot activations" : "approved deposits"})
                  </p>
                </div>

                {heroMilestone && (
                  <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-right backdrop-blur-xs">
                    <div className="text-[11px] font-bold uppercase text-cyan-200">
                      {heroMilestone.status === "claimed"
                        ? "Highest Target Achieved"
                        : heroMilestone.status === "claimable"
                          ? "Reward Unlocked!"
                          : "Remaining Left"}
                    </div>
                    <div className="mt-0.5 text-2xl font-extrabold text-amber-300 tabular-nums">
                      {heroMilestone.remainingPaisa > 0
                        ? formatPkr(animatedHeroRemaining)
                        : heroMilestone.status === "claimable"
                          ? "Ready to Claim!"
                          : "100% Completed"}
                    </div>
                    <div className="mt-0.5 text-[11px] text-white/80 tabular-nums">
                      Target: {formatPkr(heroMilestone.targetPaisa)} · Reward:{" "}
                      <b className="text-emerald-300">+{formatPkr(heroMilestone.rewardPaisa)}</b>
                    </div>
                  </div>
                )}
              </div>

              {heroMilestone ? (
                <div className="flex flex-col gap-2">
                  <AnimatedFillBar
                    percent={heroMilestone.percent}
                    accentColour={heroMilestone.colour}
                    tall
                    completed={heroMilestone.status === "claimed" || heroMilestone.percent >= 100}
                  />
                  <div className="flex justify-between text-[11px] font-bold text-slate-300 tabular-nums">
                    <span>PKR 0</span>
                    <span>25% ({formatPkr(heroMilestone.targetPaisa * 0.25)})</span>
                    <span>50% ({formatPkr(heroMilestone.targetPaisa * 0.5)})</span>
                    <span>75% ({formatPkr(heroMilestone.targetPaisa * 0.75)})</span>
                    <span>100% ({formatPkr(heroMilestone.targetPaisa)})</span>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-white/15 bg-white/10 p-4 text-xs text-slate-200">
                  Admin has not configured Team Reward milestones yet. Check back soon as new investment targets open!
                </div>
              )}
            </div>
          </section>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ["Team Investment", formatPkr(summary.totalTeamInvestmentPaisa)],
              ["Rewards Unlocked", `${summary.claims.length} / ${summary.milestones.length}`],
              ["Team Rewards Earned", formatPkr(summary.totalTeamRewardEarnedPaisa)],
              [
                "Next Left to Goal",
                heroMilestone ? formatPkr(heroMilestone.remainingPaisa) : "—",
              ],
            ].map(([label, val]) => (
              <div
                key={label}
                className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-xs"
              >
                <div className="text-lg font-extrabold tabular-nums">{val}</div>
                <div className="text-xs font-medium text-[var(--gray)]">{label}</div>
              </div>
            ))}
          </div>

          <section className="flex flex-col gap-3">
            <h2 className="flex items-center gap-2 text-base font-extrabold">
              <Award className="h-4 w-4 text-[var(--primary)]" /> All Team Reward Milestones
            </h2>
            {summary.milestones.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--card)] p-6 text-center text-xs text-[var(--gray)]">
                No active milestone targets configured yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {summary.milestones.map((m) => (
                  <article
                    key={m.id}
                    style={{ borderTopColor: m.colour }}
                    className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] border-t-4 bg-[var(--card)] p-5 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--light)] text-xl">
                          {m.icon}
                        </span>
                        <div>
                          <div className="text-sm font-extrabold">{m.title}</div>
                          <div className="text-[11px] text-[var(--gray)]">
                            {m.maxLevelDepth > 0 ? `Levels 01–${String(m.maxLevelDepth).padStart(2, "0")}` : "All Active Network Levels"} · Reward:{" "}
                            <b className="text-[var(--ok-t)]">+{formatPkr(m.rewardPaisa)}</b>
                          </div>
                        </div>
                      </div>
                      <Badge
                        variant={
                          m.status === "claimed" ? "ok" : m.status === "claimable" ? "info" : "wait"
                        }
                      >
                        {m.status === "claimed"
                          ? "Rewarded"
                          : m.status === "claimable"
                            ? "Unlocked!"
                            : `${m.percent}%`}
                      </Badge>
                    </div>

                    <AnimatedFillBar
                      percent={m.percent}
                      accentColour={m.colour}
                      completed={m.status === "claimed" || m.percent >= 100}
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                      <span className="font-bold">
                        {formatPkr(m.currentPaisa)}{" "}
                        <span className="font-normal text-[var(--gray)]">
                          / {formatPkr(m.targetPaisa)}
                        </span>
                      </span>
                      {m.status === "claimed" ? (
                        <span className="inline-flex items-center gap-1 font-extrabold text-[var(--ok-t)]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Credited {m.awardedAt ? new Date(m.awardedAt).toLocaleDateString("en-GB") : ""}
                        </span>
                      ) : m.status === "claimable" ? (
                        <button
                          type="button"
                          disabled={claimingId === m.id}
                          onClick={() => handleClaimMilestone(m.id)}
                          className="inline-flex h-8 items-center gap-1 rounded-lg bg-[var(--ok-t)] px-3 text-xs font-extrabold text-white"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          {claimingId === m.id ? "Claiming..." : `Claim +${formatPkr(m.rewardPaisa)}`}
                        </button>
                      ) : (
                        <span className="font-extrabold text-[var(--primary)]">
                          {formatPkr(m.remainingPaisa)} left
                        </span>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
            <h2 className="mb-3 flex items-center gap-2 text-base font-extrabold">
              <Users className="h-4 w-4 text-[var(--primary)]" /> Top Team Contributors
            </h2>
            {summary.topContributors.length === 0 ? (
              <p className="text-xs text-[var(--gray)]">
                No team investment volume recorded yet. Once referrals make approved deposits, their contribution fills your bars here.
              </p>
            ) : (
              <div className="divide-y divide-[var(--border)] text-xs">
                {summary.topContributors.map((c) => (
                  <div key={c.id} className="flex items-center justify-between gap-2 py-2.5">
                    <div>
                      <b>{c.name}</b> <span className="text-[var(--gray)]">@{c.username}</span>{" "}
                      <Badge variant="info">L{String(c.level).padStart(2, "0")}</Badge>
                    </div>
                    <div className="font-extrabold text-[var(--primary)] tabular-nums">
                      {formatPkr(c.investmentPaisa)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {!summary && (
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
          <h2 className="mb-3 text-base font-extrabold">
            Configured Milestones ({adminTiers.length}) · Basis:{" "}
            {adminBasis === "parrot_activations" ? "Parrot Activations" : "Approved Deposits"}
          </h2>
          {adminTiers.length === 0 ? (
            <p className="text-xs text-[var(--gray)]">
              No team reward milestones configured yet. Click <b>Configure Team Rewards</b> above to create milestones.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {adminTiers.map((m) => (
                <div
                  key={m.id}
                  style={{ borderTopColor: m.colour }}
                  className={`rounded-xl border border-[var(--border)] border-t-4 bg-[var(--light)] p-4 text-xs ${
                    m.enabled === false ? "opacity-50" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold">
                      {m.icon} {m.title}
                    </span>
                    <Badge variant={m.enabled === false ? "bad" : "ok"}>
                      {m.enabled === false ? "Paused" : "Active"}
                    </Badge>
                  </div>
                  <div className="mt-2 font-bold">Target: PKR {m.targetTeamInvestmentPkr.toLocaleString("en-PK")}</div>
                  <div className="font-extrabold text-[var(--ok-t)]">
                    Reward: +PKR {m.rewardPkr.toLocaleString("en-PK")}
                  </div>
                  <div className="mt-1 text-[var(--gray)]">
                    Scope: {m.maxLevelDepth > 0 ? `Levels 01–${String(m.maxLevelDepth).padStart(2, "0")}` : "All Active Levels"}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
        <h2 className="mb-3 text-base font-extrabold">
          {summary ? "Your Team Reward Payouts" : `Platform Team Reward Payouts (${claimsList.length})`}
        </h2>
        {claimsList.length === 0 ? (
          <p className="text-xs text-[var(--gray)]">No milestone rewards awarded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border)] text-[var(--gray)]">
                <tr>
                  <th className="py-2 pr-3">Awarded At</th>
                  {!summary && <th className="py-2 pr-3">Leader</th>}
                  <th className="py-2 pr-3">Milestone</th>
                  <th className="py-2 pr-3 text-right">Achieved Volume</th>
                  <th className="py-2 text-right">Reward Paid</th>
                </tr>
              </thead>
              <tbody>
                {claimsList.slice(0, 30).map((c) => (
                  <tr key={c.id} className="border-b border-[var(--border)]/60">
                    <td className="py-2 pr-3 text-[var(--gray)]">
                      {new Date(c.awardedAt).toLocaleString("en-GB")}
                    </td>
                    {!summary && (
                      <td className="py-2 pr-3 font-bold">
                        {c.earnerName || c.earnerUserId}{" "}
                        {c.earnerHandle && <span className="font-normal text-[var(--gray)]">{c.earnerHandle}</span>}
                      </td>
                    )}
                    <td className="py-2 pr-3 font-bold">{c.milestoneTitle}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{formatPkr(c.achievedInvestmentPaisa)}</td>
                    <td className="py-2 text-right font-extrabold text-[var(--ok-t)] tabular-nums">
                      +{formatPkr(c.rewardPaisa)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
