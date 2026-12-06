import assert from "node:assert/strict";
import test from "node:test";
import { extractMongoDbName, getEnvStatus } from "../src/lib/env";
import { can, isAdminRole } from "../src/lib/rbac";
import {
  NETWORK_LEVELS,
  NetworkLevelsArraySchema,
  PARROT_CONCEPTS,
  ParrotTiersArraySchema,
  normalizeNetworkLevels,
  normalizeParrotTiers,
} from "../src/lib/reference";
import { checkRateLimit, hashPassword, verifyPassword } from "../src/lib/security";
import { createAuthenticatedUploadSignature, isValidObsidraxPublicId } from "../src/lib/cloudinary";
import { buildOtpAuthUri, generateTotpCode, generateTotpSecret, verifyTotpCode } from "../src/lib/totp";
import { Store } from "../src/lib/store";

test("extractMongoDbName parses Atlas shard and SRV URIs safely", () => {
  assert.equal(
    extractMongoDbName("mongodb+srv://user:pass@cluster.mongodb.net/obsidrax?retryWrites=true"),
    "obsidrax"
  );
  assert.equal(
    extractMongoDbName("mongodb://u:p@h1:27017,h2:27017/gss_collection?ssl=true&authSource=admin"),
    "gss_collection"
  );
});

test("env guard blocks writing to gss_collection and keeps sandbox mode", () => {
  const prevUri = process.env.MONGODB_URI;
  const prevAllow = process.env.OBSIDRAX_ALLOW_SHARED_DB;
  process.env.MONGODB_URI = "mongodb://u:p@localhost:27017/gss_collection";
  delete process.env.OBSIDRAX_ALLOW_SHARED_DB;

  const status = getEnvStatus();
  assert.equal(status.storageMode, "sandbox");
  assert.ok(status.dbBlockedReason?.includes("gss_collection"));

  if (prevUri !== undefined) process.env.MONGODB_URI = prevUri;
  else delete process.env.MONGODB_URI;
  if (prevAllow !== undefined) process.env.OBSIDRAX_ALLOW_SHARED_DB = prevAllow;
});

test("RBAC enforces owner, finance, support, and member permissions", () => {
  assert.equal(isAdminRole("owner"), true);
  assert.equal(isAdminRole("member"), false);
  assert.equal(can("owner", "settings"), true);
  assert.equal(can("owner", "parrot.edit"), true);
  assert.equal(can("owner", "network.edit"), true);
  assert.equal(can("finance", "settings"), false);
  assert.equal(can("finance", "promo"), true);
  assert.equal(can("finance", "parrot"), true);
  assert.equal(can("finance", "network"), true);
  assert.equal(can("finance", "parrot.edit"), false);
  assert.equal(can("finance", "network.edit"), false);
  assert.equal(can("support", "support"), true);
  assert.equal(can("support", "users.edit"), false);
  assert.equal(can("support", "parrot"), true);
  assert.equal(can("support", "network"), true);
  assert.equal(can("support", "parrot.edit"), false);
  assert.equal(can("support", "network.edit"), false);
  assert.equal(can("member", "dash"), false);
  assert.equal(can("member", "parrot.edit"), false);
  assert.equal(can("member", "network.edit"), false);
});

test("password hashing and verification work with bcrypt", async () => {
  const hash = await hashPassword("StrongPass#2026");
  assert.notEqual(hash, "StrongPass#2026");
  assert.equal(await verifyPassword("StrongPass#2026", hash), true);
  assert.equal(await verifyPassword("wrong", hash), false);
});

test("RFC 6238 TOTP generation and verification work accurately", () => {
  const secret = generateTotpSecret();
  const uri = buildOtpAuthUri({ secret, accountName: "admin@obsidrax.example" });
  assert.ok(uri.startsWith("otpauth://totp/OBSIDRAX"));
  const now = Date.now();
  const code = generateTotpCode(secret, now);
  assert.equal(code.length, 6);
  assert.equal(verifyTotpCode(secret, code, 1, now), true);
  assert.equal(verifyTotpCode(secret, "000000", 0, now) && code !== "000000", false);
});

test("rate limiter blocks excessive calls inside window", () => {
  const key = `test-limit-${Date.now()}`;
  assert.equal(checkRateLimit(key, 2, 60_000).allowed, true);
  assert.equal(checkRateLimit(key, 2, 60_000).allowed, true);
  assert.equal(checkRateLimit(key, 2, 60_000).allowed, false);
});

