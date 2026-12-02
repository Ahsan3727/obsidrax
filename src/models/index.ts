import mongoose, { Schema, type Model } from "mongoose";

export interface UserDoc {
  _id: string;
  name: string;
  username: string;
  email: string;
  phone: string;
  passwordHash: string;
  role: "owner" | "finance" | "support" | "member";
  status: "active" | "unverified" | "suspended";
  referralCode: string;
  referredByCode?: string;
  mustChangePassword?: boolean;
  totpEnabled?: boolean;
  totpSecret?: string;
  note: string;
  joinedAt: Date;
  lastSeenAt: Date;
}

const UserSchema = new Schema<UserDoc>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    username: { type: String, required: true, unique: true, lowercase: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, default: "" },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ["owner", "finance", "support", "member"], default: "member" },
    status: { type: String, enum: ["active", "unverified", "suspended"], default: "active" },
    referralCode: { type: String, required: true, unique: true },
    referredByCode: { type: String },
    mustChangePassword: { type: Boolean, default: false },
    totpEnabled: { type: Boolean, default: false },
    totpSecret: { type: String, default: "" },
    note: { type: String, default: "", maxlength: 300 },
    joinedAt: { type: Date, default: () => new Date() },
    lastSeenAt: { type: Date, default: () => new Date() },
  },
  { versionKey: false }
);

export interface PromoCodeDoc {
  _id: string;
  code: string;
  title: string;
  type: "fixed" | "percent";
  value: number;
  cap: number;
  audience: "all" | "new";
  startAt: Date;
  endAt: Date;
  limit: number;
  perUser: number;
  baseUsed: number;
  paused: boolean;
}

