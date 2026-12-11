"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { signOut } from "next-auth/react";
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  Bell,
  Check,
  ChevronRight,
  Clock,
  Cog,
  Copy,
  CreditCard,
  Feather,
  FileText,
  Gift,
  Headphones,
  HelpCircle,
  Home,
  LayoutGrid,
  LogOut,
  Menu,
  ShieldCheck,
  Sparkles,
  Ticket,
  TrendingUp,
  Trophy,
  Upload,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { OutcomeStack, Sparkline } from "@/components/ui/Charts";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { launchConfetti } from "@/components/ui/confetti";
import { useTheme, useToast } from "@/components/Providers";
import { ParrotLabView, type ParrotEngineInfo } from "@/components/shared/ParrotLabView";
import { TeamNetworkView } from "@/components/shared/TeamNetworkView";
import { TeamRewardsView } from "@/components/shared/TeamRewardsView";
import { WhatsappCommunityCard } from "@/components/shared/WhatsappCommunityCard";
import {
  computeParrotAccrualState,
  formatPkr,
  type DepositAccountConfig,
  type FAQ_ITEMS,
  type NetworkLevelConcept,
  type ParrotConcept,
} from "@/lib/reference";
import type {
  AnnouncementDTO,
  DepositDTO,
  LedgerEntryDTO,
  NetworkRewardDTO,
  ParrotPositionDTO,
  PromoRedemptionDTO,
  SupportTicketDTO,
  TeamNetworkSummaryDTO,
  TeamRewardSummaryDTO,
  UserDTO,
  WalletDTO,
  WithdrawalDTO,
} from "@/lib/store";

type MemberTab =
  | "dashboard"
  | "wallets"
  | "deposit"
  | "withdraw"
  | "history"
  | "report"
  | "summary"
  | "parrot-lab"
  | "team-network"
  | "team-rewards"
  | "promo"
  | "giveaways"
  | "support"
  | "settings"
  | "help";

interface MemberOverviewData {
  storageMode: "mongodb" | "sandbox";
  cloudinaryConfigured: boolean;
  user: { id: string; name: string; email: string; username: string; role: string };
  referralCode: string;
  referrals: Array<{ id: string; name: string; username: string; status: string; joinedAt: string }>;
  wallet: WalletDTO;
  deposits: DepositDTO[];
  withdrawals: WithdrawalDTO[];
  ledger: LedgerEntryDTO[];
  promoRedemptions?: PromoRedemptionDTO[];
  banks: string[];
  settings: {
    siteName: string;
    supportEmail: string;
    supportHours: string;
    maintenanceMode: boolean;
    minDepositPkr: number;
    maxDepositPkr: number;
    minWithdrawPkr: number;
    depositFeePct: number;
    signupBonusPkr?: number;
    whatsappCommunityUrl?: string;
    whatsappCommunityTitle?: string;
    whatsappCommunitySubtitle?: string;
    whatsappCommunityEnabled?: boolean;
  };
  depositAccounts?: DepositAccountConfig[];
  announcements: AnnouncementDTO[];
  giveaways: Array<{
    id: string;
    title: string;
    prize: string;
    prizeType: "item" | "credit";
    creditAmount: number;
    eligibility: "all" | "active30";
    participationMode: "free" | "deposit_qualified" | "paid_balance";
    entryFeePkr: number;
    minDepositPkr: number;
    requireRealDepositBalance: boolean;
    maxEntries: number;
    maxTicketsPerUser: number;
    status: "draft" | "open" | "closed" | "drawn" | "cancelled";
    winnersCount: number;
    closesAt: string;
    drawnAt: string | null;
    cancelledAt: string | null;
    winnerNames: string[];
    entriesCount: number;
    ticketsCount: number;
    paidPoolPaisa: number;
    userTickets: number;
    entered: boolean;
  }>;
  tickets: SupportTicketDTO[];
  parrotConcepts: ParrotConcept[];
  networkLevels: NetworkLevelConcept[];
  parrotPositions?: ParrotPositionDTO[];
  networkRewards?: NetworkRewardDTO[];
  teamSummary?: TeamNetworkSummaryDTO;
  teamRewardSummary?: TeamRewardSummaryDTO;
  parrotEngine?: ParrotEngineInfo;
  faq: typeof FAQ_ITEMS;
}

const MENU: Array<{ id: MemberTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: "dashboard", label: "Dashboard", icon: Home },
  { id: "wallets", label: "All Wallets", icon: Wallet },
  { id: "deposit", label: "Deposit", icon: ArrowDownLeft },
  { id: "withdraw", label: "Withdraw", icon: ArrowUpRight },
  { id: "history", label: "Transaction History", icon: Clock },
  { id: "report", label: "Report", icon: BarChart3 },
  { id: "summary", label: "Summary", icon: FileText },
  { id: "parrot-lab", label: "Parrot Lab", icon: Feather },
  { id: "team-network", label: "Team Network", icon: Users },
  { id: "team-rewards", label: "Team Rewards", icon: Trophy },
  { id: "promo", label: "Promo Centre", icon: Ticket },
  { id: "giveaways", label: "Lucky Draw", icon: Gift },
  { id: "support", label: "Support", icon: Headphones },
  { id: "settings", label: "Settings", icon: Cog },
  { id: "help", label: "Help", icon: HelpCircle },
];