test("Cloudinary upload signer forces authenticated delivery type", () => {
  const prevName = process.env.CLOUDINARY_CLOUD_NAME;
  const prevKey = process.env.CLOUDINARY_API_KEY;
  const prevSec = process.env.CLOUDINARY_API_SECRET;
  process.env.CLOUDINARY_CLOUD_NAME = "demo_cloud";
  process.env.CLOUDINARY_API_KEY = "12345";
  process.env.CLOUDINARY_API_SECRET = "secret_key";

  const signed = createAuthenticatedUploadSignature("deposit_receipt");
  assert.equal(signed.type, "authenticated");
  assert.equal(signed.folder, "obsidrax/deposit_receipt");
  assert.equal(signed.signature.length, 40);
  assert.equal(isValidObsidraxPublicId("obsidrax/deposit_receipt/rec_12345"), true);
  assert.equal(isValidObsidraxPublicId("../other/hack"), false);

  if (prevName !== undefined) process.env.CLOUDINARY_CLOUD_NAME = prevName;
  else delete process.env.CLOUDINARY_CLOUD_NAME;
  if (prevKey !== undefined) process.env.CLOUDINARY_API_KEY = prevKey;
  else delete process.env.CLOUDINARY_API_KEY;
  if (prevSec !== undefined) process.env.CLOUDINARY_API_SECRET = prevSec;
  else delete process.env.CLOUDINARY_API_SECRET;
});

test("sandbox store supports direct registration, double-entry deposit/withdrawal ledger, promo redeem, and TOTP 2FA", async () => {
  const unique = Date.now().toString().slice(-6);
  const uname = `tester_${unique}`;
  assert.equal(await Store.isUsernameAvailable(uname), true);

  const reg = await Store.registerMember({
    name: "Test Member",
    username: uname,
    email: `${uname}@example.pk`,
    phone: "+92 300 1234567",
    password: "MemberPass#2026",
  });
  assert.equal(reg.ok, true);
  if (!reg.ok) return;
  assert.equal(reg.user.status, "active");
  assert.equal(await Store.isUsernameAvailable(uname), false);

  // Deposit creation + Admin approval (1% default fee on 1000 PKR -> 990 PKR = 99,000 paisa)
  const depRes = await Store.createDepositRequest({
    userId: reg.user.id,
    bankName: "HBL",
    accountName: "Test Member",
    accountNumber: "03001234567",
    txRef: `TXTEST${unique}`,
    amountPkr: 1000,
    receiptPublicId: `obsidrax/deposit_receipt/test_${unique}`,
    receiptFormat: "png",
  });
  assert.equal(depRes.ok, true);
  if (!depRes.ok) return;

  const approved = await Store.reviewDeposit(depRes.deposit.id, "approve", "Verified bank slip", {
    name: "Owner Admin",
    role: "owner",
  });
  assert.equal(approved.ok, true);
  const wAfterDep = await Store.getWallet(reg.user.id);
  assert.equal(wAfterDep.balancePaisa, 99000);

  // Duplicate approval must fail cleanly
  const dupApprove = await Store.reviewDeposit(depRes.deposit.id, "approve", "", {
    name: "Owner Admin",
    role: "owner",
  });
  assert.equal(dupApprove.ok, false);

  // Withdrawal atomic balance hold & insufficient guard
  const overWd = await Store.createWithdrawalRequest({
    userId: reg.user.id,
    bankName: "UBL",
    accountName: "Test Member",
    accountNumber: "PK00UNIL0000123",
    amountPkr: 2000,
  });
  assert.equal(overWd.ok, false);

  const wdRes = await Store.createWithdrawalRequest({
    userId: reg.user.id,
    bankName: "UBL",
    accountName: "Test Member",
    accountNumber: "PK00UNIL0000123",
    amountPkr: 500,
  });
  assert.equal(wdRes.ok, true);
  if (!wdRes.ok) return;

  const wDuringHold = await Store.getWallet(reg.user.id);
  assert.equal(wDuringHold.balancePaisa, 49000);
  assert.equal(wDuringHold.heldPaisa, 50000);

  const wdApproved = await Store.reviewWithdrawal(wdRes.withdrawal.id, "approve", `REF-${unique}`, "Paid", {
    name: "Owner Admin",
    role: "owner",
  });
  assert.equal(wdApproved.ok, true);
  const wAfterWd = await Store.getWallet(reg.user.id);
  assert.equal(wAfterWd.balancePaisa, 49000);
  assert.equal(wAfterWd.heldPaisa, 0);
  assert.equal(wAfterWd.totalWithdrawnPaisa, 50000);

  // Promo redemption credits fixed voucher once
  const promoRedeem = await Store.redeemPromoCode("WELCOME100", reg.user.id);
  assert.equal(promoRedeem.ok, true);
  const promoRedeemDup = await Store.redeemPromoCode("WELCOME100", reg.user.id);
  assert.equal(promoRedeemDup.ok, false);

  // TOTP flow on user
  const setup = await Store.setupTotp(reg.user.id);
  assert.ok(setup?.secret);
  const code = generateTotpCode(setup!.secret);
  const enabled = await Store.enableTotp(reg.user.id, code);
  assert.equal(enabled.ok, true);

  await assert.rejects(
    () => Store.authenticateUser(uname, "MemberPass#2026"),
    /TOTP_REQUIRED/
  );
  const authedWithTotp = await Store.authenticateUser(uname, "MemberPass#2026", code);
  assert.ok(authedWithTotp);

  // Password change & support ticket
  const pwRes = await Store.changePassword(reg.user.id, "MemberPass#2026", "NewPass#2026!");
  assert.equal(pwRes.ok, true);

  const ticket = await Store.createTicket(reg.user.id, "Test question", "Checking support workflow");
  assert.equal(ticket.status, "open");
});

