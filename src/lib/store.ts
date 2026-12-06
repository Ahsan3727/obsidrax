import crypto from "crypto";
import mongoose from "mongoose";
import { connectMongo } from "./db";
import { getEnvStatus, getRawEnv } from "./env";
import { hashPassword, verifyPassword } from "./security";
import { buildOtpAuthUri, generateTotpSecret, verifyTotpCode } from "./totp";
import { AdminRole, isAdminRole, UserRole } from "./rbac";
import {
  NETWORK_LEVELS,
  PARROT_CONCEPTS,
  type NetworkLevelConcept,
  type ParrotConcept,
} from "./reference";
import { Models } from "@/models";

export interface UserDTO {
  id: string;
  name: string;
  username: string;
  email: string;
  phone: string;
  role: UserRole;
  status: "active" | "unverified" | "suspended";
  referralCode: string;
  referredByCode?: string;
  mustChangePassword?: boolean;
  totpEnabled?: boolean;
  note: string;
  joinedAt: string;
  lastSeenAt: string;
}

export interface PromoDTO {
  id: string;
  code: string;
  title: string;
  type: "fixed" | "percent";
  value: number;
  cap: number;
  minDepositPkr: number;
  audience: "all" | "new" | "depositors";
  startAt: string;
  endAt: string;
  limit: number;
  perUser: number;
  used: number;
  paused: boolean;
}

export interface PromoRedemptionDTO {
  id: string;
  promoId: string;
  promoCode: string;
  userId: string;
  userName: string;
  userHandle: string;
  amountPaisa: number;
  depositRequestId?: string;
  createdAt: string;
}

export interface GiveawayDTO {
  id: string;
  title: string;
  prize: string;
  prizeType: "item" | "credit";
  creditAmount: number;
  icon: string;
  winnersCount: number;
  opensAt: string;
  closesAt: string;
  eligibility: "all" | "active30";
  participationMode: "free" | "deposit_qualified" | "paid_balance";
  entryFeePkr: number;
  minDepositPkr: number;
  requireRealDepositBalance: boolean;
  maxEntries: number;
  maxTicketsPerUser: number;
  status: "draft" | "open" | "closed" | "drawn" | "cancelled";
  draft: boolean;
  entriesCount: number;
  ticketsCount: number;
  paidPoolPaisa: number;
  entryUserIds: string[];
  entryTicketCounts: Record<string, number>;
  winnerIds: string[];
  winnerNames: string[];
  drawnAt: string | null;
  cancelledAt: string | null;
  refundedCount: number;
}

export interface SupportTicketDTO {
  id: string;
  userId: string;
  userName: string;
  userHandle: string;
  subject: string;
  priority: "low" | "normal" | "high";
  status: "open" | "pending" | "resolved";
  assignee: string;
  messages: Array<{ from: "u" | "a"; at: string; text: string; by?: string }>;
}

export interface AnnouncementDTO {
  id: string;
  title: string;
  body: string;
  type: "info" | "maintenance" | "promo" | "security";
  audience: "all" | "active" | "new";
  pinned: boolean;
  published: boolean;
  createdAt: string;
}

export interface AuditLogDTO {
  id: string;
  createdAt: string;
  actorName: string;
  actorRole: string;
  type: "user" | "tx" | "promo" | "give" | "support" | "announce" | "settings" | "auth";
  action: string;
  target: string;
  detail: string;
}

export interface WalletDTO {
  userId: string;
  balancePaisa: number;
  heldPaisa: number;
  totalDepositedPaisa: number;
  totalWithdrawnPaisa: number;
  totalWonPaisa?: number;
  totalPromoCreditedPaisa?: number;
  updatedAt: string;
}

export interface DepositDTO {
  id: string;
  userId: string;
  userName: string;
  userHandle: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
  txRef: string;
  amountPaisa: number;
  feePaisa: number;
  netPaisa: number;
  promoCode?: string;
  promoId?: string;
  promoBonusPaisa?: number;
  receiptPublicId: string;
  receiptFormat: string;
  status: "pending" | "approved" | "rejected";
  note: string;
  reviewedBy: string;
  reviewedAt: string | null;
  createdAt: string;
}

export interface WithdrawalDTO {
  id: string;
  userId: string;
  userName: string;
  userHandle: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
  amountPaisa: number;
  feePaisa: number;
  status: "pending" | "approved" | "rejected";
  payoutRef: string;
  note: string;
  reviewedBy: string;
  reviewedAt: string | null;
  createdAt: string;
}

export interface LedgerEntryDTO {
  id: string;
  userId: string;
  kind:
    | "deposit"
    | "withdrawal"
    | "withdrawal_hold"
    | "withdrawal_release"
    | "promo"
    | "giveaway"
    | "giveaway_entry"
    | "giveaway_refund"
    | "adjustment";
  amountPaisa: number;
  balanceAfterPaisa: number;
  referenceId: string;
  description: string;
  createdAt: string;
}

export interface PlatformSettingsDTO {
  siteName: string;
  supportEmail: string;
  supportHours: string;
  maintenanceMode: boolean;
  allowRegistration: boolean;
  minDepositPkr: number;
  maxDepositPkr: number;
  minWithdrawPkr: number;
  depositFeePct: number;
  sessionTimeoutMin: number;
  requireAdmin2fa: boolean;
  parrotTiers: ParrotConcept[];
  networkLevels: NetworkLevelConcept[];
}

interface InternalUser extends UserDTO {
  passwordHash: string;
  totpSecret?: string;
}

interface SandboxState {
  users: InternalUser[];
  wallets: Map<string, WalletDTO>;
  deposits: Array<Omit<DepositDTO, "userName" | "userHandle">>;
  withdrawals: Array<Omit<WithdrawalDTO, "userName" | "userHandle">>;
  ledger: Array<LedgerEntryDTO & { idempotencyKey: string }>;
  promos: Array<Omit<PromoDTO, "used"> & { baseUsed: number }>;
  redemptions: Array<{
    id: string;
    promoId: string;
    userId: string;
    amount: number;
    amountPaisa: number;
    depositRequestId?: string;
    ledgerEntryId?: string;
    createdAt: string;
  }>;
  giveaways: Array<
    Omit<GiveawayDTO, "entriesCount" | "ticketsCount" | "paidPoolPaisa" | "entryTicketCounts" | "winnerNames"> & {
      entryRecords?: Array<{
        id: string;
        userId: string;
        tickets: number;
        paidPaisa: number;
        ledgerEntryId?: string;
        refundedAt?: string | null;
        enteredAt: string;
      }>;
    }
  >;
  tickets: Array<Omit<SupportTicketDTO, "userName" | "userHandle">>;
  announcements: AnnouncementDTO[];
  auditLogs: AuditLogDTO[];
  settings: PlatformSettingsDTO;
  seq: Record<string, number>;
}

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;

function mulberry32(seed: number) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

async function createInitialSandbox(): Promise<SandboxState> {
  const now = Date.now();
  const rnd = mulberry32(20261202);
  const pick = <T,>(arr: T[]) => arr[Math.floor(rnd() * arr.length)]!;
  const ri = (min: number, max: number) => Math.floor(min + rnd() * (max - min + 1));

  const env = getRawEnv();
  const ownerEmail = (env.ADMIN_EMAIL || "owner@obsidrax.local").toLowerCase();
  const ownerPass = env.ADMIN_PASSWORD || crypto.randomBytes(18).toString("base64url");
  const ownerHash = await hashPassword(ownerPass);
  const staffDummyHash = await hashPassword(crypto.randomBytes(24).toString("hex"));

  const users: InternalUser[] = [
    {
      id: "A-1",
      name: "Owner Admin",
      username: "owner_admin",
      email: ownerEmail,
      phone: "+92 300 0000001",
      passwordHash: ownerHash,
      role: "owner",
      status: "active",
      referralCode: "OBXOWNER",
      mustChangePassword: true,
      note: "Initial owner account",
      joinedAt: new Date(now - 180 * DAY_MS).toISOString(),
      lastSeenAt: new Date(now).toISOString(),
    },
    {
      id: "A-2",
      name: "Sana Finance",
      username: "sana_finance",
      email: "sana@obsidrax.local",
      phone: "+92 300 0000002",
      passwordHash: staffDummyHash,
      role: "finance",
      status: "active",
      referralCode: "OBXFIN02",
      note: "Finance specialist",
      joinedAt: new Date(now - 120 * DAY_MS).toISOString(),
      lastSeenAt: new Date(now - 3 * HOUR_MS).toISOString(),
    },
    {
      id: "A-3",
      name: "Bilal Support",
      username: "bilal_support",
      email: "bilal@obsidrax.local",
      phone: "+92 300 0000003",
      passwordHash: staffDummyHash,
      role: "support",
      status: "active",
      referralCode: "OBXSUP03",
      note: "Support specialist",
      joinedAt: new Date(now - 90 * DAY_MS).toISOString(),
      lastSeenAt: new Date(now - 26 * HOUR_MS).toISOString(),
    },
  ];

  const firstNames = [
    "Ali", "Ayesha", "Bilal", "Sana", "Usman", "Hamza", "Fatima", "Zain",
    "Hira", "Imran", "Maryam", "Omar", "Noor", "Saad", "Iqra", "Faisal",
  ];
  const lastNames = ["Khan", "Ahmed", "Raza", "Malik", "Sheikh", "Qureshi", "Siddiqui", "Ansari"];
  const usedHandles = new Set(users.map((u) => u.username));

  for (let i = 0; i < 24; i++) {
    const fn = firstNames[i % firstNames.length]!;
    const ln = pick(lastNames);
    const base = `${fn}_${ln[0]}`.toLowerCase();
    let username = base;
    let n = 2;
    while (usedHandles.has(username)) username = `${base}${n++}`;
    usedHandles.add(username);

    const roll = rnd();
    const status: UserDTO["status"] = i < 4 || roll < 0.78 ? "active" : roll < 0.9 ? "unverified" : "suspended";
    users.push({
      id: `U-${1001 + i}`,
      name: `${fn} ${ln}`,
      username,
      email: `${username.replace("_", ".")}@example.pk`,
      phone: `+92 3${ri(0, 4)}${ri(0, 9)} ${ri(1000000, 9999999)}`,
      passwordHash: staffDummyHash,
      role: "member",
      status,
      referralCode: String(100 + i),
      note: "",
      joinedAt: new Date(now - ri(2, 160) * DAY_MS).toISOString(),
      lastSeenAt: new Date(now - ri(0, 20) * DAY_MS).toISOString(),
    });
  }

  const promos: SandboxState["promos"] = [
    {
      id: "P-1",
      code: "WELCOME100",
      title: "New member welcome (sample)",
      type: "fixed",
      value: 100,
      cap: 0,
      minDepositPkr: 0,
      audience: "new",
      startAt: new Date(now - 60 * DAY_MS).toISOString(),
      endAt: new Date(now + 30 * DAY_MS).toISOString(),
      limit: 500,
      perUser: 1,
      baseUsed: 142,
      paused: false,
    },
    {
      id: "P-2",
      code: "EIDBONUS",
      title: "Seasonal voucher preview",
      type: "fixed",
      value: 250,
      cap: 0,
      minDepositPkr: 0,
      audience: "all",
      startAt: new Date(now - 20 * DAY_MS).toISOString(),
      endAt: new Date(now + 10 * DAY_MS).toISOString(),
      limit: 200,
      perUser: 1,
      baseUsed: 64,
      paused: false,
    },
    {
      id: "P-3",
      code: "LOYAL25",
      title: "Paused member perk",
      type: "fixed",
      value: 25,
      cap: 0,
      minDepositPkr: 0,
      audience: "all",
      startAt: new Date(now - 30 * DAY_MS).toISOString(),
      endAt: new Date(now + 60 * DAY_MS).toISOString(),
      limit: 300,
      perUser: 1,
      baseUsed: 37,
      paused: true,
    },
  ];

  const activeMemberIds = users.filter((u) => u.role === "member" && u.status === "active").map((u) => u.id);

  const giveaways: SandboxState["giveaways"] = [
    {
      id: "G-1",
      title: "Community Tech Giveaway",
      prize: "Wireless earbuds",
      prizeType: "item",
      creditAmount: 0,
      icon: "headphones",
      winnersCount: 1,
      opensAt: new Date(now - 10 * DAY_MS).toISOString(),
      closesAt: new Date(now + 5 * DAY_MS).toISOString(),
      eligibility: "all",
      participationMode: "free",
      entryFeePkr: 0,
      minDepositPkr: 0,
      requireRealDepositBalance: false,
      maxEntries: 0,
      maxTicketsPerUser: 1,
      status: "open",
      draft: false,
      entryUserIds: activeMemberIds.slice(0, 12),
      entryRecords: activeMemberIds.slice(0, 12).map((uid, i) => ({
        id: `GE-SEED-${i + 1}`,
        userId: uid,
        tickets: 1,
        paidPaisa: 0,
        enteredAt: new Date(now - DAY_MS).toISOString(),
      })),
      winnerIds: [],
      drawnAt: null,
      cancelledAt: null,
      refundedCount: 0,
    },
    {
      id: "G-2",
      title: "Smartphone Free Draw",
      prize: "Android smartphone",
      prizeType: "item",
      creditAmount: 0,
      icon: "mobile-screen",
      winnersCount: 1,
      opensAt: new Date(now + 7 * DAY_MS).toISOString(),
      closesAt: new Date(now + 21 * DAY_MS).toISOString(),
      eligibility: "all",
      participationMode: "free",
      entryFeePkr: 0,
      minDepositPkr: 0,
      requireRealDepositBalance: false,
      maxEntries: 0,
      maxTicketsPerUser: 1,
      status: "draft",
      draft: true,
      entryUserIds: [],
      entryRecords: [],
      winnerIds: [],
      drawnAt: null,
      cancelledAt: null,
      refundedCount: 0,
    },
  ];

  const tickets: SandboxState["tickets"] = [
    {
      id: "T-3004",
      userId: activeMemberIds[0] || "U-1001",
      subject: "Question about Parrot Lab tiers",
      priority: "normal",
      status: "open",
      assignee: "",
      messages: [
        {
          from: "u",
          at: new Date(now - 4 * HOUR_MS).toISOString(),
          text: "Are the Parrot Lab tiers active investments or informational previews only?",
        },
      ],
    },
    {
      id: "T-3003",
      userId: activeMemberIds[1] || "U-1002",
      subject: "Promo code EIDBONUS check",
      priority: "low",
      status: "pending",
      assignee: "Bilal Support",
      messages: [
        {
          from: "u",
          at: new Date(now - 2 * DAY_MS).toISOString(),
          text: "How can I check if EIDBONUS is valid for my account?",
        },
        {
          from: "a",
          at: new Date(now - 2 * DAY_MS + HOUR_MS).toISOString(),
          text: "You can preview promo eligibility in the Promo Centre tab on your dashboard.",
          by: "Bilal Support",
        },
      ],
    },
  ];

  const announcements: AnnouncementDTO[] = [
    {
      id: "N-1",
      title: "OBSIDRAX Platform Ready — Wallet, Receipt Review & Support",
      body: "Submit verified bank transfer receipts for wallet deposits, request tracked withdrawals with atomic balance protection, and explore Parrot Lab & Team Network reference tiers.",
      type: "info",
      audience: "all",
      pinned: true,
      published: true,
      createdAt: new Date(now - 2 * DAY_MS).toISOString(),
    },
    {
      id: "N-2",
      title: "Free Community Giveaway Open",
      body: "Active members can register for the Community Tech Giveaway at zero cost—no purchase or deposit is ever required.",
      type: "promo",
      audience: "all",
      pinned: false,
      published: true,
      createdAt: new Date(now - 5 * DAY_MS).toISOString(),
    },
  ];

  const auditLogs: AuditLogDTO[] = [
    {
      id: "L-1",
      createdAt: new Date(now - 2 * DAY_MS).toISOString(),
      actorName: "Owner Admin",
      actorRole: "owner",
      type: "announce",
      action: "Published announcement",
      target: "N-1",
      detail: "OBSIDRAX Platform Ready",
    },
    {
      id: "L-2",
      createdAt: new Date(now - 5 * DAY_MS).toISOString(),
      actorName: "Bilal Support",
      actorRole: "support",
      type: "give",
      action: "Created giveaway",
      target: "G-1",
      detail: "Community Tech Giveaway · Free entry",
    },
  ];

  const wallets = new Map<string, WalletDTO>();
  const sampleBanks = ["HBL", "UBL", "MCB", "Allied Bank", "Bank Alfalah", "Standard Chartered", "Faysal Bank"];
  const deposits: SandboxState["deposits"] = [];
  const withdrawals: SandboxState["withdrawals"] = [];
  const ledger: SandboxState["ledger"] = [];

  for (const uid of activeMemberIds.slice(0, 6)) {
    const depAmtPaisa = ri(5, 45) * 1000 * 100;
    const feePaisa = Math.round(depAmtPaisa * 0.01);
    const netPaisa = depAmtPaisa - feePaisa;
    const depId = `D-${deposits.length + 1001}`;
    deposits.push({
      id: depId,
      userId: uid,
      bankName: pick(sampleBanks),
      accountName: "Sandbox Member",
      accountNumber: `0300${ri(1000000, 9999999)}`,
      txRef: `TX-${ri(100000, 999999)}`,
      amountPaisa: depAmtPaisa,
      feePaisa,
      netPaisa,
      receiptPublicId: "",
      receiptFormat: "png",
      status: "approved",
      note: "Sandbox seed",
      reviewedBy: "Bilal Finance",
      reviewedAt: new Date(now - ri(1, 10) * DAY_MS).toISOString(),
      createdAt: new Date(now - ri(2, 12) * DAY_MS).toISOString(),
    });
    wallets.set(uid, {
      userId: uid,
      balancePaisa: netPaisa,
      heldPaisa: 0,
      totalDepositedPaisa: netPaisa,
      totalWithdrawnPaisa: 0,
      totalWonPaisa: 0,
      totalPromoCreditedPaisa: 0,
      updatedAt: new Date(now).toISOString(),
    });
    ledger.push({
      id: `LED-${ledger.length + 1}`,
      userId: uid,
      kind: "deposit",
      amountPaisa: netPaisa,
      balanceAfterPaisa: netPaisa,
      referenceId: depId,
      idempotencyKey: `dep:${depId}`,
      description: `Approved deposit ${depId}`,
      createdAt: new Date(now - ri(1, 10) * DAY_MS).toISOString(),
    });
  }

  return {
    users,
    wallets,
    deposits,
    withdrawals,
    ledger,
    promos,
    redemptions: [],
    giveaways,
    tickets,
    announcements,
    auditLogs,
    settings: {
      siteName: "OBSIDRAX",
      supportEmail: "support@obsidrax.com",
      supportHours: "Mon–Sat, 9am–9pm PKT",
      maintenanceMode: false,
      allowRegistration: true,
      minDepositPkr: 100,
      maxDepositPkr: 500000,
      minWithdrawPkr: 500,
      depositFeePct: 1,
      sessionTimeoutMin: 30,
      requireAdmin2fa: false,
      parrotTiers: PARROT_CONCEPTS.map((p) => ({ ...p })),
      networkLevels: NETWORK_LEVELS.map((l) => ({ ...l })),
    },
    seq: { u: 1025, a: 3, p: 3, g: 2, t: 3004, n: 2, l: 2, r: 0, d: 1010, w: 2000, led: 20 },
  };
}

