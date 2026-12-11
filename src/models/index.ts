import mongoose, { Schema, type Model } from "mongoose";
import {
  DEFAULT_WHATSAPP_SUBTITLE,
  DEFAULT_WHATSAPP_TITLE,
  NETWORK_LEVELS,
  PARROT_CONCEPTS,
  type DepositAccountConfig,
  type NetworkLevelConcept,
  type ParrotConcept,
  type TeamRewardMilestoneConfig,
} from "@/lib/reference";

export interface UserDoc {
  _id: string;
  name: string;
  username: string;
  email: string;
  phone: string;
  phoneNormalized?: string;
  signupBonusCreditedPaisa?: number;
  passwordHash: string;
  role: "owner" | "finance" | "support" | "member";
  status: "active" | "unverified" | "suspended";
  referralCode: string;
  referredByCode?: string;
  referredByUserId?: string;
  uplineIds?: string[];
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
    phoneNormalized: { type: String, default: "", index: true },
    signupBonusCreditedPaisa: { type: Number, default: 0, min: 0 },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ["owner", "finance", "support", "member"], default: "member" },
    status: { type: String, enum: ["active", "unverified", "suspended"], default: "active" },
    referralCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    referredByCode: { type: String, uppercase: true, trim: true },
    referredByUserId: { type: String, default: "", index: true },
    uplineIds: { type: [String], default: [], index: true },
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
  minDepositPkr?: number;
  audience: "all" | "new" | "depositors";
  startAt: Date;
  endAt: Date;
  limit: number;
  perUser: number;
  baseUsed: number;
  usedCount?: number;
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
    minDepositPkr: { type: Number, default: 0, min: 0 },
    audience: { type: String, enum: ["all", "new", "depositors"], default: "all" },
    startAt: { type: Date, required: true },
    endAt: { type: Date, required: true },
    limit: { type: Number, required: true, min: 1 },
    perUser: { type: Number, default: 1, min: 1 },
    baseUsed: { type: Number, default: 0, min: 0 },
    usedCount: { type: Number, default: 0, min: 0 },
    paused: { type: Boolean, default: false },
  },
  { versionKey: false }
);

export interface PromoRedemptionDoc {
  _id: string;
  promoId: string;
  userId: string;
  amount: number;
  amountPaisa?: number;
  depositRequestId?: string;
  ledgerEntryId?: string;
  createdAt: Date;
}

const PromoRedemptionSchema = new Schema<PromoRedemptionDoc>(
  {
    _id: { type: String, required: true },
    promoId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    amount: { type: Number, required: true, min: 0 },
    amountPaisa: { type: Number, default: 0, min: 0 },
    depositRequestId: { type: String, default: "" },
    ledgerEntryId: { type: String, default: "" },
    createdAt: { type: Date, default: () => new Date() },
  },
  { versionKey: false }
);
PromoRedemptionSchema.index({ promoId: 1, userId: 1 });

export interface GiveawayEntrySubdoc {
  _id?: string;
  userId: string;
  tickets?: number;
  paidPaisa?: number;
  ledgerEntryId?: string;
  refundedAt?: Date | null;
  enteredAt: Date;
}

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
  participationMode?: "free" | "deposit_qualified" | "paid_balance";
  entryFeePkr?: number;
  minDepositPkr?: number;
  requireRealDepositBalance?: boolean;
  maxEntries?: number;
  maxTicketsPerUser?: number;
  status?: "draft" | "open" | "closed" | "drawn" | "cancelled";
  cancelledAt?: Date | null;
  refundedCount?: number;
  draft: boolean;
  entries: GiveawayEntrySubdoc[];
  winnerIds: string[];
  drawnAt: Date | null;
}

