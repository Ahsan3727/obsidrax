import { NextRequest, NextResponse } from "next/server";
import { getSession } from "./auth";
import { can, isAdminRole, Permission } from "./rbac";
import { assertSameOrigin, safeError } from "./security";

export interface AuthContext {
  userId: string;
  name: string;
  email: string;
  username: string;
  role: "owner" | "finance" | "support" | "member";
}

export async function requireUser(req?: NextRequest): Promise<{ ok: true; ctx: AuthContext } | { ok: false; res: NextResponse }> {
  if (req && req.method !== "GET" && req.method !== "HEAD" && !assertSameOrigin(req)) {
    return { ok: false, res: safeError(403, "Invalid request origin.") };
  }
  const session = await getSession();
  if (!session?.user?.id) {
    return { ok: false, res: safeError(401, "Authentication required.") };
  }
  return {
    ok: true,
    ctx: {
      userId: session.user.id,
      name: session.user.name,
      email: session.user.email,
      username: session.user.username,
      role: session.user.role,
    },
  };
}

export async function requireAdmin(
  perm: Permission,
  req?: NextRequest
): Promise<{ ok: true; ctx: AuthContext } | { ok: false; res: NextResponse }> {
  const auth = await requireUser(req);
  if (!auth.ok) return auth;
  if (!isAdminRole(auth.ctx.role) || !can(auth.ctx.role, perm)) {
    return { ok: false, res: safeError(403, "Insufficient permissions for this action.") };
  }
  return auth;
}