async function getSandbox(): Promise<SandboxState> {
  const g = globalThis as { __obsidraxSandboxPromise?: Promise<SandboxState> };
  if (!g.__obsidraxSandboxPromise) {
    g.__obsidraxSandboxPromise = createInitialSandbox();
  }
  return g.__obsidraxSandboxPromise;
}

function stripUser(u: InternalUser): UserDTO {
  const { passwordHash: _ignored, totpSecret: _ignoredSecret, ...rest } = u;
  return { ...rest, totpEnabled: Boolean(u.totpEnabled) };
}

function nextSeq(sb: SandboxState, key: string, prefix: string): string {
  sb.seq[key] = (sb.seq[key] ?? 0) + 1;
  return `${prefix}${sb.seq[key]}`;
}

function toWalletDTO(doc: {
  _id?: string;
  userId?: string;
  balancePaisa: number;
  heldPaisa: number;
  totalDepositedPaisa: number;
  totalWithdrawnPaisa: number;
  totalWonPaisa?: number;
  totalPromoCreditedPaisa?: number;
  updatedAt: Date | string;
}): WalletDTO {
  return {
    userId: String(doc._id ?? doc.userId ?? ""),
    balancePaisa: doc.balancePaisa,
    heldPaisa: doc.heldPaisa,
    totalDepositedPaisa: doc.totalDepositedPaisa,
    totalWithdrawnPaisa: doc.totalWithdrawnPaisa,
    totalWonPaisa: doc.totalWonPaisa ?? 0,
    totalPromoCreditedPaisa: doc.totalPromoCreditedPaisa ?? 0,
    updatedAt: doc.updatedAt instanceof Date ? doc.updatedAt.toISOString() : doc.updatedAt,
  };
}

function computePromoBonusPaisa(
  promo: { type: "fixed" | "percent"; value: number; cap: number },
  depositAmountPaisa: number
): number {
  if (promo.type === "fixed") {
    return Math.round(promo.value * 100);
  }
  const raw = Math.round((depositAmountPaisa * promo.value) / 100);
  const capPaisa = promo.cap > 0 ? Math.round(promo.cap * 100) : 0;
  return capPaisa > 0 ? Math.min(capPaisa, raw) : raw;
}

function deriveGiveawayStatus(g: {
  status?: string | null;
  drawnAt?: Date | string | null;
  cancelledAt?: Date | string | null;
  draft?: boolean;
  closesAt?: Date | string;
}): GiveawayDTO["status"] {
  if (g.status === "cancelled" || g.cancelledAt) return "cancelled";
  if (g.status === "drawn" || g.drawnAt) return "drawn";
  if (g.status === "draft" || g.draft) return "draft";
  if (g.status === "closed") return "closed";
  if (g.closesAt && new Date(g.closesAt).getTime() < Date.now()) return "closed";
  return "open";
}

async function ensureMongoBootstrap() {
  const db = await connectMongo();
  if (!db) return null;

  const User = Models.User();
  const Setting = Models.PlatformSetting();
  const env = getRawEnv();

  const existingSetting = await Setting.findById("default").lean();
  if (!existingSetting) {
    await Setting.create({ _id: "default" });
  }

  const adminCount = await User.countDocuments({ role: { $in: ["owner", "finance", "support"] } });
  if (adminCount === 0 && env.ADMIN_EMAIL && env.ADMIN_PASSWORD) {
    const hash = await hashPassword(env.ADMIN_PASSWORD);
    const adminUser =
      env.ADMIN_USERNAME?.trim().toLowerCase().replace(/[^a-z0-9_]/g, "") || "owner_admin";
    await User.create({
      _id: "A-1",
      name: "Owner Admin",
      username: adminUser,
      email: env.ADMIN_EMAIL.toLowerCase(),
      phone: "+92 300 0000001",
      passwordHash: hash,
      role: "owner",
      status: "active",
      referralCode: "OBXOWNER",
      mustChangePassword: false,
      totpEnabled: false,
      note: "Primary owner account",
    });
    await Models.AuditLog().create({
      _id: `L-${Date.now()}`,
      actorName: "System Bootstrap",
      actorRole: "system",
      type: "auth",
      action: "Bootstrapped initial owner account",
      target: "A-1",
      detail: env.ADMIN_EMAIL.toLowerCase(),
    });
  }

  return db;
}

class TxReject extends Error {}

