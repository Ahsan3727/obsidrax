import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/api-guard";
import { isValidObsidraxPublicId } from "@/lib/cloudinary";
import { BANK_OPTIONS } from "@/lib/reference";
import { checkRateLimit, getClientIp, safeError } from "@/lib/security";
import { Store } from "@/lib/store";

const DepositSchema = z.object({
  bankName: z.enum(BANK_OPTIONS),
  accountName: z.string().trim().min(2, "Enter sender account title").max(80),
  accountNumber: z.string().trim().min(4, "Enter valid account / IBAN / mobile number").max(36),
  txRef: z.string().trim().min(4, "Enter bank transaction reference / TID").max(48),
  amountPkr: z.number().positive("Enter a valid PKR amount").max(10000000),
  destinationAccountId: z.string().trim().max(64).optional(),
  promoCode: z.string().trim().max(24).optional(),
  receiptPublicId: z.string().trim().min(10, "Upload a receipt screenshot before submitting").max(160),
  receiptFormat: z.enum(["png", "jpg", "jpeg", "webp"]).default("png"),
});

export async function POST(req: NextRequest) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth.res;

  const ip = getClientIp(req);
  const limit = checkRateLimit(`deposit:${auth.ctx.userId}:${ip}`, 8, 10 * 60 * 1000);
  if (!limit.allowed) return safeError(429, "Too many deposit submissions. Please wait a few minutes.");

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return safeError(400, "Invalid JSON payload.");
  }

  const parsed = DepositSchema.safeParse(body);
  if (!parsed.success) {
    return safeError(400, parsed.error.issues[0]?.message || "Invalid deposit payload.");
  }

  if (!isValidObsidraxPublicId(parsed.data.receiptPublicId)) {
    return safeError(400, "Receipt must be uploaded using the authenticated upload signer.");
  }

  const res = await Store.createDepositRequest({
    userId: auth.ctx.userId,
    bankName: parsed.data.bankName,
    accountName: parsed.data.accountName,
    accountNumber: parsed.data.accountNumber,
    txRef: parsed.data.txRef,
    amountPkr: parsed.data.amountPkr,
    destinationAccountId: parsed.data.destinationAccountId,
    promoCode: parsed.data.promoCode,
    receiptPublicId: parsed.data.receiptPublicId,
    receiptFormat: parsed.data.receiptFormat,
  });

  if (!res.ok) return safeError(400, res.error);
  return NextResponse.json({ deposit: res.deposit }, { status: 201 });
}
