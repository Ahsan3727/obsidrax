import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/api-guard";
import { BANK_OPTIONS } from "@/lib/reference";
import { checkRateLimit, getClientIp, safeError } from "@/lib/security";
import { Store } from "@/lib/store";

const WithdrawSchema = z.object({
  bankName: z.enum(BANK_OPTIONS),
  accountName: z.string().trim().min(2, "Enter recipient account title").max(80),
  accountNumber: z.string().trim().min(4, "Enter valid bank account / IBAN / mobile wallet").max(36),
  amountPkr: z.number().positive("Enter a valid PKR amount").max(10000000),
});

export async function POST(req: NextRequest) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth.res;

  const ip = getClientIp(req);
  const limit = checkRateLimit(`withdraw:${auth.ctx.userId}:${ip}`, 5, 10 * 60 * 1000);
  if (!limit.allowed) return safeError(429, "Too many withdrawal requests. Please wait.");

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return safeError(400, "Invalid JSON payload.");
  }

  const parsed = WithdrawSchema.safeParse(body);
  if (!parsed.success) {
    return safeError(400, parsed.error.issues[0]?.message || "Invalid withdrawal details.");
  }

  const res = await Store.createWithdrawalRequest({
    userId: auth.ctx.userId,
    bankName: parsed.data.bankName,
    accountName: parsed.data.accountName,
    accountNumber: parsed.data.accountNumber,
    amountPkr: parsed.data.amountPkr,
  });

  if (!res.ok) return safeError(400, res.error);
  const wallet = await Store.getWallet(auth.ctx.userId);
  return NextResponse.json({ withdrawal: res.withdrawal, wallet }, { status: 201 });
}
