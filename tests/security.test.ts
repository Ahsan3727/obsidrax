import assert from "node:assert/strict";
import test from "node:test";
import { extractMongoDbName, getEnvStatus } from "../src/lib/env";
import { can, isAdminRole } from "../src/lib/rbac";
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
  assert.equal(can("finance", "settings"), false);
  assert.equal(can("finance", "promo"), true);
  assert.equal(can("support", "support"), true);
  assert.equal(can("support", "users.edit"), false);
  assert.equal(can("support", "parrot"), true);
  assert.equal(can("support", "network"), true);
  assert.equal(can("member", "dash"), false);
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
