import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/api-guard";
import { safeError } from "@/lib/security";
import { Store } from "@/lib/store";

const CreateUserSchema = z.object({
  name: z.string().trim().min(2).max(80),
  username: z.string().trim().regex(/^[a-zA-Z0-9_]{3,24}$/),
  email: z.string().trim().email(),
  phone: z.string().trim().max(24).default(""),
  status: z.enum(["active", "unverified", "suspended"]).default("active"),
  note: z.string().max(300).default(""),
  tempPassword: z.string().min(8).max(128),
});

const PatchUserSchema = z.union([
  z.object({
    ids: z.array(z.string().min(1)).min(1),
    bulkAction: z.enum(["active", "suspended", "delete"]),
  }),
  z.object({
    id: z.string().min(1),
    status: z.enum(["active", "unverified", "suspended"]).optional(),
    note: z.string().max(300).optional(),
    role: z.enum(["owner", "finance", "support", "member"]).optional(),
  }),
]);

const DeleteUserSchema = z.object({ id: z.string().min(1) });

export async function GET() {
  const auth = await requireAdmin("users");
  if (!auth.ok) return auth.res;
  const users = await Store.listUsers();
  return NextResponse.json({ users });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin("users.edit", req);
  if (!auth.ok) return auth.res;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return safeError(400, "Invalid JSON payload.");
  }

  const parsed = CreateUserSchema.safeParse(body);
  if (!parsed.success) return safeError(400, parsed.error.issues[0]?.message || "Validation failed.");

  const res = await Store.createUserByAdmin(parsed.data, { name: auth.ctx.name, role: auth.ctx.role });
  if (!res.ok) return safeError(409, res.error);
  return NextResponse.json({ user: res.user }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin("users.edit", req);
  if (!auth.ok) return auth.res;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return safeError(400, "Invalid JSON payload.");
  }

  const parsed = PatchUserSchema.safeParse(body);
  if (!parsed.success) return safeError(400, "Validation failed.", parsed.error.flatten());

  if ("bulkAction" in parsed.data) {
    const count = await Store.bulkUpdateUsers(parsed.data.ids, parsed.data.bulkAction, {
      name: auth.ctx.name,
      role: auth.ctx.role,
    });
    return NextResponse.json({ updatedCount: count });
  }

  if (parsed.data.role && auth.ctx.role !== "owner") {
    return safeError(403, "Only owners can change account roles.");
  }

  const updated = await Store.updateUser(
    parsed.data.id,
    { status: parsed.data.status, note: parsed.data.note, role: parsed.data.role },
    { name: auth.ctx.name, role: auth.ctx.role }
  );
  if (!updated) return safeError(404, "User not found.");

  return NextResponse.json({ user: updated });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdmin("users.edit", req);
  if (!auth.ok) return auth.res;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return safeError(400, "Invalid JSON payload.");
  }
  const parsed = DeleteUserSchema.safeParse(body);
  if (!parsed.success) return safeError(400, "User ID required.");

  const ok = await Store.deleteUser(parsed.data.id, { name: auth.ctx.name, role: auth.ctx.role });
  if (!ok) return safeError(404, "User cannot be deleted or was not found.");
  return NextResponse.json({ ok: true });
}