test("ParrotTiersArraySchema and NetworkLevelsArraySchema validate constraints and normalize cleanly", () => {
  // Custom unordered tiers sort and normalize properly
  const rawTiers = ParrotTiersArraySchema.parse([
    {
      name: "Pro Tier",
      minPkr: 15000,
      maxPkr: 50000,
      dailySamplePct: 7.25,
      days: 45,
      colour: "#2B6CB0",
      parrotEmoji: "🦅",
      eggEmoji: "✨",
      tierLabel: "Pro",
      enabled: true,
    },
    {
      name: "Entry Tier",
      minPkr: 500,
      maxPkr: 14999,
      dailySamplePct: 4.5,
      days: 20,
      colour: "#16A085",
      parrotEmoji: "🦜",
      eggEmoji: "🥚",
      tierLabel: "Starter",
      enabled: true,
    },
  ]);

  const normalizedTiers = normalizeParrotTiers(rawTiers);
  assert.equal(normalizedTiers.length, 2);
  assert.equal(normalizedTiers[0]!.id, 1);
  assert.equal(normalizedTiers[0]!.name, "Entry Tier");
  assert.equal(normalizedTiers[0]!.recommendedContiguousRange, "PKR 500 – 14,999");
  assert.equal(normalizedTiers[0]!.colour, "#16a085");
  assert.equal(normalizedTiers[1]!.id, 2);
  assert.equal(normalizedTiers[1]!.days, 45);

  // Reject inverted min/max
  assert.equal(
    ParrotTiersArraySchema.safeParse([
      { ...rawTiers[1]!, minPkr: 5000, maxPkr: 5000 },
    ]).success,
    false
  );

  // Reject overlapping enabled tiers
  assert.equal(
    ParrotTiersArraySchema.safeParse([
      { ...rawTiers[1]!, minPkr: 500, maxPkr: 10000 },
      { ...rawTiers[0]!, minPkr: 10000, maxPkr: 50000 },
    ]).success,
    false
  );

  // Reject invalid hex color or <1 day
  assert.equal(
    ParrotTiersArraySchema.safeParse([
      { ...rawTiers[1]!, colour: "not-hex" },
    ]).success,
    false
  );
  assert.equal(
    ParrotTiersArraySchema.safeParse([
      { ...rawTiers[1]!, days: 0 },
    ]).success,
    false
  );

  // Dynamic 7-level network normalization
  const rawLevels = NetworkLevelsArraySchema.parse([
    { relationship: "Direct invites", sampleRatePct: 12, enabled: true },
    { relationship: "2nd tier", sampleRatePct: 5, enabled: true },
    { relationship: "3rd tier", sampleRatePct: 3, enabled: true },
    { relationship: "4th tier", sampleRatePct: 2, enabled: true },
    { relationship: "5th tier", sampleRatePct: 1, enabled: true },
    { relationship: "6th tier", sampleRatePct: 1, enabled: true },
    { relationship: "7th tier", sampleRatePct: 0.5, enabled: true },
  ]);
  const normalizedLevels = normalizeNetworkLevels(rawLevels);
  assert.equal(normalizedLevels.length, 7);
  assert.equal(normalizedLevels[5]!.level, "Level 06");
  assert.equal(normalizedLevels[6]!.level, "Level 07");
  assert.equal(normalizedLevels[6]!.sampleRatePct, 0.5);

  // Reject >50% single level or >100% combined active rate
  assert.equal(
    NetworkLevelsArraySchema.safeParse([
      { relationship: "Level 1", sampleRatePct: 55, enabled: true },
    ]).success,
    false
  );
  assert.equal(
    NetworkLevelsArraySchema.safeParse([
      { relationship: "L1", sampleRatePct: 40, enabled: true },
      { relationship: "L2", sampleRatePct: 40, enabled: true },
      { relationship: "L3", sampleRatePct: 25, enabled: true },
    ]).success,
    false
  );
});

