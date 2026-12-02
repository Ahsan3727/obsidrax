"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { CheckCircle2, Eye, EyeOff, ShieldCheck, UserPlus } from "lucide-react";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { useToast } from "@/components/Providers";

export default function SignupPage() {
  const router = useRouter();
  const { pushToast } = useToast();

  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [referralCode, setReferralCode] = useState("");
  const [agree, setAgree] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const pwScore = useMemo(() => {
    return [
      password.length >= 8,
      /[a-z]/.test(password) && /[A-Z]/.test(password),
      /\d/.test(password),
      /[^A-Za-z0-9]/.test(password),
    ].filter(Boolean).length;
  }, [password]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    if (!agree) {
      setError("Accept the Terms & informational notice to continue.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          username,
          email,
          phone,
          password,
          referralCode: referralCode || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create account.");
        return;
      }

      const authRes = await signIn("credentials", {
        identifier: email,
        password,
        redirect: false,
      });
      pushToast("Member account created.");
      router.push(authRes?.ok ? "/dashboard" : "/login");
      router.refresh();
    } catch {
      setError("Network error while registering.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] px-4 py-8 text-[var(--text)]">
      <div className="mx-auto flex max-w-4xl items-center justify-between pb-5">
        <Link href="/" className="text-sm font-extrabold text-[var(--primary)] hover:underline">
          ← Back to OBSIDRAX
        </Link>
        <ThemeToggle />
      </div>

      <div className="mx-auto grid max-w-4xl gap-6 lg:grid-cols-[1fr_1.15fr]">
        <aside className="flex flex-col justify-between rounded-3xl bg-gradient-to-br from-[#4361ee] to-[#3f37c9] p-7 text-white shadow-xl">
          <div>
            <div className="flex items-center gap-2 font-extrabold tracking-wider">
              <ShieldCheck className="h-5 w-5" /> OBSIDRAX
            </div>
            <h2 className="mt-5 text-2xl font-extrabold leading-tight">
              Your profile card updates live as you fill in your details.
            </h2>
            <p className="mt-2 text-sm text-white/80">
              Passwords are hashed server-side with bcrypt; no OTP or demo credentials are hardcoded.
            </p>
          </div>

          <div className="mt-8 rounded-2xl border border-white/25 bg-white/15 p-5 backdrop-blur-md">
            <div className="flex items-center justify-between text-xs uppercase tracking-widest opacity-80">
              <span>Member Card Preview</span>
              <span>Active</span>
            </div>
            <div className="mt-5 text-lg font-extrabold">{name || "Your Full Name"}</div>
            <div className="text-sm opacity-85">@{username || "username"}</div>
            <div className="mt-4 flex flex-wrap justify-between gap-2 border-t border-white/20 pt-3 text-xs opacity-90">
              <span>{email || "you@example.com"}</span>
              <span>{phone || "+92 300 1234567"}</span>
            </div>
          </div>
        </aside>

        <section className="rounded-3xl border border-[var(--border)] bg-[var(--card)] p-7 shadow-xl">
          <h1 className="text-2xl font-extrabold">Create member account</h1>
          <p className="mt-1 text-sm text-[var(--gray)]">
            All inputs are validated server-side with Zod.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-xl bg-[var(--bad-bg)] px-3.5 py-2.5 text-sm font-semibold text-[var(--bad-t)]"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-extrabold">Full name</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Ali Khan"
                className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm outline-none focus:border-[var(--primary)]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-extrabold">Username</label>
              <input
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="ali_khan"
                className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm outline-none focus:border-[var(--primary)]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-extrabold">Mobile number</label>
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+92 300 1234567"
                className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm outline-none focus:border-[var(--primary)]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-extrabold">Email</label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm outline-none focus:border-[var(--primary)]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-extrabold">Password (8+ chars)</label>
              <div className="relative">
                <input
                  required
                  type={showPw ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] pl-3 pr-9 text-sm outline-none focus:border-[var(--primary)]"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--gray)]"
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <div className="mt-1.5 grid grid-cols-4 gap-1">
                {[1, 2, 3, 4].map((n) => (
                  <span
                    key={n}
                    className={`h-1.5 rounded-full ${
                      pwScore >= n
                        ? pwScore >= 3
                          ? "bg-emerald-500"
                          : "bg-amber-500"
                        : "bg-[var(--border)]"
                    }`}
                  />
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-extrabold">Confirm password</label>
              <input
                required
                type={showPw ? "text" : "password"}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm outline-none focus:border-[var(--primary)]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-extrabold">Referral code (optional, info only)</label>
              <input
                value={referralCode}
                onChange={(e) => setReferralCode(e.target.value)}
                placeholder="Optional code"
                className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm outline-none focus:border-[var(--primary)]"
              />
            </div>

            <label className="flex items-start gap-2.5 text-xs text-[var(--gray)] sm:col-span-2">
              <input
                type="checkbox"
                checked={agree}
                onChange={(e) => setAgree(e.target.checked)}
                className="mt-0.5 h-4 w-4"
              />
              <span>
                I acknowledge OBSIDRAX financial payouts are disabled/gated and informational previews
                carry no guaranteed financial returns.
              </span>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-4 text-sm font-bold text-[var(--on-primary)] sm:col-span-2 disabled:opacity-60"
            >
              {loading ? (
                "Creating account..."
              ) : (
                <>
                  <UserPlus className="h-4 w-4" /> Create Account
                </>
              )}
            </button>
          </form>

          <div className="mt-4 flex items-center justify-between border-t border-[var(--border)] pt-3 text-xs text-[var(--gray)]">
            <span className="inline-flex items-center gap-1">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Server-verified registration
            </span>
            <Link href="/login" className="font-bold text-[var(--primary)] hover:underline">
              Sign in instead
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
