import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/api-guard";
import { safeError } from "@/lib/security";
import { Store } from "@/lib/store";

const ReplyTicketSchema = z.object({
  id: z.string().min(1),
  text: z.string().trim().max(1000).default(""),
  status: z.enum(["open", "pending", "resolved"]).optional(),
});

export async function GET() {
  const auth = await requireAdmin("support");
  if (!auth.ok) return auth.res;
  const tickets = await Store.listTickets();
  return NextResponse.json({ tickets });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin("support", req);
  if (!auth.ok) return auth.res;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return safeError(400, "Invalid JSON payload.");
  }
  const parsed = ReplyTicketSchema.safeParse(body);
  if (!parsed.success) return safeError(400, "Validation failed.");
  if (!parsed.data.text && !parsed.data.status) {
    return safeError(400, "Provide a reply message or new status.");
  }

  const ticket = await Store.replyTicket(
    parsed.data.id,
    parsed.data.text,
    { name: auth.ctx.name, role: auth.ctx.role },
    parsed.data.status
  );
  if (!ticket) return safeError(404, "Ticket not found.");
  return NextResponse.json({ ticket });
}
