import crypto from "crypto";
import { connectMongo } from "./db";
import { getAuthSecret, getEnvStatus, getRawEnv } from "./env";
import { hashPassword, verifyPassword } from "./security";
import { buildOtpAuthUri, generateTotpSecret, verifyTotpCode } from "./totp";
import { AdminRole, isAdminRole, UserRole } from "./rbac";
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
  audience: "all" | "new";
  startAt: string;
  endAt: string;
  limit: number;
  perUser: number;
  used: number;
  paused: boolean;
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
  draft: boolean;
  entriesCount: number;
  entryUserIds: string[];
  winnerIds: string[];
  winnerNames: string[];
  drawnAt: string | null;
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
  type: "user" | "promo" | "give" | "support" | "announce" | "settings" | "auth";
  action: string;
  target: string;
  detail: string;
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
}

interface InternalUser extends UserDTO {
  passwordHash: string;
  totpSecret?: string;
}

interface SandboxState {
  users: InternalUser[];
  promos: Array<Omit<PromoDTO, "used"> & { baseUsed: number }>;
  redemptions: Array<{ id: string; promoId: string; userId: string; amount: number; createdAt: string }>;
  giveaways: Array<Omit<GiveawayDTO, "entriesCount" | "winnerNames">>;
  tickets: Array<Omit<SupportTicketDTO, "userName" | "userHandle">>;
  announcements: AnnouncementDTO[];
  auditLogs: AuditLogDTO[];
  otpChallenges: Map<string, { codeHash: string; attempts: number; expiresAt: number }>;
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
      draft: false,
      entryUserIds: activeMemberIds.slice(0, 12),
      winnerIds: [],
      drawnAt: null,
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
      draft: true,
      entryUserIds: [],
      winnerIds: [],
      drawnAt: null,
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
      title: "OBSIDRAX Informational & Neutral Preview Mode",
      body: "Parrot Lab and Team Network are informational concept pages only. Wallet deposits, withdrawals, and automated payouts remain gated pending Phase 5 clearance.",
      type: "info",
      audience: "all",
      pinned: true,
      published: true,
      createdAt: new Date(now - 2 * DAY_MS).toISOString(),
    },
    {
      id: "N-2",
      title: "Free Community Giveaway Open",
      body: "Verified members can register for the Community Tech Giveaway at zero cost—no purchase or deposit is ever required.",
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
      detail: "OBSIDRAX Informational & Neutral Preview Mode",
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

  return {
    users,
    promos,
    redemptions: [],
    giveaways,
    tickets,
    announcements,
    auditLogs,
    otpChallenges: new Map(),
    settings: {
      siteName: "OBSIDRAX",
      supportEmail: "support@obsidrax.example",
      supportHours: "Mon–Sat, 9am–9pm PKT",
      maintenanceMode: false,
      allowRegistration: true,
      minDepositPkr: 100,
      maxDepositPkr: 500000,
      minWithdrawPkr: 500,
      depositFeePct: 1,
      sessionTimeoutMin: 30,
      requireAdmin2fa: false,
    },
    seq: { u: 1025, a: 3, p: 3, g: 2, t: 3004, n: 2, l: 2, r: 0 },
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
    await User.create({
      _id: "A-1",
      name: "Owner Admin",
      username: "owner_admin",
      email: env.ADMIN_EMAIL.toLowerCase(),
      phone: "+92 300 0000001",
      passwordHash: hash,
      role: "owner",
      status: "active",
      referralCode: "OBXOWNER",
      mustChangePassword: true,
      totpEnabled: false,
      note: "Bootstrapped from environment variables; rotate password immediately.",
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
    const annCount = await Models.Announcement().countDocuments();
    if (annCount === 0) {
      await Models.Announcement().create({
        _id: "N-1",
        title: "OBSIDRAX Informational & Neutral Preview Mode",
        body: "Parrot Lab and Team Network are informational concept pages only. Wallet deposits, withdrawals, and automated payouts remain gated pending Phase 5 clearance.",
        type: "info",
        audience: "all",
        pinned: true,
        published: true,
      });
    }
  }

  return db;
}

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
        audience: p.audience,
        startAt: p.startAt.toISOString(),
        endAt: p.endAt.toISOString(),
        limit: p.limit,
        perUser: p.perUser,
        used: p.baseUsed + (redMap.get(p._id) ?? 0),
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
      audience: p.audience,
      startAt: p.startAt,
      endAt: p.endAt,
      limit: p.limit,
      perUser: p.perUser,
      used: p.baseUsed + sb.redemptions.filter((r) => r.promoId === p.id).length,
      paused: p.paused,
    }));
  },

  async createPromo(
    input: {
      code: string;
      title: string;
      type: "fixed" | "percent";
      value: number;
      cap: number;
      audience: "all" | "new";
      limit: number;
      daysValid: number;
    },
    actor: { name: string; role: string }
  ): Promise<{ ok: true; promo: PromoDTO } | { ok: false; error: string }> {
    const code = input.code.trim().toUpperCase();
    const now = Date.now();
    const startAt = new Date(now);
    const endAt = new Date(now + input.daysValid * DAY_MS);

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
        audience: input.audience,
        startAt,
        endAt,
        limit: input.limit,
        perUser: 1,
        baseUsed: 0,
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
      audience: input.audience,
      startAt: startAt.toISOString(),
      endAt: endAt.toISOString(),
      limit: input.limit,
      perUser: 1,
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

  async checkPromoCode(codeInput: string, userId: string): Promise<{ ok: boolean; message: string; promo?: PromoDTO }> {
    const code = codeInput.trim().toUpperCase();
    const promos = await this.listPromos();
    const promo = promos.find((p) => p.code === code);
    if (!promo) return { ok: false, message: "Code not found." };
    const now = Date.now();
    if (promo.paused) return { ok: false, message: "This promo code is paused.", promo };
    if (now < new Date(promo.startAt).getTime()) return { ok: false, message: "This promo code is not active yet.", promo };
    if (now > new Date(promo.endAt).getTime()) return { ok: false, message: "This promo code has expired.", promo };
    if (promo.used >= promo.limit) return { ok: false, message: "Redemption limit reached.", promo };

    const users = await this.listUsers();
    const user = users.find((u) => u.id === userId);
    if (!user || user.status !== "active") return { ok: false, message: "Active verified account required.", promo };
    if (promo.audience === "new" && now - new Date(user.joinedAt).getTime() > 30 * DAY_MS) {
      return { ok: false, message: "Only available for accounts created within the last 30 days.", promo };
    }

    return {
      ok: true,
      promo,
      message: `${promo.code} is valid (${promo.type === "fixed" ? `PKR ${promo.value} preview credit` : `${promo.value}% preview up to PKR ${promo.cap}`}). No real cash is disbursed.`,
    };
  },

  async listGiveaways(): Promise<GiveawayDTO[]> {
    const users = await this.listUsers();
    const userNameById = new Map(users.map((u) => [u.id, u.name]));

    if ((await this.mode()) === "mongodb") {
      const docs = await Models.Giveaway().find().sort({ opensAt: -1 }).lean();
      return docs.map((g) => ({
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
        draft: g.draft,
        entriesCount: g.entries.length,
        entryUserIds: g.entries.map((e) => e.userId),
        winnerIds: g.winnerIds,
        winnerNames: g.winnerIds.map((id) => userNameById.get(id) ?? "Member"),
        drawnAt: g.drawnAt ? g.drawnAt.toISOString() : null,
      }));
    }

    const sb = await getSandbox();
    return sb.giveaways.map((g) => ({
      ...g,
      entriesCount: g.entryUserIds.length,
      winnerNames: g.winnerIds.map((id) => userNameById.get(id) ?? "Member"),
    }));
  },

  async createGiveaway(
    input: { title: string; prize: string; winnersCount: number; daysOpen: number; draft: boolean },
    actor: { name: string; role: string }
  ): Promise<GiveawayDTO> {
    const now = Date.now();
    const opensAt = new Date(now);
    const closesAt = new Date(now + input.daysOpen * DAY_MS);

    if ((await this.mode()) === "mongodb") {
      const created = await Models.Giveaway().create({
        _id: `G-${Date.now().toString().slice(-5)}`,
        title: input.title.trim(),
        prize: input.prize.trim(),
        prizeType: "item",
        creditAmount: 0,
        icon: "gift",
        winnersCount: input.winnersCount,
        opensAt,
        closesAt,
        eligibility: "all",
        draft: input.draft,
        entries: [],
        winnerIds: [],
        drawnAt: null,
      });
      await this.addAudit(actor.name, actor.role, "give", "Created giveaway", created._id, created.title);
      return {
        id: created._id,
        title: created.title,
        prize: created.prize,
        prizeType: created.prizeType,
        creditAmount: 0,
        icon: created.icon,
        winnersCount: created.winnersCount,
        opensAt: created.opensAt.toISOString(),
        closesAt: created.closesAt.toISOString(),
        eligibility: created.eligibility,
        draft: created.draft,
        entriesCount: 0,
        entryUserIds: [],
        winnerIds: [],
        winnerNames: [],
        drawnAt: null,
      };
    }

    const sb = await getSandbox();
    const item: SandboxState["giveaways"][number] = {
      id: nextSeq(sb, "g", "G-"),
      title: input.title.trim(),
      prize: input.prize.trim(),
      prizeType: "item",
      creditAmount: 0,
      icon: "gift",
      winnersCount: input.winnersCount,
      opensAt: opensAt.toISOString(),
      closesAt: closesAt.toISOString(),
      eligibility: "all",
      draft: input.draft,
      entryUserIds: [],
      winnerIds: [],
      drawnAt: null,
    };
    sb.giveaways.unshift(item);
    await this.addAudit(actor.name, actor.role, "give", "Created giveaway", item.id, item.title);
    return { ...item, entriesCount: 0, winnerNames: [] };
  },

  async enterFreeGiveaway(giveawayId: string, userId: string): Promise<{ ok: boolean; message: string }> {
    const giveaways = await this.listGiveaways();
    const g = giveaways.find((x) => x.id === giveawayId);
    if (!g || g.draft || g.drawnAt) return { ok: false, message: "Giveaway is not open for entries." };
    if (Date.now() > new Date(g.closesAt).getTime()) return { ok: false, message: "Entries are closed." };
    if (g.entryUserIds.includes(userId)) return { ok: false, message: "You are already entered in this free draw." };

    if ((await this.mode()) === "mongodb") {
      await Models.Giveaway().updateOne(
        { _id: giveawayId, "entries.userId": { $ne: userId } },
        { $push: { entries: { userId, enteredAt: new Date() } } }
      );
      return { ok: true, message: "Free entry recorded." };
    }

    const sb = await getSandbox();
    const target = sb.giveaways.find((x) => x.id === giveawayId);
    if (!target) return { ok: false, message: "Giveaway not found." };
    target.entryUserIds.push(userId);
    return { ok: true, message: "Free entry recorded." };
  },

  async drawGiveawayWinners(
    giveawayId: string,
    actor: { name: string; role: string }
  ): Promise<{ ok: true; giveaway: GiveawayDTO } | { ok: false; error: string }> {
    const list = await this.listGiveaways();
    const g = list.find((x) => x.id === giveawayId);
    if (!g) return { ok: false, error: "Giveaway not found." };
    if (g.drawnAt) return { ok: false, error: "Winners already drawn." };
    if (g.entryUserIds.length < g.winnersCount) {
      return { ok: false, error: `Need at least ${g.winnersCount} entry/entries to draw.` };
    }

    const pool = [...g.entryUserIds];
    const winners: string[] = [];
    while (winners.length < g.winnersCount && pool.length > 0) {
      const idx = crypto.randomInt(0, pool.length);
      winners.push(pool.splice(idx, 1)[0]!);
    }

    const drawnAt = new Date();
    if ((await this.mode()) === "mongodb") {
      await Models.Giveaway().updateOne(
        { _id: giveawayId },
        { $set: { winnerIds: winners, drawnAt, draft: false } }
      );
    } else {
      const sb = await getSandbox();
      const target = sb.giveaways.find((x) => x.id === giveawayId);
      if (target) {
        target.winnerIds = winners;
        target.drawnAt = drawnAt.toISOString();
        target.draft = false;
      }
    }

    await this.addAudit(actor.name, actor.role, "give", "Drew giveaway winners", giveawayId, winners.join(", "));
    const updated = (await this.listGiveaways()).find((x) => x.id === giveawayId)!;
    return { ok: true, giveaway: updated };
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
    if ((await this.mode()) === "mongodb") {
      const doc = await Models.PlatformSetting().findById("default").lean();
      if (doc) {
        const { _id: _ignored, ...rest } = doc;
        return rest;
      }
    }
    const sb = await getSandbox();
    return { ...sb.settings };
  },

  async updateSettings(
    patch: Partial<PlatformSettingsDTO>,
    actor: { name: string; role: string }
  ): Promise<PlatformSettingsDTO> {
    if ((await this.mode()) === "mongodb") {
      const doc = await Models.PlatformSetting()
        .findByIdAndUpdate("default", { $set: patch }, { new: true, upsert: true })
        .lean();
      await this.addAudit(actor.name, actor.role, "settings", "Updated platform settings", "default", Object.keys(patch).join(", "));
      const { _id: _ignored, ...rest } = doc!;
      return rest;
    }
    const sb = await getSandbox();
    Object.assign(sb.settings, patch);
    await this.addAudit(actor.name, actor.role, "settings", "Updated platform settings", "default", Object.keys(patch).join(", "));
    return { ...sb.settings };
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
      await Models.Giveaway().updateMany({}, { $pull: { entries: { userId: id }, winnerIds: id } });
      await this.addAudit(actor.name, actor.role, "user", "Deleted account", id, u.name);
      return true;
    }
    const sb = await getSandbox();
    const u = sb.users.find((x) => x.id === id);
    if (!u) return false;
    sb.users = sb.users.filter((x) => x.id !== id);
    sb.giveaways.forEach((g) => {
      g.entryUserIds = g.entryUserIds.filter((uid) => uid !== id);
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

  async requestOtp(userId: string): Promise<{ expiresAt: string; devCode?: string }> {
    const code = String(crypto.randomInt(100000, 999999));
    const codeHash = crypto.createHmac("sha256", getAuthSecret()).update(`${userId}:${code}`).digest("hex");
    const expiresAtDate = new Date(Date.now() + 10 * 60_000);
    const isProd = getEnvStatus().nodeEnv === "production";

    if ((await this.mode()) === "mongodb") {
      await Models.OtpChallenge().deleteMany({ userId });
      await Models.OtpChallenge().create({
        _id: `OTP-${Date.now()}-${crypto.randomInt(10, 99)}`,
        userId,
        codeHash,
        attempts: 0,
        expiresAt: expiresAtDate,
      });
    } else {
      const sb = await getSandbox();
      sb.otpChallenges.set(userId, { codeHash, attempts: 0, expiresAt: expiresAtDate.getTime() });
    }

    return { expiresAt: expiresAtDate.toISOString(), ...(isProd ? {} : { devCode: code }) };
  },

  async verifyOtp(userId: string, code: string): Promise<{ ok: boolean; error?: string }> {
    const clean = code.trim();
    if (!/^\d{6}$/.test(clean)) return { ok: false, error: "Enter a 6-digit code." };
    const candidateHash = crypto.createHmac("sha256", getAuthSecret()).update(`${userId}:${clean}`).digest("hex");

    if ((await this.mode()) === "mongodb") {
      const ch = await Models.OtpChallenge().findOne({ userId });
      if (!ch || ch.expiresAt.getTime() < Date.now()) {
        return { ok: false, error: "Verification code expired. Request a new code." };
      }
      if (ch.attempts >= 5) return { ok: false, error: "Too many incorrect attempts. Request a new code." };
      if (!crypto.timingSafeEqual(Buffer.from(ch.codeHash), Buffer.from(candidateHash))) {
        ch.attempts += 1;
        await ch.save();
        return { ok: false, error: "Incorrect verification code." };
      }
      await Models.OtpChallenge().deleteMany({ userId });
      await Models.User().updateOne({ _id: userId }, { $set: { status: "active" } });
      return { ok: true };
    }

    const sb = await getSandbox();
    const ch = sb.otpChallenges.get(userId);
    if (!ch || ch.expiresAt < Date.now()) return { ok: false, error: "Verification code expired. Request a new code." };
    if (ch.attempts >= 5) return { ok: false, error: "Too many incorrect attempts. Request a new code." };
    if (!crypto.timingSafeEqual(Buffer.from(ch.codeHash), Buffer.from(candidateHash))) {
      ch.attempts += 1;
      return { ok: false, error: "Incorrect verification code." };
    }
    sb.otpChallenges.delete(userId);
    const u = sb.users.find((x) => x.id === userId);
    if (u) u.status = "active";
    return { ok: true };
  },

  async updatePromo(
    id: string,
    patch: Partial<{ title: string; type: "fixed" | "percent"; value: number; cap: number; audience: "all" | "new"; limit: number }>,
    actor: { name: string; role: string }
  ): Promise<PromoDTO | null> {
    if ((await this.mode()) === "mongodb") {
      const p = await Models.PromoCode().findByIdAndUpdate(id, { $set: patch }, { new: true });
      if (!p) return null;
      await this.addAudit(actor.name, actor.role, "promo", "Edited promo code", p._id, p.code);
      return (await this.listPromos()).find((x) => x.id === id) ?? null;
    }
    const sb = await getSandbox();
    const p = sb.promos.find((x) => x.id === id);
    if (!p) return null;
    Object.assign(p, patch);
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
    action: "open" | "close" | "delete",
    actor: { name: string; role: string }
  ): Promise<{ ok: boolean; error?: string }> {
    if (action === "delete") {
      if ((await this.mode()) === "mongodb") {
        const g = await Models.Giveaway().findByIdAndDelete(id).lean();
        if (!g) return { ok: false, error: "Giveaway not found." };
        await this.addAudit(actor.name, actor.role, "give", "Deleted giveaway", id, g.title);
        return { ok: true };
      }
      const sb = await getSandbox();
      const g = sb.giveaways.find((x) => x.id === id);
      if (!g) return { ok: false, error: "Giveaway not found." };
      sb.giveaways = sb.giveaways.filter((x) => x.id !== id);
      await this.addAudit(actor.name, actor.role, "give", "Deleted giveaway", id, g.title);
      return { ok: true };
    }

    const now = new Date();
    if ((await this.mode()) === "mongodb") {
      const g = await Models.Giveaway().findById(id);
      if (!g) return { ok: false, error: "Giveaway not found." };
      if (g.drawnAt) return { ok: false, error: "Already drawn." };
      if (action === "open") {
        g.draft = false;
        if (g.closesAt < now) g.closesAt = new Date(now.getTime() + 7 * DAY_MS);
      } else {
        g.closesAt = new Date(now.getTime() - 1000);
      }
      await g.save();
      await this.addAudit(actor.name, actor.role, "give", action === "open" ? "Opened giveaway" : "Closed entries", g._id, g.title);
      return { ok: true };
    }

    const sb = await getSandbox();
    const g = sb.giveaways.find((x) => x.id === id);
    if (!g) return { ok: false, error: "Giveaway not found." };
    if (g.drawnAt) return { ok: false, error: "Already drawn." };
    if (action === "open") {
      g.draft = false;
      if (new Date(g.closesAt).getTime() < now.getTime()) g.closesAt = new Date(now.getTime() + 7 * DAY_MS).toISOString();
    } else {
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
    const [users, promos, giveaways, announcements, tickets, auditLogs, settings] = await Promise.all([
      this.listUsers(),
      this.listPromos(),
      this.listGiveaways(),
      this.listAnnouncements(false),
      this.listTickets(),
      this.listAuditLogs(),
      this.getSettings(),
    ]);
    await this.addAudit(actor.name, actor.role, "settings", "Exported platform JSON", "all", `${users.length} users`);
    return { exportedAt: new Date().toISOString(), settings, users, promos, giveaways, announcements, tickets, auditLogs };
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
