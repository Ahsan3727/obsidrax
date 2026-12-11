import { z } from "zod";

export interface ParrotConcept {
  id: number;
  name: string;
  minPkr: number;
  maxPkr: number;
  recommendedContiguousRange: string;
  dailySamplePct: number;
  days: number;
  colour: string;
  parrotEmoji: string;
  eggEmoji: string;
  tierLabel: string;
  enabled?: boolean;
}

export interface NetworkLevelConcept {
  level: string;
  relationship: string;
  sampleRatePct: number;
  sampleNodes: number;
  enabled?: boolean;
}

export function formatTierRange(minPkr: number, maxPkr: number): string {
  return `PKR ${minPkr.toLocaleString("en-PK")} – ${maxPkr.toLocaleString("en-PK")}`;
}

export const PARROT_CONCEPTS: ParrotConcept[] = [
  {
    id: 1,
    name: "Parrot 01",
    minPkr: 350,
    maxPkr: 9999,
    recommendedContiguousRange: "PKR 350 – 9,999",
    dailySamplePct: 5,
    days: 30,
    colour: "#16a085",
    parrotEmoji: "🦜",
    eggEmoji: "🥚",
    tierLabel: "Starter tier",
    enabled: true,
  },
  {
    id: 2,
    name: "Parrot 02",
    minPkr: 10000,
    maxPkr: 49999,
    recommendedContiguousRange: "PKR 10,000 – 49,999",
    dailySamplePct: 6.5,
    days: 30,
    colour: "#4361ee",
    parrotEmoji: "🦚",
    eggEmoji: "🪺",
    tierLabel: "Standard tier",
    enabled: true,
  },
  {
    id: 3,
    name: "Parrot 03",
    minPkr: 50000,
    maxPkr: 349999,
    recommendedContiguousRange: "PKR 50,000 – 349,999",
    dailySamplePct: 7.5,
    days: 30,
    colour: "#f39c12",
    parrotEmoji: "🦜",
    eggEmoji: "💠",
    tierLabel: "Advanced tier",
    enabled: true,
  },
  {
    id: 4,
    name: "Parrot 04",
    minPkr: 350000,
    maxPkr: 1555550,
    recommendedContiguousRange: "PKR 350,000 – 1,555,550",
    dailySamplePct: 8.5,
    days: 30,
    colour: "#d63384",
    parrotEmoji: "🦅",
    eggEmoji: "✨",
    tierLabel: "Flagship tier",
    enabled: true,
  },
];

export const NETWORK_LEVELS: NetworkLevelConcept[] = [
  { level: "Level 01", relationship: "Direct referrals", sampleRatePct: 11, sampleNodes: 2, enabled: true },
  { level: "Level 02", relationship: "2nd-tier downline", sampleRatePct: 4, sampleNodes: 3, enabled: true },
  { level: "Level 03", relationship: "3rd-tier downline", sampleRatePct: 3, sampleNodes: 2, enabled: true },
  { level: "Level 04", relationship: "4th-tier downline", sampleRatePct: 2, sampleNodes: 2, enabled: true },
  { level: "Level 05", relationship: "5th-tier downline", sampleRatePct: 1, sampleNodes: 1, enabled: true },
];

export const ParrotTierItemSchema = z
  .object({
    id: z.number().int().min(1).max(100).optional(),
    name: z.string().trim().min(2, "Tier name must be 2–40 chars").max(40),
    minPkr: z.number().int().min(100, "Minimum tier price is PKR 100").max(100_000_000),
    maxPkr: z.number().int().min(101).max(100_000_000),
    dailySamplePct: z.number().min(0.1, "Daily rate must be > 0%").max(50, "Daily rate cannot exceed 50%"),
    days: z.number().int().min(1, "Cycle must be at least 1 day").max(3650, "Cycle cannot exceed 3650 days"),
    colour: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, "Use valid 6-digit hex color (e.g. #4361ee)"),
    parrotEmoji: z.string().trim().min(1).max(8).default("🦜"),
    eggEmoji: z.string().trim().min(1).max(8).default("🥚"),
    tierLabel: z.string().trim().min(2).max(32).default("Custom tier"),
    enabled: z.boolean().default(true),
  })
  .refine((t) => t.maxPkr > t.minPkr, {
    message: "Max price must be greater than min price",
    path: ["maxPkr"],
  });