const GiveawaySchema = new Schema<GiveawayDoc>(
  {
    _id: { type: String, required: true },
    title: { type: String, required: true },
    prize: { type: String, required: true },
    prizeType: { type: String, enum: ["item", "credit"], default: "item" },
    creditAmount: { type: Number, default: 0, min: 0 },
    icon: { type: String, default: "gift" },
    winnersCount: { type: Number, default: 1, min: 1 },
    opensAt: { type: Date, required: true },
    closesAt: { type: Date, required: true },
    eligibility: { type: String, enum: ["all", "active30"], default: "all" },
    participationMode: {
      type: String,
      enum: ["free", "deposit_qualified", "paid_balance"],
      default: "free",
    },
    entryFeePkr: { type: Number, default: 0, min: 0 },
    minDepositPkr: { type: Number, default: 0, min: 0 },
    requireRealDepositBalance: { type: Boolean, default: true },
    maxEntries: { type: Number, default: 0, min: 0 },
    maxTicketsPerUser: { type: Number, default: 1, min: 1 },
    status: {
      type: String,
      enum: ["draft", "open", "closed", "drawn", "cancelled"],
      default: "open",
    },
    cancelledAt: { type: Date, default: null },
    refundedCount: { type: Number, default: 0, min: 0 },
    draft: { type: Boolean, default: false },
    entries: [
      {
        _id: { type: String },
        userId: { type: String, required: true },
        tickets: { type: Number, default: 1, min: 1 },
        paidPaisa: { type: Number, default: 0, min: 0 },
        ledgerEntryId: { type: String, default: "" },
        refundedAt: { type: Date, default: null },
        enteredAt: { type: Date, default: () => new Date() },
      },
    ],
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
  type: "user" | "tx" | "promo" | "give" | "support" | "announce" | "settings" | "auth";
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
  parrotLabMode?: "disabled" | "reward_points" | "wallet_pkr";
  parrotPrincipalReturn?: boolean;
  parrotSettlementMode?: "auto_accrual" | "manual_claim";
  requireRealDepositForParrot?: boolean;
  networkTrigger?: "none" | "deposit" | "parrot_activation";
  networkRequireActiveSponsor?: boolean;
  maxActiveParrotLiabilityPkr?: number;
  signupBonusPkr?: number;
  signupBonusOnePerPhone?: boolean;
  depositAccounts?: DepositAccountConfig[];
  teamRewardBasis?: "approved_deposits" | "parrot_activations";
  teamRewardTiers?: TeamRewardMilestoneConfig[];
  whatsappCommunityUrl?: string;
  whatsappCommunityTitle?: string;
  whatsappCommunitySubtitle?: string;
  whatsappCommunityEnabled?: boolean;
  parrotTiers?: ParrotConcept[];
  networkLevels?: NetworkLevelConcept[];
}

const TeamRewardMilestoneSubSchema = new Schema<TeamRewardMilestoneConfig>(
  {
    id: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    targetTeamInvestmentPkr: { type: Number, required: true },
    rewardPkr: { type: Number, required: true },
    maxLevelDepth: { type: Number, default: 0 },
    colour: { type: String, default: "#16a085" },
    icon: { type: String, default: "🏆" },
    enabled: { type: Boolean, default: true },
  },
  { _id: false }
);

const DepositAccountSubSchema = new Schema<DepositAccountConfig>(
  {
    id: { type: String, required: true, trim: true },
    bankName: { type: String, required: true, trim: true },
    accountTitle: { type: String, required: true, trim: true },
    accountNumber: { type: String, required: true, trim: true },
    iban: { type: String, default: "", trim: true },
    instructions: { type: String, default: "", trim: true },
    enabled: { type: Boolean, default: true },
  },
  { _id: false }
);

const ParrotTierSubSchema = new Schema<ParrotConcept>(
  {
    id: { type: Number, required: true },
    name: { type: String, required: true, trim: true },
    minPkr: { type: Number, required: true },
    maxPkr: { type: Number, required: true },
    recommendedContiguousRange: { type: String, required: true },
    dailySamplePct: { type: Number, required: true },
    days: { type: Number, required: true },
    colour: { type: String, required: true },
    parrotEmoji: { type: String, default: "🦜" },
    eggEmoji: { type: String, default: "🥚" },
    tierLabel: { type: String, default: "Tier" },
    enabled: { type: Boolean, default: true },
  },
  { _id: false }
);

const NetworkLevelSubSchema = new Schema<NetworkLevelConcept>(
  {
    level: { type: String, required: true, trim: true },
    relationship: { type: String, required: true, trim: true },
    sampleRatePct: { type: Number, required: true },
    sampleNodes: { type: Number, default: 1 },
    enabled: { type: Boolean, default: true },
  },
  { _id: false }
);

const PlatformSettingSchema = new Schema<PlatformSettingDoc>(
  {
    _id: { type: String, default: "default" },
    siteName: { type: String, default: "OBSIDRAX" },
    supportEmail: { type: String, default: "support@obsidrax.com" },
    supportHours: { type: String, default: "Mon–Sat, 9am–9pm PKT" },
    maintenanceMode: { type: Boolean, default: false },
    allowRegistration: { type: Boolean, default: true },
    minDepositPkr: { type: Number, default: 100 },
    maxDepositPkr: { type: Number, default: 500000 },
    minWithdrawPkr: { type: Number, default: 50 },
    depositFeePct: { type: Number, default: 1 },
    sessionTimeoutMin: { type: Number, default: 30 },
    requireAdmin2fa: { type: Boolean, default: false },
    parrotLabMode: {
      type: String,
      enum: ["disabled", "reward_points", "wallet_pkr"],
      default: "wallet_pkr",
    },
    parrotPrincipalReturn: { type: Boolean, default: false },
    parrotSettlementMode: {
      type: String,
      enum: ["auto_accrual", "manual_claim"],
      default: "auto_accrual",
    },
    requireRealDepositForParrot: { type: Boolean, default: true },
    networkTrigger: {
      type: String,
      enum: ["none", "deposit", "parrot_activation"],
      default: "deposit",
    },
    networkRequireActiveSponsor: { type: Boolean, default: false },
    maxActiveParrotLiabilityPkr: { type: Number, default: 0, min: 0 },
    signupBonusPkr: { type: Number, default: 0, min: 0 },
    signupBonusOnePerPhone: { type: Boolean, default: false },
    depositAccounts: { type: [DepositAccountSubSchema], default: () => [] },
    teamRewardBasis: {
      type: String,
      enum: ["approved_deposits", "parrot_activations"],
      default: "approved_deposits",
    },
    teamRewardTiers: { type: [TeamRewardMilestoneSubSchema], default: () => [] },
    whatsappCommunityUrl: { type: String, default: "" },
    whatsappCommunityTitle: { type: String, default: DEFAULT_WHATSAPP_TITLE },
    whatsappCommunitySubtitle: { type: String, default: DEFAULT_WHATSAPP_SUBTITLE },
    whatsappCommunityEnabled: { type: Boolean, default: true },
    parrotTiers: { type: [ParrotTierSubSchema], default: () => PARROT_CONCEPTS.map((p) => ({ ...p })) },
    networkLevels: { type: [NetworkLevelSubSchema], default: () => NETWORK_LEVELS.map((l) => ({ ...l })) },
  },
  { versionKey: false }
);

export interface WalletDoc {
  _id: string; // matches userId
  balancePaisa: number;
  heldPaisa: number;
  lockedParrotPaisa?: number;
  rewardCreditsPaisa?: number;
  totalDepositedPaisa: number;
  totalWithdrawnPaisa: number;
  totalWonPaisa?: number;
  totalPromoCreditedPaisa?: number;
  totalParrotEarnedPaisa?: number;
  totalNetworkEarnedPaisa?: number;
  totalTeamRewardPaisa?: number;
  totalParrotStakedRealPaisa?: number;
  updatedAt: Date;
}

const WalletSchema = new Schema<WalletDoc>(
  {
    _id: { type: String, required: true },
    balancePaisa: { type: Number, default: 0, min: 0 },
    heldPaisa: { type: Number, default: 0, min: 0 },
    lockedParrotPaisa: { type: Number, default: 0, min: 0 },
    rewardCreditsPaisa: { type: Number, default: 0, min: 0 },
    totalDepositedPaisa: { type: Number, default: 0, min: 0 },
    totalWithdrawnPaisa: { type: Number, default: 0, min: 0 },
    totalWonPaisa: { type: Number, default: 0, min: 0 },
    totalPromoCreditedPaisa: { type: Number, default: 0, min: 0 },
    totalParrotEarnedPaisa: { type: Number, default: 0, min: 0 },
    totalNetworkEarnedPaisa: { type: Number, default: 0, min: 0 },
    totalTeamRewardPaisa: { type: Number, default: 0, min: 0 },
    totalParrotStakedRealPaisa: { type: Number, default: 0, min: 0 },
    updatedAt: { type: Date, default: () => new Date() },
  },
  { versionKey: false }
);

export interface DepositRequestDoc {
  _id: string;
  userId: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
  txRef: string;
  amountPaisa: number;
  feePaisa: number;
  netPaisa: number;
  destinationAccountId?: string;
  destinationAccountLabel?: string;
  promoCode?: string;
  promoId?: string;
  promoBonusPaisa?: number;
  receiptPublicId: string;
  receiptFormat: string;
  status: "pending" | "approved" | "rejected";
  note: string;
  reviewedBy: string;
  reviewedAt: Date | null;
  createdAt: Date;
}

const DepositRequestSchema = new Schema<DepositRequestDoc>(
  {
    _id: { type: String, required: true },
    userId: { type: String, required: true, index: true },
    bankName: { type: String, required: true, trim: true },
    accountName: { type: String, required: true, trim: true },
    accountNumber: { type: String, required: true, trim: true },
    txRef: { type: String, required: true, unique: true, trim: true },
    amountPaisa: { type: Number, required: true, min: 100 },
    feePaisa: { type: Number, required: true, min: 0 },
    netPaisa: { type: Number, required: true, min: 0 },
    destinationAccountId: { type: String, default: "" },
    destinationAccountLabel: { type: String, default: "" },
    promoCode: { type: String, default: "", uppercase: true, trim: true },
    promoId: { type: String, default: "" },
    promoBonusPaisa: { type: Number, default: 0, min: 0 },
    receiptPublicId: { type: String, required: true },
    receiptFormat: { type: String, default: "png" },
    status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending", index: true },
    note: { type: String, default: "" },
    reviewedBy: { type: String, default: "" },
    reviewedAt: { type: Date, default: null },
    createdAt: { type: Date, default: () => new Date(), index: true },
  },
  { versionKey: false }
);

export interface WithdrawalRequestDoc {
  _id: string;
  userId: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
  amountPaisa: number;
  feePaisa: number;
  status: "pending" | "approved" | "rejected";
  payoutRef: string;
  note: string;
  reviewedBy: string;
  reviewedAt: Date | null;
  createdAt: Date;
}

const WithdrawalRequestSchema = new Schema<WithdrawalRequestDoc>(
  {
    _id: { type: String, required: true },
    userId: { type: String, required: true, index: true },
    bankName: { type: String, required: true, trim: true },
    accountName: { type: String, required: true, trim: true },
    accountNumber: { type: String, required: true, trim: true },
    amountPaisa: { type: Number, required: true, min: 100 },
    feePaisa: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending", index: true },
    payoutRef: { type: String, default: "" },
    note: { type: String, default: "" },
    reviewedBy: { type: String, default: "" },
    reviewedAt: { type: Date, default: null },
    createdAt: { type: Date, default: () => new Date(), index: true },
  },
  { versionKey: false }
);

export interface LedgerEntryDoc {
  _id: string;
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
    | "signup_bonus"
    | "parrot_stake"
    | "parrot_claim"
    | "parrot_release"
    | "network_bonus"
    | "network_clawback"
    | "team_reward"
    | "adjustment";
  amountPaisa: number; // positive credit or negative debit/hold
  balanceAfterPaisa: number;
  referenceId: string;
  idempotencyKey: string;
  description: string;
  createdAt: Date;
}

const LedgerEntrySchema = new Schema<LedgerEntryDoc>(
  {
    _id: { type: String, required: true },
    userId: { type: String, required: true, index: true },
    kind: {
      type: String,
      enum: [
        "deposit",
        "withdrawal",
        "withdrawal_hold",
        "withdrawal_release",
        "promo",
        "giveaway",
        "giveaway_entry",
        "giveaway_refund",
        "signup_bonus",
        "parrot_stake",
        "parrot_claim",
        "parrot_release",
        "network_bonus",
        "network_clawback",
        "team_reward",
        "adjustment",
      ],
      required: true,
    },
    amountPaisa: { type: Number, required: true },
    balanceAfterPaisa: { type: Number, required: true, min: 0 },
    referenceId: { type: String, required: true },
    idempotencyKey: { type: String, required: true, unique: true },
    description: { type: String, required: true },
    createdAt: { type: Date, default: () => new Date(), index: true },
  },
  { versionKey: false }
);

export interface ParrotPositionDoc {
  _id: string;
  userId: string;
  tierId: number;
  tierName: string;
  tierColour: string;
  parrotEmoji: string;
  eggEmoji: string;
  amountPaisa: number;
  realDepositUsedPaisa: number;
  dailyRatePct: number;
  dailyPayoutPaisa: number;
  totalDays: number;
  daysClaimed: number;
  totalCreditedPaisa: number;
  principalAction: "return" | "consumed";
  payoutCurrency: "wallet_pkr" | "reward_credit";
  settlementMode: "auto_accrual" | "manual_claim";
  status: "active" | "completed" | "cancelled";
  activatedAt: Date;
  lastClaimedAt: Date | null;
  nextEligibleAt: Date;
  maturesAt: Date;
  completedAt: Date | null;
}

const ParrotPositionSchema = new Schema<ParrotPositionDoc>(
  {
    _id: { type: String, required: true },
    userId: { type: String, required: true, index: true },
    tierId: { type: Number, required: true },
    tierName: { type: String, required: true, trim: true },
    tierColour: { type: String, default: "#16a085" },
    parrotEmoji: { type: String, default: "🦜" },
    eggEmoji: { type: String, default: "🥚" },
    amountPaisa: { type: Number, required: true, min: 100 },
    realDepositUsedPaisa: { type: Number, default: 0, min: 0 },
    dailyRatePct: { type: Number, required: true, min: 0.01 },
    dailyPayoutPaisa: { type: Number, required: true, min: 1 },
    totalDays: { type: Number, required: true, min: 1 },
    daysClaimed: { type: Number, default: 0, min: 0 },
    totalCreditedPaisa: { type: Number, default: 0, min: 0 },
    principalAction: { type: String, enum: ["return", "consumed"], default: "consumed" },
    payoutCurrency: { type: String, enum: ["wallet_pkr", "reward_credit"], default: "wallet_pkr" },
    settlementMode: { type: String, enum: ["auto_accrual", "manual_claim"], default: "auto_accrual" },
    status: { type: String, enum: ["active", "completed", "cancelled"], default: "active", index: true },
    activatedAt: { type: Date, default: () => new Date(), index: true },
    lastClaimedAt: { type: Date, default: null },
    nextEligibleAt: { type: Date, required: true, index: true },
    maturesAt: { type: Date, required: true },
    completedAt: { type: Date, default: null },
  },
  { versionKey: false }
);
ParrotPositionSchema.index({ userId: 1, status: 1, activatedAt: -1 });
ParrotPositionSchema.index({ status: 1, nextEligibleAt: 1 });

export interface NetworkRewardDoc {
  _id: string;
  earnerUserId: string;
  sourceUserId: string;
  sourceEventType: "deposit_approve" | "parrot_activate";
  sourceRefId: string;
  level: number;
  ratePct: number;
  baseAmountPaisa: number;
  rewardPaisa: number;
  status: "credited" | "skipped_unqualified" | "skipped_inactive_level";
  skipReason?: string;
  ledgerEntryId?: string;
  createdAt: Date;
}

const NetworkRewardSchema = new Schema<NetworkRewardDoc>(
  {
    _id: { type: String, required: true },
    earnerUserId: { type: String, required: true, index: true },
    sourceUserId: { type: String, required: true, index: true },
    sourceEventType: { type: String, enum: ["deposit_approve", "parrot_activate"], required: true },
    sourceRefId: { type: String, required: true },
    level: { type: Number, required: true, min: 1, max: 10 },
    ratePct: { type: Number, required: true, min: 0 },
    baseAmountPaisa: { type: Number, required: true, min: 0 },
    rewardPaisa: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ["credited", "skipped_unqualified", "skipped_inactive_level"],
      default: "credited",
    },
    skipReason: { type: String, default: "" },
    ledgerEntryId: { type: String, default: "" },
    createdAt: { type: Date, default: () => new Date(), index: true },
  },
  { versionKey: false }
);
NetworkRewardSchema.index({ sourceEventType: 1, sourceRefId: 1, earnerUserId: 1, level: 1 }, { unique: true });

