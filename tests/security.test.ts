import assert from "node:assert/strict";
import test from "node:test";
import { extractMongoDbName, getEnvStatus } from "../src/lib/env";
import { can, isAdminRole } from "../src/lib/rbac";
import { checkRateLimit, hashPassword, verifyPassword } from "../src/lib/security";
import { createAuthenticatedUploadSignature } from "../src/lib/cloudinary";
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

  const signed = createAuthenticatedUploadSignature("support_attachment");
  assert.equal(signed.type, "authenticated");
  assert.equal(signed.folder, "obsidrax/support_attachment");
  assert.equal(signed.signature.length, 40);

  if (prevName !== undefined) process.env.CLOUDINARY_CLOUD_NAME = prevName;
  else delete process.env.CLOUDINARY_CLOUD_NAME;
  if (prevKey !== undefined) process.env.CLOUDINARY_API_KEY = prevKey;
  else delete process.env.CLOUDINARY_API_KEY;
  if (prevSec !== undefined) process.env.CLOUDINARY_API_SECRET = prevSec;
  else delete process.env.CLOUDINARY_API_SECRET;
});

test("sandbox store supports full neutral CRUD, OTP challenge, and TOTP 2FA", async () => {
  const unique = Date.now().toString().slice(-6);
  const reg = await Store.registerMember({
    name: "Test Member",
    username: `tester_${unique}`,
    email: `tester_${unique}@example.pk`,
    phone: "+92 300 1234567",
    password: "MemberPass#2026",
  });
  assert.equal(reg.ok, true);
  if (!reg.ok) return;

  // OTP flow
  const otpIssued = await Store.requestOtp(reg.user.id);
  assert.ok(otpIssued.devCode && otpIssued.devCode.length === 6);
  const badOtp = await Store.verifyOtp(reg.user.id, "000000");
  if (otpIssued.devCode !== "000000") assert.equal(badOtp.ok, false);
  const goodOtp = await Store.verifyOtp(reg.user.id, otpIssued.devCode!);
  assert.equal(goodOtp.ok, true);

  // TOTP flow on member/admin user
  const setup = await Store.setupTotp(reg.user.id);
  assert.ok(setup?.secret);
  const code = generateTotpCode(setup!.secret);
  const enabled = await Store.enableTotp(reg.user.id, code);
  assert.equal(enabled.ok, true);

  await assert.rejects(
    () => Store.authenticateUser(`tester_${unique}`, "MemberPass#2026"),
    /TOTP_REQUIRED/
  );
  const authedWithTotp = await Store.authenticateUser(`tester_${unique}`, "MemberPass#2026", code);
  assert.ok(authedWithTotp);

  // Password change
  const pwRes = await Store.changePassword(reg.user.id, "MemberPass#2026", "NewPass#2026!");
  assert.equal(pwRes.ok, true);

  // Promo + Ticket + Giveaway + Cleanup
  const promoCheck = await Store.checkPromoCode("WELCOME100", reg.user.id);
  assert.equal(promoCheck.ok, true);

  const ticket = await Store.createTicket(reg.user.id, "Test question", "Checking support workflow");
  assert.equal(ticket.status, "open");
});