export const ParrotTiersArraySchema = z
  .array(ParrotTierItemSchema)
  .min(1, "Keep at least 1 Parrot tier")
  .max(12, "Maximum 12 Parrot tiers allowed")
  .superRefine((tiers, ctx) => {
    const enabledSorted = tiers
      .map((t, idx) => ({ ...t, idx }))
      .filter((t) => t.enabled !== false)
      .sort((a, b) => a.minPkr - b.minPkr);

    if (enabledSorted.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "At least one Parrot tier must remain active",
      });
      return;
    }

    for (let i = 1; i < enabledSorted.length; i++) {
      const prev = enabledSorted[i - 1]!;
      const cur = enabledSorted[i]!;
      if (cur.minPkr <= prev.maxPkr) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Price overlap between "${prev.name}" (max ${prev.maxPkr}) and "${cur.name}" (min ${cur.minPkr})`,
        });
      }
    }
  });

export const NetworkLevelItemSchema = z.object({
  level: z.string().trim().min(2).max(24).optional(),
  relationship: z.string().trim().min(2, "Description must be 2–40 chars").max(40),
  sampleRatePct: z.number().min(0, "Rate cannot be negative").max(50, "Single level rate cannot exceed 50%"),
  sampleNodes: z.number().int().min(1).max(10).default(1),
  enabled: z.boolean().default(true),
});

export const NetworkLevelsArraySchema = z
  .array(NetworkLevelItemSchema)
  .min(1, "Keep at least 1 Team Network level")
  .max(10, "Maximum 10 Team Network levels allowed")
  .superRefine((levels, ctx) => {
    const active = levels.filter((l) => l.enabled !== false);
    if (active.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "At least one Team Network level must remain active",
      });
      return;
    }
    const totalPct = active.reduce((acc, l) => acc + l.sampleRatePct, 0);
    if (totalPct > 100) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Combined active rate (${totalPct.toFixed(2)}%) cannot exceed 100%`,
      });
    }
  });

export function normalizeParrotTiers(raw: z.infer<typeof ParrotTiersArraySchema>): ParrotConcept[] {
  return [...raw]
    .sort((a, b) => a.minPkr - b.minPkr)
    .map((t, i) => ({
      id: i + 1,
      name: t.name.trim(),
      minPkr: Math.round(t.minPkr),
      maxPkr: Math.round(t.maxPkr),
      recommendedContiguousRange: formatTierRange(Math.round(t.minPkr), Math.round(t.maxPkr)),
      dailySamplePct: Math.round(t.dailySamplePct * 100) / 100,
      days: Math.round(t.days),
      colour: t.colour.toLowerCase(),
      parrotEmoji: t.parrotEmoji.trim() || "🦜",
      eggEmoji: t.eggEmoji.trim() || "🥚",
      tierLabel: t.tierLabel.trim() || "Tier",
      enabled: t.enabled !== false,
    }));
}

export function normalizeNetworkLevels(raw: z.infer<typeof NetworkLevelsArraySchema>): NetworkLevelConcept[] {
  return raw.map((l, i) => ({
    level: `Level ${String(i + 1).padStart(2, "0")}`,
    relationship: l.relationship.trim(),
    sampleRatePct: Math.round(l.sampleRatePct * 100) / 100,
    sampleNodes: l.sampleNodes ?? 1,
    enabled: l.enabled !== false,
  }));
}

export const BANK_OPTIONS = [
  "HBL",
  "UBL",
  "MCB",
  "Allied Bank",
  "Bank Alfalah",
  "Standard Chartered",
  "Faysal Bank",
  "JazzCash",
  "EasyPaisa",
  "SadaPay",
  "NayaPay",
  "Other",
] as const;

export interface DepositAccountConfig {
  id: string;
  bankName: string;
  accountTitle: string;
  accountNumber: string;
  iban?: string;
  instructions?: string;
  enabled: boolean;
}

export const DepositAccountItemSchema = z.object({
  id: z.string().trim().max(64).optional(),
  bankName: z.string().trim().min(2, "Select or enter bank/wallet name").max(40),
  accountTitle: z.string().trim().min(2, "Account holder title is required").max(80),
  accountNumber: z.string().trim().min(4, "Account / mobile number is required").max(40),
  iban: z.string().trim().max(40).optional().default(""),
  instructions: z.string().trim().max(180).optional().default(""),
  enabled: z.boolean().default(true),
});

export const DepositAccountsArraySchema = z
  .array(DepositAccountItemSchema)
  .max(12, "Maximum 12 receiving deposit accounts allowed");

