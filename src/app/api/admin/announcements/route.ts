import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/api-guard";
import { safeError } from "@/lib/security";
import { Store } from "@/lib/store";

const CreateAnnouncementSchema = z.object({
  title: z.string().trim().min(3).max(80),
  body: z.string().trim().min(10).max(400),
  type: z.enum(["info", "maintenance", "promo", "security"]).default("info"),
  audience: z.enum(["all", "active", "new"]).default("all"),
  pinned: z.boolean().default(false),
  published: z.boolean().default(true),
});

const PatchAnnouncementSchema = z.object({
  id: z.string().min(1),
  action: z.enum(["togglePublish", "togglePin"]),
});

const DeleteSchema = z.object({ id: z.string().min(1) });

export async function GET() {
  const auth = await requireAdmin("announce");
  if (!auth.ok) return auth.res;
  const announcements = await Store.listAnnouncements(false);
  return NextResponse.json({ announcements });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin("announce", req);
  if (!auth.ok) return auth.res;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return safeError(400, "Invalid JSON payload.");
  }
  const parsed = CreateAnnouncementSchema.safeParse(body);
  if (!parsed.success) return safeError(400, parsed.error.issues[0]?.message || "Validation failed.");

  const announcement = await Store.createAnnouncement(parsed.data, { name: auth.ctx.name, role: auth.ctx.role });
  return NextResponse.json({ announcement }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin("announce", req);
  if (!auth.ok) return auth.res;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return safeError(400, "Invalid JSON payload.");
  }
  const parsed = PatchAnnouncementSchema.safeParse(body);
  if (!parsed.success) return safeError(400, "Validation failed.");

  const actor = { name: auth.ctx.name, role: auth.ctx.role };
  const announcement =
    parsed.data.action === "togglePin"
      ? await Store.toggleAnnouncementPin(parsed.data.id, actor)
      : await Store.toggleAnnouncementPublish(parsed.data.id, actor);
  if (!announcement) return safeError(404, "Announcement not found.");
  return NextResponse.json({ announcement });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdmin("announce", req);
  if (!auth.ok) return auth.res;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return safeError(400, "Invalid JSON payload.");
  }
  const parsed = DeleteSchema.safeParse(body);
  if (!parsed.success) return safeError(400, "Announcement ID required.");

  const ok = await Store.deleteAnnouncement(parsed.data.id, { name: auth.ctx.name, role: auth.ctx.role });
  if (!ok) return safeError(404, "Announcement not found.");
  return NextResponse.json({ ok: true });
}
