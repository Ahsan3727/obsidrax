"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { Eye, EyeOff, Lock, LogIn, User } from "lucide-react";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { useToast } from "@/components/Providers";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { pushToast } = useToast();
  const callbackUrl = searchParams.get("callbackUrl") || "/dashboard";

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [needsTotp, setNeedsTotp] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!identifier.trim() || !password) {
      setError("Enter your email or username and password.");
      return;
    }

    setLoading(true);
    try {
      const res = await signIn("credentials", {
        identifier: identifier.trim(),
        password,
        totpCode: totpCode.trim(),
        redirect: false,
      });

      if (!res || res.error) {
        if (res?.error === "TOTP_REQUIRED") {
          setNeedsTotp(true);
          setError("Enter the 6-digit authenticator code for this account.");
          return;
        }
        setError(
          res?.error === "CredentialsSignin"
            ? "Invalid username/email, password, or 2FA code."
            : res?.error || "Sign-in failed."
        );
        return;
      }

      pushToast("Signed in successfully.");
      const sessionRes = await fetch("/api/auth/session");
      const sessionData = await sessionRes.json();
      const role = sessionData?.user?.role;
      const isAdmin = role === "owner" || role === "finance" || role === "support";
      router.push(callbackUrl === "/dashboard" && isAdmin ? "/admin" : callbackUrl);
      router.refresh();
    } catch {
      setError("Unable to reach authentication service.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-screen flex-col justify-center overflow-hidden bg-[var(--bg)] px-4 py-8 text-[var(--text)]">
      <div
        aria-hidden="true"
        className="animate-orb pointer-events-none absolute -left-24 top-10 h-72 w-72 rounded-full bg-[var(--primary)]/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="animate-orb pointer-events-none absolute -right-24 bottom-10 h-72 w-72 rounded-full bg-cyan-400/15 blur-3xl"
        style={{ animationDelay: "-3.5s" }}
      />
      <div className="relative z-10 mx-auto flex w-full max-w-md justify-end pb-4">
        <ThemeToggle />
      </div>
      <div className="animate-dash-in relative z-10 mx-auto w-full max-w-md overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--card)]/95 p-7 shadow-2xl backdrop-blur-md">
        <div
          aria-hidden="true"
          className="animate-bar-shimmer pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#4361ee] via-cyan-400 to-[#3f37c9]"
        />
        <div className="mb-6 flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-[#4361ee] to-[#3f37c9] font-extrabold text-white shadow-md">
            O
          </div>
          <div>
            <div className="font-extrabold tracking-tight">OBSIDRAX</div>
            <div className="text-xs text-[var(--gray)]">Sign in to your account</div>
          </div>
        </div>

        <h1 className="text-2xl font-extrabold tracking-tight">Welcome back.</h1>
        <p className="mt-1 text-sm text-[var(--gray)]">
          Sign in to OBSIDRAX with your email or username.
        </p>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl bg-[var(--bad-bg)] px-3.5 py-2.5 text-sm font-semibold text-[var(--bad-t)]"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-4" noValidate>
          <div>
            <label htmlFor="id" className="mb-1.5 block text-xs font-extrabold uppercase tracking-wide">
              Email or username
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--gray)]" />
              <input
                id="id"
                type="text"
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Email or username"
                className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] pl-10 pr-3 text-sm outline-none focus:border-[var(--primary)]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="pw" className="mb-1.5 block text-xs font-extrabold uppercase tracking-wide">
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--gray)]" />
              <input
                id="pw"
                type={showPw ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] pl-10 pr-10 text-sm outline-none focus:border-[var(--primary)]"
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                aria-label={showPw ? "Hide password" : "Show password"}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[var(--gray)] hover:bg-[var(--light)]"
              >
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {needsTotp && (
            <div>
              <label htmlFor="totp" className="mb-1.5 block text-xs font-extrabold uppercase tracking-wide">
                Authenticator 2FA Code
              </label>
              <input
                id="totp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ""))}
                placeholder="6-digit code"
                className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-center text-base font-extrabold tracking-widest outline-none focus:border-[var(--primary)]"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="mt-2 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-4 text-sm font-bold text-[var(--on-primary)] shadow-md transition hover:-translate-y-0.5 hover:brightness-110 disabled:opacity-60"
          >
            <LogIn className="h-4 w-4" />
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <div className="mt-5 flex items-center justify-between border-t border-[var(--border)] pt-4 text-xs text-[var(--gray)]">
          <span>New member?</span>
          <Link href="/signup" className="font-bold text-[var(--primary)] hover:underline">
            Create an account
          </Link>
        </div>
      </div>
    </div>
  );
}

export function LoginClient() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-[var(--gray)]">Loading sign-in...</div>}>
      <LoginForm />
    </Suspense>
  );
}