export interface TeamRewardClaimDoc {
  _id: string;
  earnerUserId: string;
  milestoneId: string;
  milestoneTitle: string;
  targetPaisa: number;
  achievedInvestmentPaisa: number;
  rewardPaisa: number;
  basis: "approved_deposits" | "parrot_activations";
  triggerEventId: string;
  ledgerEntryId: string;
  awardedAt: Date;
}

const TeamRewardClaimSchema = new Schema<TeamRewardClaimDoc>(
  {
    _id: { type: String, required: true },
    earnerUserId: { type: String, required: true, index: true },
    milestoneId: { type: String, required: true, index: true },
    milestoneTitle: { type: String, required: true, trim: true },
    targetPaisa: { type: Number, required: true, min: 0 },
    achievedInvestmentPaisa: { type: Number, required: true, min: 0 },
    rewardPaisa: { type: Number, required: true, min: 1 },
    basis: { type: String, enum: ["approved_deposits", "parrot_activations"], required: true },
    triggerEventId: { type: String, default: "" },
    ledgerEntryId: { type: String, required: true },
    awardedAt: { type: Date, default: () => new Date(), index: true },
  },
  { versionKey: false }
);
TeamRewardClaimSchema.index({ earnerUserId: 1, milestoneId: 1 }, { unique: true });