export function MemberConsole() {
  const { theme, toggleTheme } = useTheme();
  const { pushToast } = useToast();
  const [tab, setTab] = useState<MemberTab>("dashboard");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [data, setData] = useState<MemberOverviewData | null>(null);
  const [profile, setProfile] = useState<UserDTO | null>(null);
  const [loading, setLoading] = useState(true);

  // Deposit state
  const [depBank, setDepBank] = useState("HBL");
  const [selectedDepAccId, setSelectedDepAccId] = useState("");
  const [copiedAccId, setCopiedAccId] = useState("");
  const [depAccName, setDepAccName] = useState("");
  const [depAccNum, setDepAccNum] = useState("");
  const [depTxRef, setDepTxRef] = useState("");
  const [depAmt, setDepAmt] = useState("1000");
  const [depPromoCode, setDepPromoCode] = useState("");
  const [depPromoResult, setDepPromoResult] = useState<{
    ok: boolean;
    message: string;
    bonusPaisa?: number;
  } | null>(null);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<string>("");
  const [depSubmitting, setDepSubmitting] = useState(false);

  // Withdraw state
  const [wdBank, setWdBank] = useState("HBL");
  const [wdAccName, setWdAccName] = useState("");
  const [wdAccNum, setWdAccNum] = useState("");
  const [wdAmt, setWdAmt] = useState("50");
  const [wdSubmitting, setWdSubmitting] = useState(false);

  // History filter
  const [histFilter, setHistFilter] = useState<string>("");
  const [histQuery, setHistQuery] = useState<string>("");

  // Promo & Giveaway state
  const [promoCode, setPromoCode] = useState("");
  const [promoResult, setPromoResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [ticketQty, setTicketQty] = useState<Record<string, number>>({});

  // Support state
  const [ticketSubject, setTicketSubject] = useState("");
  const [ticketMessage, setTicketMessage] = useState("");
  const [submittingTicket, setSubmittingTicket] = useState(false);

  // Settings / Profile / Password state (NO OTP)
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [curPw, setCurPw] = useState("");
  const [newPw, setNewPw] = useState("");

  const load = useCallback(async () => {
    try {
      const [ovRes, profRes] = await Promise.all([
        fetch("/api/member/overview", { cache: "no-store" }),
        fetch("/api/member/profile", { cache: "no-store" }),
      ]);
      if (!ovRes.ok) throw new Error("Failed to load overview");
      const json = (await ovRes.json()) as MemberOverviewData;
      setData(json);
      if (json.depositAccounts?.length) {
        const firstAcc = json.depositAccounts[0]!;
        setSelectedDepAccId((prev) =>
          json.depositAccounts?.some((a) => a.id === prev) ? prev : firstAcc.id
        );
        if (json.banks?.includes(firstAcc.bankName)) {
          setDepBank((prev) => prev || firstAcc.bankName);
        }
      } else if (json.banks?.length && !json.banks.includes(depBank)) {
        setDepBank(json.banks[0]!);
      }
      if (profRes.ok) {
        const pj = await profRes.json();
        setProfile(pj.user);
        setEditName(pj.user?.name || "");
        setEditPhone(pj.user?.phone || "");
        setDepAccName((prev) => prev || pj.user?.name || "");
        setWdAccName((prev) => prev || pj.user?.name || "");
      }
    } catch {
      pushToast("Could not load member dashboard.", "err");
    } finally {
      setLoading(false);
    }
  }, [depBank, pushToast]);

  useEffect(() => {
    load();
  }, [load]);

  function onSelectReceipt(file: File | null) {
    setReceiptFile(file);
    if (!file) {
      setReceiptPreview("");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      pushToast("Receipt file must be 5 MB or smaller.", "err");
      setReceiptFile(null);
      setReceiptPreview("");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setReceiptPreview(typeof reader.result === "string" ? reader.result : "");
    reader.readAsDataURL(file);
  }

  async function handleDepositSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!data) return;
    if (!receiptFile) {
      pushToast("Please attach your bank transfer receipt photo.", "err");
      return;
    }
    const amountPkr = Number(depAmt);
    if (!amountPkr || amountPkr < data.settings.minDepositPkr || amountPkr > data.settings.maxDepositPkr) {
      pushToast(
        `Amount must be between PKR ${data.settings.minDepositPkr} and PKR ${data.settings.maxDepositPkr}.`,
        "err"
      );
      return;
    }

    setDepSubmitting(true);
    try {
      const signRes = await fetch("/api/uploads/sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ purpose: "deposit_receipt" }),
      });
      const signJson = await signRes.json();
      if (!signRes.ok) {
        pushToast(signJson.error || "Upload storage unavailable.", "err");
        return;
      }

      const signed = signJson.signed;
      const fd = new FormData();
      fd.append("file", receiptFile);
      fd.append("api_key", signed.apiKey);
      fd.append("timestamp", String(signed.timestamp));
      fd.append("folder", signed.folder);
      fd.append("type", signed.type);
      fd.append("signature", signed.signature);

      const upRes = await fetch(signed.uploadUrl, { method: "POST", body: fd });
      const upJson = await upRes.json();
      if (!upRes.ok || !upJson.public_id) {
        pushToast(upJson.error?.message || "Receipt upload to Cloudinary failed.", "err");
        return;
      }

      const depRes = await fetch("/api/member/deposit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bankName: depBank,
          accountName: depAccName,
          accountNumber: depAccNum,
          txRef: depTxRef,
          amountPkr,
          ...(selectedDepAccId ? { destinationAccountId: selectedDepAccId } : {}),
          ...(depPromoCode.trim() ? { promoCode: depPromoCode.trim() } : {}),
          receiptPublicId: upJson.public_id,
          receiptFormat: upJson.format || "png",
        }),
      });
      const depJson = await depRes.json();
      if (!depRes.ok) {
        pushToast(depJson.error || "Could not submit deposit.", "err");
        return;
      }

      pushToast(`Deposit ${depJson.deposit.txRef} submitted for admin review.`);
      setDepAccNum("");
      setDepTxRef("");
      setDepPromoCode("");
      setDepPromoResult(null);
      setReceiptFile(null);
      setReceiptPreview("");
      load();
    } catch {
      pushToast("Error uploading receipt or submitting deposit.", "err");
    } finally {
      setDepSubmitting(false);
    }
  }

  async function handleWithdrawSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!data) return;
    const amountPkr = Number(wdAmt);
    if (!amountPkr || amountPkr < data.settings.minWithdrawPkr) {
      pushToast(`Minimum withdrawal is PKR ${data.settings.minWithdrawPkr}.`, "err");
      return;
    }

    setWdSubmitting(true);
    try {
      const res = await fetch("/api/member/withdraw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bankName: wdBank,
          accountName: wdAccName,
          accountNumber: wdAccNum,
          amountPkr,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast(json.error || "Withdrawal failed.", "err");
        return;
      }
      pushToast("Withdrawal requested — funds placed on temporary hold until payout.");
      setWdAccNum("");
      load();
    } finally {
      setWdSubmitting(false);
    }
  }

  async function handleCheckDepositPromo() {
    const code = depPromoCode.trim();
    if (!code) {
      setDepPromoResult(null);
      return;
    }
    const amt = Number(depAmt);
    const res = await fetch("/api/member/promos/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code,
        ...(amt > 0 ? { depositAmountPkr: amt } : {}),
      }),
    });
    const json = await res.json();
    if (json.ok && json.promo?.type === "fixed") {
      setDepPromoResult({
        ok: false,
        message: `${json.promo.code} is an instant voucher — redeem it in Promo Centre for immediate PKR ${json.promo.value} credit.`,
      });
      return;
    }
    setDepPromoResult({
      ok: Boolean(res.ok && json.ok),
      message: json.message || json.error || "Checked promo code.",
      bonusPaisa: json.bonusPaisa,
    });
  }

  async function handlePromoCheck(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/member/promos/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: promoCode }),
    });
    const json = await res.json();
    setPromoResult({ ok: Boolean(json.ok), message: json.message || json.error || "Checked" });
  }

  async function handlePromoRedeem() {
    const res = await fetch("/api/member/promos/redeem", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: promoCode }),
    });
    const json = await res.json();
    setPromoResult({ ok: Boolean(res.ok && json.ok), message: json.message || json.error || "Processed" });
    if (res.ok && json.ok) {
      pushToast(json.message);
      launchConfetti();
      setPromoCode("");
      load();
    } else {
      pushToast(json.error || json.message || "Could not redeem promo.", "err");
    }
  }

  async function handleEnterGiveaway(giveawayId: string, tickets = 1) {
    const res = await fetch("/api/member/giveaways/enter", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ giveawayId, tickets }),
    });
    const json = await res.json();
    if (!res.ok) {
      pushToast(json.error || "Could not enter.", "err");
      return;
    }
    pushToast(json.message);
    launchConfetti();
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
        pushToast(json.error || "Could not create ticket.", "err");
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

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/member/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: editName, phone: editPhone }),
    });
    const json = await res.json();
    if (!res.ok) {
      pushToast(json.error || "Profile update failed.", "err");
      return;
    }
    setProfile(json.user);
    pushToast("Profile updated.");
    load();
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/auth/password", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword: curPw, newPassword: newPw }),
    });
    const json = await res.json();
    if (!res.ok) {
      pushToast(json.error || "Password change failed.", "err");
      return;
    }
    setCurPw("");
    setNewPw("");
    pushToast("Password updated securely.");
  }

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-[var(--bg)] text-sm text-[var(--gray)]">
        Loading OBSIDRAX workspace...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="grid min-h-screen place-items-center bg-[var(--bg)] p-6 text-center">
        <div className="max-w-sm rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6">
          <p className="font-bold">Could not load workspace.</p>
          <button
            type="button"
            onClick={load}
            className="mt-3 rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-bold text-[var(--on-primary)]"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const isAdmin =
    data.user.role === "owner" || data.user.role === "finance" || data.user.role === "support";
  const wallet = data.wallet;
  const depNum = Number(depAmt) || 0;
  const estDepFee = Math.round((depNum * data.settings.depositFeePct) / 100);
  const estDepNet = Math.max(0, depNum - estDepFee);

  const ledgerFiltered = data.ledger.filter(
    (e) =>
      (!histFilter || e.kind.startsWith(histFilter)) &&
      (!histQuery.trim() ||
        `${e.kind} ${e.referenceId} ${e.description}`.toLowerCase().includes(histQuery.toLowerCase()))
  );

  const promoSumPaisa = data.ledger
    .filter((l) => l.kind === "promo" || l.kind === "adjustment")
    .reduce((acc, l) => acc + l.amountPaisa, 0);

  const activeParrotList = (data.parrotPositions ?? []).filter((p) => p.status === "active");
  const parrotClaimablePaisa = activeParrotList.reduce(
    (sum, p) => sum + computeParrotAccrualState(p).claimablePaisa,
    0
  );
  const parrotAvgProgressPct =
    activeParrotList.length > 0
      ? Math.round(
          activeParrotList.reduce((sum, p) => sum + computeParrotAccrualState(p).progressPct, 0) /
            activeParrotList.length
        )
      : 0;
  const approvedDepCount = data.deposits.filter((d) => d.status === "approved").length;
  const pendingDepCount = data.deposits.filter((d) => d.status === "pending").length;
  const approvedWdCount = data.withdrawals.filter((w) => w.status === "approved").length;
  const pendingWdCount = data.withdrawals.filter((w) => w.status === "pending").length;
  const openDrawCount = data.giveaways.filter((g) => g.status === "open").length;
  const openTicketCount = data.tickets.filter((t) => t.status !== "resolved").length;
  const totalBonusAndRewardsPaisa =
    (wallet.totalParrotEarnedPaisa ?? 0) +
    (wallet.totalNetworkEarnedPaisa ?? 0) +
    (wallet.totalTeamRewardPaisa ?? 0) +
    (wallet.totalPromoCreditedPaisa ?? 0) +
    (wallet.totalWonPaisa ?? 0);
  const recentBalanceSpark =
    data.ledger.length >= 2
      ? [...data.ledger]
          .slice(0, 8)
          .reverse()
          .map((e) => Math.max(0, Math.round(e.balanceAfterPaisa / 100)))
      : [];
  const nextMilestone = data.teamRewardSummary?.nextMilestone ?? null;
  const nextMilestonePct = nextMilestone ? Math.min(100, Math.max(0, nextMilestone.percent)) : 0;

  async function copyMemberInviteLink() {
    const code = data?.referralCode?.trim();
    if (!code) return;
    const shareUrl =
      typeof window !== "undefined" ? `${window.location.origin}/signup?ref=${code}` : code;
    try {
      await navigator.clipboard.writeText(shareUrl);
      pushToast("Referral invite link copied!");
    } catch {
      pushToast(`Invite code: ${code}`, "info");
    }
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] pb-20 text-[var(--text)] lg:pb-8">
      {drawerOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50"
          onClick={() => setDrawerOpen(false)}
        />
      )}

      <aside
        aria-label="Member navigation drawer"
        className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col gap-3 overflow-y-auto border-r border-[var(--border)] bg-[var(--card)] p-4 transition-transform ${
          drawerOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-[#4361ee] to-[#3f37c9] font-extrabold text-white">
              O
            </div>
            <div>
              <div className="text-sm font-extrabold">{data.settings.siteName}</div>
              <div className="text-[11px] text-[var(--gray)]">@{data.user.username}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            className="rounded-lg p-1.5 text-[var(--gray)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex flex-1 flex-col gap-1">
          {MENU.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setDrawerOpen(false);
                }}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition ${
                  active
                    ? "bg-[var(--tint)] font-extrabold text-[var(--primary)]"
                    : "text-[var(--gray)] hover:text-[var(--text)]"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="flex items-center gap-2 rounded-xl border border-[var(--border)] px-3 py-2.5 text-xs font-bold text-[var(--bad-t)]"
        >
          <LogOut className="h-4 w-4" /> Sign Out
        </button>
      </aside>

      <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--bg)]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--card)]"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-[#4361ee] to-[#3f37c9] font-extrabold text-white">
              O
            </div>
            <div>
              <div className="text-sm font-extrabold">{data.settings.siteName}</div>
              <div className="text-[11px] font-semibold text-[var(--gray)]">
                Balance: <span className="text-[var(--text)]">{formatPkr(wallet.balancePaisa)}</span>
              </div>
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
          className="mx-auto hidden max-w-6xl gap-1.5 overflow-x-auto px-4 pb-3 lg:flex"
        >
          {MENU.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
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

        {tab === "dashboard" && (
          <div className="flex flex-col gap-5">
            {/* Top Welcome & Invite Ribbon */}
            <div className="animate-dash-in flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] px-4 py-3 shadow-xs">
              <div className="flex items-center gap-3">
                <span className="relative flex h-3 w-3 shrink-0" aria-hidden="true">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-3 w-3 rounded-full bg-emerald-500" />
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-sm font-extrabold">
                    <span>Welcome, {data.user.name}</span>
                    <span className="rounded-md bg-[var(--light)] px-2 py-0.5 text-[11px] font-bold text-[var(--gray)]">
                      @{data.user.username}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--gray)]">
                    Support hours: {data.settings.supportHours} · Deposit limit PKR{" "}
                    {data.settings.minDepositPkr.toLocaleString()}–{data.settings.maxDepositPkr.toLocaleString()} · Min withdraw PKR{" "}
                    {data.settings.minWithdrawPkr.toLocaleString()}
                  </p>
                </div>
              </div>

              {data.referralCode && (
                <div className="flex items-center gap-2">
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--light)] px-3 py-1.5 text-xs">
                    <span className="text-[var(--gray)]">Invite Code: </span>
                    <b className="font-mono tracking-wider text-[var(--primary)]">{data.referralCode}</b>
                  </div>
                  <button
                    type="button"
                    onClick={copyMemberInviteLink}
                    className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-[var(--primary)] px-3 text-xs font-bold text-[var(--on-primary)] transition hover:-translate-y-0.5"
                  >
                    <Copy className="h-3.5 w-3.5" /> Share Link
                  </button>
                </div>
              )}
            </div>

            {/* Hero Wallet Command Banner */}
            <section
              className="animate-dash-in relative overflow-hidden rounded-3xl border border-teal-400/20 bg-gradient-to-br from-[#071821] via-[#0c3a44] to-[#0b1930] p-6 text-white shadow-2xl"
              style={{ animationDelay: "50ms" }}
            >
              <div
                aria-hidden="true"
                className="animate-bar-shimmer pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-teal-300 via-cyan-400 to-indigo-400 opacity-80"
              />
              <div
                aria-hidden="true"
                className="animate-orb pointer-events-none absolute -right-10 -top-12 h-48 w-48 rounded-full bg-teal-400/20 blur-2xl"
              />
              <div
                aria-hidden="true"
                className="animate-orb pointer-events-none absolute -bottom-12 right-24 h-36 w-36 rounded-full bg-indigo-500/25 blur-2xl"
                style={{ animationDelay: "-3s" }}
              />

              <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-teal-300">
                    <Sparkles className="h-3.5 w-3.5" /> Primary PKR Wallet
                  </div>
                  <div className="mt-1.5 text-3xl font-extrabold tracking-tight tabular-nums sm:text-4xl">
                    {formatPkr(wallet.balancePaisa)}
                  </div>
                  <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-300">
                    <span>
                      {wallet.heldPaisa > 0
                        ? `${formatPkr(wallet.heldPaisa)} held pending payout`
                        : "Zero funds on hold"}
                    </span>
                    <span className="opacity-50">•</span>
                    <span>
                      {(wallet.lockedParrotPaisa ?? 0) > 0
                        ? `${formatPkr(wallet.lockedParrotPaisa ?? 0)} active in Parrot Lab`
                        : "Lifetime rewards: " + formatPkr(totalBonusAndRewardsPaisa)}
                    </span>
                  </p>
                </div>

                <div className="flex flex-col items-end gap-2">
                  <Badge variant="ok">Active Wallet</Badge>
                  <span className="rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-bold text-teal-100 backdrop-blur-xs">
                    {data.settings.depositFeePct}% deposit fee · Min wd PKR{" "}
                    {data.settings.minWithdrawPkr.toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="relative z-10 mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:max-w-2xl">
                <button
                  type="button"
                  onClick={() => setTab("deposit")}
                  className="group flex flex-col items-center gap-1.5 rounded-2xl border border-white/15 bg-white/10 p-3 text-xs font-extrabold backdrop-blur-xs transition duration-200 hover:-translate-y-0.5 hover:border-cyan-300/50 hover:bg-white/20"
                >
                  <ArrowDownLeft className="h-5 w-5 text-cyan-300 transition-transform group-hover:scale-110" />
                  Deposit
                </button>
                <button
                  type="button"
                  onClick={() => setTab("withdraw")}
                  className="group flex flex-col items-center gap-1.5 rounded-2xl border border-white/15 bg-white/10 p-3 text-xs font-extrabold backdrop-blur-xs transition duration-200 hover:-translate-y-0.5 hover:border-pink-300/50 hover:bg-white/20"
                >
                  <ArrowUpRight className="h-5 w-5 text-pink-300 transition-transform group-hover:scale-110" />
                  Withdraw
                </button>
                <button
                  type="button"
                  onClick={() => setTab("parrot-lab")}
                  className="group relative flex flex-col items-center gap-1.5 rounded-2xl border border-white/15 bg-white/10 p-3 text-xs font-extrabold backdrop-blur-xs transition duration-200 hover:-translate-y-0.5 hover:border-amber-300/50 hover:bg-white/20"
                >
                  {parrotClaimablePaisa > 0 && (
                    <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-emerald-400 ring-2 ring-[#071821]" />
                  )}
                  <Feather className="h-5 w-5 text-amber-300 transition-transform group-hover:scale-110" />
                  Parrot Lab
                </button>
                <button
                  type="button"
                  onClick={() => setTab("team-rewards")}
                  className="group flex flex-col items-center gap-1.5 rounded-2xl border border-white/15 bg-white/10 p-3 text-xs font-extrabold backdrop-blur-xs transition duration-200 hover:-translate-y-0.5 hover:border-emerald-300/50 hover:bg-white/20"
                >
                  <Trophy className="h-5 w-5 text-emerald-300 transition-transform group-hover:scale-110" />
                  Team Rewards
                </button>
              </div>
            </section>

            {/* Staggered 6-Card Financial Summary Grid */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {[
                {
                  label: "Available Balance",
                  value: formatPkr(wallet.balancePaisa),
                  sub: "Ready to withdraw",
                  icon: Wallet,
                  tone: "text-[var(--primary)] bg-[var(--tint)]",
                  target: "wallets" as MemberTab,
                },
                {
                  label: "Pending Hold",
                  value: formatPkr(wallet.heldPaisa),
                  sub: pendingWdCount > 0 ? `${pendingWdCount} payout queued` : "No payouts pending",
                  icon: Clock,
                  tone: "text-[var(--wait-t)] bg-[var(--wait-bg)]",
                  target: "withdraw" as MemberTab,
                },
                {
                  label: "Approved Deposits",
                  value: formatPkr(wallet.totalDepositedPaisa),
                  sub: `${approvedDepCount} verified deposit${approvedDepCount === 1 ? "" : "s"}`,
                  icon: ArrowDownLeft,
                  tone: "text-[var(--ok-t)] bg-[var(--ok-bg)]",
                  target: "deposit" as MemberTab,
                },
                {
                  label: "Parrot Earned",
                  value: formatPkr(wallet.totalParrotEarnedPaisa ?? 0),
                  sub: `${activeParrotList.length} active parrot${activeParrotList.length === 1 ? "" : "s"}`,
                  icon: Feather,
                  tone: "text-amber-500 bg-amber-500/15",
                  target: "parrot-lab" as MemberTab,
                },
                {
                  label: "Network Earned",
                  value: formatPkr(wallet.totalNetworkEarnedPaisa ?? 0),
                  sub: `${data.teamSummary?.totalTeamMembers ?? data.referrals.length} team member${(data.teamSummary?.totalTeamMembers ?? data.referrals.length) === 1 ? "" : "s"}`,
                  icon: Users,
                  tone: "text-sky-500 bg-sky-500/15",
                  target: "team-network" as MemberTab,
                },
                {
                  label: "Total Withdrawn",
                  value: formatPkr(wallet.totalWithdrawnPaisa),
                  sub: `${approvedWdCount} paid withdrawal${approvedWdCount === 1 ? "" : "s"}`,
                  icon: ArrowUpRight,
                  tone: "text-[var(--bad-t)] bg-[var(--bad-bg)]",
                  target: "history" as MemberTab,
                },
              ].map((card, idx) => {
                const Icon = card.icon;
                return (
                  <button
                    key={card.label}
                    type="button"
                    onClick={() => setTab(card.target)}
                    className="animate-dash-in dash-stat-card flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 text-left"
                    style={{ animationDelay: `${100 + idx * 55}ms` }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`grid h-8 w-8 place-items-center rounded-xl ${card.tone}`}>
                        <Icon className="h-4 w-4" />
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 text-[var(--gray)] opacity-60" />
                    </div>
                    <div className="mt-3">
                      <div className="text-base font-extrabold tabular-nums sm:text-lg">{card.value}</div>
                      <div className="text-xs font-bold text-[var(--text)]">{card.label}</div>
                      <div className="mt-0.5 text-[11px] text-[var(--gray)]">{card.sub}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Official WhatsApp Community Card */}
            <div className="animate-dash-in" style={{ animationDelay: "260ms" }}>
              <WhatsappCommunityCard
                url={data.settings.whatsappCommunityUrl}
                title={data.settings.whatsappCommunityTitle}
                subtitle={data.settings.whatsappCommunitySubtitle}
                enabled={data.settings.whatsappCommunityEnabled}
                onCopy={(msg) => pushToast(msg)}
              />
            </div>

            {/* Live Progress & Platform Pulse Grid */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
              {/* Parrot Lab Yield Snapshot */}
              <section
                className="animate-dash-in dash-stat-card flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5"
                style={{ animationDelay: "300ms" }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="flex items-center gap-2 text-sm font-extrabold">
                      <span className="grid h-8 w-8 place-items-center rounded-xl bg-amber-500/15 text-amber-500">
                        <Feather className="h-4 w-4" />
                      </span>
                      Parrot Lab Snapshot
                    </h2>
                    {parrotClaimablePaisa > 0 ? (
                      <Badge variant="ok">Yield Ready</Badge>
                    ) : (
                      <Badge variant="neu">{activeParrotList.length} Active</Badge>
                    )}
                  </div>

                  {activeParrotList.length > 0 ? (
                    <div className="mt-4 space-y-3">
                      <div className="grid grid-cols-2 gap-2.5 text-xs">
                        <div className="rounded-xl bg-[var(--light)] p-3">
                          <div className="text-[var(--gray)]">Staked Principal</div>
                          <div className="mt-0.5 text-sm font-extrabold tabular-nums">
                            {formatPkr(
                              activeParrotList.reduce((acc, p) => acc + p.amountPaisa, 0)
                            )}
                          </div>
                        </div>
                        <div className="rounded-xl bg-[var(--ok-bg)] p-3">
                          <div className="text-[var(--ok-t)]">Ready to Collect</div>
                          <div className="mt-0.5 text-sm font-extrabold text-[var(--ok-t)] tabular-nums">
                            {formatPkr(parrotClaimablePaisa)}
                          </div>
                        </div>
                      </div>
                      <div>
                        <div className="mb-1 flex items-center justify-between text-[11px] font-bold">
                          <span className="text-[var(--gray)]">Cycle progress (avg)</span>
                          <span className="tabular-nums">{parrotAvgProgressPct}%</span>
                        </div>
                        <div className="relative h-2.5 overflow-hidden rounded-full bg-[var(--light)]">
                          <div
                            className="animate-bar-reveal relative h-full rounded-full bg-gradient-to-r from-amber-500 to-emerald-500"
                            style={{ width: `${parrotAvgProgressPct}%` }}
                          >
                            <div className="animate-bar-shimmer absolute inset-0" />
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-4 rounded-xl bg-[var(--light)] p-3.5 text-xs leading-relaxed text-[var(--gray)]">
                      No active Parrot positions yet. {data.parrotConcepts.length} tiers available starting from{" "}
                      <b className="text-[var(--text)]">
                        {data.parrotConcepts[0] ? formatPkr(data.parrotConcepts[0].minPkr * 100) : "PKR 500"}
                      </b>
                      .
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setTab("parrot-lab")}
                  className="mt-4 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--light)] text-xs font-extrabold text-[var(--primary)] transition hover:bg-[var(--tint)]"
                >
                  {parrotClaimablePaisa > 0 ? "Collect Yield Now" : "Open Parrot Lab"} →
                </button>
              </section>

              {/* Team Network & Milestone Progress */}
              <section
                className="animate-dash-in dash-stat-card flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5"
                style={{ animationDelay: "360ms" }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="flex items-center gap-2 text-sm font-extrabold">
                      <span className="grid h-8 w-8 place-items-center rounded-xl bg-emerald-500/15 text-emerald-500">
                        <Trophy className="h-4 w-4" />
                      </span>
                      Team &amp; Milestone Goal
                    </h2>
                    <Badge variant={data.teamSummary?.isQualifiedSponsor ? "ok" : "info"}>
                      {data.teamSummary?.isQualifiedSponsor ? "Qualified Sponsor" : `${data.referrals.length} Direct`}
                    </Badge>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
                    <div className="rounded-xl bg-[var(--light)] p-3">
                      <div className="text-[var(--gray)]">Team Investment</div>
                      <div className="mt-0.5 text-sm font-extrabold tabular-nums">
                        {formatPkr(data.teamRewardSummary?.totalTeamInvestmentPaisa ?? 0)}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[var(--light)] p-3">
                      <div className="text-[var(--gray)]">Team Rewards Won</div>
                      <div className="mt-0.5 text-sm font-extrabold text-[var(--primary)] tabular-nums">
                        {formatPkr(data.teamRewardSummary?.totalTeamRewardEarnedPaisa ?? 0)}
                      </div>
                    </div>
                  </div>

                  {nextMilestone ? (
                    <div className="mt-3">
                      <div className="mb-1 flex items-center justify-between text-[11px] font-bold">
                        <span className="truncate text-[var(--text)]">
                          Next: {nextMilestone.icon} {nextMilestone.title}
                        </span>
                        <span className="shrink-0 text-[var(--primary)] tabular-nums">{nextMilestonePct}%</span>
                      </div>
                      <div className="relative h-2.5 overflow-hidden rounded-full bg-[var(--light)]">
                        <div
                          className="animate-bar-reveal relative h-full rounded-full bg-gradient-to-r from-[#4361ee] via-cyan-400 to-emerald-400"
                          style={{ width: `${nextMilestonePct}%` }}
                        >
                          <div className="animate-bar-shimmer absolute inset-0" />
                        </div>
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[11px] text-[var(--gray)]">
                        <span>{formatPkr(nextMilestone.remainingPaisa)} remaining</span>
                        <span className="font-bold text-[var(--ok-t)]">
                          Reward: {formatPkr(nextMilestone.rewardPaisa)}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-3 rounded-xl bg-[var(--light)] p-3 text-xs text-[var(--gray)]">
                      Total team network: <b className="text-[var(--text)]">{data.teamSummary?.totalTeamMembers ?? data.referrals.length}</b>{" "}
                      member{(data.teamSummary?.totalTeamMembers ?? data.referrals.length) === 1 ? "" : "s"}. Grow referrals to earn multi-level rewards.
                    </div>
                  )}
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setTab("team-network")}
                    className="inline-flex h-9 items-center justify-center rounded-xl border border-[var(--border)] text-xs font-bold transition hover:bg-[var(--light)]"
                  >
                    Network Tree
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab("team-rewards")}
                    className="inline-flex h-9 items-center justify-center rounded-xl bg-[var(--light)] text-xs font-extrabold text-[var(--primary)] transition hover:bg-[var(--tint)]"
                  >
                    Milestones →
                  </button>
                </div>
              </section>

              {/* Live Account Pulse */}
              <section
                className="animate-dash-in dash-stat-card flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5"
                style={{ animationDelay: "420ms" }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="flex items-center gap-2 text-sm font-extrabold">
                      <span className="grid h-8 w-8 place-items-center rounded-xl bg-[var(--tint)] text-[var(--primary)]">
                        <Activity className="h-4 w-4" />
                      </span>
                      Account Activity Pulse
                    </h2>
                    <Badge variant="info">Live</Badge>
                  </div>

                  <div className="mt-3 divide-y divide-[var(--border)] text-xs">
                    <button
                      type="button"
                      onClick={() => setTab("deposit")}
                      className="flex w-full items-center justify-between py-2.5 text-left transition hover:text-[var(--primary)]"
                    >
                      <span className="text-[var(--gray)]">Pending deposits</span>
                      <Badge variant={pendingDepCount > 0 ? "wait" : "neu"}>{pendingDepCount}</Badge>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab("withdraw")}
                      className="flex w-full items-center justify-between py-2.5 text-left transition hover:text-[var(--primary)]"
                    >
                      <span className="text-[var(--gray)]">Pending withdrawals</span>
                      <Badge variant={pendingWdCount > 0 ? "wait" : "neu"}>{pendingWdCount}</Badge>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab("giveaways")}
                      className="flex w-full items-center justify-between py-2.5 text-left transition hover:text-[var(--primary)]"
                    >
                      <span className="text-[var(--gray)]">Open lucky draws</span>
                      <Badge variant={openDrawCount > 0 ? "ok" : "neu"}>{openDrawCount}</Badge>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab("promo")}
                      className="flex w-full items-center justify-between py-2.5 text-left transition hover:text-[var(--primary)]"
                    >
                      <span className="text-[var(--gray)]">Promo &amp; bonus credits</span>
                      <span className="font-extrabold tabular-nums">
                        {formatPkr(promoSumPaisa + (wallet.totalPromoCreditedPaisa ?? 0))}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab("support")}
                      className="flex w-full items-center justify-between py-2.5 text-left transition hover:text-[var(--primary)]"
                    >
                      <span className="text-[var(--gray)]">Open support tickets</span>
                      <Badge variant={openTicketCount > 0 ? "info" : "ok"}>{openTicketCount}</Badge>
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setTab("summary")}
                  className="mt-3 inline-flex h-9 w-full items-center justify-center rounded-xl bg-[var(--light)] text-xs font-extrabold text-[var(--primary)] transition hover:bg-[var(--tint)]"
                >
                  Full Financial Summary →
                </button>
              </section>
            </div>

            {/* Recent Activity & Announcements */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <section
                className="animate-dash-in rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5"
                style={{ animationDelay: "460ms" }}
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="grid h-8 w-8 place-items-center rounded-xl bg-[var(--tint)] text-[var(--primary)]">
                      <TrendingUp className="h-4 w-4" />
                    </span>
                    <div>
                      <h2 className="text-base font-extrabold">Recent activity</h2>
                      <p className="text-[11px] text-[var(--gray)]">
                        Latest {Math.min(5, data.ledger.length)} of {data.ledger.length} ledger entries
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {recentBalanceSpark.length >= 2 && <Sparkline values={recentBalanceSpark} />}
                    <button
                      type="button"
                      onClick={() => setTab("history")}
                      className="text-xs font-bold text-[var(--primary)] hover:underline"
                    >
                      View all →
                    </button>
                  </div>
                </div>
                {data.ledger.length === 0 ? (
                  <p className="rounded-xl bg-[var(--light)] p-4 text-xs text-[var(--gray)]">
                    No ledger transactions yet. Submit a deposit or redeem a promo code to begin.
                  </p>
                ) : (
                  <ul className="divide-y divide-[var(--border)] text-xs">
                    {data.ledger.slice(0, 5).map((e) => {
                      const isCredit = e.amountPaisa >= 0;
                      return (
                        <li
                          key={e.id}
                          className="flex items-center justify-between gap-3 rounded-xl px-1.5 py-2.5 transition hover:bg-[var(--light)]/60"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span
                              className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg ${
                                isCredit
                                  ? "bg-[var(--ok-bg)] text-[var(--ok-t)]"
                                  : "bg-[var(--bad-bg)] text-[var(--bad-t)]"
                              }`}
                            >
                              {isCredit ? (
                                <ArrowDownLeft className="h-3.5 w-3.5" />
                              ) : (
                                <ArrowUpRight className="h-3.5 w-3.5" />
                              )}
                            </span>
                            <div className="min-w-0">
                              <div className="truncate font-bold">{e.description}</div>
                              <div className="text-[11px] text-[var(--gray)]">
                                {new Date(e.createdAt).toLocaleString("en-GB")}
                              </div>
                            </div>
                          </div>
                          <span
                            className={`shrink-0 font-extrabold tabular-nums ${
                              isCredit ? "text-[var(--ok-t)]" : "text-[var(--bad-t)]"
                            }`}
                          >
                            {isCredit ? "+" : ""}
                            {formatPkr(e.amountPaisa)}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              <section
                className="animate-dash-in rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5"
                style={{ animationDelay: "500ms" }}
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-base font-extrabold">
                    <span className="grid h-8 w-8 place-items-center rounded-xl bg-[var(--tint)] text-[var(--primary)]">
                      <Bell className="h-4 w-4" />
                    </span>
                    Announcements
                  </h2>
                  <Badge variant="neu">{data.announcements.length} Notice{data.announcements.length === 1 ? "" : "s"}</Badge>
                </div>
                {data.announcements.length === 0 ? (
                  <p className="rounded-xl bg-[var(--light)] p-4 text-xs text-[var(--gray)]">
                    No active announcements right now. Check the WhatsApp Community card above or Support for updates.
                  </p>
                ) : (
                  <div className="flex flex-col gap-3">
                    {data.announcements.map((a) => (
                      <div
                        key={a.id}
                        className={`rounded-xl border border-[var(--border)] bg-[var(--light)] p-3.5 transition hover:border-[var(--primary)]/35 ${
                          a.pinned ? "border-l-4 border-l-[var(--primary)]" : ""
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <b className="text-xs font-extrabold">{a.title}</b>
                          <div className="flex items-center gap-1.5">
                            <Badge variant={a.type === "security" ? "bad" : a.type === "promo" ? "ok" : "info"}>
                              {a.type}
                            </Badge>
                            {a.pinned && <Badge variant="info">Pinned</Badge>}
                          </div>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[var(--gray)]">{a.body}</p>
                        <div className="mt-1.5 text-[10px] text-[var(--gray)]">
                          {new Date(a.createdAt).toLocaleDateString("en-GB")}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        {tab === "wallets" && (
          <div className="flex flex-col gap-5">
            <div className="animate-dash-in flex flex-wrap items-end justify-between gap-3">
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight">All Wallets</h1>
                <p className="text-sm text-[var(--gray)]">
                  Real-time PKR balances, escrow holds, Parrot yield income, and referral rewards.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setTab("deposit")}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 text-xs font-extrabold text-[var(--on-primary)] shadow-md transition hover:-translate-y-0.5 hover:brightness-110"
                >
                  <ArrowDownLeft className="h-4 w-4" /> Deposit Funds
                </button>
                <button
                  type="button"
                  onClick={() => setTab("withdraw")}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--card)] px-4 text-xs font-extrabold transition hover:-translate-y-0.5 hover:border-[var(--primary)]"
                >
                  <ArrowUpRight className="h-4 w-4" /> Request Withdrawal
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div
                className="animate-dash-in dash-stat-card relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0d1c3d] via-[#2b44b8] to-[#3f37c9] p-6 text-white shadow-xl"
                style={{ animationDelay: "40ms" }}
              >
                <div
                  aria-hidden="true"
                  className="animate-bar-shimmer pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-cyan-300 via-white/80 to-indigo-300"
                />
                <div
                  aria-hidden="true"
                  className="animate-orb pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-cyan-400/25 blur-xl"
                />
                <div className="relative z-10 flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-cyan-200">
                    Primary PKR Wallet
                  </span>
                  <span className="grid h-8 w-8 place-items-center rounded-xl bg-white/15">
                    <Wallet className="h-4 w-4 text-cyan-200" />
                  </span>
                </div>
                <div className="relative z-10 mt-3 text-3xl font-extrabold tabular-nums">
                  {formatPkr(wallet.balancePaisa)}
                </div>
                <div className="relative z-10 mt-2 text-xs text-indigo-100/85">
                  Ready for verified withdrawals (Min PKR {data.settings.minWithdrawPkr.toLocaleString()})
                </div>
              </div>

              <div
                className="animate-dash-in dash-stat-card rounded-3xl border border-[var(--border)] bg-[var(--card)] p-6 shadow-xs"
                style={{ animationDelay: "100ms" }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[var(--gray)]">Held (Pending Payout)</span>
                  <span className="grid h-8 w-8 place-items-center rounded-xl bg-[var(--wait-bg)] text-[var(--wait-t)]">
                    <Clock className="h-4 w-4" />
                  </span>
                </div>
                <div className="mt-3 text-2xl font-extrabold tabular-nums">{formatPkr(wallet.heldPaisa)}</div>
                <div className="mt-2 text-xs text-[var(--gray)]">Automatically locked during withdrawal review</div>
              </div>

              <div
                className="animate-dash-in dash-stat-card rounded-3xl border border-[var(--border)] bg-[var(--card)] p-6 shadow-xs"
                style={{ animationDelay: "160ms" }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[var(--gray)]">Lifetime Approved Deposits</span>
                  <span className="grid h-8 w-8 place-items-center rounded-xl bg-[var(--ok-bg)] text-[var(--ok-t)]">
                    <ShieldCheck className="h-4 w-4" />
                  </span>
                </div>
                <div className="mt-3 text-2xl font-extrabold tabular-nums">
                  {formatPkr(wallet.totalDepositedPaisa)}
                </div>
                <div className="mt-2 text-xs text-[var(--gray)]">Net of {data.settings.depositFeePct}% platform fee</div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {[
                {
                  label: "Parrot Yields Collected",
                  val: formatPkr(wallet.totalParrotEarnedPaisa ?? 0),
                  color: "text-[var(--ok-t)]",
                  icon: Feather,
                  tone: "bg-amber-500/15 text-amber-500",
                  delay: "200ms",
                },
                {
                  label: "Team Network Commissions",
                  val: formatPkr(wallet.totalNetworkEarnedPaisa ?? 0),
                  color: "text-[var(--primary)]",
                  icon: Users,
                  tone: "bg-[var(--tint)] text-[var(--primary)]",
                  delay: "250ms",
                },
                {
                  label: (wallet.lockedParrotPaisa ?? 0) > 0 ? "Locked Parrot Principal" : "Approved Deposit Capacity Used",
                  val:
                    (wallet.lockedParrotPaisa ?? 0) > 0
                      ? formatPkr(wallet.lockedParrotPaisa ?? 0)
                      : formatPkr(wallet.totalParrotStakedRealPaisa ?? 0),
                  color: "text-[var(--text)]",
                  icon: Trophy,
                  tone: "bg-emerald-500/15 text-emerald-500",
                  delay: "300ms",
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.label}
                    style={{ animationDelay: item.delay }}
                    className="animate-dash-in dash-stat-card flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-xs"
                  >
                    <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${item.tone}`}>
                      <Icon className="h-5 w-5" />
                    </span>
                    <div>
                      <div className={`text-xl font-extrabold tabular-nums ${item.color}`}>{item.val}</div>
                      <div className="text-xs text-[var(--gray)]">{item.label}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === "deposit" && (
          <div className="flex flex-col gap-5">
            <div className="animate-dash-in">
              <h1 className="text-2xl font-extrabold tracking-tight">Deposit funds</h1>
              <p className="text-sm text-[var(--gray)]">
                Transfer to an official receiving account below, then submit your TID and payment slip.
              </p>
            </div>

            {!data.cloudinaryConfigured && data.storageMode === "mongodb" && (
              <div className="animate-dash-in rounded-xl bg-[var(--wait-bg)] p-3.5 text-xs font-semibold text-[var(--wait-t)]">
                Private Cloudinary upload storage is not configured in environment.
              </div>
            )}

            <section
              className="animate-dash-in rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-xs"
              style={{ animationDelay: "50ms" }}
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-extrabold">Step 1: Send Funds to Official Receiving Account</h2>
                  <p className="text-xs text-[var(--gray)]">
                    Transfer <b>PKR {data.settings.minDepositPkr.toLocaleString()} – {data.settings.maxDepositPkr.toLocaleString()}</b> to an active account below, then complete Step 2.
                  </p>
                </div>
                <Badge variant="info">
                  {data.depositAccounts?.length ?? 0} Active Account{(data.depositAccounts?.length ?? 0) === 1 ? "" : "s"}
                </Badge>
              </div>
              {!data.depositAccounts || data.depositAccounts.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--border)] p-4 text-center text-xs text-[var(--gray)]">
                  Admin has not configured official deposit account details yet. Ask Support before transferring funds.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {data.depositAccounts.map((acc, idx) => {
                    const picked = selectedDepAccId === acc.id;
                    return (
                      <div
                        key={acc.id}
                        style={{ animationDelay: `${80 + idx * 55}ms` }}
                        onClick={() => {
                          setSelectedDepAccId(acc.id);
                          if (data.banks.includes(acc.bankName)) {
                            setDepBank(acc.bankName);
                          }
                        }}
                        className={`animate-dash-in dash-stat-card flex cursor-pointer flex-col gap-2 rounded-2xl border p-4 text-xs ${
                          picked
                            ? "border-[var(--primary)] bg-[var(--tint)] ring-2 ring-[var(--primary)]/40"
                            : "border-[var(--border)] bg-[var(--light)]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <Badge variant={picked ? "info" : "ok"}>{acc.bankName}</Badge>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigator.clipboard.writeText(acc.accountNumber).catch(() => {});
                              setCopiedAccId(acc.id);
                              pushToast(`Copied ${acc.bankName} account number.`);
                              setTimeout(() => setCopiedAccId(""), 1800);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--card)] px-2.5 py-1 text-[11px] font-bold transition hover:border-[var(--primary)]"
                          >
                            {copiedAccId === acc.id ? <Check className="h-3 w-3 text-[var(--ok-t)]" /> : <Copy className="h-3 w-3" />}
                            {copiedAccId === acc.id ? "Copied" : "Copy No"}
                          </button>
                        </div>
                        <div className="text-sm font-extrabold">{acc.accountTitle}</div>
                        <div className="font-mono text-xs font-bold text-[var(--primary)]">{acc.accountNumber}</div>
                        {acc.iban && <div className="text-[11px] text-[var(--gray)]">IBAN: {acc.iban}</div>}
                        {acc.instructions && (
                          <div className="rounded-lg bg-[var(--card)]/70 p-2 text-[11px] text-[var(--gray)]">
                            {acc.instructions}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.1fr_1fr]">
              <form
                onSubmit={handleDepositSubmit}
                style={{ animationDelay: "120ms" }}
                className="animate-dash-in flex flex-col gap-3.5 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-xs"
              >
                <h2 className="text-base font-extrabold">Step 2: Submit Receipt &amp; Details</h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-extrabold">Bank / Wallet *</label>
                    <select
                      value={depBank}
                      onChange={(e) => setDepBank(e.target.value)}
                      className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
                    >
                      {data.banks.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-extrabold">Sender Account Title *</label>
                    <input
                      required
                      value={depAccName}
                      onChange={(e) => setDepAccName(e.target.value)}
                      placeholder="Account holder name"
                      className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-extrabold">Account / Mobile No *</label>
                    <input
                      required
                      value={depAccNum}
                      onChange={(e) => setDepAccNum(e.target.value)}
                      placeholder="IBAN or 03xx..."
                      className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-extrabold">Transaction ID (TID) *</label>
                    <input
                      required
                      value={depTxRef}
                      onChange={(e) => setDepTxRef(e.target.value)}
                      placeholder="Bank transaction ID"
                      className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm uppercase"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold">Amount (PKR) *</label>
                  <input
                    required
                    type="number"
                    min={data.settings.minDepositPkr}
                    max={data.settings.maxDepositPkr}
                    value={depAmt}
                    onChange={(e) => setDepAmt(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm font-bold tabular-nums"
                  />
                  <div className="mt-1 flex justify-between text-[11px] text-[var(--gray)]">
                    <span>
                      Limits: PKR {data.settings.minDepositPkr.toLocaleString()} –{" "}
                      {data.settings.maxDepositPkr.toLocaleString()}
                    </span>
                    <span>
                      Fee ({data.settings.depositFeePct}%): PKR {estDepFee} → Net{" "}
                      <b>PKR {estDepNet.toLocaleString()}</b>
                    </span>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold">
                    Deposit Bonus Promo Code (Optional)
                  </label>
                  <div className="flex gap-2">
                    <input
                      value={depPromoCode}
                      onChange={(e) => {
                        setDepPromoCode(e.target.value.toUpperCase());
                        setDepPromoResult(null);
                      }}
                      placeholder="Enter % boost code (e.g. BOOST10)"
                      className="h-10 flex-1 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm uppercase"
                    />
                    <button
                      type="button"
                      onClick={handleCheckDepositPromo}
                      className="h-10 rounded-xl border border-[var(--border)] bg-[var(--light)] px-3.5 text-xs font-bold transition hover:border-[var(--primary)]"
                    >
                      Check
                    </button>
                  </div>
                  {depPromoResult && (
                    <div
                      className={`mt-1.5 rounded-lg p-2 text-xs font-semibold ${
                        depPromoResult.ok
                          ? "bg-[var(--ok-bg)] text-[var(--ok-t)]"
                          : "bg-[var(--bad-bg)] text-[var(--bad-t)]"
                      }`}
                    >
                      {depPromoResult.message}
                    </div>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold">
                    Transaction Receipt Image * (JPG, PNG, WebP, max 5 MB)
                  </label>
                  <label className="group flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[var(--border)] bg-[var(--light)] p-5 text-center transition hover:border-[var(--primary)] hover:bg-[var(--tint)]/30">
                    <Upload className="h-6 w-6 text-[var(--primary)] transition-transform group-hover:-translate-y-0.5" />
                    <span className="text-xs font-bold">
                      {receiptFile ? receiptFile.name : "Click to upload payment receipt"}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => onSelectReceipt(e.target.files?.[0] ?? null)}
                    />
                  </label>
                  {receiptPreview && (
                    <div className="mt-2 overflow-hidden rounded-xl border border-[var(--border)]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={receiptPreview} alt="Receipt preview" className="max-h-44 w-full object-contain" />
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={depSubmitting}
                  className="h-11 rounded-xl bg-[var(--primary)] text-sm font-extrabold text-[var(--on-primary)] shadow-md transition hover:-translate-y-0.5 hover:brightness-110 disabled:opacity-60"
                >
                  {depSubmitting ? "Uploading Receipt & Submitting..." : "Submit Deposit Request"}
                </button>
              </form>

              <section
                style={{ animationDelay: "180ms" }}
                className="animate-dash-in rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-xs"
              >
                <h2 className="mb-3 text-base font-extrabold">Your Recent Deposits</h2>
                {data.deposits.length === 0 ? (
                  <p className="rounded-xl bg-[var(--light)] p-4 text-xs text-[var(--gray)]">No deposits submitted yet.</p>
                ) : (
                  <div className="divide-y divide-[var(--border)] text-xs">
                    {data.deposits.slice(0, 8).map((d) => (
                      <div
                        key={d.id}
                        className="flex items-center justify-between gap-2 rounded-xl px-1.5 py-3 transition hover:bg-[var(--light)]/60"
                      >
                        <div>
                          <div className="font-extrabold">
                            {formatPkr(d.netPaisa)}{" "}
                            <span className="font-normal text-[var(--gray)]">({d.bankName})</span>
                          </div>
                          <div className="text-[var(--gray)]">
                            {d.txRef} · {new Date(d.createdAt).toLocaleDateString("en-GB")}
                          </div>
                          {d.promoCode && (
                            <div className="text-[11px] font-bold text-[var(--ok-t)]">
                              Promo {d.promoCode} (+{formatPkr(d.promoBonusPaisa ?? 0)} bonus)
                            </div>
                          )}
                          {d.note && <div className="text-[11px] text-[var(--gray)]">Note: {d.note}</div>}
                        </div>
                        <Badge
                          variant={
                            d.status === "approved" ? "ok" : d.status === "rejected" ? "bad" : "wait"
                          }
                        >
                          {d.status}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        {tab === "withdraw" && (
          <div className="flex flex-col gap-5">
            {/* Hero Payout Banner */}
            <section className="animate-dash-in relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0c1936] via-[#1b3268] to-[#2e1b5b] p-5 text-white shadow-xl">
              <div
                aria-hidden="true"
                className="animate-bar-shimmer pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-cyan-300 via-pink-400 to-indigo-400"
              />
              <div
                aria-hidden="true"
                className="animate-orb pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-pink-500/20 blur-2xl"
              />
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-extrabold tracking-tight">Withdraw funds</h1>
                  <p className="mt-1 text-xs text-slate-200">
                    Available: <b className="text-white">{formatPkr(wallet.balancePaisa)}</b> · Held:{" "}
                    <b className="text-amber-300">{formatPkr(wallet.heldPaisa)}</b> · Minimum:{" "}
                    <b className="text-cyan-300">PKR {data.settings.minWithdrawPkr.toLocaleString()}</b>
                  </p>
                </div>
                <Badge variant="ok">Zero Withdrawal Fee</Badge>
              </div>
            </section>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.1fr_1fr]">
              <form
                onSubmit={handleWithdrawSubmit}
                style={{ animationDelay: "80ms" }}
                className="animate-dash-in flex flex-col gap-3.5 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-xs"
              >
                <div>
                  <label className="mb-1 block text-xs font-extrabold">Destination Bank / Wallet *</label>
                  <select
                    value={wdBank}
                    onChange={(e) => setWdBank(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
                  >
                    {data.banks.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-extrabold">Recipient Account Name *</label>
                  <input
                    required
                    value={wdAccName}
                    onChange={(e) => setWdAccName(e.target.value)}
                    placeholder="Account holder name"
                    className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-extrabold">Account / IBAN / Mobile No *</label>
                  <input
                    required
                    value={wdAccNum}
                    onChange={(e) => setWdAccNum(e.target.value)}
                    placeholder="Account number or IBAN"
                    className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-extrabold">Amount (PKR) *</label>
                  <input
                    required
                    type="number"
                    min={data.settings.minWithdrawPkr}
                    placeholder={String(data.settings.minWithdrawPkr)}
                    value={wdAmt}
                    onChange={(e) => setWdAmt(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm font-bold tabular-nums"
                  />
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {[
                      { label: `Min PKR ${data.settings.minWithdrawPkr}`, val: data.settings.minWithdrawPkr },
                      { label: "PKR 500", val: 500 },
                      { label: "PKR 1,000", val: 1000 },
                      { label: "Max Available", val: Math.floor(wallet.balancePaisa / 100) },
                    ]
                      .filter((p) => p.val >= data.settings.minWithdrawPkr)
                      .map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => setWdAmt(String(preset.val))}
                          className="rounded-lg border border-[var(--border)] bg-[var(--light)] px-2.5 py-1 text-[11px] font-bold transition hover:border-[var(--primary)] hover:text-[var(--primary)]"
                        >
                          {preset.label}
                        </button>
                      ))}
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={wdSubmitting}
                  className="h-11 rounded-xl bg-[var(--primary)] text-sm font-extrabold text-[var(--on-primary)] shadow-md transition hover:-translate-y-0.5 hover:brightness-110 disabled:opacity-60"
                >
                  {wdSubmitting ? "Placing Hold & Requesting..." : "Request Withdrawal"}
                </button>
              </form>

              <section
                style={{ animationDelay: "140ms" }}
                className="animate-dash-in rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-xs"
              >
                <h2 className="mb-3 text-base font-extrabold">Recent Withdrawals</h2>
                {data.withdrawals.length === 0 ? (
                  <p className="rounded-xl bg-[var(--light)] p-4 text-xs text-[var(--gray)]">No withdrawal requests submitted yet.</p>
                ) : (
                  <div className="divide-y divide-[var(--border)] text-xs">
                    {data.withdrawals.slice(0, 8).map((w) => (
                      <div
                        key={w.id}
                        className="flex items-center justify-between gap-2 rounded-xl px-1.5 py-3 transition hover:bg-[var(--light)]/60"
                      >
                        <div>
                          <div className="font-extrabold">
                            {formatPkr(w.amountPaisa)}{" "}
                            <span className="font-normal text-[var(--gray)]">({w.bankName})</span>
                          </div>
                          <div className="text-[var(--gray)]">
                            {w.accountNumber} · {new Date(w.createdAt).toLocaleDateString("en-GB")}
                          </div>
                          {w.payoutRef && (
                            <div className="text-[11px] font-bold text-[var(--ok-t)]">
                              Payout Ref: {w.payoutRef}
                            </div>
                          )}
                          {w.note && <div className="text-[11px] text-[var(--gray)]">Note: {w.note}</div>}
                        </div>
                        <Badge
                          variant={
                            w.status === "approved" ? "ok" : w.status === "rejected" ? "bad" : "wait"
                          }
                        >
                          {w.status}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        {tab === "history" && (
          <div className="animate-dash-in flex flex-col gap-5">
            <h1 className="text-2xl font-extrabold tracking-tight">Transaction History</h1>
            <div className="flex flex-wrap gap-2">
              {[
                ["", "All"],
                ["deposit", "Deposits"],
                ["parrot", "Parrot Lab"],
                ["network", "Team Network"],
                ["team_reward", "Team Rewards"],
                ["signup_bonus", "Signup Bonus"],
                ["withdrawal", "Withdrawals"],
                ["promo", "Promos"],
                ["giveaway", "Giveaways"],
                ["adjustment", "Adjustments"],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setHistFilter(id)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition hover:-translate-y-0.5 ${
                    histFilter === id
                      ? "bg-[var(--primary)] text-[var(--on-primary)] shadow-sm"
                      : "border border-[var(--border)] bg-[var(--card)] text-[var(--gray)]"
                  }`}
                >
                  {label}
                </button>
              ))}
              <input
                value={histQuery}
                onChange={(e) => setHistQuery(e.target.value)}
                placeholder="Search reference or note..."
                className="ml-auto h-9 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-xs"
              />
            </div>

            <div className="overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--card)] shadow-xs">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--light)] font-extrabold uppercase text-[var(--gray)]">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Description</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    <th className="px-4 py-3 text-right">Balance After</th>
                  </tr>
                </thead>
                <tbody>
                  {ledgerFiltered.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-[var(--gray)]">
                        No ledger records found.
                      </td>
                    </tr>
                  ) : (
                    ledgerFiltered.map((e) => (
                      <tr key={e.id} className="border-t border-[var(--border)] transition hover:bg-[var(--light)]/60">
                        <td className="px-4 py-3 text-[var(--gray)]">
                          {new Date(e.createdAt).toLocaleString("en-GB")}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={e.amountPaisa >= 0 ? "ok" : "wait"}>{e.kind}</Badge>
                        </td>
                        <td className="px-4 py-3 font-semibold">{e.description}</td>
                        <td
                          className={`px-4 py-3 text-right font-extrabold tabular-nums ${
                            e.amountPaisa >= 0 ? "text-[var(--ok-t)]" : "text-[var(--bad-t)]"
                          }`}
                        >
                          {e.amountPaisa >= 0 ? "+" : ""}
                          {formatPkr(e.amountPaisa)}
                        </td>
                        <td className="px-4 py-3 text-right font-bold tabular-nums">
                          {formatPkr(e.balanceAfterPaisa)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "report" && (
          <div className="flex flex-col gap-5">
            <h1 className="animate-dash-in text-2xl font-extrabold tracking-tight">Wallet Report</h1>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { label: "Approved Deposits", val: formatPkr(wallet.totalDepositedPaisa), icon: ArrowDownLeft, tone: "bg-[var(--ok-bg)] text-[var(--ok-t)]" },
                { label: "Settled Withdrawals", val: formatPkr(wallet.totalWithdrawnPaisa), icon: ArrowUpRight, tone: "bg-[var(--bad-bg)] text-[var(--bad-t)]" },
                { label: "Pending Hold", val: formatPkr(wallet.heldPaisa), icon: Clock, tone: "bg-[var(--wait-bg)] text-[var(--wait-t)]" },
                { label: "Promos & Adjustments", val: formatPkr(promoSumPaisa), icon: Ticket, tone: "bg-[var(--tint)] text-[var(--primary)]" },
              ].map((item, idx) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.label}
                    style={{ animationDelay: `${idx * 55}ms` }}
                    className="animate-dash-in dash-stat-card flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-xs"
                  >
                    <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${item.tone}`}>
                      <Icon className="h-5 w-5" />
                    </span>
                    <div>
                      <div className="text-lg font-extrabold tabular-nums">{item.val}</div>
                      <div className="text-xs text-[var(--gray)]">{item.label}</div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div
              style={{ animationDelay: "200ms" }}
              className="animate-dash-in rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-xs"
            >
              <OutcomeStack
                label="Totals by status"
                segments={[
                  {
                    label: "Approved Dep",
                    value: data.deposits.filter((d) => d.status === "approved").length,
                    color: "#12a97d",
                  },
                  {
                    label: "Pending",
                    value:
                      data.deposits.filter((d) => d.status === "pending").length +
                      data.withdrawals.filter((w) => w.status === "pending").length,
                    color: "#e8a317",
                  },
                  {
                    label: "Rejected",
                    value:
                      data.deposits.filter((d) => d.status === "rejected").length +
                      data.withdrawals.filter((w) => w.status === "rejected").length,
                    color: "#e5384f",
                  },
                ]}
              />
            </div>
          </div>
        )}

        {tab === "summary" && (
          <div className="flex flex-col gap-5">
            <h1 className="animate-dash-in text-2xl font-extrabold tracking-tight">Account Summary</h1>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <section
                style={{ animationDelay: "50ms" }}
                className="animate-dash-in dash-stat-card rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-xs"
              >
                <h2 className="mb-3 flex items-center gap-2 text-base font-extrabold">
                  <CreditCard className="h-4 w-4 text-[var(--primary)]" /> Member Identity
                </h2>
                <dl className="grid grid-cols-2 gap-y-2.5 text-xs">
                  <dt className="text-[var(--gray)]">Full Name</dt>
                  <dd className="text-right font-bold">{profile?.name || data.user.name}</dd>
                  <dt className="text-[var(--gray)]">Username</dt>
                  <dd className="text-right font-bold">@{data.user.username}</dd>
                  <dt className="text-[var(--gray)]">Email</dt>
                  <dd className="text-right font-bold">{data.user.email}</dd>
                  <dt className="text-[var(--gray)]">Invite Code</dt>
                  <dd className="text-right font-extrabold text-[var(--primary)]">{data.referralCode}</dd>
                  <dt className="text-[var(--gray)]">Direct Invites</dt>
                  <dd className="text-right font-bold">{data.referrals.length}</dd>
                </dl>
              </section>

              <section
                style={{ animationDelay: "110ms" }}
                className="animate-dash-in dash-stat-card rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-xs"
              >
                <h2 className="mb-3 flex items-center gap-2 text-base font-extrabold">
                  <FileText className="h-4 w-4 text-[var(--primary)]" /> Request Breakdown
                </h2>
                <dl className="grid grid-cols-2 gap-y-2.5 text-xs">
                  <dt className="text-[var(--gray)]">Deposit Requests</dt>
                  <dd className="text-right font-bold">{data.deposits.length}</dd>
                  <dt className="text-[var(--gray)]">Withdrawal Requests</dt>
                  <dd className="text-right font-bold">{data.withdrawals.length}</dd>
                  <dt className="text-[var(--gray)]">Support Tickets</dt>
                  <dd className="text-right font-bold">{data.tickets.length}</dd>
                  <dt className="text-[var(--gray)]">Open Giveaways Entered</dt>
                  <dd className="text-right font-bold">
                    {data.giveaways.filter((g) => g.entered).length}
                  </dd>
                </dl>
              </section>
            </div>
          </div>
        )}

        {tab === "parrot-lab" && (
          <ParrotLabView
            concepts={data.parrotConcepts}
            wallet={data.wallet}
            positions={data.parrotPositions}
            parrotEngine={data.parrotEngine}
            onSaved={load}
          />
        )}
        {tab === "team-network" && (
          <TeamNetworkView
            levels={data.networkLevels}
            referralCode={data.referralCode}
            referrals={data.referrals}
            teamSummary={data.teamSummary}
            networkRewards={data.networkRewards}
            networkTrigger={data.parrotEngine?.networkTrigger}
            networkRequireActiveSponsor={data.parrotEngine?.networkRequireActiveSponsor}
          />
        )}
        {tab === "team-rewards" && (
          <TeamRewardsView
            summary={data.teamRewardSummary}
            onSaved={load}
          />
        )}

        {tab === "promo" && (
          <div className="mx-auto flex max-w-2xl flex-col gap-5">
            <section className="animate-dash-in relative overflow-hidden rounded-3xl border border-indigo-400/25 bg-gradient-to-br from-[#141136] via-[#261a5b] to-[#12264b] p-6 text-white shadow-xl">
              <div
                aria-hidden="true"
                className="animate-bar-shimmer pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-amber-300 via-pink-400 to-cyan-400"
              />
              <div
                aria-hidden="true"
                className="animate-orb pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-fuchsia-500/25 blur-2xl"
              />
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
                    <Ticket className="h-3 w-3" /> Instant Voucher Hub
                  </div>
                  <h1 className="mt-2 text-2xl font-extrabold tracking-tight">Promo Centre</h1>
                  <p className="mt-1 text-xs text-indigo-100/80">
                    Redeem fixed promo vouchers directly to your balance or test % deposit boost codes.
                  </p>
                </div>
                <div className="rounded-2xl border border-white/15 bg-black/25 px-4 py-2.5 text-right backdrop-blur-xs">
                  <div className="text-[10px] font-bold uppercase text-indigo-200">Promo Credits Earned</div>
                  <div className="mt-0.5 text-lg font-extrabold text-emerald-300 tabular-nums">
                    {formatPkr(
                      wallet.totalPromoCreditedPaisa ??
                        data.ledger
                          .filter((l) => l.kind === "promo")
                          .reduce((acc, l) => acc + l.amountPaisa, 0)
                    )}
                  </div>
                </div>
              </div>
            </section>

            <div
              style={{ animationDelay: "70ms" }}
              className="animate-dash-in flex flex-col gap-4 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6 shadow-xs"
            >
              <form onSubmit={handlePromoCheck} className="flex flex-wrap gap-2">
                <input
                  required
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                  placeholder="Enter promo code"
                  className="h-11 flex-1 rounded-xl border border-[var(--border)] bg-[var(--light)] px-3.5 font-mono text-sm font-bold uppercase"
                />
                <button
                  type="submit"
                  className="h-11 rounded-xl border border-[var(--border)] bg-[var(--light)] px-4 text-sm font-bold transition hover:border-[var(--primary)]"
                >
                  Check
                </button>
                <button
                  type="button"
                  onClick={handlePromoRedeem}
                  className="h-11 rounded-xl bg-[var(--primary)] px-5 text-sm font-extrabold text-[var(--on-primary)] shadow-md transition hover:-translate-y-0.5 hover:brightness-110"
                >
                  Redeem to Wallet
                </button>
              </form>
              {promoResult && (
                <div
                  className={`rounded-xl p-3.5 text-sm font-semibold ${
                    promoResult.ok
                      ? "bg-[var(--ok-bg)] text-[var(--ok-t)]"
                      : "bg-[var(--bad-bg)] text-[var(--bad-t)]"
                  }`}
                >
                  {promoResult.message}
                </div>
              )}
            </div>

            <section
              style={{ animationDelay: "140ms" }}
              className="animate-dash-in rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-xs"
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold">Your Promo Redemption History</h2>
                <button
                  type="button"
                  onClick={() => setTab("deposit")}
                  className="text-xs font-bold text-[var(--primary)] hover:underline"
                >
                  Apply a % boost on Deposit →
                </button>
              </div>
              {!data.promoRedemptions || data.promoRedemptions.length === 0 ? (
                <p className="rounded-xl bg-[var(--light)] p-4 text-xs text-[var(--gray)]">
                  No promo codes redeemed yet. Enter an active code above to credit your wallet balance.
                </p>
              ) : (
                <div className="divide-y divide-[var(--border)] text-xs">
                  {data.promoRedemptions.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between gap-2 rounded-xl px-1.5 py-2.5 transition hover:bg-[var(--light)]/60"
                    >
                      <div>
                        <div className="font-extrabold">{r.promoCode}</div>
                        <div className="text-[var(--gray)]">
                          {new Date(r.createdAt).toLocaleString("en-GB")}
                          {r.depositRequestId ? ` · Deposit ${r.depositRequestId}` : " · Instant Voucher"}
                        </div>
                      </div>
                      <span className="font-extrabold text-[var(--ok-t)] tabular-nums">
                        +{formatPkr(r.amountPaisa)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {tab === "giveaways" && (
          <div className="flex flex-col gap-5">
            <section className="animate-dash-in relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#23103a] via-[#4a1869] to-[#1a224f] p-6 text-white shadow-xl">
              <div
                aria-hidden="true"
                className="animate-bar-shimmer pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-amber-300 via-fuchsia-400 to-cyan-300"
              />
              <div
                aria-hidden="true"
                className="animate-orb pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-amber-400/20 blur-2xl"
              />
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-200">
                    <Gift className="h-3 w-3" /> Lucky Draw Arena
                  </div>
                  <h1 className="mt-2 text-2xl font-extrabold tracking-tight">Lucky Draw &amp; Deposit Giveaways</h1>
                  <p className="mt-1 max-w-2xl text-xs text-purple-100/80">
                    Join free draws, deposit-qualified draws, or paid entry draws. Credit prizes payout straight into winners&apos; wallets.
                  </p>
                </div>
                <div className="rounded-2xl border border-white/15 bg-black/25 px-4 py-2.5 text-right text-xs backdrop-blur-xs">
                  <div className="text-purple-200">Wallet / Approved Deposits</div>
                  <div className="mt-0.5 text-sm font-extrabold tabular-nums">
                    {formatPkr(wallet.balancePaisa)} / {formatPkr(wallet.totalDepositedPaisa)}
                  </div>
                </div>
              </div>
            </section>

            {data.giveaways.length === 0 ? (
              <div className="animate-dash-in rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6 text-center text-xs text-[var(--gray)]">
                No active giveaways right now. Check back soon.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {data.giveaways.map((g, idx) => {
                  const remainingUserTickets = Math.max(0, (g.maxTicketsPerUser || 1) - (g.userTickets || 0));
                  const qty = Math.max(1, Math.min(remainingUserTickets || 1, ticketQty[g.id] ?? 1));
                  const entryCostPaisa = g.participationMode === "paid_balance" ? g.entryFeePkr * 100 * qty : 0;
                  const minReqDepPaisa =
                    g.participationMode === "deposit_qualified"
                      ? g.minDepositPkr * 100
                      : g.participationMode === "paid_balance" && g.requireRealDepositBalance
                        ? Math.max(entryCostPaisa, g.minDepositPkr * 100)
                        : 0;
                  const needsDeposit = wallet.totalDepositedPaisa < minReqDepPaisa;
                  const needsBalance = entryCostPaisa > 0 && wallet.balancePaisa < entryCostPaisa;
                  const poolFull = g.maxEntries > 0 && g.ticketsCount >= g.maxEntries;
                  const poolPct =
                    g.maxEntries > 0 ? Math.min(100, Math.round((g.ticketsCount / g.maxEntries) * 100)) : 0;

                  return (
                    <div
                      key={g.id}
                      style={{ animationDelay: `${60 + idx * 60}ms` }}
                      className="animate-dash-in dash-stat-card relative flex flex-col gap-3 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-xs"
                    >
                      <div
                        aria-hidden="true"
                        className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-fuchsia-500 via-amber-400 to-cyan-400"
                      />
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h2 className="text-base font-extrabold">{g.title}</h2>
                          <div className="text-xs font-bold text-[var(--ok-t)]">
                            {g.prizeType === "credit"
                              ? `Prize: PKR ${g.creditAmount.toLocaleString()} Wallet Credit`
                              : `Prize: ${g.prize}`}
                          </div>
                        </div>
                        <div className="flex flex-wrap justify-end gap-1.5">
                          <Badge
                            variant={
                              g.participationMode === "paid_balance"
                                ? "wait"
                                : g.participationMode === "deposit_qualified"
                                  ? "info"
                                  : "neu"
                            }
                          >
                            {g.participationMode === "paid_balance"
                              ? `PKR ${g.entryFeePkr.toLocaleString()} / ticket`
                              : g.participationMode === "deposit_qualified"
                                ? `Min Deposit PKR ${g.minDepositPkr.toLocaleString()}`
                                : "Free entry"}
                          </Badge>
                          <Badge
                            variant={
                              g.status === "drawn"
                                ? "ok"
                                : g.status === "cancelled"
                                  ? "bad"
                                  : g.status === "closed"
                                    ? "neu"
                                    : "info"
                            }
                          >
                            {g.status === "cancelled" ? "Refunded" : g.status}
                          </Badge>
                        </div>
                      </div>
                      <div className="text-xs text-[var(--gray)]">
                        Entrants: <b>{g.entriesCount}</b> · Tickets: <b>{g.ticketsCount}</b>
                        {g.maxEntries > 0 ? ` / ${g.maxEntries}` : ""} · Your tickets: <b>{g.userTickets}/{g.maxTicketsPerUser}</b> · Closes{" "}
                        {new Date(g.closesAt).toLocaleDateString("en-GB")}
                      </div>
                      {g.maxEntries > 0 && (
                        <div>
                          <div className="mb-1 flex justify-between text-[11px] font-bold text-[var(--gray)]">
                            <span>Pool Capacity</span>
                            <span className="tabular-nums">{poolPct}% filled</span>
                          </div>
                          <div className="relative h-2 overflow-hidden rounded-full bg-[var(--light)]">
                            <div
                              className="animate-bar-reveal relative h-full rounded-full bg-gradient-to-r from-fuchsia-500 to-amber-400"
                              style={{ width: `${poolPct}%` }}
                            >
                              <div className="animate-bar-shimmer absolute inset-0" />
                            </div>
                          </div>
                        </div>
                      )}
                      {g.status === "drawn" && g.winnerNames.length > 0 && (
                        <div className="rounded-xl bg-[var(--ok-bg)] p-3 text-xs font-bold text-[var(--ok-t)]">
                          Winner(s): {g.winnerNames.join(", ")}
                          {g.prizeType === "credit" ? ` · PKR ${g.creditAmount.toLocaleString()} credited` : ""}
                        </div>
                      )}
                      {g.status === "cancelled" && (
                        <div className="rounded-xl bg-[var(--bad-bg)] p-3 text-xs font-bold text-[var(--bad-t)]">
                          Cancelled — any paid entry fees were refunded automatically to your wallet.
                        </div>
                      )}
                      {g.status === "open" && (
                        <div className="mt-auto flex flex-col gap-2">
                          {remainingUserTickets > 0 && !poolFull && (needsDeposit || needsBalance) && (
                            <div className="flex items-center justify-between gap-2 rounded-xl bg-[var(--wait-bg)] p-2.5 text-xs font-semibold text-[var(--wait-t)]">
                              <span>
                                {needsDeposit
                                  ? `Needs PKR ${Math.ceil(minReqDepPaisa / 100).toLocaleString()} approved deposit to join.`
                                  : `Insufficient balance (${formatPkr(entryCostPaisa)} needed).`}
                              </span>
                              <button
                                type="button"
                                onClick={() => setTab("deposit")}
                                className="shrink-0 rounded-lg bg-[var(--primary)] px-2.5 py-1 text-[11px] font-bold text-[var(--on-primary)]"
                              >
                                Deposit Funds
                              </button>
                            </div>
                          )}
                          <div className="flex items-center gap-2">
                            {g.maxTicketsPerUser > 1 && remainingUserTickets > 0 && (
                              <select
                                value={qty}
                                onChange={(e) =>
                                  setTicketQty((prev) => ({ ...prev, [g.id]: Number(e.target.value) }))
                                }
                                aria-label="Ticket quantity"
                                className="h-10 rounded-xl border border-[var(--border)] bg-[var(--card)] px-2.5 text-xs font-bold"
                              >
                                {Array.from({ length: remainingUserTickets }, (_, n) => n + 1).map((n) => (
                                  <option key={n} value={n}>
                                    {n} ticket{n > 1 ? "s" : ""}
                                  </option>
                                ))}
                              </select>
                            )}
                            <button
                              type="button"
                              disabled={remainingUserTickets === 0 || poolFull || needsDeposit || needsBalance}
                              onClick={() => handleEnterGiveaway(g.id, qty)}
                              className="h-10 flex-1 rounded-xl bg-[var(--primary)] px-3 text-xs font-extrabold text-[var(--on-primary)] shadow-sm transition hover:-translate-y-0.5 hover:brightness-110 disabled:opacity-50"
                            >
                              {remainingUserTickets === 0
                                ? `Entered (${g.userTickets}/${g.maxTicketsPerUser} tickets) ✓`
                                : poolFull
                                  ? "Pool Full"
                                  : g.participationMode === "paid_balance"
                                    ? `Enter (${qty} × PKR ${g.entryFeePkr.toLocaleString()} = PKR ${(qty * g.entryFeePkr).toLocaleString()})`
                                    : g.participationMode === "deposit_qualified"
                                      ? "Join Deposit-Qualified Draw"
                                      : "Enter Free Giveaway"}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {tab === "support" && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_1.2fr]">
            <form
              onSubmit={handleCreateTicket}
              className="animate-dash-in flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <h1 className="flex items-center gap-2 text-lg font-extrabold">
                  <Headphones className="h-4 w-4 text-[var(--primary)]" /> Open a support ticket
                </h1>
                <Badge variant="info">{data.settings.supportHours}</Badge>
              </div>
              <input
                required
                minLength={4}
                value={ticketSubject}
                onChange={(e) => setTicketSubject(e.target.value)}
                placeholder="Ticket subject"
                className="h-10 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
              />
              <textarea
                required
                minLength={8}
                rows={4}
                value={ticketMessage}
                onChange={(e) => setTicketMessage(e.target.value)}
                placeholder="Describe your question..."
                className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-3 text-sm"
              />
              <button
                type="submit"
                disabled={submittingTicket}
                className="h-10 rounded-xl bg-[var(--primary)] text-sm font-extrabold text-[var(--on-primary)] shadow-sm transition hover:-translate-y-0.5 hover:brightness-110"
              >
                {submittingTicket ? "Submitting..." : "Send Support Request"}
              </button>
            </form>

            <section className="flex flex-col gap-3">
              {data.tickets.length === 0 ? (
                <div
                  style={{ animationDelay: "70ms" }}
                  className="animate-dash-in rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6 text-center text-xs text-[var(--gray)]"
                >
                  No support tickets yet. Send a message on the left whenever you need help.
                </div>
              ) : (
                data.tickets.map((t, idx) => (
                  <div
                    key={t.id}
                    style={{ animationDelay: `${60 + idx * 55}ms` }}
                    className="animate-dash-in dash-stat-card rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <b className="text-sm">{t.subject}</b>
                      <Badge variant={t.status === "resolved" ? "ok" : "wait"}>{t.status}</Badge>
                    </div>
                    <div className="mt-3 flex flex-col gap-2">
                      {t.messages.map((m, i) => (
                        <div
                          key={i}
                          className={`rounded-xl p-2.5 text-xs ${
                            m.from === "a" ? "bg-[var(--tint)]" : "bg-[var(--light)]"
                          }`}
                        >
                          <div className="font-bold">{m.from === "a" ? m.by || "Support Team" : "You"}</div>
                          <p className="mt-0.5">{m.text}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </section>
          </div>
        )}

        {tab === "settings" && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <form
              onSubmit={handleSaveProfile}
              className="animate-dash-in dash-stat-card flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-xs"
            >
              <h2 className="text-base font-extrabold">Profile Details</h2>
              <input
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="Full name"
                className="h-10 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
              />
              <input
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                placeholder="Phone"
                className="h-10 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
              />
              <div className="flex items-center justify-between rounded-xl bg-[var(--light)] p-3 text-xs">
                <span>Theme ({theme})</span>
                <button type="button" onClick={toggleTheme} className="font-bold text-[var(--primary)]">
                  Switch theme
                </button>
              </div>
              <button
                type="submit"
                className="h-10 rounded-xl bg-[var(--primary)] text-sm font-extrabold text-[var(--on-primary)] transition hover:-translate-y-0.5"
              >
                Save Profile
              </button>
            </form>

            <form
              onSubmit={handleChangePassword}
              style={{ animationDelay: "70ms" }}
              className="animate-dash-in dash-stat-card flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-xs"
            >
              <h2 className="text-base font-extrabold">Change Password</h2>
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
                className="h-10 rounded-xl bg-[var(--primary)] text-sm font-extrabold text-[var(--on-primary)] transition hover:-translate-y-0.5"
              >
                Update Password
              </button>
            </form>
          </div>
        )}

        {tab === "help" && (
          <section className="animate-dash-in mx-auto max-w-3xl rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6 shadow-xs">
            <h1 className="flex items-center gap-2 text-xl font-extrabold">
              <HelpCircle className="h-5 w-5 text-[var(--primary)]" /> Frequently Asked Questions
            </h1>
            <div className="mt-4 flex flex-col gap-2.5">
              {data.faq.map((item, idx) => (
                <details
                  key={item.q}
                  open={idx === 0}
                  className="group rounded-xl border border-[var(--border)] bg-[var(--light)]/60 p-4 transition hover:border-[var(--primary)]/40"
                >
                  <summary className="cursor-pointer list-none font-bold text-sm flex items-center justify-between gap-2">
                    <span>{item.q}</span>
                    <ChevronRight className="h-4 w-4 text-[var(--gray)] transition-transform group-open:rotate-90" />
                  </summary>
                  <p className="mt-2 text-xs leading-relaxed text-[var(--gray)]">{item.a}</p>
                </details>
              ))}
            </div>
          </section>
        )}
      </main>

      {/* Mobile bottom tab bar matching obsidrax_premium_dashboard.html */}
      <nav
        aria-label="Mobile quick tabs"
        className="fixed bottom-0 left-0 right-0 z-30 grid grid-cols-5 border-t border-[var(--border)] bg-[var(--card)]/95 backdrop-blur-md lg:hidden"
      >
        {(
          [
            { id: "dashboard", label: "Home", icon: Home },
            { id: "wallets", label: "Wallets", icon: Wallet },
            { id: "parrot-lab", label: "Parrot", icon: Feather },
            { id: "history", label: "History", icon: Clock },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-bold ${
                active ? "text-[var(--primary)]" : "text-[var(--gray)]"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-bold text-[var(--gray)]"
        >
          <LayoutGrid className="h-4 w-4" />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}
