import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, checkRateLimit, getClientIp, safeError } from "@/lib/security";
import { Store } from "@/lib/store";

const RegisterSchema = z.object({
  name: z.string().trim().min(2, "Full name is required").max(80),
  username: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9_]{3,24}$/, "Use 3–24 letters, numbers, or underscores"),
  email: z.string().trim().email("Valid email required"),
  phone: z
    .string()
    .trim()
    .min(10, "Valid mobile number required")
    .max(20),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
  referralCode: z.string().trim().max(24).optional(),
});

export async function POST(req: NextRequest) {
  if (!assertSameOrigin(req)) return safeError(403, "Invalid request origin.");

  const ip = getClientIp(req);
  const limit = checkRateLimit(`register:${ip}`, 8, 10 * 60 * 1000);
  if (!limit.allowed) {
    return safeError(429, `Too many sign-up attempts. Try again in ${limit.retryAfterSec}s.`);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return safeError(400, "Invalid JSON payload.");
  }

  const parsed = RegisterSchema.safeParse(body);
  if (!parsed.success) {
    return safeError(400, parsed.error.issues[0]?.message || "Validation failed.", parsed.error.flatten());
  }

  try {
    const result = await Store.registerMember(parsed.data);
    if (!result.ok) {
      return safeError(409, result.error);
    }
    return NextResponse.json({ user: result.user, signupBonusPaisa: result.signupBonusPaisa }, { status: 201 });
  } catch {
    return safeError(500, "Could not complete registration.");
  }
}