export function normalizeDepositAccounts(
  raw: z.infer<typeof DepositAccountsArraySchema>
): DepositAccountConfig[] {
  const seen = new Set<string>();
  return raw.map((acc, idx) => {
    let id = acc.id?.trim() || `DA-${idx + 1}`;
    while (seen.has(id)) {
      id = `DA-${idx + 1}-${seen.size + 1}`;
    }
    seen.add(id);
    return {
      id,
      bankName: acc.bankName.trim(),
      accountTitle: acc.accountTitle.trim(),
      accountNumber: acc.accountNumber.trim(),
      iban: (acc.iban ?? "").trim(),
      instructions: (acc.instructions ?? "").trim(),
      enabled: acc.enabled !== false,
    };
  });
}

export function normalizePhoneDigits(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

export interface TeamRewardMilestoneConfig {
  id: string;
  title: string;
  targetTeamInvestmentPkr: number;
  rewardPkr: number;
  maxLevelDepth: number; // 0 = all active Team Network levels
  colour: string;
  icon: string;
  enabled: boolean;
}

export const TeamRewardMilestoneItemSchema = z.object({
  id: z.string().trim().max(64).optional(),
  title: z.string().trim().min(2, "Milestone title is required").max(50),
  targetTeamInvestmentPkr: z
    .number()
    .int()
    .min(100, "Target team investment must be at least PKR 100")
    .max(1_000_000_000),
  rewardPkr: z.number().int().min(1, "Reward amount must be at least PKR 1").max(10_000_000),
  maxLevelDepth: z.number().int().min(0).max(10).default(0),
  colour: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, "Use valid 6-digit hex color")
    .default("#16a085"),
  icon: z.string().trim().min(1).max(8).default("🏆"),
  enabled: z.boolean().default(true),
});

export const TeamRewardMilestonesArraySchema = z
  .array(TeamRewardMilestoneItemSchema)
  .max(15, "Maximum 15 team reward milestones allowed");

export function normalizeTeamRewardMilestones(
  raw: z.infer<typeof TeamRewardMilestonesArraySchema>
): TeamRewardMilestoneConfig[] {
  const seen = new Set<string>();
  return [...raw]
    .sort((a, b) => a.targetTeamInvestmentPkr - b.targetTeamInvestmentPkr)
    .map((m, idx) => {
      let id = m.id?.trim() || `TR-${Date.now().toString(36).toUpperCase()}-${idx + 1}`;
      while (seen.has(id)) {
        id = `${id}-${seen.size + 1}`;
      }
      seen.add(id);
      return {
        id,
        title: m.title.trim(),
        targetTeamInvestmentPkr: Math.round(m.targetTeamInvestmentPkr),
        rewardPkr: Math.round(m.rewardPkr),
        maxLevelDepth: Math.max(0, Math.min(10, Math.round(m.maxLevelDepth ?? 0))),
        colour: m.colour.toLowerCase(),
        icon: m.icon.trim() || "🏆",
        enabled: m.enabled !== false,
      };
    });
}

export const FAQ_ITEMS = [
  {
    q: "How do deposits and receipt verification work?",
    a: "Send funds to the designated transfer account, submit the transaction reference and upload your receipt photo. Receipts are stored privately via authenticated upload signing and reviewed by Finance/Owner staff before crediting your wallet.",
  },
  {
    q: "How do withdrawals and balance holds work?",
    a: "When you request a withdrawal, the requested amount is atomically moved into a temporary hold inside a database transaction to prevent duplicate requests. Once settled, the bank reference is recorded; if rejected, the full held amount returns to your available balance.",
  },
  {
    q: "How do Parrot Lab tiers and Team Network referrals work?",
    a: "Parrot Lab allows you to purchase active tiers from your verified PKR deposit balance. Daily yields accrue automatically at your tier rate every 24 hours, and you manually collect accrued tier yields into your withdrawable wallet balance. Team Network rewards active Level 01–N uplines when qualifying downline deposits or tier activations occur.",
  },
  {
    q: "Do giveaways require any purchase or deposit?",
    a: "Giveaways may offer free entry, require verified approved deposits to qualify (keeping your deposit in your wallet), or deduct an entry ticket fee from your wallet balance. Any paid entries are refunded atomically if a giveaway is cancelled before drawing, and winners are drawn server-side using crypto.randomInt.",
  },
  {
    q: "How do I contact support?",
    a: "Open the Support section on your member dashboard to create a ticket and chat directly with our support team.",
  },
];

