"use client";

import React, { useState } from "react";
import { Check, Copy, Users } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { NETWORK_LEVELS, type NetworkLevelConcept } from "@/lib/reference";

export function TeamNetworkView({
  levels = NETWORK_LEVELS,
  referralCode,
  referrals,
}: {
  levels?: NetworkLevelConcept[];
  referralCode?: string;
  referrals?: Array<{ id: string; name: string; username: string; status: string; joinedAt: string }>;
}) {
  const [copied, setCopied] = useState(false);
  const totalRate = levels.reduce((acc, l) => acc + l.sampleRatePct, 0);
  const maxRate = Math.max(...levels.map((l) => l.sampleRatePct), 1);

  function copyLink() {
    if (!referralCode || typeof window === "undefined") return;
    const url = `${window.location.origin}/signup?ref=${encodeURIComponent(referralCode)}`;
    navigator.clipboard.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Team Network</h1>
        <p className="text-sm text-[var(--gray)]">
          Invite new members with your referral code and track your 5-level network structure.
        </p>
      </div>

      {referralCode && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
          <div>
            <div className="text-xs font-extrabold uppercase text-[var(--gray)]">
              Your Invite Code
            </div>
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
          ["Network levels", String(levels.length)],
          ["Level 01 rate", "11%"],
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
        <h2 className="mt-1 text-2xl font-extrabold">5-Level Referral Structure</h2>
        <p className="mt-1 text-sm opacity-90">
          Track direct referrals across Level 01 through Level 05 tiers.
        </p>
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
          <div className="mb-3">
            <h2 className="text-base font-extrabold">5-Level tier rates</h2>
            <p className="text-xs text-[var(--gray)]">Level 01 to Level 05 breakdown</p>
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