test("sandbox Store.updateCatalogConfig and Store.resetCatalogConfig persist changes and record audit entries", async () => {
  const customTiers = normalizeParrotTiers(
    ParrotTiersArraySchema.parse([
      {
        name: "Amber Bird",
        minPkr: 1000,
        maxPkr: 24999,
        dailySamplePct: 6,
        days: 45,
        colour: "#d97706",
        parrotEmoji: "🦜",
        eggEmoji: "🥚",
        tierLabel: "Custom starter",
        enabled: true,
      },
      {
        name: "Emerald Bird",
        minPkr: 25000,
        maxPkr: 199999,
        dailySamplePct: 9.5,
        days: 60,
        colour: "#059669",
        parrotEmoji: "🦚",
        eggEmoji: "✨",
        tierLabel: "Custom growth",
        enabled: true,
      },
    ])
  );

  const customLevels = normalizeNetworkLevels(
    NetworkLevelsArraySchema.parse([
      { relationship: "Direct sponsor", sampleRatePct: 14, enabled: true },
      { relationship: "Tier 2 team", sampleRatePct: 6, enabled: true },
      { relationship: "Tier 3 team", sampleRatePct: 2.5, enabled: false },
    ])
  );

  const updated = await Store.updateCatalogConfig(
    { parrotTiers: customTiers, networkLevels: customLevels },
    { name: "Owner Admin", role: "owner" }
  );

  assert.equal(updated.parrotTiers.length, 2);
  assert.equal(updated.parrotTiers[0]!.days, 45);
  assert.equal(updated.parrotTiers[1]!.dailySamplePct, 9.5);
  assert.equal(updated.networkLevels.length, 3);
  assert.equal(updated.networkLevels[0]!.sampleRatePct, 14);
  assert.equal(updated.networkLevels[2]!.enabled, false);

  const persisted = await Store.getSettings();
  assert.equal(persisted.parrotTiers.length, 2);
  assert.equal(persisted.networkLevels[1]!.sampleRatePct, 6);

  const audits = await Store.listAuditLogs();
  assert.ok(audits.some((a) => a.action === "Updated catalog configuration" && a.target === "catalog"));

  const reset = await Store.resetCatalogConfig({ name: "Owner Admin", role: "owner" });
  assert.equal(reset.parrotTiers.length, PARROT_CONCEPTS.length);
  assert.equal(reset.networkLevels.length, NETWORK_LEVELS.length);
  assert.equal(reset.parrotTiers[0]!.minPkr, PARROT_CONCEPTS[0]!.minPkr);
});

