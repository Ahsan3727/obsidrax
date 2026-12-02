import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/api-guard";
import { safeError } from "@/lib/security";
import { Store } from "@/lib/store";

const ProfileSchema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z.string().trim().max(24).default(""),
});

export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.res;
  const users = await Store.listUsers();
  const me = users.find((u) => u.id === auth.ctx.userId);
  if (!me) return safeError(404, "Profile not found.");
  return NextResponse.json({ user: me });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth.res;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return safeError(400, "Invalid JSON payload.");
  }
  const parsed = ProfileSchema.safeParse(body);
  if (!parsed.success) return safeError(400, parsed.error.issues[0]?.message || "Invalid input.");

  const updated = await Store.updateProfile(auth.ctx.userId, parsed.data);
  if (!updated) return safeError(404, "Profile not found.");
  return NextResponse.json({ user: updated });
}
