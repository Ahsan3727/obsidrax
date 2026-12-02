import Link from "next/link";
import {
  ArrowRight,
  Gift,
  LayoutDashboard,
  LogIn,
  ShieldCheck,
  Ticket,
  UserPlus,
  Wallet,
} from "lucide-react";
import { getSession } from "@/lib/auth";
import { isAdminRole } from "@/lib/rbac";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

export default async function HomePage() {
  const session = await getSession();
  const isAdmin = isAdminRole(session?.user?.role);

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--bg)]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3.5">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-[#4361ee] to-[#3f37c9] font-extrabold text-white shadow-md">
              O
            </div>
            <div>
              <div className="text-base font-extrabold tracking-tight">OBSIDRAX</div>
              <div className="text-[11px] font-semibold text-[var(--gray)]">Digital Wallet &amp; Member Hub</div>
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
              <>
                <Link
                  href="/login"
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--card)] px-4 text-sm font-bold text-[var(--text)]"
                >
                  <LogIn className="h-4 w-4" />
                  Sign In
                </Link>
                <Link
                  href="/signup"
                  className="hidden h-10 items-center gap-2 rounded-xl bg-[var(--primary)] px-4 text-sm font-bold text-[var(--on-primary)] sm:inline-flex"
                >
                  <UserPlus className="h-4 w-4" />
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-6xl flex-col gap-8 px-5 py-10">
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#071821] via-[#0c3a44] to-[#1a1f4d] p-7 text-white shadow-xl sm:p-11">
          <div
            aria-hidden="true"
            className="animate-orb pointer-events-none absolute -right-12 -top-16 h-64 w-64 rounded-full bg-cyan-400/20 blur-2xl"
          />
          <div
            aria-hidden="true"
            className="animate-orb pointer-events-none absolute bottom-[-60px] right-24 h-44 w-44 rounded-full bg-indigo-500/25 blur-2xl"
            style={{ animationDelay: "-3s" }}
          />

          <div className="relative z-10 max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-extrabold tracking-wider text-cyan-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              OBSIDRAX • PKR DIGITAL PLATFORM
            </div>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-5xl">
              Manage your PKR wallet, verified deposits &amp; member rewards in one place.
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-slate-200/85 sm:text-base">
              Submit bank transfer receipts for authenticated verification, track real-time wallet
              holds and withdrawals, redeem promo vouchers, enter free giveaways, and explore
              Parrot Lab &amp; Team Network concepts.
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href={session?.user ? (isAdmin ? "/admin" : "/dashboard") : "/signup"}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-white px-5 text-sm font-extrabold text-slate-900 shadow-lg transition hover:-translate-y-0.5"
              >
                {session?.user ? "Go to Dashboard" : "Create Account"}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 text-sm font-bold text-white backdrop-blur-sm transition hover:bg-white/15"
              >
                <LogIn className="h-4 w-4" />
                Sign In to Portal
              </Link>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: Wallet,
              title: "Atomic PKR Wallet",
              desc: "Server-validated deposits, private Cloudinary receipt checks, and atomic withdrawal holds.",
            },
            {
              icon: Ticket,
              title: "Promo Centre",
              desc: "Instant eligibility checks and voucher credit redemptions verified server-side.",
            },
            {
              icon: Gift,
              title: "Free Lucky Draws",
              desc: "Zero-fee member giveaways with cryptographically fair server winner draws.",
            },
            {
              icon: ShieldCheck,
              title: "Role-Secured Admin",
              desc: "Owner, Finance, and Support consoles with TOTP 2FA and immutable audit logs.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="animate-rise rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-xs"
              >
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--tint)] text-[var(--primary)]">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="mt-3.5 text-base font-extrabold">{item.title}</h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--gray)]">{item.desc}</p>
              </div>
            );
          })}
        </section>
      </main>
    </div>
  );
}
