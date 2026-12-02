import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/api-guard";
import { checkRateLimit, getClientIp, safeError } from "@/lib/security";
import { Store } from "@/lib/store";

const OtpSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("request") }),
  z.object({ action: z.literal("verify"), code: z.string().trim().regex(/^\d{6}$/) }),
]);

export async function POST(req: NextRequest) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth.res;

  const ip = getClientIp(req);
  const limit = checkRateLimit(`otp:${auth.ctx.userId}:${ip}`, 10, 10 * 60 * 1000);
  if (!limit.allowed) return safeError(429, "Too many OTP requests. Please wait.");

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return safeError(400, "Invalid JSON payload.");
  }

  const parsed = OtpSchema.safeParse(body);
  if (!parsed.success) return safeError(400, "Invalid OTP payload.");

  if (parsed.data.action === "request") {
    const issued = await Store.requestOtp(auth.ctx.userId);
    return NextResponse.json(issued);
  }

  const verified = await Store.verifyOtp(auth.ctx.userId, parsed.data.code);
  if (!verified.ok) return safeError(400, verified.error || "Verification failed.");
  return NextResponse.json({ ok: true });
}
