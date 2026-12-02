"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { signOut } from "next-auth/react";
import {
  Bell,
  CheckCircle2,
  Feather,
  Gift,
  Headphones,
  HelpCircle,
  Home,
  KeyRound,
  Lock,
  LogOut,
  ShieldCheck,
  Ticket,
  UserCog,
  Users,
  Wallet,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { useTheme, useToast } from "@/components/Providers";
import { ParrotLabView } from "@/components/shared/ParrotLabView";
import { TeamNetworkView } from "@/components/shared/TeamNetworkView";
import type { FAQ_ITEMS, NetworkLevelConcept, ParrotConcept } from "@/lib/reference";
import type { AnnouncementDTO, SupportTicketDTO, UserDTO } from "@/lib/store";

type MemberTab =
  | "home"
  | "parrot-lab"
  | "team-network"
  | "promo"
  | "giveaways"
  | "support"
  | "profile"
  | "wallets"
  | "help";

interface MemberOverviewData {
  storageMode: "mongodb" | "sandbox";
  user: { id: string; name: string; email: string; username: string; role: string };
  settings: { siteName: string; supportEmail: string; supportHours: string; maintenanceMode: boolean };
  announcements: AnnouncementDTO[];
  giveaways: Array<{
    id: string;
    title: string;
    prize: string;
    winnersCount: number;
    closesAt: string;
    drawnAt: string | null;
    winnerNames: string[];
    entriesCount: number;
    entered: boolean;
  }>;
  tickets: SupportTicketDTO[];
  parrotConcepts: ParrotConcept[];
  networkLevels: NetworkLevelConcept[];
  faq: typeof FAQ_ITEMS;
}

const TABS: Array<{ id: MemberTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: "home", label: "Home", icon: Home },
  { id: "parrot-lab", label: "Parrot Lab", icon: Feather },
  { id: "team-network", label: "Team Network", icon: Users },
  { id: "promo", label: "Promo Centre", icon: Ticket },
  { id: "giveaways", label: "Lucky Draw", icon: Gift },
  { id: "support", label: "Support", icon: Headphones },
  { id: "profile", label: "Profile & Security", icon: UserCog },
  { id: "wallets", label: "Wallet Gate", icon: Wallet },
  { id: "help", label: "Help", icon: HelpCircle },
];

