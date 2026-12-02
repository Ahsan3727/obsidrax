import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/api-guard";
import { checkRateLimit, getClientIp, safeError } from "@/lib/security";
import { Store } from "@/lib/store";

const CreateTicketSchema = z.object({
  subject: z.string().trim().min(4, "Subject must be at least 4 characters").max(100),
  message: z.string().trim().min(8, "Describe your question in at least 8 characters").max(1000),
  priority: z.enum(["low", "normal", "high"]).default("normal"),
});

export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.res;
  const tickets = await Store.listTickets(auth.ctx.userId);
  return NextResponse.json({ tickets });
}

export async function POST(req: NextRequest) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth.res;

  const ip = getClientIp(req);
  const limit = checkRateLimit(`ticket:${auth.ctx.userId}:${ip}`, 6, 10 * 60 * 1000);
  if (!limit.allowed) return safeError(429, "Too many support requests. Please wait.");

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return safeError(400, "Invalid JSON payload.");
  }

  const parsed = CreateTicketSchema.safeParse(body);
  if (!parsed.success) return safeError(400, parsed.error.issues[0]?.message || "Validation failed.");

  const ticket = await Store.createTicket(
    auth.ctx.userId,
    parsed.data.subject,
    parsed.data.message,
    parsed.data.priority
  );
  return NextResponse.json({ ticket }, { status: 201 });
}
