import Link from "next/link";
import { ShieldCheck, LayoutDashboard, UserPlus, LogIn, Lock, Database } from "lucide-react";
import { getEnvStatus } from "@/lib/env";
import { getSession } from "@/lib/auth";
import { isAdminRole } from "@/lib/rbac";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { Badge } from "@/components/ui/Badge";

export default async function HomePage() {
  const envStatus = getEnvStatus();
  const session = await getSession();
  const isAdmin = isAdminRole(session?.user?.role);

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-[#4361ee] to-[#3f37c9] font-extrabold text-white shadow-md">
            O
          </div>
          <div>
            <div className="text-base font-extrabold tracking-tight">OBSIDRAX</div>
            <div className="text-xs text-[var(--gray)]">Platform &amp; Admin Console</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          {session?.user ? (
            <Link
              href={isAdmin ? "/admin" : "/dashboard"}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[var(--primary)] px-4 text-sm font-bold text-[var(--on-primary)]"
            >
              <LayoutDashboard className="h-4 w-4" />
              Open Console
            </Link>
          ) : (
            <Link
              href="/login"
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[var(--primary)] px-4 text-sm font-bold text-[var(--on-primary)]"
            >
              <LogIn className="h-4 w-4" />
              Sign In
            </Link>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-10">
        <div className="rounded-3xl border border-[var(--border)] bg-[var(--card)] p-7 shadow-sm sm:p-10">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={envStatus.storageMode === "mongodb" ? "ok" : "info"}>
              <Database className="h-3.5 w-3.5" />
              {envStatus.storageMode === "mongodb"
                ? `MongoDB (${envStatus.mongoDbName})`
                : "Local Sandbox Store"}
            </Badge>
            <Badge variant="wait">
              <Lock className="h-3.5 w-3.5" />
              Phase 5 Financial Modules Gated
            </Badge>
          </div>

          <h1 className="mt-4 max-w-2xl text-3xl font-extrabold tracking-tight sm:text-4xl">
            OBSIDRAX Next.js Platform &amp; RBAC Operations Console
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--gray)] sm:text-base">
            Unified member workspace and 12-section admin console built with Next.js App Router,
            Tailwind CSS, NextAuth server sessions, Zod validation, and server-side RBAC.
            Parrot Lab and Team Network are included strictly as informational reference views.
          </p>

          {envStatus.dbBlockedReason && (
            <div className="mt-5 rounded-xl border border-amber-500/30 bg-[var(--wait-bg)] p-4 text-sm">
              <div className="font-extrabold text-[var(--wait-t)]">
                Database Safety Guard Active
              </div>
              <p className="mt-1 text-xs text-[var(--text)] opacity-90">
                {envStatus.dbBlockedReason}
              </p>
            </div>
          )}

          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              href="/dashboard"
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[var(--primary)] px-5 text-sm font-bold text-[var(--on-primary)]"
            >
              <LayoutDashboard className="h-4 w-4" />
              Member Portal
            </Link>
            <Link
              href="/admin"
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--light)] px-5 text-sm font-bold text-[var(--text)]"
            >
              <ShieldCheck className="h-4 w-4" />
              Admin Console
            </Link>
            <Link
              href="/signup"
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--card)] px-5 text-sm font-bold text-[var(--text)]"
            >
              <UserPlus className="h-4 w-4" />
              Create Member Account
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