test("percent deposit promo codes credit capped bonuses atomically into customer wallets on deposit approval", async () => {
  const unique = Date.now().toString().slice(-6);
  const reg = await Store.registerMember({
    name: "Promo Depositor",
    username: `promod_${unique}`,
    email: `promod_${unique}@example.pk`,
    phone: "+92 300 4445566",
    password: "PromoPass#2026!",
  });
  assert.equal(reg.ok, true);
  if (!reg.ok) return;

  const promoCreated = await Store.createPromo(
    {
      code: `BOOST${unique}`,
      title: "10% Deposit Boost",
      type: "percent",
      value: 10,
      cap: 300,
      minDepositPkr: 1000,
      audience: "all",
      perUser: 1,
      limit: 50,
      daysValid: 15,
    },
    { name: "Owner Admin", role: "owner" }
  );
  assert.equal(promoCreated.ok, true);

  // Deposit below minimum rejects attaching promo
  const lowCheck = await Store.checkPromoCode(`BOOST${unique}`, reg.user.id, 500);
  assert.equal(lowCheck.ok, false);

  // Qualifying PKR 5,000 deposit gets capped bonus (min(500, 300) = PKR 300)
  const goodCheck = await Store.checkPromoCode(`BOOST${unique}`, reg.user.id, 5000);
  assert.equal(goodCheck.ok, true);
  assert.equal(goodCheck.bonusPaisa, 30_000);

  const depRes = await Store.createDepositRequest({
    userId: reg.user.id,
    bankName: "HBL",
    accountName: "Promo Depositor",
    accountNumber: "03004445566",
    txRef: `TXPROMO${unique}`,
    amountPkr: 5000,
    promoCode: `BOOST${unique}`,
    receiptPublicId: `obsidrax/deposit_receipt/promo_${unique}`,
    receiptFormat: "png",
  });
  assert.equal(depRes.ok, true);
  if (!depRes.ok) return;
  assert.equal(depRes.deposit.promoCode, `BOOST${unique}`);
  assert.equal(depRes.deposit.promoBonusPaisa, 30_000);

  // Before approval, wallet is untouched
  assert.equal((await Store.getWallet(reg.user.id)).balancePaisa, 0);

  // Admin approves -> net deposit (4950 PKR = 495000 paisa) + capped bonus (300 PKR = 30000 paisa)
  const approved = await Store.reviewDeposit(depRes.deposit.id, "approve", "Receipt checked", {
    name: "Owner Admin",
    role: "owner",
  });
  assert.equal(approved.ok, true);

  const walletAfter = await Store.getWallet(reg.user.id);
  assert.equal(walletAfter.balancePaisa, 525_000);
  assert.equal(walletAfter.totalDepositedPaisa, 495_000);
  assert.equal(walletAfter.totalPromoCreditedPaisa, 30_000);

  const reds = await Store.listPromoRedemptions(reg.user.id);
  assert.ok(reds.some((r) => r.promoCode === `BOOST${unique}` && r.amountPaisa === 30_000));

  // Re-using 1-per-user promo code is blocked
  const reuseCheck = await Store.checkPromoCode(`BOOST${unique}`, reg.user.id, 2000);
  assert.equal(reuseCheck.ok, false);
});

