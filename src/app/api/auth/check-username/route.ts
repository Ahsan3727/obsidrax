
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit, getClientIp, safeError } from "@/lib/security";
import { Store } from "@/lib/store";

const Schema = z.object({
  username: z.string().trim().regex(/^[a-zA-Z0-9_]{3,24}$/, "Use 3–24 letters, numbers, or _"),
});

export async function GET(req: NextRequest) {
  const ip = getClientIp(req);
  const limit = checkRateLimit(`chk-user:${ip}`, 30, 60 * 1000);
  if (!limit.allowed) return safeError(429, "Slow down.");

  const raw = req.nextUrl.searchParams.get("username") ?? "";
  const parsed = Schema.safeParse({ username: raw });
  if (!parsed.success) {
    return NextResponse.json({ available: false, reason: parsed.error.issues[0]?.message || "Invalid username" });
  }

  const available = await Store.isUsernameAvailable(parsed.data.username);
  return NextResponse.json({
    available,
    reason: available ? "Username is available." : "That username is already taken.",
  });
} 
