import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/api-guard";
import { safeError } from "@/lib/security";
import { Store } from "@/lib/store";

const VerifySchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, "Enter a 6-digit authenticator code"),
});

const DisableSchema = z.object({
  password: z.string().min(1, "Password required to disable 2FA"),
});

export async function GET() {
  const auth = await requireAdmin("dash");
  if (!auth.ok) return auth.res;
  const users = await Store.listUsers();
  const me = users.find((u) => u.id === auth.ctx.userId);
  return NextResponse.json({ totpEnabled: Boolean(me?.totpEnabled) });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin("dash", req);
  if (!auth.ok) return auth.res;
  const res = await Store.setupTotp(auth.ctx.userId);
  if (!res) return safeError(404, "Admin user not found.");
  return NextResponse.json(res);
}

export async function PUT(req: NextRequest) {
  const auth = await requireAdmin("dash", req);
  if (!auth.ok) return auth.res;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return safeError(400, "Invalid JSON payload.");
  }
  const parsed = VerifySchema.safeParse(body);
  if (!parsed.success) return safeError(400, parsed.error.issues[0]?.message || "Invalid code.");

  const res = await Store.enableTotp(auth.ctx.userId, parsed.data.code);
  if (!res.ok) return safeError(400, res.error || "Invalid code.");
  return NextResponse.json({ ok: true, totpEnabled: true });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdmin("dash", req);
  if (!auth.ok) return auth.res;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return safeError(400, "Invalid JSON payload.");
  }
  const parsed = DisableSchema.safeParse(body);
  if (!parsed.success) return safeError(400, "Password is required.");

  const res = await Store.disableTotp(auth.ctx.userId, parsed.data.password);
  if (!res.ok) return safeError(400, res.error || "Failed to disable 2FA.");
  return NextResponse.json({ ok: true, totpEnabled: false });
}
