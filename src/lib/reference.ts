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
}

export interface NetworkLevelConcept {
  level: string;
  relationship: string;
  sampleRatePct: number;
  sampleNodes: number;
}

/**
 * Informational-only Parrot Lab concepts ported from the visual prototypes.
 * Note: The original prototype ranges had gaps (9,951–10,549 and 49,551–49,999) and an overlap at 350,000.
 * Both the original display figures and recommended contiguous bounds are documented here.
 */
export const PARROT_CONCEPTS: ParrotConcept[] = [
  {
    id: 1,
    name: "Parrot 01",
    minPkr: 350,
    maxPkr: 9950,
    recommendedContiguousRange: "PKR 350 – 9,999",
    dailySamplePct: 5,
    days: 30,
    colour: "#16a085",
    parrotEmoji: "🦜",
    eggEmoji: "🥚",
    tierLabel: "Starter concept",
  },
  {
    id: 2,
    name: "Parrot 02",
    minPkr: 10550,
    maxPkr: 49550,
    recommendedContiguousRange: "PKR 10,000 – 49,999",
    dailySamplePct: 6.5,
    days: 30,
    colour: "#4361ee",
    parrotEmoji: "🦚",
    eggEmoji: "🪺",
    tierLabel: "Standard concept",
  },
  {
    id: 3,
    name: "Parrot 03",
    minPkr: 50000,
    maxPkr: 350000,
    recommendedContiguousRange: "PKR 50,000 – 349,999",
    dailySamplePct: 7.5,
    days: 30,
    colour: "#f39c12",
    parrotEmoji: "🦜",
    eggEmoji: "💠",
    tierLabel: "Advanced concept",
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
    tierLabel: "Flagship concept",
  },
];

/** Informational-only 5-level network structure (display only; no commission payouts active). */
export const NETWORK_LEVELS: NetworkLevelConcept[] = [
  { level: "Level 01", relationship: "Direct referrals", sampleRatePct: 11, sampleNodes: 2 },
  { level: "Level 02", relationship: "2nd-tier downline", sampleRatePct: 4, sampleNodes: 3 },
  { level: "Level 03", relationship: "3rd-tier downline", sampleRatePct: 3, sampleNodes: 2 },
  { level: "Level 04", relationship: "4th-tier downline", sampleRatePct: 2, sampleNodes: 2 },
  { level: "Level 05", relationship: "5th-tier downline", sampleRatePct: 1, sampleNodes: 1 },
];

export const FAQ_ITEMS = [
  {
    q: "Are deposits, withdrawals, or real-money payouts active?",
    a: "No. Financial ledger, deposit collection, and withdrawal payout flows are intentionally gated in Phase 5 pending business-model and regulatory clearance.",
  },
  {
    q: "Are Parrot Lab rates or Team Network percentages real returns?",
    a: "No. Both Parrot Lab and Team Network are informational/reference UI displays only. No automated daily ROI or referral cash commission is calculated or paid.",
  },
  {
    q: "Do giveaways require any purchase or deposit?",
    a: "No. All giveaways are strictly free to enter for eligible verified members, with random selection executed server-side using crypto.randomInt.",
  },
  {
    q: "How do I contact support?",
    a: "Use the Support tab on your member dashboard to open a ticket directly with the support team.",
  },
];
