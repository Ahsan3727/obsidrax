import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/api-guard";
import { safeError } from "@/lib/security";
import { Store } from "@/lib/store";

const ChangePwSchema = z.object({
  currentPassword: z.string().min(1, "Current password required"),
  newPassword: z
    .string()
    .min(8, "New password must be at least 8 characters")
    .max(128),
});

export async function PATCH(req: NextRequest) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth.res;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return safeError(400, "Invalid JSON payload.");
  }

  const parsed = ChangePwSchema.safeParse(body);
  if (!parsed.success) {
    return safeError(400, parsed.error.issues[0]?.message || "Validation failed.");
  }

  const res = await Store.changePassword(
    auth.ctx.userId,
    parsed.data.currentPassword,
    parsed.data.newPassword
  );
  if (!res.ok) return safeError(400, res.error || "Could not update password.");
  return NextResponse.json({ ok: true });
}