export function MemberConsole() {
  const { theme, toggleTheme } = useTheme();
  const { pushToast } = useToast();
  const [tab, setTab] = useState<MemberTab>("home");
  const [data, setData] = useState<MemberOverviewData | null>(null);
  const [profile, setProfile] = useState<UserDTO | null>(null);
  const [loading, setLoading] = useState(true);

  const [promoCode, setPromoCode] = useState("");
  const [promoResult, setPromoResult] = useState<{ ok: boolean; message: string } | null>(null);

  const [ticketSubject, setTicketSubject] = useState("");
  const [ticketMessage, setTicketMessage] = useState("");
  const [submittingTicket, setSubmittingTicket] = useState(false);

  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [curPw, setCurPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [otpInput, setOtpInput] = useState("");
  const [otpDevHint, setOtpDevHint] = useState("");

  const load = useCallback(async () => {
    try {
      const [ovRes, profRes] = await Promise.all([
        fetch("/api/member/overview", { cache: "no-store" }),
        fetch("/api/member/profile", { cache: "no-store" }),
      ]);
      if (!ovRes.ok) throw new Error("Failed to load overview");
      const json = (await ovRes.json()) as MemberOverviewData;
      setData(json);
      if (profRes.ok) {
        const pj = await profRes.json();
        setProfile(pj.user);
        setEditName(pj.user?.name || "");
        setEditPhone(pj.user?.phone || "");
      }
    } catch {
      pushToast("Could not load member dashboard.", "err");
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    load();
  }, [load]);

  async function handlePromoCheck(e: React.FormEvent) {
    e.preventDefault();
    if (!promoCode.trim()) return;
    const res = await fetch("/api/member/promos/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: promoCode.trim() }),
    });
    const json = await res.json();
    setPromoResult({ ok: Boolean(json.ok), message: json.message || json.error || "Checked." });
  }

  async function handleEnterGiveaway(giveawayId: string) {
    const res = await fetch("/api/member/giveaways/enter", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ giveawayId }),
    });
    const json = await res.json();
    if (!res.ok) {
      pushToast(json.error || "Unable to enter.", "err");
      return;
    }
    pushToast("Free giveaway entry recorded.");
    load();
  }

  async function handleCreateTicket(e: React.FormEvent) {
    e.preventDefault();
    setSubmittingTicket(true);
    try {
      const res = await fetch("/api/member/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject: ticketSubject, message: ticketMessage }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast(json.error || "Failed to submit ticket.", "err");
        return;
      }
      setTicketSubject("");
      setTicketMessage("");
      pushToast("Support ticket created.");
      load();
    } finally {
      setSubmittingTicket(false);
    }
  }

  async function handleProfileSave(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/member/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: editName, phone: editPhone }),
    });
    const json = await res.json();
    if (!res.ok) {
      pushToast(json.error || "Could not update profile.", "err");
      return;
    }
    setProfile(json.user);
    pushToast("Profile saved.");
    load();
  }

  async function handlePasswordSave(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/auth/password", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword: curPw, newPassword: newPw }),
    });
    const json = await res.json();
    if (!res.ok) {
      pushToast(json.error || "Password update failed.", "err");
      return;
    }
    setCurPw("");
    setNewPw("");
    pushToast("Password updated.");
  }

  async function handleRequestOtp() {
    const res = await fetch("/api/member/otp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "request" }),
    });
    const json = await res.json();
    if (!res.ok) {
      pushToast(json.error || "OTP request failed.", "err");
      return;
    }
    setOtpDevHint(json.devCode ? `Dev preview code: ${json.devCode}` : "Verification code sent.");
    pushToast("6-digit verification challenge generated.");
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/member/otp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "verify", code: otpInput }),
    });
    const json = await res.json();
    if (!res.ok) {
      pushToast(json.error || "Verification failed.", "err");
      return;
    }
    setOtpInput("");
    setOtpDevHint("");
    pushToast("Account verification confirmed.");
    load();
  }

  if (loading || !data) {
    return (
      <div className="mx-auto max-w-5xl p-8 text-center text-sm text-[var(--gray)]">
        Loading OBSIDRAX member workspace...
      </div>
    );
  }

  const isAdmin = ["owner", "finance", "support"].includes(data.user.role);

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--card)]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-[#4361ee] to-[#3f37c9] font-extrabold text-white">
              O
            </div>
            <div>
              <div className="text-sm font-extrabold">{data.settings.siteName}</div>
              <div className="text-[11px] text-[var(--gray)]">@{data.user.username}</div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isAdmin && (
              <Link
                href="/admin"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--light)] px-3 text-xs font-bold"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-[var(--primary)]" />
                Admin
              </Link>
            )}
            <ThemeToggle />
            <button
              type="button"
              onClick={() => signOut({ callbackUrl: "/login" })}
              aria-label="Sign out"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--card)] text-[var(--gray)] hover:text-[var(--bad-t)]"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>

        <nav
          aria-label="Member sections"
          className="mx-auto flex max-w-6xl gap-1.5 overflow-x-auto px-4 pb-3"
        >
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  active
                    ? "bg-[var(--primary)] text-[var(--on-primary)]"
                    : "border border-[var(--border)] bg-[var(--card)] text-[var(--gray)] hover:text-[var(--text)]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl p-4 sm:p-6">
        {data.settings.maintenanceMode && (
          <div className="mb-5 rounded-xl bg-[var(--wait-bg)] p-3.5 text-sm font-semibold text-[var(--wait-t)]">
            Maintenance mode is active. Operations may be limited.
          </div>
        )}

        {tab === "home" && (
          <div className="flex flex-col gap-6">
            <section className="rounded-3xl border border-[var(--border)] bg-gradient-to-br from-[#071821] via-[#0c3a44] to-[#081321] p-6 text-white shadow-lg">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-extrabold tracking-widest text-teal-300">
                    OBSIDRAX DIGITAL CORE
                  </div>
                  <h1 className="mt-1 text-2xl font-extrabold">Welcome, {profile?.name || data.user.name}</h1>
                  <p className="mt-1 text-sm text-slate-200/85">
                    Explore informational concepts, check promo eligibility, enter free giveaways, or
                    manage your account &amp; support tickets.
                  </p>
                </div>
                <Badge variant="info">{data.storageMode === "mongodb" ? "MongoDB" : "Sandbox"}</Badge>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: "Parrot Lab", sub: "4 info tiers", target: "parrot-lab" as MemberTab },
                  { label: "Team Network", sub: "5-level display", target: "team-network" as MemberTab },
                  { label: "Promo Centre", sub: "Check vouchers", target: "promo" as MemberTab },
                  { label: "Free Lucky Draw", sub: `${data.giveaways.length} campaign(s)`, target: "giveaways" as MemberTab },
                ].map((tile) => (
                  <button
                    key={tile.label}
                    type="button"
                    onClick={() => setTab(tile.target)}
                    className="rounded-2xl border border-white/15 bg-white/10 p-3.5 text-left transition hover:bg-white/15"
                  >
                    <div className="text-sm font-extrabold">{tile.label}</div>
                    <div className="text-xs text-slate-200/75">{tile.sub}</div>
                  </button>
                ))}
              </div>
            </section>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                ["Account status", profile?.status || "active"],
                ["Referral code", profile?.referralCode || "—"],
                ["Support tickets", String(data.tickets.length)],
                ["Open giveaways", String(data.giveaways.filter((g) => !g.drawnAt).length)],
              ].map(([k, v]) => (
                <div key={k} className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4">
                  <div className="text-xs font-medium text-[var(--gray)]">{k}</div>
                  <div className="mt-1 text-lg font-extrabold capitalize">{v}</div>
                </div>
              ))}
            </div>

            <section className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
              <div className="mb-3 flex items-center gap-2">
                <Bell className="h-4 w-4 text-[var(--primary)]" />
                <h2 className="text-base font-extrabold">Official Announcements</h2>
              </div>
              <div className="flex flex-col gap-3">
                {data.announcements.map((a) => (
                  <div
                    key={a.id}
                    className="rounded-xl border border-[var(--border)] bg-[var(--light)] p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-extrabold">{a.title}</span>
                      {a.pinned && <Badge variant="info">Pinned</Badge>}
                    </div>
                    <p className="mt-1 text-sm text-[var(--gray)]">{a.body}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {tab === "parrot-lab" && <ParrotLabView concepts={data.parrotConcepts} />}
        {tab === "team-network" && <TeamNetworkView levels={data.networkLevels} />}

        {tab === "promo" && (
          <section className="mx-auto max-w-xl rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6">
            <h1 className="text-xl font-extrabold">Promo Code Centre</h1>
            <p className="mt-1 text-sm text-[var(--gray)]">
              Validate promo code eligibility against server rules (preview only; no cash payout).
            </p>
            <form onSubmit={handlePromoCheck} className="mt-4 flex gap-2">
              <input
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                placeholder="e.g. WELCOME100"
                className="h-11 flex-1 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm uppercase outline-none focus:border-[var(--primary)]"
              />
              <button
                type="submit"
                className="h-11 rounded-xl bg-[var(--primary)] px-4 text-sm font-bold text-[var(--on-primary)]"
              >
                Check
              </button>
            </form>
            {promoResult && (
              <div
                className={`mt-4 rounded-xl p-3.5 text-sm font-semibold ${
                  promoResult.ok
                    ? "bg-[var(--ok-bg)] text-[var(--ok-t)]"
                    : "bg-[var(--bad-bg)] text-[var(--bad-t)]"
                }`}
              >
                {promoResult.message}
              </div>
            )}
          </section>
        )}

        {tab === "giveaways" && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {data.giveaways.map((g) => (
              <article
                key={g.id}
                className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-extrabold">{g.title}</h2>
                    <p className="text-sm text-[var(--gray)]">{g.prize}</p>
                  </div>
                  <Badge variant={g.drawnAt ? "ok" : "info"}>{g.drawnAt ? "Drawn" : "Free Entry"}</Badge>
                </div>
                <div className="text-xs text-[var(--gray)]">
                  Entries: <b>{g.entriesCount}</b> · Winners: <b>{g.winnersCount}</b>
                </div>
                {g.drawnAt ? (
                  <div className="rounded-xl bg-[var(--ok-bg)] p-3 text-xs font-bold text-[var(--ok-t)]">
                    Winners: {g.winnerNames.join(", ")}
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={g.entered}
                    onClick={() => handleEnterGiveaway(g.id)}
                    className="mt-auto h-10 rounded-xl bg-[var(--primary)] px-4 text-sm font-bold text-[var(--on-primary)] disabled:opacity-50"
                  >
                    {g.entered ? "Already Entered" : "Enter Free Giveaway"}
                  </button>
                )}
              </article>
            ))}
          </div>
        )}

        {tab === "support" && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <section className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
              <h1 className="text-lg font-extrabold">Open Support Ticket</h1>
              <form onSubmit={handleCreateTicket} className="mt-4 flex flex-col gap-3">
                <input
                  required
                  value={ticketSubject}
                  onChange={(e) => setTicketSubject(e.target.value)}
                  placeholder="Subject"
                  className="h-10 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm outline-none focus:border-[var(--primary)]"
                />
                <textarea
                  required
                  rows={4}
                  value={ticketMessage}
                  onChange={(e) => setTicketMessage(e.target.value)}
                  placeholder="Describe your question..."
                  className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-3 text-sm outline-none focus:border-[var(--primary)]"
                />
                <button
                  type="submit"
                  disabled={submittingTicket}
                  className="h-10 rounded-xl bg-[var(--primary)] px-4 text-sm font-bold text-[var(--on-primary)] disabled:opacity-60"
                >
                  {submittingTicket ? "Submitting..." : "Submit Ticket"}
                </button>
              </form>
            </section>

            <section className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
              <h2 className="text-lg font-extrabold">Your Tickets</h2>
              <div className="mt-3 flex flex-col gap-3">
                {data.tickets.length === 0 ? (
                  <p className="text-sm text-[var(--gray)]">No support tickets yet.</p>
                ) : (
                  data.tickets.map((t) => (
                    <div key={t.id} className="rounded-xl border border-[var(--border)] bg-[var(--light)] p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold">{t.subject}</span>
                        <Badge variant={t.status === "resolved" ? "ok" : "wait"}>{t.status}</Badge>
                      </div>
                      <p className="mt-1 text-xs text-[var(--gray)]">
                        {t.messages[t.messages.length - 1]?.text}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        )}

        {tab === "profile" && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <form
              onSubmit={handleProfileSave}
              className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5"
            >
              <h1 className="text-lg font-extrabold">Account Profile</h1>
              <div>
                <label className="mb-1 block text-xs font-bold">Full name</label>
                <input
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold">Mobile number</label>
                <input
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
                />
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="submit"
                  className="h-10 rounded-xl bg-[var(--primary)] px-4 text-sm font-bold text-[var(--on-primary)]"
                >
                  Save Profile
                </button>
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="h-10 rounded-xl border border-[var(--border)] px-4 text-sm font-bold"
                >
                  Theme: {theme}
                </button>
              </div>
            </form>

            <div className="flex flex-col gap-5">
              <form
                onSubmit={handlePasswordSave}
                className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5"
              >
                <h2 className="flex items-center gap-2 text-base font-extrabold">
                  <KeyRound className="h-4 w-4 text-[var(--primary)]" /> Change Password
                </h2>
                <input
                  required
                  type="password"
                  value={curPw}
                  onChange={(e) => setCurPw(e.target.value)}
                  placeholder="Current password"
                  className="h-10 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
                />
                <input
                  required
                  type="password"
                  minLength={8}
                  value={newPw}
                  onChange={(e) => setNewPw(e.target.value)}
                  placeholder="New password (8+ chars)"
                  className="h-10 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
                />
                <button
                  type="submit"
                  className="h-10 rounded-xl bg-[var(--primary)] px-4 text-sm font-bold text-[var(--on-primary)]"
                >
                  Update Password
                </button>
              </form>

              <section className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
                <h2 className="flex items-center gap-2 text-base font-extrabold">
                  <CheckCircle2 className="h-4 w-4 text-[var(--primary)]" /> Server-Hashed OTP Verification
                </h2>
                <p className="text-xs text-[var(--gray)]">
                  Generates a cryptographically random 6-digit challenge hashed with HMAC-SHA256
                  (10-minute TTL, max 5 attempts).
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleRequestOtp}
                    className="h-9 rounded-xl border border-[var(--border)] bg-[var(--light)] px-3.5 text-xs font-bold"
                  >
                    Request OTP
                  </button>
                  {otpDevHint && <span className="self-center text-xs font-bold text-[var(--primary)]">{otpDevHint}</span>}
                </div>
                <form onSubmit={handleVerifyOtp} className="flex gap-2">
                  <input
                    maxLength={6}
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ""))}
                    placeholder="Enter 6-digit code"
                    className="h-10 flex-1 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
                  />
                  <button
                    type="submit"
                    className="h-10 rounded-xl bg-[var(--primary)] px-4 text-sm font-bold text-[var(--on-primary)]"
                  >
                    Verify
                  </button>
                </form>
              </section>
            </div>
          </div>
        )}

        {tab === "wallets" && (
          <section className="mx-auto max-w-2xl rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6">
            <div className="flex items-center gap-3">
              <div className="grid h-11 w-11 place-items-center rounded-xl bg-[var(--wait-bg)] text-[var(--wait-t)]">
                <Lock className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-xl font-extrabold">Wallet, Deposit &amp; Withdrawal Gate</h1>
                <p className="text-xs text-[var(--gray)]">Phase 5 Financial Modules Disabled</p>
              </div>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-[var(--gray)]">
              Real-money deposits, withdrawals, fixed daily yields, and multi-level referral payouts
              are disabled in this codebase pending business-model verification and regulatory
              clearance.
            </p>
          </section>
        )}

        {tab === "help" && (
          <section className="mx-auto max-w-3xl rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6">
            <h1 className="text-xl font-extrabold">Frequently Asked Questions</h1>
            <div className="mt-4 divide-y divide-[var(--border)]">
              {data.faq.map((item) => (
                <div key={item.q} className="py-3.5">
                  <div className="font-bold">{item.q}</div>
                  <p className="mt-1 text-sm text-[var(--gray)]">{item.a}</p>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