const PromoCodeSchema = new Schema<PromoCodeDoc>(
  {
    _id: { type: String, required: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    title: { type: String, required: true, trim: true },
    type: { type: String, enum: ["fixed", "percent"], required: true },
    value: { type: Number, required: true, min: 1 },
    cap: { type: Number, default: 0, min: 0 },
    audience: { type: String, enum: ["all", "new"], default: "all" },
    startAt: { type: Date, required: true },
    endAt: { type: Date, required: true },
    limit: { type: Number, required: true, min: 1 },
    perUser: { type: Number, default: 1, min: 1 },
    baseUsed: { type: Number, default: 0, min: 0 },
    paused: { type: Boolean, default: false },
  },
  { versionKey: false }
);

export interface PromoRedemptionDoc {
  _id: string;
  promoId: string;
  userId: string;
  amount: number;
  createdAt: Date;
}

const PromoRedemptionSchema = new Schema<PromoRedemptionDoc>(
  {
    _id: { type: String, required: true },
    promoId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    amount: { type: Number, required: true, min: 0 },
    createdAt: { type: Date, default: () => new Date() },
  },
  { versionKey: false }
);

export interface GiveawayDoc {
  _id: string;
  title: string;
  prize: string;
  prizeType: "item" | "credit";
  creditAmount: number;
  icon: string;
  winnersCount: number;
  opensAt: Date;
  closesAt: Date;
  eligibility: "all" | "active30";
  draft: boolean;
  entries: Array<{ userId: string; enteredAt: Date }>;
  winnerIds: string[];
  drawnAt: Date | null;
}

const GiveawaySchema = new Schema<GiveawayDoc>(
  {
    _id: { type: String, required: true },
    title: { type: String, required: true },
    prize: { type: String, required: true },
    prizeType: { type: String, enum: ["item", "credit"], default: "item" },
    creditAmount: { type: Number, default: 0 },
    icon: { type: String, default: "gift" },
    winnersCount: { type: Number, default: 1, min: 1 },
    opensAt: { type: Date, required: true },
    closesAt: { type: Date, required: true },
    eligibility: { type: String, enum: ["all", "active30"], default: "all" },
    draft: { type: Boolean, default: false },
    entries: [{ userId: String, enteredAt: Date }],
    winnerIds: [String],
    drawnAt: { type: Date, default: null },
  },
  { versionKey: false }
);

export interface SupportTicketDoc {
  _id: string;
  userId: string;
  subject: string;
  priority: "low" | "normal" | "high";
  status: "open" | "pending" | "resolved";
  assignee: string;
  messages: Array<{ from: "u" | "a"; at: Date; text: string; by?: string }>;
}

const SupportTicketSchema = new Schema<SupportTicketDoc>(
  {
    _id: { type: String, required: true },
    userId: { type: String, required: true, index: true },
    subject: { type: String, required: true },
    priority: { type: String, enum: ["low", "normal", "high"], default: "normal" },
    status: { type: String, enum: ["open", "pending", "resolved"], default: "open" },
    assignee: { type: String, default: "" },
    messages: [{ from: { type: String, enum: ["u", "a"] }, at: Date, text: String, by: String }],
  },
  { versionKey: false }
);

export interface AnnouncementDoc {
  _id: string;
  title: string;
  body: string;
  type: "info" | "maintenance" | "promo" | "security";
  audience: "all" | "active" | "new";
  pinned: boolean;
  published: boolean;
  createdAt: Date;
}

const AnnouncementSchema = new Schema<AnnouncementDoc>(
  {
    _id: { type: String, required: true },
    title: { type: String, required: true },
    body: { type: String, required: true },
    type: { type: String, enum: ["info", "maintenance", "promo", "security"], default: "info" },
    audience: { type: String, enum: ["all", "active", "new"], default: "all" },
    pinned: { type: Boolean, default: false },
    published: { type: Boolean, default: true },
    createdAt: { type: Date, default: () => new Date() },
  },
  { versionKey: false }
);

export interface AuditLogDoc {
  _id: string;
  createdAt: Date;
  actorName: string;
  actorRole: string;
  type: "user" | "promo" | "give" | "support" | "announce" | "settings" | "auth";
  action: string;
  target: string;
  detail: string;
}

const AuditLogSchema = new Schema<AuditLogDoc>(
  {
    _id: { type: String, required: true },
    createdAt: { type: Date, default: () => new Date(), index: true },
    actorName: { type: String, required: true },
    actorRole: { type: String, default: "system" },
    type: { type: String, required: true },
    action: { type: String, required: true },
    target: { type: String, default: "" },
    detail: { type: String, default: "" },
  },
  { versionKey: false }
);

export interface PlatformSettingDoc {
  _id: string;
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

const PlatformSettingSchema = new Schema<PlatformSettingDoc>(
  {
    _id: { type: String, default: "default" },
    siteName: { type: String, default: "OBSIDRAX" },
    supportEmail: { type: String, default: "support@obsidrax.example" },
    supportHours: { type: String, default: "Mon–Sat, 9am–9pm PKT" },
    maintenanceMode: { type: Boolean, default: false },
    allowRegistration: { type: Boolean, default: true },
    minDepositPkr: { type: Number, default: 100 },
    maxDepositPkr: { type: Number, default: 500000 },
    minWithdrawPkr: { type: Number, default: 500 },
    depositFeePct: { type: Number, default: 1 },
    sessionTimeoutMin: { type: Number, default: 30 },
    requireAdmin2fa: { type: Boolean, default: false },
  },
  { versionKey: false }
);

export interface OtpChallengeDoc {
  _id: string;
  userId: string;
  codeHash: string;
  attempts: number;
  expiresAt: Date;
}

const OtpChallengeSchema = new Schema<OtpChallengeDoc>(
  {
    _id: { type: String, required: true },
    userId: { type: String, required: true, index: true },
    codeHash: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
  },
  { versionKey: false }
);

function getModel<T>(name: string, schema: Schema<T>): Model<T> {
  return (mongoose.models[name] as Model<T>) || mongoose.model<T>(name, schema);
}

export const Models = {
  User: () => getModel<UserDoc>("User", UserSchema),
  PromoCode: () => getModel<PromoCodeDoc>("PromoCode", PromoCodeSchema),
  PromoRedemption: () => getModel<PromoRedemptionDoc>("PromoRedemption", PromoRedemptionSchema),
  Giveaway: () => getModel<GiveawayDoc>("Giveaway", GiveawaySchema),
  SupportTicket: () => getModel<SupportTicketDoc>("SupportTicket", SupportTicketSchema),
  Announcement: () => getModel<AnnouncementDoc>("Announcement", AnnouncementSchema),
  AuditLog: () => getModel<AuditLogDoc>("AuditLog", AuditLogSchema),
  PlatformSetting: () => getModel<PlatformSettingDoc>("PlatformSetting", PlatformSettingSchema),
  OtpChallenge: () => getModel<OtpChallengeDoc>("OtpChallenge", OtpChallengeSchema),
};