export const Store = {
  async mode(): Promise<"mongodb" | "sandbox"> {
    const st = getEnvStatus();
    if (st.storageMode === "mongodb") {
      await ensureMongoBootstrap();
      return "mongodb";
    }
    return "sandbox";
  },

  async authenticateUser(identifier: string, password: string, totpCode?: string): Promise<UserDTO | null> {
    const clean = identifier.trim().toLowerCase();
    if (!clean || !password) return null;

    if ((await this.mode()) === "mongodb") {
      const u = await Models.User()
        .findOne({ $or: [{ email: clean }, { username: clean }] })
        .lean();
      if (!u || u.status === "suspended") return null;
      const ok = await verifyPassword(password, u.passwordHash);
      if (!ok) return null;
      if (u.totpEnabled && u.totpSecret) {
        if (!totpCode?.trim()) throw new Error("TOTP_REQUIRED");
        if (!verifyTotpCode(u.totpSecret, totpCode.trim())) return null;
      }
      await Models.User().updateOne({ _id: u._id }, { $set: { lastSeenAt: new Date() } });
      return {
        id: u._id,
        name: u.name,
        username: u.username,
        email: u.email,
        phone: u.phone,
        role: u.role,
        status: u.status,
        referralCode: u.referralCode,
        referredByCode: u.referredByCode,
        mustChangePassword: u.mustChangePassword,
        totpEnabled: Boolean(u.totpEnabled),
        note: u.note,
        joinedAt: u.joinedAt.toISOString(),
        lastSeenAt: new Date().toISOString(),
      };
    }

    const sb = await getSandbox();
    const u = sb.users.find(
      (x) => x.email.toLowerCase() === clean || x.username.toLowerCase() === clean
    );
    if (!u || u.status === "suspended") return null;
    const ok = await verifyPassword(password, u.passwordHash);
    if (!ok) return null;
    if (u.totpEnabled && u.totpSecret) {
      if (!totpCode?.trim()) throw new Error("TOTP_REQUIRED");
      if (!verifyTotpCode(u.totpSecret, totpCode.trim())) return null;
    }
    u.lastSeenAt = new Date().toISOString();
    return stripUser(u);
  },

  async registerMember(input: {
    name: string;
    username: string;
    email: string;
    phone: string;
    password: string;
    referralCode?: string;
  }): Promise<{ ok: true; user: UserDTO } | { ok: false; error: string }> {
    const username = input.username.trim().toLowerCase();
    const email = input.email.trim().toLowerCase();
    const passwordHash = await hashPassword(input.password);
    const refCode = `OBX${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

    if ((await this.mode()) === "mongodb") {
      const settings = await this.getSettings();
      if (!settings.allowRegistration) {
        return { ok: false, error: "New sign-ups are currently disabled." };
      }
      const exists = await Models.User().findOne({ $or: [{ email }, { username }] }).lean();
      if (exists) {
        return { ok: false, error: "Username or email is already registered." };
      }
      const created = await Models.User().create({
        _id: `U-${Date.now()}-${crypto.randomInt(100, 999)}`,
        name: input.name.trim(),
        username,
        email,
        phone: input.phone.trim(),
        passwordHash,
        role: "member",
        status: "active",
        referralCode: refCode,
        referredByCode: input.referralCode?.trim() || undefined,
        note: "",
      });
      await Models.Wallet().create({ _id: created._id });
      await this.addAudit(input.name.trim(), "member", "user", "Member registered", created._id, `@${username}`);
      return {
        ok: true,
        user: {
          id: created._id,
          name: created.name,
          username: created.username,
          email: created.email,
          phone: created.phone,
          role: created.role,
          status: created.status,
          referralCode: created.referralCode,
          referredByCode: created.referredByCode,
          note: created.note,
          joinedAt: created.joinedAt.toISOString(),
          lastSeenAt: created.lastSeenAt.toISOString(),
        },
      };
    }

    const sb = await getSandbox();
    if (!sb.settings.allowRegistration) {
      return { ok: false, error: "New sign-ups are currently disabled." };
    }
    if (sb.users.some((u) => u.email.toLowerCase() === email || u.username.toLowerCase() === username)) {
      return { ok: false, error: "Username or email is already registered." };
    }
    const newUser: InternalUser = {
      id: nextSeq(sb, "u", "U-"),
      name: input.name.trim(),
      username,
      email,
      phone: input.phone.trim(),
      passwordHash,
      role: "member",
      status: "active",
      referralCode: refCode,
      referredByCode: input.referralCode?.trim() || undefined,
      note: "",
      joinedAt: new Date().toISOString(),
      lastSeenAt: new Date().toISOString(),
    };
    sb.users.unshift(newUser);
    await this.addAudit(newUser.name, "member", "user", "Member registered", newUser.id, `@${username}`);
    return { ok: true, user: stripUser(newUser) };
  },

  async listUsers(): Promise<UserDTO[]> {
    if ((await this.mode()) === "mongodb") {
      const docs = await Models.User().find().sort({ joinedAt: -1 }).lean();
      return docs.map((u) => ({
        id: u._id,
        name: u.name,
        username: u.username,
        email: u.email,
        phone: u.phone,
        role: u.role,
        status: u.status,
        referralCode: u.referralCode,
        referredByCode: u.referredByCode,
        mustChangePassword: u.mustChangePassword,
        note: u.note,
        joinedAt: u.joinedAt.toISOString(),
        lastSeenAt: u.lastSeenAt.toISOString(),
      }));
    }
    const sb = await getSandbox();
    return sb.users.map(stripUser);
  },

  async updateUser(
    id: string,
    patch: { status?: "active" | "unverified" | "suspended"; note?: string; role?: AdminRole | "member" },
    actor: { name: string; role: string }
  ): Promise<UserDTO | null> {
    if ((await this.mode()) === "mongodb") {
      const update: Record<string, unknown> = {};
      if (patch.status) update.status = patch.status;
      if (typeof patch.note === "string") update.note = patch.note;
      if (patch.role && id !== "A-1") update.role = patch.role;
      const u = await Models.User().findByIdAndUpdate(id, { $set: update }, { new: true }).lean();
      if (!u) return null;
      await this.addAudit(actor.name, actor.role, "user", "Updated user", id, JSON.stringify(update));
      return {
        id: u._id,
        name: u.name,
        username: u.username,
        email: u.email,
        phone: u.phone,
        role: u.role,
        status: u.status,
        referralCode: u.referralCode,
        note: u.note,
        joinedAt: u.joinedAt.toISOString(),
        lastSeenAt: u.lastSeenAt.toISOString(),
      };
    }

    const sb = await getSandbox();
    const u = sb.users.find((x) => x.id === id);
    if (!u) return null;
    if (patch.status) u.status = patch.status;
    if (typeof patch.note === "string") u.note = patch.note;
    if (patch.role && u.id !== "A-1") u.role = patch.role;
    await this.addAudit(actor.name, actor.role, "user", "Updated user", id, `${u.name} · ${u.status}`);
    return stripUser(u);
  },

  async inviteAdmin(
    input: { name: string; email: string; role: AdminRole; tempPassword: string },
    actor: { name: string; role: string }
  ): Promise<{ ok: true; user: UserDTO } | { ok: false; error: string }> {
    const email = input.email.trim().toLowerCase();
    const username = email.split("@")[0]?.replace(/[^a-z0-9_]/gi, "_").slice(0, 18).toLowerCase() || `adm_${Date.now()}`;
    const passwordHash = await hashPassword(input.tempPassword);

    if ((await this.mode()) === "mongodb") {
      const exists = await Models.User().findOne({ email }).lean();
      if (exists) return { ok: false, error: "An account with that email already exists." };
      const created = await Models.User().create({
        _id: `A-${Date.now().toString().slice(-4)}`,
        name: input.name.trim(),
        username: `${username}_${crypto.randomInt(10, 99)}`,
        email,
        phone: "",
        passwordHash,
        role: input.role,
        status: "active",
        referralCode: `ADM${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
        mustChangePassword: true,
        note: "Invited admin",
      });
      await this.addAudit(actor.name, actor.role, "settings", "Invited admin", created._id, `${created.name} · ${input.role}`);
      return {
        ok: true,
        user: {
          id: created._id,
          name: created.name,
          username: created.username,
          email: created.email,
          phone: created.phone,
          role: created.role,
          status: created.status,
          referralCode: created.referralCode,
          mustChangePassword: true,
          note: created.note,
          joinedAt: created.joinedAt.toISOString(),
          lastSeenAt: created.lastSeenAt.toISOString(),
        },
      };
    }

    const sb = await getSandbox();
    if (sb.users.some((x) => x.email.toLowerCase() === email)) {
      return { ok: false, error: "An account with that email already exists." };
    }
    const created: InternalUser = {
      id: nextSeq(sb, "a", "A-"),
      name: input.name.trim(),
      username: `${username}_${sb.seq.a ?? 4}`,
      email,
      phone: "",
      passwordHash,
      role: input.role,
      status: "active",
      referralCode: `ADM${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
      mustChangePassword: true,
      note: "Invited admin",
      joinedAt: new Date().toISOString(),
      lastSeenAt: new Date().toISOString(),
    };
    sb.users.push(created);
    await this.addAudit(actor.name, actor.role, "settings", "Invited admin", created.id, `${created.name} · ${input.role}`);
    return { ok: true, user: stripUser(created) };
  },

  async listPromos(): Promise<PromoDTO[]> {
    if ((await this.mode()) === "mongodb") {
      const [docs, reds] = await Promise.all([
        Models.PromoCode().find().sort({ startAt: -1 }).lean(),
        Models.PromoRedemption().aggregate([{ $group: { _id: "$promoId", count: { $sum: 1 } } }]),
      ]);
      const redMap = new Map<string, number>(reds.map((r: { _id: string; count: number }) => [r._id, r.count]));
      return docs.map((p) => ({
        id: p._id,
        code: p.code,
        title: p.title,
        type: p.type,
        value: p.value,
        cap: p.cap,
        minDepositPkr: p.minDepositPkr ?? 0,
        audience: p.audience,
        startAt: p.startAt.toISOString(),
        endAt: p.endAt.toISOString(),
        limit: p.limit,
        perUser: p.perUser,
        used: p.baseUsed + Math.max(p.usedCount ?? 0, redMap.get(p._id) ?? 0),
        paused: p.paused,
      }));
    }

    const sb = await getSandbox();
    return sb.promos.map((p) => ({
      id: p.id,
      code: p.code,
      title: p.title,
      type: p.type,
      value: p.value,
      cap: p.cap,
      minDepositPkr: p.minDepositPkr ?? 0,
      audience: p.audience,
      startAt: p.startAt,
      endAt: p.endAt,
      limit: p.limit,
      perUser: p.perUser,
      used: p.baseUsed + sb.redemptions.filter((r) => r.promoId === p.id).length,
      paused: p.paused,
    }));
  },

  async listPromoRedemptions(userId?: string): Promise<PromoRedemptionDTO[]> {
    const [users, promos] = await Promise.all([this.listUsers(), this.listPromos()]);
    const userMap = new Map(users.map((u) => [u.id, u]));
    const promoMap = new Map(promos.map((p) => [p.id, p]));

    if ((await this.mode()) === "mongodb") {
      const q = userId ? { userId } : {};
      const docs = await Models.PromoRedemption().find(q).sort({ createdAt: -1 }).limit(200).lean();
      return docs.map((r) => {
        const u = userMap.get(r.userId);
        const p = promoMap.get(r.promoId);
        return {
          id: r._id,
          promoId: r.promoId,
          promoCode: p?.code ?? r.promoId,
          userId: r.userId,
          userName: u?.name ?? "Member",
          userHandle: u ? `@${u.username}` : r.userId,
          amountPaisa: r.amountPaisa && r.amountPaisa > 0 ? r.amountPaisa : Math.round((r.amount || 0) * 100),
          depositRequestId: r.depositRequestId || "",
          createdAt: r.createdAt.toISOString(),
        };
      });
    }

    const sb = await getSandbox();
    const list = userId ? sb.redemptions.filter((r) => r.userId === userId) : sb.redemptions;
    return [...list]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((r) => {
        const u = userMap.get(r.userId);
        const p = promoMap.get(r.promoId);
        return {
          id: r.id,
          promoId: r.promoId,
          promoCode: p?.code ?? r.promoId,
          userId: r.userId,
          userName: u?.name ?? "Member",
          userHandle: u ? `@${u.username}` : r.userId,
          amountPaisa: r.amountPaisa > 0 ? r.amountPaisa : Math.round(r.amount * 100),
          depositRequestId: r.depositRequestId || "",
          createdAt: r.createdAt,
        };
      });
  },

  async createPromo(
    input: {
      code: string;
      title: string;
      type: "fixed" | "percent";
      value: number;
      cap: number;
      minDepositPkr?: number;
      audience: "all" | "new" | "depositors";
      perUser?: number;
      limit: number;
      daysValid: number;
    },
    actor: { name: string; role: string }
  ): Promise<{ ok: true; promo: PromoDTO } | { ok: false; error: string }> {
    const code = input.code.trim().toUpperCase();
    const now = Date.now();
    const startAt = new Date(now);
    const endAt = new Date(now + input.daysValid * DAY_MS);
    const minDepositPkr = Math.max(0, Math.round(input.minDepositPkr ?? 0));
    const perUser = Math.max(1, Math.min(20, Math.round(input.perUser ?? 1)));

    if ((await this.mode()) === "mongodb") {
      const exists = await Models.PromoCode().findOne({ code }).lean();
      if (exists) return { ok: false, error: "That promo code already exists." };
      const created = await Models.PromoCode().create({
        _id: `P-${Date.now().toString().slice(-5)}`,
        code,
        title: input.title.trim(),
        type: input.type,
        value: input.value,
        cap: input.type === "percent" ? input.cap : 0,
        minDepositPkr,
        audience: input.audience,
        startAt,
        endAt,
        limit: input.limit,
        perUser,
        baseUsed: 0,
        usedCount: 0,
        paused: false,
      });
      await this.addAudit(actor.name, actor.role, "promo", "Created promo code", created._id, code);
      return {
        ok: true,
        promo: {
          id: created._id,
          code: created.code,
          title: created.title,
          type: created.type,
          value: created.value,
          cap: created.cap,
          minDepositPkr: created.minDepositPkr ?? 0,
          audience: created.audience,
          startAt: created.startAt.toISOString(),
          endAt: created.endAt.toISOString(),
          limit: created.limit,
          perUser: created.perUser,
          used: 0,
          paused: false,
        },
      };
    }

    const sb = await getSandbox();
    if (sb.promos.some((x) => x.code === code)) return { ok: false, error: "That promo code already exists." };
    const promo = {
      id: nextSeq(sb, "p", "P-"),
      code,
      title: input.title.trim(),
      type: input.type,
      value: input.value,
      cap: input.type === "percent" ? input.cap : 0,
      minDepositPkr,
      audience: input.audience,
      startAt: startAt.toISOString(),
      endAt: endAt.toISOString(),
      limit: input.limit,
      perUser,
      baseUsed: 0,
      paused: false,
    };
    sb.promos.unshift(promo);
    await this.addAudit(actor.name, actor.role, "promo", "Created promo code", promo.id, code);
    return { ok: true, promo: { ...promo, used: 0 } };
  },

  async togglePromoPause(id: string, actor: { name: string; role: string }): Promise<PromoDTO | null> {
    if ((await this.mode()) === "mongodb") {
      const cur = await Models.PromoCode().findById(id);
      if (!cur) return null;
      cur.paused = !cur.paused;
      await cur.save();
      await this.addAudit(actor.name, actor.role, "promo", cur.paused ? "Paused promo" : "Resumed promo", cur._id, cur.code);
      const list = await this.listPromos();
      return list.find((p) => p.id === id) ?? null;
    }

    const sb = await getSandbox();
    const p = sb.promos.find((x) => x.id === id);
    if (!p) return null;
    p.paused = !p.paused;
    await this.addAudit(actor.name, actor.role, "promo", p.paused ? "Paused promo" : "Resumed promo", p.id, p.code);
    const list = await this.listPromos();
    return list.find((x) => x.id === id) ?? null;
  },

  async checkPromoCode(
    codeInput: string,
    userId: string,
    depositAmountPkr?: number
  ): Promise<{ ok: boolean; message: string; promo?: PromoDTO; bonusPaisa?: number }> {
    const code = codeInput.trim().toUpperCase();
    const promos = await this.listPromos();
    const promo = promos.find((p) => p.code === code);
    if (!promo) return { ok: false, message: "Code not found." };
    const now = Date.now();
    if (promo.paused) return { ok: false, message: "This promo code is paused.", promo };
    if (now < new Date(promo.startAt).getTime()) return { ok: false, message: "This promo code is not active yet.", promo };
    if (now > new Date(promo.endAt).getTime()) return { ok: false, message: "This promo code has expired.", promo };
    if (promo.used >= promo.limit) return { ok: false, message: "Redemption limit reached.", promo };

    const [users, wallet, redemptions] = await Promise.all([
      this.listUsers(),
      this.getWallet(userId),
      this.listPromoRedemptions(userId),
    ]);
    const user = users.find((u) => u.id === userId);
    if (!user || user.status !== "active") return { ok: false, message: "Active verified account required.", promo };

    if (promo.audience === "new" && now - new Date(user.joinedAt).getTime() > 30 * DAY_MS) {
      return { ok: false, message: "Only available for accounts created within the last 30 days.", promo };
    }
    if (promo.audience === "depositors" && wallet.totalDepositedPaisa <= 0) {
      return { ok: false, message: "Only available for members with an approved deposit.", promo };
    }

    const userUsedCount = redemptions.filter((r) => r.promoId === promo.id).length;
    if (userUsedCount >= promo.perUser) {
      return {
        ok: false,
        message:
          promo.perUser === 1
            ? "You have already redeemed this promo code."
            : `You have already used this promo code ${userUsedCount}/${promo.perUser} times.`,
        promo,
      };
    }

    if (promo.type === "fixed") {
      if (promo.minDepositPkr > 0 && wallet.totalDepositedPaisa < promo.minDepositPkr * 100) {
        return {
          ok: false,
          message: `Requires at least PKR ${promo.minDepositPkr.toLocaleString()} in approved deposits to redeem ${promo.code}.`,
          promo,
        };
      }
      const bonusPaisa = promo.value * 100;
      return {
        ok: true,
        promo,
        bonusPaisa,
        message: `${promo.code} is eligible for an instant PKR ${promo.value.toLocaleString()} wallet credit.`,
      };
    }

    // Percentage deposit bonus
    if (depositAmountPkr !== undefined) {
      if (promo.minDepositPkr > 0 && depositAmountPkr < promo.minDepositPkr) {
        return {
          ok: false,
          message: `Deposit at least PKR ${promo.minDepositPkr.toLocaleString()} to qualify for ${promo.code}.`,
          promo,
        };
      }
      const bonusPaisa = computePromoBonusPaisa(promo, Math.round(depositAmountPkr * 100));
      return {
        ok: true,
        promo,
        bonusPaisa,
        message: `${promo.code} valid: adds +PKR ${(bonusPaisa / 100).toLocaleString()} (${promo.value}%${promo.cap > 0 ? `, cap PKR ${promo.cap}` : ""}) upon deposit approval.`,
      };
    }

    return {
      ok: true,
      promo,
      bonusPaisa: 0,
      message: `${promo.code} is a ${promo.value}% deposit boost${promo.cap > 0 ? ` (up to PKR ${promo.cap})` : ""}${promo.minDepositPkr > 0 ? ` on deposits >= PKR ${promo.minDepositPkr}` : ""}. Enter it in the Deposit Funds tab to earn bonus on approval.`,
    };
  },

  async isUsernameAvailable(usernameInput: string): Promise<boolean> {
    const clean = usernameInput.trim().toLowerCase();
    if (!clean) return false;
    if ((await this.mode()) === "mongodb") {
      const exists = await Models.User().exists({ username: clean });
      return !exists;
    }
    const sb = await getSandbox();
    return !sb.users.some((u) => u.username.toLowerCase() === clean);
  },

  async listDirectReferrals(referralCode: string): Promise<Array<{ id: string; name: string; username: string; status: string; joinedAt: string }>> {
    if (!referralCode) return [];
    if ((await this.mode()) === "mongodb") {
      const docs = await Models.User()
        .find({ referredByCode: referralCode })
        .sort({ joinedAt: -1 })
        .limit(100)
        .lean();
      return docs.map((u) => ({
        id: u._id,
        name: u.name,
        username: u.username,
        status: u.status,
        joinedAt: u.joinedAt.toISOString(),
      }));
    }
    const sb = await getSandbox();
    return sb.users
      .filter((u) => u.referredByCode === referralCode)
      .map((u) => ({
        id: u.id,
        name: u.name,
        username: u.username,
        status: u.status,
        joinedAt: u.joinedAt,
      }));
  },

  async listGiveaways(): Promise<GiveawayDTO[]> {
    const users = await this.listUsers();
    const userNameById = new Map(users.map((u) => [u.id, u.name]));

    if ((await this.mode()) === "mongodb") {
      const docs = await Models.Giveaway().find().sort({ opensAt: -1 }).lean();
      return docs.map((g) => {
        const activeEntries = (g.entries || []).filter((e) => !e.refundedAt);
        const ticketCounts: Record<string, number> = {};
        let ticketsCount = 0;
        let paidPoolPaisa = 0;
        for (const e of activeEntries) {
          const t = Math.max(1, e.tickets ?? 1);
          ticketsCount += t;
          paidPoolPaisa += e.paidPaisa ?? 0;
          ticketCounts[e.userId] = (ticketCounts[e.userId] ?? 0) + t;
        }
        const uniqueUsers = Object.keys(ticketCounts);
        return {
          id: g._id,
          title: g.title,
          prize: g.prize,
          prizeType: g.prizeType,
          creditAmount: g.creditAmount,
          icon: g.icon,
          winnersCount: g.winnersCount,
          opensAt: g.opensAt.toISOString(),
          closesAt: g.closesAt.toISOString(),
          eligibility: g.eligibility,
          participationMode: g.participationMode ?? "free",
          entryFeePkr: g.entryFeePkr ?? 0,
          minDepositPkr: g.minDepositPkr ?? 0,
          requireRealDepositBalance: g.requireRealDepositBalance !== false,
          maxEntries: g.maxEntries ?? 0,
          maxTicketsPerUser: g.maxTicketsPerUser ?? 1,
          status: deriveGiveawayStatus(g),
          draft: g.draft,
          entriesCount: uniqueUsers.length,
          ticketsCount,
          paidPoolPaisa,
          entryUserIds: uniqueUsers,
          entryTicketCounts: ticketCounts,
          winnerIds: g.winnerIds,
          winnerNames: g.winnerIds.map((id) => userNameById.get(id) ?? "Member"),
          drawnAt: g.drawnAt ? g.drawnAt.toISOString() : null,
          cancelledAt: g.cancelledAt ? g.cancelledAt.toISOString() : null,
          refundedCount: g.refundedCount ?? 0,
        };
      });
    }

    const sb = await getSandbox();
    return sb.giveaways.map((g) => {
      const recs = (g.entryRecords ?? g.entryUserIds.map((uid) => ({ id: uid, userId: uid, tickets: 1, paidPaisa: 0, refundedAt: null, enteredAt: g.opensAt }))).filter(
        (e) => !e.refundedAt
      );
      const ticketCounts: Record<string, number> = {};
      let ticketsCount = 0;
      let paidPoolPaisa = 0;
      for (const e of recs) {
        const t = Math.max(1, e.tickets ?? 1);
        ticketsCount += t;
        paidPoolPaisa += e.paidPaisa ?? 0;
        ticketCounts[e.userId] = (ticketCounts[e.userId] ?? 0) + t;
      }
      const uniqueUsers = Object.keys(ticketCounts);
      return {
        ...g,
        participationMode: g.participationMode ?? "free",
        entryFeePkr: g.entryFeePkr ?? 0,
        minDepositPkr: g.minDepositPkr ?? 0,
        requireRealDepositBalance: g.requireRealDepositBalance !== false,
        maxEntries: g.maxEntries ?? 0,
        maxTicketsPerUser: g.maxTicketsPerUser ?? 1,
        status: deriveGiveawayStatus(g),
        entriesCount: uniqueUsers.length,
        ticketsCount,
        paidPoolPaisa,
        entryUserIds: uniqueUsers,
        entryTicketCounts: ticketCounts,
        winnerNames: g.winnerIds.map((id) => userNameById.get(id) ?? "Member"),
        cancelledAt: g.cancelledAt ?? null,
        refundedCount: g.refundedCount ?? 0,
      };
    });
  },

  async createGiveaway(
    input: {
      title: string;
      prize: string;
      prizeType?: "item" | "credit";
      creditAmount?: number;
      winnersCount: number;
      daysOpen: number;
      draft: boolean;
      eligibility?: "all" | "active30";
      participationMode?: "free" | "deposit_qualified" | "paid_balance";
      entryFeePkr?: number;
      minDepositPkr?: number;
      requireRealDepositBalance?: boolean;
      maxEntries?: number;
      maxTicketsPerUser?: number;
    },
    actor: { name: string; role: string }
  ): Promise<GiveawayDTO> {
    const now = Date.now();
    const opensAt = new Date(now);
    const closesAt = new Date(now + input.daysOpen * DAY_MS);
    const prizeType = input.prizeType ?? "item";
    const creditAmount = prizeType === "credit" ? Math.max(0, Math.round(input.creditAmount ?? 0)) : 0;
    const participationMode = input.participationMode ?? "free";
    const entryFeePkr = participationMode === "paid_balance" ? Math.max(10, Math.round(input.entryFeePkr ?? 0)) : 0;
    const minDepositPkr =
      participationMode === "deposit_qualified"
        ? Math.max(100, Math.round(input.minDepositPkr ?? 100))
        : participationMode === "paid_balance"
          ? Math.max(0, Math.round(input.minDepositPkr ?? 0))
          : 0;
    const requireRealDepositBalance =
      participationMode === "paid_balance" ? input.requireRealDepositBalance !== false : false;
    const maxEntries = Math.max(0, Math.round(input.maxEntries ?? 0));
    const maxTicketsPerUser = Math.max(1, Math.min(20, Math.round(input.maxTicketsPerUser ?? 1)));
    const status: GiveawayDTO["status"] = input.draft ? "draft" : "open";
    const eligibility = input.eligibility ?? "all";

    if ((await this.mode()) === "mongodb") {
      const created = await Models.Giveaway().create({
        _id: `G-${Date.now().toString().slice(-5)}`,
        title: input.title.trim(),
        prize: input.prize.trim(),
        prizeType,
        creditAmount,
        icon: prizeType === "credit" ? "wallet" : "gift",
        winnersCount: input.winnersCount,
        opensAt,
        closesAt,
        eligibility,
        participationMode,
        entryFeePkr,
        minDepositPkr,
        requireRealDepositBalance,
        maxEntries,
        maxTicketsPerUser,
        status,
        draft: input.draft,
        entries: [],
        winnerIds: [],
        drawnAt: null,
        cancelledAt: null,
        refundedCount: 0,
      });
      await this.addAudit(actor.name, actor.role, "give", "Created giveaway", created._id, `${created.title} (${participationMode})`);
      return {
        id: created._id,
        title: created.title,
        prize: created.prize,
        prizeType,
        creditAmount,
        icon: created.icon,
        winnersCount: created.winnersCount,
        opensAt: created.opensAt.toISOString(),
        closesAt: created.closesAt.toISOString(),
        eligibility,
        participationMode,
        entryFeePkr,
        minDepositPkr,
        requireRealDepositBalance,
        maxEntries,
        maxTicketsPerUser,
        status,
        draft: created.draft,
        entriesCount: 0,
        ticketsCount: 0,
        paidPoolPaisa: 0,
        entryUserIds: [],
        entryTicketCounts: {},
        winnerIds: [],
        winnerNames: [],
        drawnAt: null,
        cancelledAt: null,
        refundedCount: 0,
      };
    }

    const sb = await getSandbox();
    const item: SandboxState["giveaways"][number] = {
      id: nextSeq(sb, "g", "G-"),
      title: input.title.trim(),
      prize: input.prize.trim(),
      prizeType,
      creditAmount,
      icon: prizeType === "credit" ? "wallet" : "gift",
      winnersCount: input.winnersCount,
      opensAt: opensAt.toISOString(),
      closesAt: closesAt.toISOString(),
      eligibility,
      participationMode,
      entryFeePkr,
      minDepositPkr,
      requireRealDepositBalance,
      maxEntries,
      maxTicketsPerUser,
      status,
      draft: input.draft,
      entryUserIds: [],
      entryRecords: [],
      winnerIds: [],
      drawnAt: null,
      cancelledAt: null,
      refundedCount: 0,
    };
    sb.giveaways.unshift(item);
    await this.addAudit(actor.name, actor.role, "give", "Created giveaway", item.id, `${item.title} (${participationMode})`);
    return {
      ...item,
      entriesCount: 0,
      ticketsCount: 0,
      paidPoolPaisa: 0,
      entryTicketCounts: {},
      winnerNames: [],
    };
  },

  async enterGiveaway(
    giveawayId: string,
    userId: string,
    ticketsRequested = 1
  ): Promise<{ ok: boolean; message: string; wallet?: WalletDTO }> {
    const tickets = Math.max(1, Math.min(20, Math.round(ticketsRequested || 1)));
    const [giveaways, users, wallet] = await Promise.all([
      this.listGiveaways(),
      this.listUsers(),
      this.getWallet(userId),
    ]);
    const g = giveaways.find((x) => x.id === giveawayId);
    if (!g || g.draft || g.drawnAt || g.cancelledAt || g.status === "closed" || g.status === "cancelled") {
      return { ok: false, message: "Giveaway is not open for entries." };
    }
    const now = Date.now();
    if (now > new Date(g.closesAt).getTime()) return { ok: false, message: "Entries are closed." };

    const user = users.find((u) => u.id === userId);
    if (!user || user.status !== "active") {
      return { ok: false, message: "Active verified account required." };
    }

    if (g.eligibility === "active30") {
      const recentlyJoined = now - new Date(user.joinedAt).getTime() <= 30 * DAY_MS;
      if (!recentlyJoined && wallet.totalDepositedPaisa <= 0) {
        return {
          ok: false,
          message: "Requires an approved deposit or account joined within the last 30 days.",
        };
      }
    }

    if (g.participationMode === "deposit_qualified") {
      if (wallet.totalDepositedPaisa < g.minDepositPkr * 100) {
        return {
          ok: false,
          message: `Requires at least PKR ${g.minDepositPkr.toLocaleString()} in approved deposits to qualify (your deposit balance stays untouched).`,
        };
      }
    }

    const costPaisa = g.participationMode === "paid_balance" ? Math.round(g.entryFeePkr * 100) * tickets : 0;
    if (g.participationMode === "paid_balance") {
      if (g.requireRealDepositBalance) {
        const minRealPaisa = Math.max(costPaisa, g.minDepositPkr * 100);
        if (wallet.totalDepositedPaisa < minRealPaisa) {
          return {
            ok: false,
            message: `Requires at least PKR ${Math.ceil(minRealPaisa / 100).toLocaleString()} in approved deposits to participate.`,
          };
        }
      }
      if (wallet.balancePaisa < costPaisa) {
        return {
          ok: false,
          message: `Insufficient balance: need PKR ${Math.ceil(costPaisa / 100).toLocaleString()} to enter. Deposit funds first.`,
        };
      }
    }

    if ((await this.mode()) === "mongodb") {
      const session = await mongoose.startSession();
      try {
        let out: { ok: boolean; message: string; wallet?: WalletDTO } = {
          ok: false,
          message: "Could not enter giveaway.",
        };
        await session.withTransaction(async () => {
          const entryId = `GE-${Date.now()}-${crypto.randomInt(10, 99)}`;
          const nowDate = new Date();
          const doc = await Models.Giveaway().findOneAndUpdate(
            {
              _id: giveawayId,
              draft: false,
              drawnAt: null,
              cancelledAt: null,
              closesAt: { $gte: nowDate },
            },
            { $set: { icon: g.icon } },
            { new: true, session }
          );
          if (!doc || doc.status === "closed" || doc.status === "cancelled") {
            throw new TxReject("Giveaway is not open for entries.");
          }

          const activeEntries = (doc.entries || []).filter((e) => !e.refundedAt);
          const totalActiveTickets = activeEntries.reduce((acc, e) => acc + Math.max(1, e.tickets ?? 1), 0);
          const maxEntries = doc.maxEntries ?? 0;
          if (maxEntries > 0 && totalActiveTickets + tickets > maxEntries) {
            throw new TxReject("Maximum giveaway ticket pool reached.");
          }
          const userTickets = activeEntries
            .filter((e) => e.userId === userId)
            .reduce((acc, e) => acc + Math.max(1, e.tickets ?? 1), 0);
          const maxPerUser = doc.maxTicketsPerUser ?? 1;
          if (userTickets + tickets > maxPerUser) {
            throw new TxReject(
              maxPerUser === 1
                ? "You are already entered in this draw."
                : `Ticket limit reached (${userTickets}/${maxPerUser} tickets).`
            );
          }

          let updatedWallet: WalletDTO | undefined;
          let ledId = "";
          if (costPaisa > 0) {
            const w = await Models.Wallet().findOneAndUpdate(
              { _id: userId, balancePaisa: { $gte: costPaisa } },
              { $inc: { balancePaisa: -costPaisa }, $set: { updatedAt: nowDate } },
              { new: true, session }
            );
            if (!w) {
              throw new TxReject("Insufficient wallet balance. Deposit funds first.");
            }
            if ((doc.requireRealDepositBalance ?? true) && w.totalDepositedPaisa < Math.max(costPaisa, (doc.minDepositPkr ?? 0) * 100)) {
              throw new TxReject("Requires approved real deposits to enter this draw.");
            }
            ledId = `LED-${Date.now()}-${crypto.randomInt(100, 999)}`;
            await Models.LedgerEntry().create(
              [
                {
                  _id: ledId,
                  userId,
                  kind: "giveaway_entry",
                  amountPaisa: -costPaisa,
                  balanceAfterPaisa: w.balancePaisa,
                  referenceId: doc._id,
                  idempotencyKey: `gwent:${doc._id}:${entryId}`,
                  description: `Giveaway entry: ${doc.title} (${tickets} ticket${tickets > 1 ? "s" : ""})`,
                },
              ],
              { session }
            );
            updatedWallet = toWalletDTO(w);
          }

          await Models.Giveaway().updateOne(
            { _id: doc._id },
            {
              $push: {
                entries: {
                  _id: entryId,
                  userId,
                  tickets,
                  paidPaisa: costPaisa,
                  ledgerEntryId: ledId,
                  refundedAt: null,
                  enteredAt: nowDate,
                },
              },
            },
            { session }
          );

          out = {
            ok: true,
            message:
              costPaisa > 0
                ? `Entered ${doc.title} (${tickets} ticket${tickets > 1 ? "s" : ""}, PKR ${(costPaisa / 100).toLocaleString()} debited).`
                : g.participationMode === "deposit_qualified"
                  ? `Deposit-qualified entry recorded for ${doc.title}!`
                  : "Free entry recorded.",
            ...(updatedWallet ? { wallet: updatedWallet } : {}),
          };
        });
        return out;
      } catch (err) {
        if (err instanceof TxReject) {
          return { ok: false, message: err.message };
        }
        throw err;
      } finally {
        await session.endSession();
      }
    }

    const sb = await getSandbox();
    const target = sb.giveaways.find((x) => x.id === giveawayId);
    if (!target || target.draft || target.drawnAt || target.cancelledAt || target.status === "closed") {
      return { ok: false, message: "Giveaway is not open for entries." };
    }
    if (!target.entryRecords) {
      target.entryRecords = target.entryUserIds.map((uid) => ({
        id: `GE-OLD-${uid}`,
        userId: uid,
        tickets: 1,
        paidPaisa: 0,
        refundedAt: null,
        enteredAt: target.opensAt,
      }));
    }
    const activeRecs = target.entryRecords.filter((e) => !e.refundedAt);
    const totalActive = activeRecs.reduce((acc, e) => acc + Math.max(1, e.tickets ?? 1), 0);
    if ((target.maxEntries ?? 0) > 0 && totalActive + tickets > (target.maxEntries ?? 0)) {
      return { ok: false, message: "Maximum giveaway ticket pool reached." };
    }
    const userTickets = activeRecs
      .filter((e) => e.userId === userId)
      .reduce((acc, e) => acc + Math.max(1, e.tickets ?? 1), 0);
    const maxPerUser = target.maxTicketsPerUser ?? 1;
    if (userTickets + tickets > maxPerUser) {
      return {
        ok: false,
        message:
          maxPerUser === 1
            ? "You are already entered in this draw."
            : `Ticket limit reached (${userTickets}/${maxPerUser} tickets).`,
      };
    }

    let updatedWallet: WalletDTO | undefined;
    let ledId = "";
    const entryId = nextSeq(sb, "ge", "GE-");
    if (costPaisa > 0) {
      const w = await this.getWallet(userId);
      if (w.balancePaisa < costPaisa) {
        return { ok: false, message: "Insufficient wallet balance. Deposit funds first." };
      }
      w.balancePaisa -= costPaisa;
      w.updatedAt = new Date().toISOString();
      sb.wallets.set(userId, w);
      ledId = nextSeq(sb, "led", "LED-");
      sb.ledger.unshift({
        id: ledId,
        userId,
        kind: "giveaway_entry",
        amountPaisa: -costPaisa,
        balanceAfterPaisa: w.balancePaisa,
        referenceId: target.id,
        idempotencyKey: `gwent:${target.id}:${entryId}`,
        description: `Giveaway entry: ${target.title} (${tickets} ticket${tickets > 1 ? "s" : ""})`,
        createdAt: new Date().toISOString(),
      });
      updatedWallet = { ...w };
    }

    target.entryRecords.push({
      id: entryId,
      userId,
      tickets,
      paidPaisa: costPaisa,
      ledgerEntryId: ledId,
      refundedAt: null,
      enteredAt: new Date().toISOString(),
    });
    if (!target.entryUserIds.includes(userId)) target.entryUserIds.push(userId);
    return {
      ok: true,
      message:
        costPaisa > 0
          ? `Entered ${target.title} (${tickets} ticket${tickets > 1 ? "s" : ""}, PKR ${(costPaisa / 100).toLocaleString()} debited).`
          : g.participationMode === "deposit_qualified"
            ? `Deposit-qualified entry recorded for ${target.title}!`
            : "Free entry recorded.",
      ...(updatedWallet ? { wallet: updatedWallet } : {}),
    };
  },

  async enterFreeGiveaway(giveawayId: string, userId: string): Promise<{ ok: boolean; message: string }> {
    return this.enterGiveaway(giveawayId, userId, 1);
  },

  async drawGiveawayWinners(
    giveawayId: string,
    actor: { name: string; role: string }
  ): Promise<{ ok: true; giveaway: GiveawayDTO } | { ok: false; error: string }> {
    const list = await this.listGiveaways();
    const g = list.find((x) => x.id === giveawayId);
    if (!g) return { ok: false, error: "Giveaway not found." };
    if (g.drawnAt || g.status === "drawn") return { ok: false, error: "Winners already drawn." };
    if (g.status === "cancelled" || g.cancelledAt) return { ok: false, error: "Cancelled giveaway cannot be drawn." };
    if (g.entryUserIds.length < g.winnersCount) {
      return { ok: false, error: `Need at least ${g.winnersCount} unique entrant(s) to draw.` };
    }

    const drawnAt = new Date();
    if ((await this.mode()) === "mongodb") {
      const session = await mongoose.startSession();
      try {
        await session.withTransaction(async () => {
          const doc = await Models.Giveaway().findOneAndUpdate(
            { _id: giveawayId, drawnAt: null, cancelledAt: null },
            { $set: { draft: false, status: "drawn", drawnAt } },
            { new: true, session }
          );
          if (!doc) throw new TxReject("Giveaway not found or already drawn/cancelled.");

          const activeEntries = (doc.entries || []).filter((e) => !e.refundedAt);
          const pool: string[] = [];
          for (const e of activeEntries) {
            const t = Math.max(1, e.tickets ?? 1);
            for (let i = 0; i < t; i++) pool.push(e.userId);
          }

          const uniqueIds = new Set(pool);
          if (uniqueIds.size < doc.winnersCount) {
            throw new TxReject(`Need at least ${doc.winnersCount} unique entrant(s) to draw.`);
          }

          let remaining = [...pool];
          const winners: string[] = [];
          while (winners.length < doc.winnersCount && remaining.length > 0) {
            const idx = crypto.randomInt(0, remaining.length);
            const chosen = remaining[idx]!;
            winners.push(chosen);
            remaining = remaining.filter((id) => id !== chosen);
          }

          await Models.Giveaway().updateOne({ _id: doc._id }, { $set: { winnerIds: winners } }, { session });

          const prizePaisa = doc.prizeType === "credit" && doc.creditAmount > 0 ? Math.round(doc.creditAmount * 100) : 0;
          if (prizePaisa > 0) {
            for (const winnerId of winners) {
              const w = await Models.Wallet().findByIdAndUpdate(
                winnerId,
                {
                  $inc: { balancePaisa: prizePaisa, totalWonPaisa: prizePaisa },
                  $set: { updatedAt: drawnAt },
                  $setOnInsert: { heldPaisa: 0, totalDepositedPaisa: 0, totalWithdrawnPaisa: 0, totalPromoCreditedPaisa: 0 },
                },
                { upsert: true, new: true, session }
              );
              await Models.LedgerEntry().create(
                [
                  {
                    _id: `LED-${Date.now()}-${crypto.randomBytes(2).toString("hex")}`,
                    userId: winnerId,
                    kind: "giveaway",
                    amountPaisa: prizePaisa,
                    balanceAfterPaisa: w!.balancePaisa,
                    referenceId: doc._id,
                    idempotencyKey: `gwwin:${doc._id}:${winnerId}`,
                    description: `Giveaway prize won: ${doc.title} (+PKR ${(prizePaisa / 100).toFixed(0)})`,
                  },
                ],
                { session }
              );
            }
          }

          await Models.AuditLog().create(
            [
              {
                _id: `L-${Date.now()}-${crypto.randomInt(10, 99)}`,
                actorName: actor.name,
                actorRole: actor.role,
                type: "give",
                action: "Drew giveaway winners",
                target: doc._id,
                detail: `${winners.join(", ")}${prizePaisa > 0 ? ` · Credited PKR ${(prizePaisa / 100).toFixed(0)} each` : ""}`,
              },
            ],
            { session }
          );
        });
      } catch (err) {
        if (err instanceof TxReject) return { ok: false, error: err.message };
        throw err;
      } finally {
        await session.endSession();
      }
      const updated = (await this.listGiveaways()).find((x) => x.id === giveawayId)!;
      return { ok: true, giveaway: updated };
    }

    const sb = await getSandbox();
    const target = sb.giveaways.find((x) => x.id === giveawayId);
    if (!target || target.drawnAt || target.cancelledAt) return { ok: false, error: "Giveaway cannot be drawn." };
    const activeRecs = (target.entryRecords ?? target.entryUserIds.map((uid) => ({ userId: uid, tickets: 1, refundedAt: null }))).filter(
      (e) => !e.refundedAt
    );
    const pool: string[] = [];
    for (const e of activeRecs) {
      const t = Math.max(1, e.tickets ?? 1);
      for (let i = 0; i < t; i++) pool.push(e.userId);
    }
    if (new Set(pool).size < target.winnersCount) {
      return { ok: false, error: `Need at least ${target.winnersCount} unique entrant(s) to draw.` };
    }
    let remaining = [...pool];
    const winners: string[] = [];
    while (winners.length < target.winnersCount && remaining.length > 0) {
      const idx = crypto.randomInt(0, remaining.length);
      const chosen = remaining[idx]!;
      winners.push(chosen);
      remaining = remaining.filter((uid) => uid !== chosen);
    }
    target.winnerIds = winners;
    target.drawnAt = drawnAt.toISOString();
    target.status = "drawn";
    target.draft = false;

    const prizePaisa = target.prizeType === "credit" && target.creditAmount > 0 ? Math.round(target.creditAmount * 100) : 0;
    if (prizePaisa > 0) {
      for (const winnerId of winners) {
        const w = await this.getWallet(winnerId);
        w.balancePaisa += prizePaisa;
        w.totalWonPaisa = (w.totalWonPaisa ?? 0) + prizePaisa;
        w.updatedAt = drawnAt.toISOString();
        sb.wallets.set(winnerId, w);
        sb.ledger.unshift({
          id: nextSeq(sb, "led", "LED-"),
          userId: winnerId,
          kind: "giveaway",
          amountPaisa: prizePaisa,
          balanceAfterPaisa: w.balancePaisa,
          referenceId: target.id,
          idempotencyKey: `gwwin:${target.id}:${winnerId}`,
          description: `Giveaway prize won: ${target.title} (+PKR ${(prizePaisa / 100).toFixed(0)})`,
          createdAt: drawnAt.toISOString(),
        });
      }
    }

    await this.addAudit(
      actor.name,
      actor.role,
      "give",
      "Drew giveaway winners",
      giveawayId,
      `${winners.join(", ")}${prizePaisa > 0 ? ` · Credited PKR ${(prizePaisa / 100).toFixed(0)} each` : ""}`
    );
    const updated = (await this.listGiveaways()).find((x) => x.id === giveawayId)!;
    return { ok: true, giveaway: updated };
  },

  async cancelGiveawayAndRefund(
    giveawayId: string,
    actor: { name: string; role: string }
  ): Promise<{ ok: true; refundedEntries: number; refundedPaisa: number } | { ok: false; error: string }> {
    const nowDate = new Date();
    if ((await this.mode()) === "mongodb") {
      const session = await mongoose.startSession();
      try {
        let refundedEntries = 0;
        let refundedPaisa = 0;
        await session.withTransaction(async () => {
          const g = await Models.Giveaway()
            .findOneAndUpdate(
              { _id: giveawayId, drawnAt: null, cancelledAt: null },
              { $set: { status: "cancelled", cancelledAt: nowDate, draft: false } },
              { new: true, session }
            )
            .lean();
          if (!g) throw new TxReject("Giveaway not found or already drawn/cancelled.");

          const nextEntries = (g.entries || []).map((e) => ({ ...e }));
          for (let i = 0; i < nextEntries.length; i++) {
            const entry = nextEntries[i]!;
            const paid = entry.paidPaisa ?? 0;
            if (paid > 0 && !entry.refundedAt) {
              const w = await Models.Wallet().findByIdAndUpdate(
                entry.userId,
                {
                  $inc: { balancePaisa: paid },
                  $set: { updatedAt: nowDate },
                  $setOnInsert: { heldPaisa: 0, totalDepositedPaisa: 0, totalWithdrawnPaisa: 0, totalWonPaisa: 0, totalPromoCreditedPaisa: 0 },
                },
                { upsert: true, new: true, session }
              );
              await Models.LedgerEntry().create(
                [
                  {
                    _id: `LED-${Date.now()}-${crypto.randomBytes(2).toString("hex")}`,
                    userId: entry.userId,
                    kind: "giveaway_refund",
                    amountPaisa: paid,
                    balanceAfterPaisa: w!.balancePaisa,
                    referenceId: g._id,
                    idempotencyKey: `gwref:${g._id}:${entry._id || i}`,
                    description: `Refunded cancelled giveaway entry: ${g.title}`,
                  },
                ],
                { session }
              );
              entry.refundedAt = nowDate;
              refundedEntries += 1;
              refundedPaisa += paid;
            }
          }

          await Models.Giveaway().updateOne(
            { _id: g._id },
            { $set: { entries: nextEntries, refundedCount: (g.refundedCount ?? 0) + refundedEntries } },
            { session }
          );

          await Models.AuditLog().create(
            [
              {
                _id: `L-${Date.now()}-${crypto.randomInt(10, 99)}`,
                actorName: actor.name,
                actorRole: actor.role,
                type: "give",
                action: "Cancelled and refunded giveaway",
                target: g._id,
                detail: `${g.title} · ${refundedEntries} refunded (PKR ${(refundedPaisa / 100).toFixed(0)})`,
              },
            ],
            { session }
          );
        });
        return { ok: true, refundedEntries, refundedPaisa };
      } catch (err) {
        if (err instanceof TxReject) return { ok: false, error: err.message };
        throw err;
      } finally {
        await session.endSession();
      }
    }

    const sb = await getSandbox();
    const g = sb.giveaways.find((x) => x.id === giveawayId);
    if (!g || g.drawnAt || g.cancelledAt) return { ok: false, error: "Giveaway not found or already drawn/cancelled." };
    let refundedEntries = 0;
    let refundedPaisa = 0;
    for (const entry of g.entryRecords ?? []) {
      if (entry.paidPaisa > 0 && !entry.refundedAt) {
        const w = await this.getWallet(entry.userId);
        w.balancePaisa += entry.paidPaisa;
        w.updatedAt = nowDate.toISOString();
        sb.wallets.set(entry.userId, w);
        sb.ledger.unshift({
          id: nextSeq(sb, "led", "LED-"),
          userId: entry.userId,
          kind: "giveaway_refund",
          amountPaisa: entry.paidPaisa,
          balanceAfterPaisa: w.balancePaisa,
          referenceId: g.id,
          idempotencyKey: `gwref:${g.id}:${entry.id}`,
          description: `Refunded cancelled giveaway entry: ${g.title}`,
          createdAt: nowDate.toISOString(),
        });
        entry.refundedAt = nowDate.toISOString();
        refundedEntries += 1;
        refundedPaisa += entry.paidPaisa;
      }
    }
    g.status = "cancelled";
    g.cancelledAt = nowDate.toISOString();
    g.draft = false;
    g.refundedCount = (g.refundedCount ?? 0) + refundedEntries;
    await this.addAudit(
      actor.name,
      actor.role,
      "give",
      "Cancelled and refunded giveaway",
      g.id,
      `${g.title} · ${refundedEntries} refunded (PKR ${(refundedPaisa / 100).toFixed(0)})`
    );
    return { ok: true, refundedEntries, refundedPaisa };
  },

  async listAnnouncements(onlyPublished = false): Promise<AnnouncementDTO[]> {
    if ((await this.mode()) === "mongodb") {
      const filter = onlyPublished ? { published: true } : {};
      const docs = await Models.Announcement().find(filter).sort({ pinned: -1, createdAt: -1 }).lean();
      return docs.map((a) => ({
        id: a._id,
        title: a.title,
        body: a.body,
        type: a.type,
        audience: a.audience,
        pinned: a.pinned,
        published: a.published,
        createdAt: a.createdAt.toISOString(),
      }));
    }

    const sb = await getSandbox();
    return [...sb.announcements]
      .filter((a) => (!onlyPublished ? true : a.published))
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt.localeCompare(a.createdAt));
  },

  async createAnnouncement(
    input: { title: string; body: string; type: AnnouncementDTO["type"]; audience: AnnouncementDTO["audience"]; pinned: boolean; published: boolean },
    actor: { name: string; role: string }
  ): Promise<AnnouncementDTO> {
    if ((await this.mode()) === "mongodb") {
      if (input.pinned) await Models.Announcement().updateMany({}, { $set: { pinned: false } });
      const created = await Models.Announcement().create({
        _id: `N-${Date.now().toString().slice(-5)}`,
        title: input.title.trim(),
        body: input.body.trim(),
        type: input.type,
        audience: input.audience,
        pinned: input.pinned,
        published: input.published,
      });
      await this.addAudit(actor.name, actor.role, "announce", input.published ? "Published announcement" : "Saved draft", created._id, created.title);
      return {
        id: created._id,
        title: created.title,
        body: created.body,
        type: created.type,
        audience: created.audience,
        pinned: created.pinned,
        published: created.published,
        createdAt: created.createdAt.toISOString(),
      };
    }

    const sb = await getSandbox();
    if (input.pinned) sb.announcements.forEach((a) => (a.pinned = false));
    const item: AnnouncementDTO = {
      id: nextSeq(sb, "n", "N-"),
      title: input.title.trim(),
      body: input.body.trim(),
      type: input.type,
      audience: input.audience,
      pinned: input.pinned,
      published: input.published,
      createdAt: new Date().toISOString(),
    };
    sb.announcements.unshift(item);
    await this.addAudit(actor.name, actor.role, "announce", input.published ? "Published announcement" : "Saved draft", item.id, item.title);
    return item;
  },

  async toggleAnnouncementPublish(id: string, actor: { name: string; role: string }): Promise<AnnouncementDTO | null> {
    if ((await this.mode()) === "mongodb") {
      const a = await Models.Announcement().findById(id);
      if (!a) return null;
      a.published = !a.published;
      await a.save();
      await this.addAudit(actor.name, actor.role, "announce", a.published ? "Published announcement" : "Unpublished announcement", a._id, a.title);
      return {
        id: a._id,
        title: a.title,
        body: a.body,
        type: a.type,
        audience: a.audience,
        pinned: a.pinned,
        published: a.published,
        createdAt: a.createdAt.toISOString(),
      };
    }

    const sb = await getSandbox();
    const a = sb.announcements.find((x) => x.id === id);
    if (!a) return null;
    a.published = !a.published;
    await this.addAudit(actor.name, actor.role, "announce", a.published ? "Published announcement" : "Unpublished announcement", a.id, a.title);
    return a;
  },

  async listTickets(userId?: string): Promise<SupportTicketDTO[]> {
    const users = await this.listUsers();
    const userMap = new Map(users.map((u) => [u.id, u]));

    if ((await this.mode()) === "mongodb") {
      const filter = userId ? { userId } : {};
      const docs = await Models.SupportTicket().find(filter).lean();
      return docs.map((t) => {
        const u = userMap.get(t.userId);
        return {
          id: t._id,
          userId: t.userId,
          userName: u?.name ?? "Member",
          userHandle: u?.username ?? "member",
          subject: t.subject,
          priority: t.priority,
          status: t.status,
          assignee: t.assignee,
          messages: t.messages.map((m) => ({
            from: m.from,
            at: m.at.toISOString(),
            text: m.text,
            by: m.by,
          })),
        };
      });
    }

    const sb = await getSandbox();
    return sb.tickets
      .filter((t) => (!userId ? true : t.userId === userId))
      .map((t) => {
        const u = userMap.get(t.userId);
        return {
          ...t,
          userName: u?.name ?? "Member",
          userHandle: u?.username ?? "member",
        };
      });
  },

  async createTicket(userId: string, subject: string, text: string, priority: "low" | "normal" | "high" = "normal"): Promise<SupportTicketDTO> {
    const now = new Date();
    if ((await this.mode()) === "mongodb") {
      const created = await Models.SupportTicket().create({
        _id: `T-${Date.now().toString().slice(-5)}`,
        userId,
        subject: subject.trim(),
        priority,
        status: "open",
        assignee: "",
        messages: [{ from: "u", at: now, text: text.trim() }],
      });
      const list = await this.listTickets(userId);
      return list.find((t) => t.id === created._id)!;
    }

    const sb = await getSandbox();
    const id = nextSeq(sb, "t", "T-");
    sb.tickets.unshift({
      id,
      userId,
      subject: subject.trim(),
      priority,
      status: "open",
      assignee: "",
      messages: [{ from: "u", at: now.toISOString(), text: text.trim() }],
    });
    const list = await this.listTickets(userId);
    return list.find((t) => t.id === id)!;
  },

  async replyTicket(
    ticketId: string,
    text: string,
    actor: { name: string; role: string },
    status?: "open" | "pending" | "resolved"
  ): Promise<SupportTicketDTO | null> {
    const now = new Date();
    if ((await this.mode()) === "mongodb") {
      const t = await Models.SupportTicket().findById(ticketId);
      if (!t) return null;
      if (text.trim()) {
        t.messages.push({ from: "a", at: now, text: text.trim(), by: actor.name });
      }
      t.status = status ?? (t.status === "open" ? "pending" : t.status);
      if (!t.assignee) t.assignee = actor.name;
      await t.save();
      await this.addAudit(actor.name, actor.role, "support", "Updated ticket", t._id, t.subject);
      const list = await this.listTickets();
      return list.find((x) => x.id === ticketId) ?? null;
    }

    const sb = await getSandbox();
    const t = sb.tickets.find((x) => x.id === ticketId);
    if (!t) return null;
    if (text.trim()) {
      t.messages.push({ from: "a", at: now.toISOString(), text: text.trim(), by: actor.name });
    }
    t.status = status ?? (t.status === "open" ? "pending" : t.status);
    if (!t.assignee) t.assignee = actor.name;
    await this.addAudit(actor.name, actor.role, "support", "Updated ticket", t.id, t.subject);
    const list = await this.listTickets();
    return list.find((x) => x.id === ticketId) ?? null;
  },

  async addAudit(
    actorName: string,
    actorRole: string,
    type: AuditLogDTO["type"],
    action: string,
    target: string,
    detail: string
  ): Promise<void> {
    if ((await this.mode()) === "mongodb") {
      await Models.AuditLog().create({
        _id: `L-${Date.now()}-${crypto.randomInt(10, 99)}`,
        actorName,
        actorRole,
        type,
        action,
        target,
        detail,
      });
      return;
    }

    const sb = await getSandbox();
    sb.auditLogs.unshift({
      id: nextSeq(sb, "l", "L-"),
      createdAt: new Date().toISOString(),
      actorName,
      actorRole,
      type,
      action,
      target,
      detail,
    });
  },

  async listAuditLogs(): Promise<AuditLogDTO[]> {
    if ((await this.mode()) === "mongodb") {
      const docs = await Models.AuditLog().find().sort({ createdAt: -1 }).limit(200).lean();
      return docs.map((l) => ({
        id: l._id,
        createdAt: l.createdAt.toISOString(),
        actorName: l.actorName,
        actorRole: l.actorRole,
        type: l.type,
        action: l.action,
        target: l.target,
        detail: l.detail,
      }));
    }
    const sb = await getSandbox();
    return sb.auditLogs;
  },

  async getSettings(): Promise<PlatformSettingsDTO> {
    const defaultTiers = PARROT_CONCEPTS.map((p) => ({ ...p }));
    const defaultLevels = NETWORK_LEVELS.map((l) => ({ ...l }));
    if ((await this.mode()) === "mongodb") {
      const doc = await Models.PlatformSetting().findById("default").lean();
      if (doc) {
        const { _id: _ignored, parrotTiers, networkLevels, ...rest } = doc;
        return {
          ...rest,
          parrotTiers: parrotTiers?.length ? parrotTiers.map((p) => ({ ...p, enabled: p.enabled !== false })) : defaultTiers,
          networkLevels: networkLevels?.length
            ? networkLevels.map((l) => ({ ...l, enabled: l.enabled !== false }))
            : defaultLevels,
        };
      }
    }
    const sb = await getSandbox();
    return {
      ...sb.settings,
      parrotTiers: sb.settings.parrotTiers?.length ? sb.settings.parrotTiers.map((p) => ({ ...p })) : defaultTiers,
      networkLevels: sb.settings.networkLevels?.length
        ? sb.settings.networkLevels.map((l) => ({ ...l }))
        : defaultLevels,
    };
  },

  async updateSettings(
    patch: Partial<PlatformSettingsDTO>,
    actor: { name: string; role: string }
  ): Promise<PlatformSettingsDTO> {
    if ((await this.mode()) === "mongodb") {
      await Models.PlatformSetting()
        .findByIdAndUpdate("default", { $set: patch }, { new: true, upsert: true })
        .lean();
      await this.addAudit(actor.name, actor.role, "settings", "Updated platform settings", "default", Object.keys(patch).join(", "));
      return this.getSettings();
    }
    const sb = await getSandbox();
    Object.assign(sb.settings, patch);
    await this.addAudit(actor.name, actor.role, "settings", "Updated platform settings", "default", Object.keys(patch).join(", "));
    return this.getSettings();
  },

  async updateCatalogConfig(
    patch: { parrotTiers?: ParrotConcept[]; networkLevels?: NetworkLevelConcept[] },
    actor: { name: string; role: string }
  ): Promise<PlatformSettingsDTO> {
    const details: string[] = [];
    if (patch.parrotTiers) details.push(`${patch.parrotTiers.length} Parrot tier(s)`);
    if (patch.networkLevels) {
      const activeSum = patch.networkLevels
        .filter((l) => l.enabled !== false)
        .reduce((acc, l) => acc + l.sampleRatePct, 0);
      details.push(`${patch.networkLevels.length} Network level(s) (${activeSum}% total)`);
    }

    if ((await this.mode()) === "mongodb") {
      await Models.PlatformSetting()
        .findByIdAndUpdate("default", { $set: patch }, { new: true, upsert: true })
        .lean();
      await this.addAudit(actor.name, actor.role, "settings", "Updated catalog configuration", "catalog", details.join(" · "));
      return this.getSettings();
    }

    const sb = await getSandbox();
    if (patch.parrotTiers) sb.settings.parrotTiers = patch.parrotTiers.map((p) => ({ ...p }));
    if (patch.networkLevels) sb.settings.networkLevels = patch.networkLevels.map((l) => ({ ...l }));
    await this.addAudit(actor.name, actor.role, "settings", "Updated catalog configuration", "catalog", details.join(" · "));
    return this.getSettings();
  },

  async resetCatalogConfig(actor: { name: string; role: string }): Promise<PlatformSettingsDTO> {
    return this.updateCatalogConfig(
      {
        parrotTiers: PARROT_CONCEPTS.map((p) => ({ ...p })),
        networkLevels: NETWORK_LEVELS.map((l) => ({ ...l })),
      },
      actor
    );
  },

  async createUserByAdmin(
    input: { name: string; username: string; email: string; phone: string; status: UserDTO["status"]; note: string; tempPassword: string },
    actor: { name: string; role: string }
  ): Promise<{ ok: true; user: UserDTO } | { ok: false; error: string }> {
    const username = input.username.trim().toLowerCase();
    const email = input.email.trim().toLowerCase();
    const passwordHash = await hashPassword(input.tempPassword);
    const referralCode = `OBX${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

    if ((await this.mode()) === "mongodb") {
      const exists = await Models.User().findOne({ $or: [{ email }, { username }] }).lean();
      if (exists) return { ok: false, error: "Username or email already exists." };
      const u = await Models.User().create({
        _id: `U-${Date.now().toString().slice(-5)}${crypto.randomInt(10, 99)}`,
        name: input.name.trim(),
        username,
        email,
        phone: input.phone.trim(),
        passwordHash,
        role: "member",
        status: input.status,
        referralCode,
        mustChangePassword: true,
        note: input.note.trim(),
      });
      await this.addAudit(actor.name, actor.role, "user", "Created user", u._id, u.name);
      return {
        ok: true,
        user: {
          id: u._id,
          name: u.name,
          username: u.username,
          email: u.email,
          phone: u.phone,
          role: u.role,
          status: u.status,
          referralCode: u.referralCode,
          mustChangePassword: true,
          totpEnabled: false,
          note: u.note,
          joinedAt: u.joinedAt.toISOString(),
          lastSeenAt: u.lastSeenAt.toISOString(),
        },
      };
    }

    const sb = await getSandbox();
    if (sb.users.some((x) => x.email.toLowerCase() === email || x.username.toLowerCase() === username)) {
      return { ok: false, error: "Username or email already exists." };
    }
    const created: InternalUser = {
      id: nextSeq(sb, "u", "U-"),
      name: input.name.trim(),
      username,
      email,
      phone: input.phone.trim(),
      passwordHash,
      role: "member",
      status: input.status,
      referralCode,
      mustChangePassword: true,
      totpEnabled: false,
      note: input.note.trim(),
      joinedAt: new Date().toISOString(),
      lastSeenAt: new Date().toISOString(),
    };
    sb.users.unshift(created);
    await this.addAudit(actor.name, actor.role, "user", "Created user", created.id, created.name);
    return { ok: true, user: stripUser(created) };
  },

  async deleteUser(id: string, actor: { name: string; role: string }): Promise<boolean> {
    if (id === "A-1") return false;
    if ((await this.mode()) === "mongodb") {
      const u = await Models.User().findByIdAndDelete(id).lean();
      if (!u) return false;
      await Promise.all([
        Models.Wallet().deleteOne({ _id: id }),
        Models.Giveaway().updateMany({}, { $pull: { entries: { userId: id }, winnerIds: id } }),
      ]);
      await this.addAudit(actor.name, actor.role, "user", "Deleted account", id, u.name);
      return true;
    }
    const sb = await getSandbox();
    const u = sb.users.find((x) => x.id === id);
    if (!u) return false;
    sb.users = sb.users.filter((x) => x.id !== id);
    sb.wallets.delete(id);
    sb.giveaways.forEach((g) => {
      g.entryUserIds = g.entryUserIds.filter((uid) => uid !== id);
      if (g.entryRecords) g.entryRecords = g.entryRecords.filter((e) => e.userId !== id);
      g.winnerIds = g.winnerIds.filter((uid) => uid !== id);
    });
    await this.addAudit(actor.name, actor.role, "user", "Deleted account", id, u.name);
    return true;
  },

  async bulkUpdateUsers(
    ids: string[],
    action: "active" | "suspended" | "delete",
    actor: { name: string; role: string }
  ): Promise<number> {
    const safeIds = ids.filter((id) => id && id !== "A-1");
    if (!safeIds.length) return 0;
    if (action === "delete") {
      let count = 0;
      for (const id of safeIds) {
        if (await this.deleteUser(id, actor)) count++;
      }
      return count;
    }
    if ((await this.mode()) === "mongodb") {
      const res = await Models.User().updateMany({ _id: { $in: safeIds } }, { $set: { status: action } });
      await this.addAudit(actor.name, actor.role, "user", `Bulk marked ${action}`, "", `${res.modifiedCount} account(s)`);
      return res.modifiedCount;
    }
    const sb = await getSandbox();
    let count = 0;
    sb.users.forEach((u) => {
      if (safeIds.includes(u.id)) {
        u.status = action;
        count++;
      }
    });
    await this.addAudit(actor.name, actor.role, "user", `Bulk marked ${action}`, "", `${count} account(s)`);
    return count;
  },

  async updateProfile(userId: string, patch: { name: string; phone: string }): Promise<UserDTO | null> {
    if ((await this.mode()) === "mongodb") {
      const u = await Models.User()
        .findByIdAndUpdate(userId, { $set: { name: patch.name.trim(), phone: patch.phone.trim() } }, { new: true })
        .lean();
      if (!u) return null;
      return {
        id: u._id,
        name: u.name,
        username: u.username,
        email: u.email,
        phone: u.phone,
        role: u.role,
        status: u.status,
        referralCode: u.referralCode,
        totpEnabled: Boolean(u.totpEnabled),
        note: u.note,
        joinedAt: u.joinedAt.toISOString(),
        lastSeenAt: u.lastSeenAt.toISOString(),
      };
    }
    const sb = await getSandbox();
    const u = sb.users.find((x) => x.id === userId);
    if (!u) return null;
    u.name = patch.name.trim();
    u.phone = patch.phone.trim();
    return stripUser(u);
  },

  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<{ ok: boolean; error?: string }> {
    const newHash = await hashPassword(newPassword);
    if ((await this.mode()) === "mongodb") {
      const u = await Models.User().findById(userId);
      if (!u) return { ok: false, error: "Account not found." };
      if (!(await verifyPassword(currentPassword, u.passwordHash))) {
        return { ok: false, error: "Current password is incorrect." };
      }
      u.passwordHash = newHash;
      u.mustChangePassword = false;
      await u.save();
      await this.addAudit(u.name, u.role, "auth", "Changed password", u._id, u.email);
      return { ok: true };
    }
    const sb = await getSandbox();
    const u = sb.users.find((x) => x.id === userId);
    if (!u) return { ok: false, error: "Account not found." };
    if (!(await verifyPassword(currentPassword, u.passwordHash))) {
      return { ok: false, error: "Current password is incorrect." };
    }
    u.passwordHash = newHash;
    u.mustChangePassword = false;
    await this.addAudit(u.name, u.role, "auth", "Changed password", u.id, u.email);
    return { ok: true };
  },

  async setupTotp(userId: string): Promise<{ secret: string; otpauthUrl: string; enabled: boolean } | null> {
    const secret = generateTotpSecret();
    if ((await this.mode()) === "mongodb") {
      const u = await Models.User().findById(userId);
      if (!u) return null;
      u.totpSecret = secret;
      await u.save();
      return { secret, otpauthUrl: buildOtpAuthUri({ secret, accountName: u.email }), enabled: Boolean(u.totpEnabled) };
    }
    const sb = await getSandbox();
    const u = sb.users.find((x) => x.id === userId);
    if (!u) return null;
    u.totpSecret = secret;
    return { secret, otpauthUrl: buildOtpAuthUri({ secret, accountName: u.email }), enabled: Boolean(u.totpEnabled) };
  },

  async enableTotp(userId: string, code: string): Promise<{ ok: boolean; error?: string }> {
    if ((await this.mode()) === "mongodb") {
      const u = await Models.User().findById(userId);
      if (!u || !u.totpSecret) return { ok: false, error: "Generate a 2FA secret first." };
      if (!verifyTotpCode(u.totpSecret, code)) return { ok: false, error: "Invalid 6-digit authenticator code." };
      u.totpEnabled = true;
      await u.save();
      await this.addAudit(u.name, u.role, "auth", "Enabled TOTP 2FA", u._id, u.email);
      return { ok: true };
    }
    const sb = await getSandbox();
    const u = sb.users.find((x) => x.id === userId);
    if (!u || !u.totpSecret) return { ok: false, error: "Generate a 2FA secret first." };
    if (!verifyTotpCode(u.totpSecret, code)) return { ok: false, error: "Invalid 6-digit authenticator code." };
    u.totpEnabled = true;
    await this.addAudit(u.name, u.role, "auth", "Enabled TOTP 2FA", u.id, u.email);
    return { ok: true };
  },

  async disableTotp(userId: string, password: string): Promise<{ ok: boolean; error?: string }> {
    if ((await this.mode()) === "mongodb") {
      const u = await Models.User().findById(userId);
      if (!u) return { ok: false, error: "Account not found." };
      if (!(await verifyPassword(password, u.passwordHash))) return { ok: false, error: "Incorrect password." };
      u.totpEnabled = false;
      u.totpSecret = "";
      await u.save();
      await this.addAudit(u.name, u.role, "auth", "Disabled TOTP 2FA", u._id, u.email);
      return { ok: true };
    }
    const sb = await getSandbox();
    const u = sb.users.find((x) => x.id === userId);
    if (!u) return { ok: false, error: "Account not found." };
    if (!(await verifyPassword(password, u.passwordHash))) return { ok: false, error: "Incorrect password." };
    u.totpEnabled = false;
    u.totpSecret = "";
    await this.addAudit(u.name, u.role, "auth", "Disabled TOTP 2FA", u.id, u.email);
    return { ok: true };
  },

  async getWallet(userId: string): Promise<WalletDTO> {
    if ((await this.mode()) === "mongodb") {
      const doc = await Models.Wallet().findByIdAndUpdate(
        userId,
        {
          $setOnInsert: {
            _id: userId,
            balancePaisa: 0,
            heldPaisa: 0,
            totalDepositedPaisa: 0,
            totalWithdrawnPaisa: 0,
            updatedAt: new Date(),
          },
        },
        { upsert: true, new: true }
      ).lean();
      return toWalletDTO(doc!);
    }
    const sb = await getSandbox();
    let w = sb.wallets.get(userId);
    if (!w) {
      w = {
        userId,
        balancePaisa: 0,
        heldPaisa: 0,
        totalDepositedPaisa: 0,
        totalWithdrawnPaisa: 0,
        totalWonPaisa: 0,
        totalPromoCreditedPaisa: 0,
        updatedAt: new Date().toISOString(),
      };
      sb.wallets.set(userId, w);
    }
    return { ...w };
  },

  async listAllWallets(): Promise<Record<string, WalletDTO>> {
    if ((await this.mode()) === "mongodb") {
      const docs = await Models.Wallet().find().lean();
      const map: Record<string, WalletDTO> = {};
      for (const w of docs) {
        map[w._id] = toWalletDTO(w);
      }
      return map;
    }
    const sb = await getSandbox();
    const map: Record<string, WalletDTO> = {};
    for (const [k, v] of sb.wallets.entries()) map[k] = { ...v };
    return map;
  },

  async listDeposits(userId?: string): Promise<DepositDTO[]> {
    const users = await this.listUsers();
    const userMap = new Map(users.map((u) => [u.id, u]));
    if ((await this.mode()) === "mongodb") {
      const q = userId ? { userId } : {};
      const docs = await Models.DepositRequest().find(q).sort({ createdAt: -1 }).limit(300).lean();
      return docs.map((d) => {
        const u = userMap.get(d.userId);
        return {
          id: d._id,
          userId: d.userId,
          userName: u?.name ?? "Member",
          userHandle: u ? `@${u.username}` : d.userId,
          bankName: d.bankName,
          accountName: d.accountName,
          accountNumber: d.accountNumber,
          txRef: d.txRef,
          amountPaisa: d.amountPaisa,
          feePaisa: d.feePaisa,
          netPaisa: d.netPaisa,
          promoCode: d.promoCode || "",
          promoId: d.promoId || "",
          promoBonusPaisa: d.promoBonusPaisa ?? 0,
          receiptPublicId: d.receiptPublicId,
          receiptFormat: d.receiptFormat,
          status: d.status,
          note: d.note,
          reviewedBy: d.reviewedBy,
          reviewedAt: d.reviewedAt ? d.reviewedAt.toISOString() : null,
          createdAt: d.createdAt.toISOString(),
        };
      });
    }
    const sb = await getSandbox();
    const items = userId ? sb.deposits.filter((d) => d.userId === userId) : sb.deposits;
    return items.map((d) => {
      const u = userMap.get(d.userId);
      return {
        ...d,
        userName: u?.name ?? "Member",
        userHandle: u ? `@${u.username}` : d.userId,
      };
    });
  },

  async getDepositById(id: string): Promise<DepositDTO | null> {
    const list = await this.listDeposits();
    return list.find((d) => d.id === id) ?? null;
  },

  async createDepositRequest(input: {
    userId: string;
    bankName: string;
    accountName: string;
    accountNumber: string;
    txRef: string;
    amountPkr: number;
    promoCode?: string;
    receiptPublicId: string;
    receiptFormat: string;
  }): Promise<{ ok: true; deposit: DepositDTO } | { ok: false; error: string }> {
    const settings = await this.getSettings();
    const amtPkr = Math.round(input.amountPkr * 100) / 100;
    if (amtPkr < settings.minDepositPkr || amtPkr > settings.maxDepositPkr) {
      return {
        ok: false,
        error: `Deposit must be between PKR ${settings.minDepositPkr} and PKR ${settings.maxDepositPkr}.`,
      };
    }

    const amountPaisa = Math.round(amtPkr * 100);
    const feePaisa = Math.round((amountPaisa * settings.depositFeePct) / 100);
    const netPaisa = Math.max(0, amountPaisa - feePaisa);
    const cleanTxRef = input.txRef.trim().toUpperCase();

    let attachedPromoId = "";
    let attachedPromoCode = "";
    let estimatedBonusPaisa = 0;
    const rawPromo = input.promoCode?.trim().toUpperCase();
    if (rawPromo) {
      const check = await this.checkPromoCode(rawPromo, input.userId, amtPkr);
      if (!check.ok || !check.promo) {
        return { ok: false, error: check.message };
      }
      if (check.promo.type !== "percent") {
        return {
          ok: false,
          error: `${check.promo.code} is an instant wallet voucher — redeem it directly in Promo Centre.`,
        };
      }
      attachedPromoId = check.promo.id;
      attachedPromoCode = check.promo.code;
      estimatedBonusPaisa = computePromoBonusPaisa(check.promo, amountPaisa);
    }

    if ((await this.mode()) === "mongodb") {
      const dup = await Models.DepositRequest().exists({ txRef: cleanTxRef });
      if (dup) return { ok: false, error: "A deposit request with that transaction ID already exists." };
      const id = `D-${Date.now()}-${crypto.randomInt(10, 99)}`;
      const doc = await Models.DepositRequest().create({
        _id: id,
        userId: input.userId,
        bankName: input.bankName.trim(),
        accountName: input.accountName.trim(),
        accountNumber: input.accountNumber.trim(),
        txRef: cleanTxRef,
        amountPaisa,
        feePaisa,
        netPaisa,
        promoCode: attachedPromoCode,
        promoId: attachedPromoId,
        promoBonusPaisa: estimatedBonusPaisa,
        receiptPublicId: input.receiptPublicId.trim(),
        receiptFormat: input.receiptFormat.trim().toLowerCase() || "png",
        status: "pending",
        note: "",
        reviewedBy: "",
        reviewedAt: null,
      });
      await this.addAudit(
        input.accountName.trim(),
        "member",
        "tx",
        "Submitted deposit request",
        doc._id,
        attachedPromoCode ? `${cleanTxRef} · Promo ${attachedPromoCode}` : cleanTxRef
      );
      const created = await this.getDepositById(doc._id);
      return { ok: true, deposit: created! };
    }

    const sb = await getSandbox();
    if (sb.deposits.some((d) => d.txRef === cleanTxRef)) {
      return { ok: false, error: "A deposit request with that transaction ID already exists." };
    }
    const id = nextSeq(sb, "d", "D-");
    sb.deposits.unshift({
      id,
      userId: input.userId,
      bankName: input.bankName.trim(),
      accountName: input.accountName.trim(),
      accountNumber: input.accountNumber.trim(),
      txRef: cleanTxRef,
      amountPaisa,
      feePaisa,
      netPaisa,
      promoCode: attachedPromoCode,
      promoId: attachedPromoId,
      promoBonusPaisa: estimatedBonusPaisa,
      receiptPublicId: input.receiptPublicId.trim(),
      receiptFormat: input.receiptFormat.trim().toLowerCase() || "png",
      status: "pending",
      note: "",
      reviewedBy: "",
      reviewedAt: null,
      createdAt: new Date().toISOString(),
    });
    await this.addAudit(
      input.accountName.trim(),
      "member",
      "tx",
      "Submitted deposit request",
      id,
      attachedPromoCode ? `${cleanTxRef} · Promo ${attachedPromoCode}` : cleanTxRef
    );
    return { ok: true, deposit: (await this.getDepositById(id))! };
  },

  async reviewDeposit(
    id: string,
    decision: "approve" | "reject",
    note: string,
    actor: { name: string; role: string }
  ): Promise<{ ok: true; deposit: DepositDTO } | { ok: false; error: string }> {
    const cleanNote = note.trim();
    if (decision === "reject" && cleanNote.length < 3) {
      return { ok: false, error: "Provide a rejection reason (min 3 characters)." };
    }

    if ((await this.mode()) === "mongodb") {
      const session = await mongoose.startSession();
      try {
        let depositId = "";
        let error = "Deposit review failed.";
        await session.withTransaction(async () => {
          const dep = await Models.DepositRequest().findOneAndUpdate(
            { _id: id, status: "pending" },
            {
              $set: {
                status: decision === "approve" ? "approved" : "rejected",
                note: cleanNote,
                reviewedBy: actor.name,
                reviewedAt: new Date(),
                ...(decision === "reject" ? { promoBonusPaisa: 0 } : {}),
              },
            },
            { new: true, session }
          );
          if (!dep) {
            error = "Deposit not found or already reviewed.";
            return;
          }

          let appliedBonusPaisa = 0;
          if (decision === "approve") {
            let wallet = await Models.Wallet().findByIdAndUpdate(
              dep.userId,
              {
                $inc: { balancePaisa: dep.netPaisa, totalDepositedPaisa: dep.netPaisa },
                $set: { updatedAt: new Date() },
                $setOnInsert: { heldPaisa: 0, totalWithdrawnPaisa: 0, totalWonPaisa: 0, totalPromoCreditedPaisa: 0 },
              },
              { upsert: true, new: true, session }
            );
            await Models.LedgerEntry().create(
              [
                {
                  _id: `LED-${Date.now()}-${crypto.randomInt(100, 999)}`,
                  userId: dep.userId,
                  kind: "deposit",
                  amountPaisa: dep.netPaisa,
                  balanceAfterPaisa: wallet!.balancePaisa,
                  referenceId: dep._id,
                  idempotencyKey: `dep:${dep._id}`,
                  description: `Approved deposit ${dep.txRef} (${dep.bankName})`,
                },
              ],
              { session }
            );

            // Apply attached deposit promo bonus atomically inside the same transaction
            if (dep.promoCode) {
              const nowDate = new Date();
              const promoDoc = await Models.PromoCode().findOneAndUpdate(
                { code: dep.promoCode, paused: false, startAt: { $lte: nowDate }, endAt: { $gte: nowDate } },
                { $set: { code: dep.promoCode } },
                { new: true, session }
              );
              if (promoDoc && dep.amountPaisa >= (promoDoc.minDepositPkr ?? 0) * 100) {
                const [totalRed, userRed] = await Promise.all([
                  Models.PromoRedemption().countDocuments({ promoId: promoDoc._id }).session(session),
                  Models.PromoRedemption().countDocuments({ promoId: promoDoc._id, userId: dep.userId }).session(session),
                ]);
                const totalUsed = (promoDoc.baseUsed ?? 0) + Math.max(promoDoc.usedCount ?? 0, totalRed);
                if (totalUsed < promoDoc.limit && userRed < promoDoc.perUser) {
                  appliedBonusPaisa = computePromoBonusPaisa(promoDoc, dep.amountPaisa);
                  if (appliedBonusPaisa > 0) {
                    await Models.PromoCode().updateOne(
                      { _id: promoDoc._id },
                      { $inc: { usedCount: 1 } },
                      { session }
                    );
                    const bonusWallet = await Models.Wallet().findByIdAndUpdate(
                      dep.userId,
                      {
                        $inc: { balancePaisa: appliedBonusPaisa, totalPromoCreditedPaisa: appliedBonusPaisa },
                        $set: { updatedAt: new Date() },
                      },
                      { new: true, session }
                    );
                    const ledBonusId = `LED-${Date.now()}-${crypto.randomInt(100, 999)}`;
                    const redId = `PR-${Date.now()}-${crypto.randomInt(10, 99)}`;
                    await Models.PromoRedemption().create(
                      [
                        {
                          _id: redId,
                          promoId: promoDoc._id,
                          userId: dep.userId,
                          amount: Math.round(appliedBonusPaisa / 100),
                          amountPaisa: appliedBonusPaisa,
                          depositRequestId: dep._id,
                          ledgerEntryId: ledBonusId,
                        },
                      ],
                      { session }
                    );
                    await Models.LedgerEntry().create(
                      [
                        {
                          _id: ledBonusId,
                          userId: dep.userId,
                          kind: "promo",
                          amountPaisa: appliedBonusPaisa,
                          balanceAfterPaisa: bonusWallet!.balancePaisa,
                          referenceId: promoDoc._id,
                          idempotencyKey: `dep-promo:${dep._id}`,
                          description: `Deposit promo ${promoDoc.code} (+PKR ${(appliedBonusPaisa / 100).toFixed(0)})`,
                        },
                      ],
                      { session }
                    );
                  }
                }
              }

              await Models.DepositRequest().updateOne(
                { _id: dep._id },
                {
                  $set: {
                    promoBonusPaisa: appliedBonusPaisa,
                    ...(appliedBonusPaisa === 0
                      ? {
                          note: `${cleanNote ? `${cleanNote} · ` : ""}Promo ${dep.promoCode} skipped (expired/limit reached)`,
                        }
                      : {}),
                  },
                },
                { session }
              );
            }
          }

          await Models.AuditLog().create(
            [
              {
                _id: `L-${Date.now()}-${crypto.randomInt(10, 99)}`,
                actorName: actor.name,
                actorRole: actor.role,
                type: "tx",
                action: decision === "approve" ? "Approved deposit" : "Rejected deposit",
                target: dep._id,
                detail: `${dep.txRef} · PKR ${(dep.netPaisa / 100).toFixed(0)}${appliedBonusPaisa > 0 ? ` + Promo PKR ${(appliedBonusPaisa / 100).toFixed(0)}` : ""}`,
              },
            ],
            { session }
          );

          depositId = dep._id;
        });

        if (!depositId) return { ok: false, error };
        return { ok: true, deposit: (await this.getDepositById(depositId))! };
      } finally {
        await session.endSession();
      }
    }

    const sb = await getSandbox();
    const dep = sb.deposits.find((d) => d.id === id);
    if (!dep || dep.status !== "pending") return { ok: false, error: "Deposit not found or already reviewed." };
    dep.status = decision === "approve" ? "approved" : "rejected";
    dep.note = cleanNote;
    dep.reviewedBy = actor.name;
    dep.reviewedAt = new Date().toISOString();
    if (decision === "reject") {
      dep.promoBonusPaisa = 0;
    } else {
      const w = await this.getWallet(dep.userId);
      w.balancePaisa += dep.netPaisa;
      w.totalDepositedPaisa += dep.netPaisa;
      w.updatedAt = new Date().toISOString();
      sb.wallets.set(dep.userId, w);
      sb.ledger.unshift({
        id: nextSeq(sb, "led", "LED-"),
        userId: dep.userId,
        kind: "deposit",
        amountPaisa: dep.netPaisa,
        balanceAfterPaisa: w.balancePaisa,
        referenceId: dep.id,
        idempotencyKey: `dep:${dep.id}`,
        description: `Approved deposit ${dep.txRef} (${dep.bankName})`,
        createdAt: new Date().toISOString(),
      });

      let appliedBonusPaisa = 0;
      if (dep.promoCode) {
        const promo = sb.promos.find((p) => p.code === dep.promoCode);
        const now = Date.now();
        const totalRed = promo ? sb.redemptions.filter((r) => r.promoId === promo.id).length : 0;
        const userRed = promo ? sb.redemptions.filter((r) => r.promoId === promo.id && r.userId === dep.userId).length : 0;
        if (
          promo &&
          !promo.paused &&
          now >= new Date(promo.startAt).getTime() &&
          now <= new Date(promo.endAt).getTime() &&
          dep.amountPaisa >= (promo.minDepositPkr ?? 0) * 100 &&
          promo.baseUsed + totalRed < promo.limit &&
          userRed < promo.perUser
        ) {
          appliedBonusPaisa = computePromoBonusPaisa(promo, dep.amountPaisa);
          if (appliedBonusPaisa > 0) {
            w.balancePaisa += appliedBonusPaisa;
            w.totalPromoCreditedPaisa = (w.totalPromoCreditedPaisa ?? 0) + appliedBonusPaisa;
            w.updatedAt = new Date().toISOString();
            sb.wallets.set(dep.userId, w);
            const ledId = nextSeq(sb, "led", "LED-");
            sb.redemptions.push({
              id: nextSeq(sb, "r", "PR-"),
              promoId: promo.id,
              userId: dep.userId,
              amount: Math.round(appliedBonusPaisa / 100),
              amountPaisa: appliedBonusPaisa,
              depositRequestId: dep.id,
              ledgerEntryId: ledId,
              createdAt: new Date().toISOString(),
            });
            sb.ledger.unshift({
              id: ledId,
              userId: dep.userId,
              kind: "promo",
              amountPaisa: appliedBonusPaisa,
              balanceAfterPaisa: w.balancePaisa,
              referenceId: promo.id,
              idempotencyKey: `dep-promo:${dep.id}`,
              description: `Deposit promo ${promo.code} (+PKR ${(appliedBonusPaisa / 100).toFixed(0)})`,
              createdAt: new Date().toISOString(),
            });
          }
        }
        dep.promoBonusPaisa = appliedBonusPaisa;
        if (appliedBonusPaisa === 0) {
          dep.note = `${cleanNote ? `${cleanNote} · ` : ""}Promo ${dep.promoCode} skipped`;
        }
      }
    }
    await this.addAudit(actor.name, actor.role, "tx", decision === "approve" ? "Approved deposit" : "Rejected deposit", dep.id, dep.txRef);
    return { ok: true, deposit: (await this.getDepositById(dep.id))! };
  },

  async listWithdrawals(userId?: string): Promise<WithdrawalDTO[]> {
    const users = await this.listUsers();
    const userMap = new Map(users.map((u) => [u.id, u]));
    if ((await this.mode()) === "mongodb") {
      const q = userId ? { userId } : {};
      const docs = await Models.WithdrawalRequest().find(q).sort({ createdAt: -1 }).limit(300).lean();
      return docs.map((w) => {
        const u = userMap.get(w.userId);
        return {
          id: w._id,
          userId: w.userId,
          userName: u?.name ?? "Member",
          userHandle: u ? `@${u.username}` : w.userId,
          bankName: w.bankName,
          accountName: w.accountName,
          accountNumber: w.accountNumber,
          amountPaisa: w.amountPaisa,
          feePaisa: w.feePaisa,
          status: w.status,
          payoutRef: w.payoutRef,
          note: w.note,
          reviewedBy: w.reviewedBy,
          reviewedAt: w.reviewedAt ? w.reviewedAt.toISOString() : null,
          createdAt: w.createdAt.toISOString(),
        };
      });
    }
    const sb = await getSandbox();
    const items = userId ? sb.withdrawals.filter((w) => w.userId === userId) : sb.withdrawals;
    return items.map((w) => {
      const u = userMap.get(w.userId);
      return {
        ...w,
        userName: u?.name ?? "Member",
        userHandle: u ? `@${u.username}` : w.userId,
      };
    });
  },

  async createWithdrawalRequest(input: {
    userId: string;
    bankName: string;
    accountName: string;
    accountNumber: string;
    amountPkr: number;
  }): Promise<{ ok: true; withdrawal: WithdrawalDTO } | { ok: false; error: string }> {
    const settings = await this.getSettings();
    const amtPkr = Math.round(input.amountPkr * 100) / 100;
    if (amtPkr < settings.minWithdrawPkr) {
      return { ok: false, error: `Minimum withdrawal is PKR ${settings.minWithdrawPkr}.` };
    }
    const amountPaisa = Math.round(amtPkr * 100);

    if ((await this.mode()) === "mongodb") {
      await this.getWallet(input.userId);
      const session = await mongoose.startSession();
      try {
        let createdWdId = "";
        let error = "Withdrawal failed.";
        await session.withTransaction(async () => {
          const wallet = await Models.Wallet().findOneAndUpdate(
            { _id: input.userId, balancePaisa: { $gte: amountPaisa } },
            { $inc: { balancePaisa: -amountPaisa, heldPaisa: amountPaisa }, $set: { updatedAt: new Date() } },
            { new: true, session }
          );
          if (!wallet) {
            error = "Insufficient available balance.";
            return;
          }
          const wdId = `W-${Date.now()}-${crypto.randomInt(10, 99)}`;
          await Models.WithdrawalRequest().create(
            [
              {
                _id: wdId,
                userId: input.userId,
                bankName: input.bankName.trim(),
                accountName: input.accountName.trim(),
                accountNumber: input.accountNumber.trim(),
                amountPaisa,
                feePaisa: 0,
                status: "pending",
                payoutRef: "",
                note: "",
                reviewedBy: "",
                reviewedAt: null,
              },
            ],
            { session }
          );
          await Models.LedgerEntry().create(
            [
              {
                _id: `LED-${Date.now()}-${crypto.randomInt(100, 999)}`,
                userId: input.userId,
                kind: "withdrawal_hold",
                amountPaisa: -amountPaisa,
                balanceAfterPaisa: wallet.balancePaisa,
                referenceId: wdId,
                idempotencyKey: `wd-hold:${wdId}`,
                description: `Reserved for withdrawal ${wdId} (${input.bankName.trim()})`,
              },
            ],
            { session }
          );
          await Models.AuditLog().create(
            [
              {
                _id: `L-${Date.now()}-${crypto.randomInt(10, 99)}`,
                actorName: input.accountName.trim(),
                actorRole: "member",
                type: "tx",
                action: "Requested withdrawal",
                target: wdId,
                detail: `${input.bankName.trim()} · PKR ${(amountPaisa / 100).toFixed(0)}`,
              },
            ],
            { session }
          );
          createdWdId = wdId;
        });

        if (!createdWdId) return { ok: false, error };
        const list = await this.listWithdrawals(input.userId);
        return { ok: true, withdrawal: list.find((w) => w.id === createdWdId)! };
      } finally {
        await session.endSession();
      }
    }

    const sb = await getSandbox();
    const w = await this.getWallet(input.userId);
    if (w.balancePaisa < amountPaisa) {
      return { ok: false, error: "Insufficient available balance." };
    }
    w.balancePaisa -= amountPaisa;
    w.heldPaisa += amountPaisa;
    w.updatedAt = new Date().toISOString();
    sb.wallets.set(input.userId, w);
    const wdId = nextSeq(sb, "w", "W-");
    sb.withdrawals.unshift({
      id: wdId,
      userId: input.userId,
      bankName: input.bankName.trim(),
      accountName: input.accountName.trim(),
      accountNumber: input.accountNumber.trim(),
      amountPaisa,
      feePaisa: 0,
      status: "pending",
      payoutRef: "",
      note: "",
      reviewedBy: "",
      reviewedAt: null,
      createdAt: new Date().toISOString(),
    });
    sb.ledger.unshift({
      id: nextSeq(sb, "led", "LED-"),
      userId: input.userId,
      kind: "withdrawal_hold",
      amountPaisa: -amountPaisa,
      balanceAfterPaisa: w.balancePaisa,
      referenceId: wdId,
      idempotencyKey: `wd-hold:${wdId}`,
      description: `Reserved for withdrawal ${wdId} (${input.bankName.trim()})`,
      createdAt: new Date().toISOString(),
    });
    await this.addAudit(input.accountName.trim(), "member", "tx", "Requested withdrawal", wdId, input.bankName.trim());
    const list = await this.listWithdrawals(input.userId);
    return { ok: true, withdrawal: list.find((x) => x.id === wdId)! };
  },

  async reviewWithdrawal(
    id: string,
    decision: "approve" | "reject",
    payoutRef: string,
    note: string,
    actor: { name: string; role: string }
  ): Promise<{ ok: true; withdrawal: WithdrawalDTO } | { ok: false; error: string }> {
    const cleanRef = payoutRef.trim();
    const cleanNote = note.trim();
    if (decision === "approve" && cleanRef.length < 3) {
      return { ok: false, error: "Bank payout reference is required to approve a withdrawal." };
    }
    if (decision === "reject" && cleanNote.length < 3) {
      return { ok: false, error: "Rejection reason is required." };
    }

    if ((await this.mode()) === "mongodb") {
      const session = await mongoose.startSession();
      try {
        let reviewedWdId = "";
        let error = "Withdrawal review failed.";
        await session.withTransaction(async () => {
          const wd = await Models.WithdrawalRequest().findOneAndUpdate(
            { _id: id, status: "pending" },
            {
              $set: {
                status: decision === "approve" ? "approved" : "rejected",
                payoutRef: decision === "approve" ? cleanRef : "",
                note: cleanNote,
                reviewedBy: actor.name,
                reviewedAt: new Date(),
              },
            },
            { new: true, session }
          );
          if (!wd) {
            error = "Withdrawal not found or already reviewed.";
            return;
          }

          if (decision === "approve") {
            const wallet = await Models.Wallet().findOneAndUpdate(
              { _id: wd.userId, heldPaisa: { $gte: wd.amountPaisa } },
              {
                $inc: { heldPaisa: -wd.amountPaisa, totalWithdrawnPaisa: wd.amountPaisa },
                $set: { updatedAt: new Date() },
              },
              { new: true, session }
            );
            if (!wallet) throw new Error("Held balance invariant mismatch.");
            await Models.LedgerEntry().create(
              [
                {
                  _id: `LED-${Date.now()}-${crypto.randomInt(100, 999)}`,
                  userId: wd.userId,
                  kind: "withdrawal",
                  amountPaisa: -wd.amountPaisa,
                  balanceAfterPaisa: wallet.balancePaisa,
                  referenceId: wd._id,
                  idempotencyKey: `wd-settle:${wd._id}`,
                  description: `Settled withdrawal ${wd._id} (Ref: ${cleanRef})`,
                },
              ],
              { session }
            );
          } else {
            const wallet = await Models.Wallet().findOneAndUpdate(
              { _id: wd.userId, heldPaisa: { $gte: wd.amountPaisa } },
              {
                $inc: { heldPaisa: -wd.amountPaisa, balancePaisa: wd.amountPaisa },
                $set: { updatedAt: new Date() },
              },
              { new: true, session }
            );
            if (!wallet) throw new Error("Held balance invariant mismatch.");
            await Models.LedgerEntry().create(
              [
                {
                  _id: `LED-${Date.now()}-${crypto.randomInt(100, 999)}`,
                  userId: wd.userId,
                  kind: "withdrawal_release",
                  amountPaisa: wd.amountPaisa,
                  balanceAfterPaisa: wallet.balancePaisa,
                  referenceId: wd._id,
                  idempotencyKey: `wd-release:${wd._id}`,
                  description: `Refunded rejected withdrawal ${wd._id}: ${cleanNote}`,
                },
              ],
              { session }
            );
          }

          await Models.AuditLog().create(
            [
              {
                _id: `L-${Date.now()}-${crypto.randomInt(10, 99)}`,
                actorName: actor.name,
                actorRole: actor.role,
                type: "tx",
                action: decision === "approve" ? "Approved withdrawal" : "Rejected withdrawal",
                target: wd._id,
                detail: decision === "approve" ? `Ref ${cleanRef}` : cleanNote,
              },
            ],
            { session }
          );

          reviewedWdId = wd._id;
        });

        if (!reviewedWdId) return { ok: false, error };
        const list = await this.listWithdrawals();
        return { ok: true, withdrawal: list.find((w) => w.id === reviewedWdId)! };
      } finally {
        await session.endSession();
      }
    }

    const sb = await getSandbox();
    const wd = sb.withdrawals.find((x) => x.id === id);
    if (!wd || wd.status !== "pending") return { ok: false, error: "Withdrawal not found or already reviewed." };
    const w = await this.getWallet(wd.userId);
    if (w.heldPaisa < wd.amountPaisa) return { ok: false, error: "Held balance invariant mismatch." };
    wd.status = decision === "approve" ? "approved" : "rejected";
    wd.payoutRef = decision === "approve" ? cleanRef : "";
    wd.note = cleanNote;
    wd.reviewedBy = actor.name;
    wd.reviewedAt = new Date().toISOString();
    w.heldPaisa -= wd.amountPaisa;
    if (decision === "approve") {
      w.totalWithdrawnPaisa += wd.amountPaisa;
      sb.ledger.unshift({
        id: nextSeq(sb, "led", "LED-"),
        userId: wd.userId,
        kind: "withdrawal",
        amountPaisa: -wd.amountPaisa,
        balanceAfterPaisa: w.balancePaisa,
        referenceId: wd.id,
        idempotencyKey: `wd-settle:${wd.id}`,
        description: `Settled withdrawal ${wd.id} (Ref: ${cleanRef})`,
        createdAt: new Date().toISOString(),
      });
    } else {
      w.balancePaisa += wd.amountPaisa;
      sb.ledger.unshift({
        id: nextSeq(sb, "led", "LED-"),
        userId: wd.userId,
        kind: "withdrawal_release",
        amountPaisa: wd.amountPaisa,
        balanceAfterPaisa: w.balancePaisa,
        referenceId: wd.id,
        idempotencyKey: `wd-release:${wd.id}`,
        description: `Refunded rejected withdrawal ${wd.id}: ${cleanNote}`,
        createdAt: new Date().toISOString(),
      });
    }
    w.updatedAt = new Date().toISOString();
    sb.wallets.set(wd.userId, w);
    await this.addAudit(actor.name, actor.role, "tx", decision === "approve" ? "Approved withdrawal" : "Rejected withdrawal", wd.id, cleanRef || cleanNote);
    const list = await this.listWithdrawals();
    return { ok: true, withdrawal: list.find((x) => x.id === wd.id)! };
  },

  async listLedger(userId?: string): Promise<LedgerEntryDTO[]> {
    if ((await this.mode()) === "mongodb") {
      const q = userId ? { userId } : {};
      const docs = await Models.LedgerEntry().find(q).sort({ createdAt: -1 }).limit(300).lean();
      return docs.map((e) => ({
        id: e._id,
        userId: e.userId,
        kind: e.kind,
        amountPaisa: e.amountPaisa,
        balanceAfterPaisa: e.balanceAfterPaisa,
        referenceId: e.referenceId,
        description: e.description,
        createdAt: e.createdAt.toISOString(),
      }));
    }
    const sb = await getSandbox();
    const list = userId ? sb.ledger.filter((e) => e.userId === userId) : sb.ledger;
    return list.map(({ idempotencyKey: _ignored, ...rest }) => rest);
  },

  async adjustUserWallet(
    userId: string,
    amountPkrSigned: number,
    reason: string,
    actor: { name: string; role: string }
  ): Promise<{ ok: true; wallet: WalletDTO } | { ok: false; error: string }> {
    const cleanReason = reason.trim();
    if (cleanReason.length < 4) return { ok: false, error: "Provide a clear audit reason (4+ chars)." };
    const amountPaisa = Math.round(amountPkrSigned * 100);
    if (!amountPaisa || Math.abs(amountPaisa) > 100_000 * 100) {
      return { ok: false, error: "Adjustment must be non-zero and within PKR 100,000 per operation." };
    }

    if ((await this.mode()) === "mongodb") {
      const targetUser = await Models.User().findById(userId).lean();
      if (!targetUser) return { ok: false, error: "Member not found." };
      await this.getWallet(userId);
      const session = await mongoose.startSession();
      try {
        let out: { ok: true; wallet: WalletDTO } | { ok: false; error: string } = {
          ok: false,
          error: "Adjustment failed.",
        };
        await session.withTransaction(async () => {
          const query =
            amountPaisa < 0
              ? { _id: userId, balancePaisa: { $gte: Math.abs(amountPaisa) } }
              : { _id: userId };
          const w = await Models.Wallet().findOneAndUpdate(
            query,
            { $inc: { balancePaisa: amountPaisa }, $set: { updatedAt: new Date() } },
            { new: true, session }
          );
          if (!w) {
            out = { ok: false, error: "Insufficient balance for debit adjustment." };
            return;
          }
          const adjId = `ADJ-${Date.now()}-${crypto.randomInt(10, 99)}`;
          await Models.LedgerEntry().create(
            [
              {
                _id: `LED-${Date.now()}-${crypto.randomInt(100, 999)}`,
                userId,
                kind: "adjustment",
                amountPaisa,
                balanceAfterPaisa: w.balancePaisa,
                referenceId: adjId,
                idempotencyKey: `adj:${adjId}`,
                description: `Admin adjustment by ${actor.name}: ${cleanReason}`,
              },
            ],
            { session }
          );
          await Models.AuditLog().create(
            [
              {
                _id: `L-${Date.now()}-${crypto.randomInt(10, 99)}`,
                actorName: actor.name,
                actorRole: actor.role,
                type: "tx",
                action: amountPaisa > 0 ? "Credited wallet" : "Debited wallet",
                target: userId,
                detail: `PKR ${(amountPaisa / 100).toFixed(0)} · ${cleanReason}`,
              },
            ],
            { session }
          );
          out = {
            ok: true,
            wallet: toWalletDTO(w),
          };
        });
        return out;
      } finally {
        await session.endSession();
      }
    }

    const sb = await getSandbox();
    const u = sb.users.find((x) => x.id === userId);
    if (!u) return { ok: false, error: "Member not found." };
    const w = await this.getWallet(userId);
    if (amountPaisa < 0 && w.balancePaisa < Math.abs(amountPaisa)) {
      return { ok: false, error: "Insufficient balance for debit adjustment." };
    }
    w.balancePaisa += amountPaisa;
    w.updatedAt = new Date().toISOString();
    sb.wallets.set(userId, w);
    const adjId = `ADJ-${Date.now()}`;
    sb.ledger.unshift({
      id: nextSeq(sb, "led", "LED-"),
      userId,
      kind: "adjustment",
      amountPaisa,
      balanceAfterPaisa: w.balancePaisa,
      referenceId: adjId,
      idempotencyKey: `adj:${adjId}`,
      description: `Admin adjustment by ${actor.name}: ${cleanReason}`,
      createdAt: new Date().toISOString(),
    });
    await this.addAudit(actor.name, actor.role, "tx", amountPaisa > 0 ? "Credited wallet" : "Debited wallet", userId, cleanReason);
    return { ok: true, wallet: { ...w } };
  },

  async redeemPromoCode(
    codeInput: string,
    userId: string
  ): Promise<{ ok: boolean; message: string; creditedPaisa?: number; wallet?: WalletDTO }> {
    const check = await this.checkPromoCode(codeInput, userId);
    if (!check.ok || !check.promo) return { ok: false, message: check.message };
    const promo = check.promo;

    if (promo.type !== "fixed") {
      return {
        ok: false,
        message: `${promo.code} is a ${promo.value}% deposit boost code (up to PKR ${promo.cap}). Enter it in the Deposit Funds tab to earn bonus when your deposit is approved.`,
      };
    }

    const creditPaisa = promo.value * 100;
    if ((await this.mode()) === "mongodb") {
      await this.getWallet(userId);
      const session = await mongoose.startSession();
      try {
        let out: { ok: boolean; message: string; creditedPaisa?: number; wallet?: WalletDTO } = {
          ok: false,
          message: "Could not redeem promo.",
        };
        await session.withTransaction(async () => {
          const nowDate = new Date();
          // Acquire document write lock on PromoCode inside the transaction to serialize global limit checks
          const lockedPromo = await Models.PromoCode().findOneAndUpdate(
            { _id: promo.id, paused: false, startAt: { $lte: nowDate }, endAt: { $gte: nowDate } },
            { $inc: { usedCount: 1 } },
            { new: true, session }
          );
          if (!lockedPromo) {
            throw new TxReject("Promo code is no longer active.");
          }

          const [totalRedBefore, again] = await Promise.all([
            Models.PromoRedemption().countDocuments({ promoId: promo.id }).session(session),
            Models.PromoRedemption().countDocuments({ promoId: promo.id, userId }).session(session),
          ]);
          if (lockedPromo.baseUsed + totalRedBefore >= lockedPromo.limit) {
            throw new TxReject("Redemption limit reached.");
          }
          if (again >= lockedPromo.perUser) {
            throw new TxReject(
              lockedPromo.perUser === 1
                ? "You have already redeemed this promo code."
                : `You have already redeemed this code ${again}/${lockedPromo.perUser} times.`
            );
          }

          const redId = `PR-${Date.now()}-${crypto.randomInt(10, 99)}`;
          const ledId = `LED-${Date.now()}-${crypto.randomInt(100, 999)}`;
          await Models.PromoRedemption().create(
            [
              {
                _id: redId,
                promoId: promo.id,
                userId,
                amount: promo.value,
                amountPaisa: creditPaisa,
                depositRequestId: "",
                ledgerEntryId: ledId,
              },
            ],
            { session }
          );
          const w = await Models.Wallet().findByIdAndUpdate(
            userId,
            {
              $inc: { balancePaisa: creditPaisa, totalPromoCreditedPaisa: creditPaisa },
              $set: { updatedAt: new Date() },
            },
            { new: true, session }
          );
          await Models.LedgerEntry().create(
            [
              {
                _id: ledId,
                userId,
                kind: "promo",
                amountPaisa: creditPaisa,
                balanceAfterPaisa: w!.balancePaisa,
                referenceId: promo.id,
                idempotencyKey: `promo:${promo.id}:${userId}:${again + 1}`,
                description: `Redeemed promo ${promo.code}`,
              },
            ],
            { session }
          );
          out = {
            ok: true,
            message: `${promo.code} redeemed! PKR ${promo.value.toLocaleString()} added to your wallet.`,
            creditedPaisa: creditPaisa,
            wallet: toWalletDTO(w!),
          };
        });
        return out;
      } catch (err) {
        if (err instanceof TxReject) {
          return { ok: false, message: err.message };
        }
        throw err;
      } finally {
        await session.endSession();
      }
    }

    const sb = await getSandbox();
    const targetPromo = sb.promos.find((x) => x.id === promo.id);
    if (!targetPromo) return { ok: false, message: "Code not found." };
    const totalRed = sb.redemptions.filter((r) => r.promoId === promo.id).length;
    if (targetPromo.baseUsed + totalRed >= targetPromo.limit) {
      return { ok: false, message: "Redemption limit reached." };
    }
    const prior = sb.redemptions.filter((r) => r.promoId === promo.id && r.userId === userId).length;
    if (prior >= targetPromo.perUser) {
      return { ok: false, message: "You have already redeemed this promo code." };
    }
    const w = await this.getWallet(userId);
    const ledId = nextSeq(sb, "led", "LED-");
    sb.redemptions.push({
      id: nextSeq(sb, "r", "PR-"),
      promoId: promo.id,
      userId,
      amount: promo.value,
      amountPaisa: creditPaisa,
      depositRequestId: "",
      ledgerEntryId: ledId,
      createdAt: new Date().toISOString(),
    });
    w.balancePaisa += creditPaisa;
    w.totalPromoCreditedPaisa = (w.totalPromoCreditedPaisa ?? 0) + creditPaisa;
    w.updatedAt = new Date().toISOString();
    sb.wallets.set(userId, w);
    sb.ledger.unshift({
      id: ledId,
      userId,
      kind: "promo",
      amountPaisa: creditPaisa,
      balanceAfterPaisa: w.balancePaisa,
      referenceId: promo.id,
      idempotencyKey: `promo:${promo.id}:${userId}:${prior + 1}`,
      description: `Redeemed promo ${promo.code}`,
      createdAt: new Date().toISOString(),
    });
    return {
      ok: true,
      message: `${promo.code} redeemed! PKR ${promo.value.toLocaleString()} added to your wallet.`,
      creditedPaisa: creditPaisa,
      wallet: { ...w },
    };
  },

  async updatePromo(
    id: string,
    patch: Partial<{
      title: string;
      type: "fixed" | "percent";
      value: number;
      cap: number;
      minDepositPkr: number;
      audience: "all" | "new" | "depositors";
      perUser: number;
      limit: number;
      daysValid: number;
    }>,
    actor: { name: string; role: string }
  ): Promise<PromoDTO | null> {
    const { daysValid, ...rest } = patch;
    const dbPatch: Record<string, unknown> = { ...rest };
    if (daysValid !== undefined) {
      dbPatch.endAt = new Date(Date.now() + daysValid * DAY_MS);
    }
    if ((await this.mode()) === "mongodb") {
      const p = await Models.PromoCode().findByIdAndUpdate(id, { $set: dbPatch }, { new: true });
      if (!p) return null;
      await this.addAudit(actor.name, actor.role, "promo", "Edited promo code", p._id, p.code);
      return (await this.listPromos()).find((x) => x.id === id) ?? null;
    }
    const sb = await getSandbox();
    const p = sb.promos.find((x) => x.id === id);
    if (!p) return null;
    Object.assign(p, rest);
    if (daysValid !== undefined) {
      p.endAt = new Date(Date.now() + daysValid * DAY_MS).toISOString();
    }
    await this.addAudit(actor.name, actor.role, "promo", "Edited promo code", p.id, p.code);
    return (await this.listPromos()).find((x) => x.id === id) ?? null;
  },

  async deletePromo(id: string, actor: { name: string; role: string }): Promise<boolean> {
    if ((await this.mode()) === "mongodb") {
      const p = await Models.PromoCode().findByIdAndDelete(id).lean();
      if (!p) return false;
      await Models.PromoRedemption().deleteMany({ promoId: id });
      await this.addAudit(actor.name, actor.role, "promo", "Deleted promo code", id, p.code);
      return true;
    }
    const sb = await getSandbox();
    const p = sb.promos.find((x) => x.id === id);
    if (!p) return false;
    sb.promos = sb.promos.filter((x) => x.id !== id);
    sb.redemptions = sb.redemptions.filter((r) => r.promoId !== id);
    await this.addAudit(actor.name, actor.role, "promo", "Deleted promo code", id, p.code);
    return true;
  },

  async updateGiveaway(
    id: string,
    action: "open" | "close" | "delete" | "cancel_refund",
    actor: { name: string; role: string }
  ): Promise<{ ok: boolean; error?: string }> {
    if (action === "cancel_refund") {
      const res = await this.cancelGiveawayAndRefund(id, actor);
      return res.ok ? { ok: true } : { ok: false, error: res.error };
    }

    if (action === "delete") {
      if ((await this.mode()) === "mongodb") {
        const existing = await Models.Giveaway().findById(id).lean();
        if (!existing) return { ok: false, error: "Giveaway not found." };
        const hasUnrefundedPaid = (existing.entries || []).some((e) => (e.paidPaisa ?? 0) > 0 && !e.refundedAt);
        if (hasUnrefundedPaid && !existing.drawnAt) {
          return {
            ok: false,
            error: "Cancel and refund paid entries before deleting this giveaway.",
          };
        }
        await Models.Giveaway().findByIdAndDelete(id);
        await this.addAudit(actor.name, actor.role, "give", "Deleted giveaway", id, existing.title);
        return { ok: true };
      }
      const sb = await getSandbox();
      const g = sb.giveaways.find((x) => x.id === id);
      if (!g) return { ok: false, error: "Giveaway not found." };
      const hasUnrefundedPaid = (g.entryRecords ?? []).some((e) => (e.paidPaisa ?? 0) > 0 && !e.refundedAt);
      if (hasUnrefundedPaid && !g.drawnAt) {
        return {
          ok: false,
          error: "Cancel and refund paid entries before deleting this giveaway.",
        };
      }
      sb.giveaways = sb.giveaways.filter((x) => x.id !== id);
      await this.addAudit(actor.name, actor.role, "give", "Deleted giveaway", id, g.title);
      return { ok: true };
    }

    const now = new Date();
    if ((await this.mode()) === "mongodb") {
      const g = await Models.Giveaway().findById(id);
      if (!g) return { ok: false, error: "Giveaway not found." };
      if (g.drawnAt || g.cancelledAt) return { ok: false, error: "Giveaway already drawn or cancelled." };
      if (action === "open") {
        g.draft = false;
        g.status = "open";
        if (g.closesAt < now) g.closesAt = new Date(now.getTime() + 7 * DAY_MS);
      } else {
        g.status = "closed";
        g.closesAt = new Date(now.getTime() - 1000);
      }
      await g.save();
      await this.addAudit(actor.name, actor.role, "give", action === "open" ? "Opened giveaway" : "Closed entries", g._id, g.title);
      return { ok: true };
    }

    const sb = await getSandbox();
    const g = sb.giveaways.find((x) => x.id === id);
    if (!g) return { ok: false, error: "Giveaway not found." };
    if (g.drawnAt || g.cancelledAt) return { ok: false, error: "Giveaway already drawn or cancelled." };
    if (action === "open") {
      g.draft = false;
      g.status = "open";
      if (new Date(g.closesAt).getTime() < now.getTime()) g.closesAt = new Date(now.getTime() + 7 * DAY_MS).toISOString();
    } else {
      g.status = "closed";
      g.closesAt = new Date(now.getTime() - 1000).toISOString();
    }
    await this.addAudit(actor.name, actor.role, "give", action === "open" ? "Opened giveaway" : "Closed entries", g.id, g.title);
    return { ok: true };
  },

  async deleteAnnouncement(id: string, actor: { name: string; role: string }): Promise<boolean> {
    if ((await this.mode()) === "mongodb") {
      const a = await Models.Announcement().findByIdAndDelete(id).lean();
      if (!a) return false;
      await this.addAudit(actor.name, actor.role, "announce", "Deleted announcement", id, a.title);
      return true;
    }
    const sb = await getSandbox();
    const a = sb.announcements.find((x) => x.id === id);
    if (!a) return false;
    sb.announcements = sb.announcements.filter((x) => x.id !== id);
    await this.addAudit(actor.name, actor.role, "announce", "Deleted announcement", id, a.title);
    return true;
  },

  async toggleAnnouncementPin(id: string, actor: { name: string; role: string }): Promise<AnnouncementDTO | null> {
    if ((await this.mode()) === "mongodb") {
      const a = await Models.Announcement().findById(id);
      if (!a) return null;
      const nextPin = !a.pinned;
      if (nextPin) await Models.Announcement().updateMany({}, { $set: { pinned: false } });
      a.pinned = nextPin;
      await a.save();
      await this.addAudit(actor.name, actor.role, "announce", nextPin ? "Pinned announcement" : "Unpinned announcement", a._id, a.title);
      return { id: a._id, title: a.title, body: a.body, type: a.type, audience: a.audience, pinned: a.pinned, published: a.published, createdAt: a.createdAt.toISOString() };
    }
    const sb = await getSandbox();
    const a = sb.announcements.find((x) => x.id === id);
    if (!a) return null;
    const nextPin = !a.pinned;
    if (nextPin) sb.announcements.forEach((x) => (x.pinned = false));
    a.pinned = nextPin;
    await this.addAudit(actor.name, actor.role, "announce", nextPin ? "Pinned announcement" : "Unpinned announcement", a.id, a.title);
    return a;
  },

  async exportPlatformJson(actor: { name: string; role: string }) {
    const [users, deposits, withdrawals, ledger, promos, giveaways, announcements, tickets, auditLogs, settings] = await Promise.all([
      this.listUsers(),
      this.listDeposits(),
      this.listWithdrawals(),
      this.listLedger(),
      this.listPromos(),
      this.listGiveaways(),
      this.listAnnouncements(false),
      this.listTickets(),
      this.listAuditLogs(),
      this.getSettings(),
    ]);
    await this.addAudit(actor.name, actor.role, "settings", "Exported platform JSON", "all", `${users.length} users`);
    return { exportedAt: new Date().toISOString(), settings, users, deposits, withdrawals, ledger, promos, giveaways, announcements, tickets, auditLogs };
  },
};

export function formatRoleLabel(role: UserRole): string {
  if (isAdminRole(role)) return ADMIN_ROLES_LABELS[role];
  return "Member";
}

const ADMIN_ROLES_LABELS: Record<AdminRole, string> = {
  owner: "Owner",
  finance: "Finance",
  support: "Support",
};