function getModel<T>(name: string, schema: Schema<T>): Model<T> {
  return (mongoose.models[name] as Model<T>) || mongoose.model<T>(name, schema);
}

export const Models = {
  User: () => getModel<UserDoc>("User", UserSchema),
  Wallet: () => getModel<WalletDoc>("Wallet", WalletSchema),
  DepositRequest: () => getModel<DepositRequestDoc>("DepositRequest", DepositRequestSchema),
  WithdrawalRequest: () => getModel<WithdrawalRequestDoc>("WithdrawalRequest", WithdrawalRequestSchema),
  LedgerEntry: () => getModel<LedgerEntryDoc>("LedgerEntry", LedgerEntrySchema),
  PromoCode: () => getModel<PromoCodeDoc>("PromoCode", PromoCodeSchema),
  PromoRedemption: () => getModel<PromoRedemptionDoc>("PromoRedemption", PromoRedemptionSchema),
  Giveaway: () => getModel<GiveawayDoc>("Giveaway", GiveawaySchema),
  ParrotPosition: () => getModel<ParrotPositionDoc>("ParrotPosition", ParrotPositionSchema),
  NetworkReward: () => getModel<NetworkRewardDoc>("NetworkReward", NetworkRewardSchema),
  TeamRewardClaim: () => getModel<TeamRewardClaimDoc>("TeamRewardClaim", TeamRewardClaimSchema),
  SupportTicket: () => getModel<SupportTicketDoc>("SupportTicket", SupportTicketSchema),
  Announcement: () => getModel<AnnouncementDoc>("Announcement", AnnouncementSchema),
  AuditLog: () => getModel<AuditLogDoc>("AuditLog", AuditLogSchema),
  PlatformSetting: () => getModel<PlatformSettingDoc>("PlatformSetting", PlatformSettingSchema),
};