test("deposit-funded giveaways support deposit qualification, paid ticket debits, auto credit prize payouts, and cancellation refunds", async () => {
  const unique = Date.now().toString().slice(-6);
  const regNoDep = await Store.registerMember({
    name: "No Deposit Member",
    username: `nodep_${unique}`,
    email: `nodep_${unique}@example.pk`,
    phone: "+92 300 7778899",
    password: "MemberPass#2026!",
  });
  const regDepA = await Store.registerMember({
    name: "Depositor Alpha",
    username: `depa_${unique}`,
    email: `depa_${unique}@example.pk`,
    phone: "+92 300 1112233",
    password: "MemberPass#2026!",
  });
  const regDepB = await Store.registerMember({
    name: "Depositor Beta",
    username: `depb_${unique}`,
    email: `depb_${unique}@example.pk`,
    phone: "+92 300 2223344",
    password: "MemberPass#2026!",
  });
  assert.ok(regNoDep.ok && regDepA.ok && regDepB.ok);
  if (!regNoDep.ok || !regDepA.ok || !regDepB.ok) return;

  // Give NoDep only fixed promo credit (no real deposit)
  const promoOnly = await Store.redeemPromoCode("EIDBONUS", regNoDep.user.id);
  assert.equal(promoOnly.ok, true);

  // Approve real deposits for Alpha (2000 PKR) and Beta (2000 PKR)
  for (const [label, usr] of [
    ["A", regDepA.user],
    ["B", regDepB.user],
  ] as const) {
    const dep = await Store.createDepositRequest({
      userId: usr.id,
      bankName: "UBL",
      accountName: usr.name,
      accountNumber: "03001112233",
      txRef: `TXGW${label}${unique}`,
      amountPkr: 2000,
      receiptPublicId: `obsidrax/deposit_receipt/gw_${label}_${unique}`,
      receiptFormat: "png",
    });
    assert.equal(dep.ok, true);
    if (!dep.ok) return;
    await Store.reviewDeposit(dep.deposit.id, "approve", "Approved", { name: "Owner", role: "owner" });
  }

  // Deposit-qualified draw rejects NoDep but admits Alpha without spending wallet
  const qualGw = await Store.createGiveaway(
    {
      title: "Deposit Qualified Draw",
      prize: "PKR 500 Bonus",
      prizeType: "credit",
      creditAmount: 500,
      winnersCount: 1,
      daysOpen: 7,
      draft: false,
      participationMode: "deposit_qualified",
      minDepositPkr: 1000,
    },
    { name: "Owner", role: "owner" }
  );
  assert.equal((await Store.enterGiveaway(qualGw.id, regNoDep.user.id, 1)).ok, false);
  assert.equal((await Store.enterGiveaway(qualGw.id, regDepA.user.id, 1)).ok, true);
  assert.equal((await Store.getWallet(regDepA.user.id)).balancePaisa, 198_000);

  // Paid wallet entry giveaway with auto credit prize (1000 PKR)
  const paidGw = await Store.createGiveaway(
    {
      title: "Paid Ticket Cash Pool",
      prize: "PKR 1,000 Wallet Prize",
      prizeType: "credit",
      creditAmount: 1000,
      winnersCount: 1,
      daysOpen: 7,
      draft: false,
      participationMode: "paid_balance",
      entryFeePkr: 200,
      minDepositPkr: 0,
      requireRealDepositBalance: true,
      maxTicketsPerUser: 2,
    },
    { name: "Owner", role: "owner" }
  );

  // NoDep cannot enter paid draw that requires verified deposits
  assert.equal((await Store.enterGiveaway(paidGw.id, regNoDep.user.id, 1)).ok, false);

  // Alpha buys 2 tickets = PKR 400 (40,000 paisa debited)
  const entA = await Store.enterGiveaway(paidGw.id, regDepA.user.id, 2);
  assert.equal(entA.ok, true);
  assert.equal((await Store.getWallet(regDepA.user.id)).balancePaisa, 158_000);
  // Buying a 3rd ticket exceeds maxTicketsPerUser (2)
  assert.equal((await Store.enterGiveaway(paidGw.id, regDepA.user.id, 1)).ok, false);

  // Draw winner -> Alpha is sole unique entrant -> receives PKR 1,000 (100,000 paisa) automatically
  const drawRes = await Store.drawGiveawayWinners(paidGw.id, { name: "Owner", role: "owner" });
  assert.equal(drawRes.ok, true);
  if (!drawRes.ok) return;
  assert.deepEqual(drawRes.giveaway.winnerIds, [regDepA.user.id]);
  const alphaAfterWin = await Store.getWallet(regDepA.user.id);
  assert.equal(alphaAfterWin.balancePaisa, 258_000);
  assert.equal(alphaAfterWin.totalWonPaisa, 100_000);

  // Cancellation + refund guard on paid draw
  const cancelGw = await Store.createGiveaway(
    {
      title: "Cancel Refund Draw",
      prize: "PKR 500 Cash",
      prizeType: "credit",
      creditAmount: 500,
      winnersCount: 2,
      daysOpen: 7,
      draft: false,
      participationMode: "paid_balance",
      entryFeePkr: 250,
      maxTicketsPerUser: 1,
    },
    { name: "Owner", role: "owner" }
  );
  const betaBefore = (await Store.getWallet(regDepB.user.id)).balancePaisa;
  assert.equal((await Store.enterGiveaway(cancelGw.id, regDepB.user.id, 1)).ok, true);
  assert.equal((await Store.getWallet(regDepB.user.id)).balancePaisa, betaBefore - 25_000);

  // Delete must fail while unrefunded paid entries exist
  const blockedDelete = await Store.updateGiveaway(cancelGw.id, "delete", { name: "Owner", role: "owner" });
  assert.equal(blockedDelete.ok, false);

  // Cancel & refund restores Beta's full entry fee
  const refundRes = await Store.cancelGiveawayAndRefund(cancelGw.id, { name: "Owner", role: "owner" });
  assert.equal(refundRes.ok, true);
  if (!refundRes.ok) return;
  assert.equal(refundRes.refundedEntries, 1);
  assert.equal(refundRes.refundedPaisa, 25_000);
  assert.equal((await Store.getWallet(regDepB.user.id)).balancePaisa, betaBefore);

  // Now deleting cancelled giveaway succeeds cleanly
  const cleanDelete = await Store.updateGiveaway(cancelGw.id, "delete", { name: "Owner", role: "owner" });
  assert.equal(cleanDelete.ok, true);
});