export function formatPkr(paisa: number): string {
  const whole = Math.round(paisa) / 100;
  return `PKR ${whole.toLocaleString("en-PK", {
    minimumFractionDigits: whole % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export const DAY_DURATION_MS = 86_400_000;

export interface ParrotAccrualSnapshot {
  elapsedDays: number;
  daysEarned: number;
  claimableDays: number;
  claimablePaisa: number;
  remainingDays: number;
  nextYieldAt: string | null;
  progressPct: number;
  isMatured: boolean;
}

/**
 * Pure deterministic calculation of accrued/claimable Parrot yields shared across
 * transactional server claims and live UI countdowns.
 */
export function computeParrotAccrualState(
  pos: {
    status: "active" | "completed" | "cancelled";
    activatedAt: Date | string;
    nextEligibleAt: Date | string;
    totalDays: number;
    daysClaimed: number;
    dailyPayoutPaisa: number;
    settlementMode?: "auto_accrual" | "manual_claim";
  },
  nowMs: number = Date.now()
): ParrotAccrualSnapshot {
  const totalDays = Math.max(1, pos.totalDays);
  const claimed = Math.max(0, Math.min(totalDays, pos.daysClaimed));
  const activatedMs = new Date(pos.activatedAt).getTime();
  const nextEligibleMs = new Date(pos.nextEligibleAt).getTime();

  if (pos.status !== "active" || claimed >= totalDays) {
    return {
      elapsedDays: claimed,
      daysEarned: claimed,
      claimableDays: 0,
      claimablePaisa: 0,
      remainingDays: 0,
      nextYieldAt: null,
      progressPct: claimed >= totalDays ? 100 : Math.round((claimed / totalDays) * 100),
      isMatured: claimed >= totalDays,
    };
  }

  const mode = pos.settlementMode ?? "auto_accrual";
  const elapsedWhole = Math.max(0, Math.floor((nowMs - activatedMs) / DAY_DURATION_MS));
  const daysEarned =
    mode === "auto_accrual"
      ? Math.min(totalDays, elapsedWhole)
      : Math.min(totalDays, claimed + (nowMs >= nextEligibleMs ? 1 : 0));

  const claimableDays = Math.max(0, daysEarned - claimed);
  const claimablePaisa = claimableDays * Math.max(0, pos.dailyPayoutPaisa);
  const remainingDays = Math.max(0, totalDays - claimed);

  const nextMilestoneIndex = daysEarned + 1;
  const nextYieldMs =
    mode === "auto_accrual"
      ? activatedMs + nextMilestoneIndex * DAY_DURATION_MS
      : nowMs >= nextEligibleMs
        ? null
        : nextEligibleMs;

  const isMatured = daysEarned >= totalDays;
  return {
    elapsedDays: Math.min(totalDays, elapsedWhole),
    daysEarned,
    claimableDays,
    claimablePaisa,
    remainingDays,
    nextYieldAt: isMatured && mode === "auto_accrual" ? null : nextYieldMs ? new Date(nextYieldMs).toISOString() : null,
    progressPct: Math.min(100, Math.round((daysEarned / totalDays) * 100)),
    isMatured,
  };
}

export const DEFAULT_WHATSAPP_TITLE = "OBSIDRAX Official WhatsApp Community";
export const DEFAULT_WHATSAPP_SUBTITLE =
  "Get instant payout alerts, giveaway drops, promo codes, and direct community announcements.";

const ALLOWED_WHATSAPP_HOSTS = new Set(["chat.whatsapp.com", "whatsapp.com", "www.whatsapp.com", "wa.me"]);

/**
 * Validate and normalize a WhatsApp Community, Group, Channel, or wa.me invite URL.
 * Empty string clears the link; non-empty values must target an official WhatsApp domain over HTTPS.
 */
export function normalizeWhatsappCommunityUrl(
  raw?: string | null
): { ok: true; url: string } | { ok: false; error: string } {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return { ok: true, url: "" };
  if (trimmed.length > 300 || /\s/.test(trimmed)) {
    return { ok: false, error: "WhatsApp link cannot contain spaces or exceed 300 characters." };
  }

  let candidate = trimmed;
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(candidate)) {
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(candidate)) {
      return {
        ok: false,
        error: "Enter a valid WhatsApp invite link (e.g. https://chat.whatsapp.com/... or https://whatsapp.com/channel/...).",
      };
    }
    candidate = `https://${candidate}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return {
      ok: false,
      error: "Enter a valid WhatsApp invite link (e.g. https://chat.whatsapp.com/...).",
    };
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { ok: false, error: "WhatsApp link must use https://." };
  }

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_WHATSAPP_HOSTS.has(host)) {
    return {
      ok: false,
      error: "Only official WhatsApp URLs are allowed (chat.whatsapp.com, whatsapp.com, or wa.me).",
    };
  }

  const path = parsed.pathname.replace(/^\/+|\/+$/g, "");
  if (!path) {
    return {
      ok: false,
      error: "Include your full WhatsApp community invite or channel path after the domain.",
    };
  }

  parsed.protocol = "https:";
  return { ok: true, url: parsed.toString() };
}
