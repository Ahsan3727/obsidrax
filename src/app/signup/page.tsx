"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { useToast } from "@/components/Providers";

function SignupWizard() {
  const router = useRouter();
  const params = useSearchParams();
  const { pushToast } = useToast();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [usernameStatus, setUsernameStatus] = useState<{
    checking: boolean;
    available?: boolean;
    reason?: string;
  }>({ checking: false });

  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [referralCode, setReferralCode] = useState(params.get("ref") || "");

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [agree, setAgree] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [signupBonusPkr, setSignupBonusPkr] = useState(0);

  // 3D pointer tilt for wallet preview card matching HTML prototype
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  useEffect(() => {
    fetch("/api/health")
      .then((r) => (r.ok ? r.json() : null))
      .then((h) => {
        if (h && typeof h.signupBonusPkr === "number" && h.signupBonusPkr > 0) {
          setSignupBonusPkr(h.signupBonusPkr);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const clean = username.trim();
    if (!clean) {
      setUsernameStatus({ checking: false });
      return;
    }
    const timer = setTimeout(async () => {
      setUsernameStatus({ checking: true });
      try {
        const res = await fetch(`/api/auth/check-username?username=${encodeURIComponent(clean)}`);
        const data = await res.json();
        setUsernameStatus({ checking: false, available: Boolean(data.available), reason: data.reason });
      } catch {
        setUsernameStatus({ checking: false });
      }
    }, 320);
    return () => clearTimeout(timer);
  }, [username]);

  const rules = useMemo(
    () => [
      { ok: password.length >= 8, label: "8 or more characters" },
      { ok: /[a-z]/.test(password) && /[A-Z]/.test(password), label: "Upper and lower case" },
      { ok: /\d/.test(password), label: "At least one number" },
      { ok: /[^A-Za-z0-9]/.test(password), label: "At least one symbol" },
    ],
    [password]
  );
  const pwScore = rules.filter((r) => r.ok).length;
  const pwStrengthLabel = ["", "Weak", "Fair", "Good", "Strong"][pwScore] || "Enter password";

  function handleNextFromStep1() {
    setError("");
    if (name.trim().length < 2) {
      setError("Enter your full name (at least 2 characters).");
      return;
    }
    if (!/^[a-zA-Z0-9_]{3,24}$/.test(username.trim())) {
      setError("Username must be 3–24 characters using letters, numbers, or _.");
      return;
    }
    if (usernameStatus.available === false) {
      setError(usernameStatus.reason || "Choose a different username.");
      return;
    }
    setStep(2);
  }

  function handleNextFromStep2() {
    setError("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    if (phone.trim() && phone.trim().length < 7) {
      setError("Enter a valid phone number or leave it blank.");
      return;
    }
    setStep(3);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    if (!agree) {
      setError("Accept the platform terms to continue.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          username: username.trim(),
          email: email.trim(),
          phone: phone.trim(),
          password,
          referralCode: referralCode.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Registration failed.");
        return;
      }

      const authRes = await signIn("credentials", {
        identifier: email.trim(),
        password,
        redirect: false,
      });
      pushToast(
        data.signupBonusPaisa > 0
          ? `Welcome to OBSIDRAX! +PKR ${Math.round(data.signupBonusPaisa / 100).toLocaleString("en-PK")} welcome signup bonus added to your wallet!`
          : "Welcome to OBSIDRAX! Account ready."
      );
      router.push(authRes?.ok ? "/dashboard" : "/login");
      router.refresh();
    } catch {
      setError("Network error while creating your account.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-[var(--bg)] px-4 py-7 text-[var(--text)]">
      <div
        aria-hidden="true"
        className="animate-orb pointer-events-none absolute -left-24 top-12 h-72 w-72 rounded-full bg-[var(--primary)]/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="animate-orb pointer-events-none absolute -right-24 bottom-8 h-72 w-72 rounded-full bg-cyan-400/15 blur-3xl"
        style={{ animationDelay: "-3.5s" }}
      />
      <div className="relative z-10 mx-auto flex max-w-5xl items-center justify-between pb-5">
        <Link href="/" className="text-sm font-extrabold text-[var(--primary)] hover:underline">
          ← Back to Sign In
        </Link>
        <ThemeToggle />
      </div>

      <div className="relative z-10 mx-auto grid max-w-5xl gap-6 lg:grid-cols-[1fr_1.15fr]">
        <aside className="animate-dash-in relative flex flex-col justify-between overflow-hidden rounded-3xl bg-gradient-to-br from-[#0b1f3a] via-[#2c3ea8] to-[#3f37c9] p-7 text-white shadow-2xl">
          <div
            aria-hidden="true"
            className="animate-bar-shimmer pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-cyan-300 via-indigo-400 to-fuchsia-400"
          />
          <div>
            <div className="flex items-center gap-2 text-xs font-extrabold tracking-widest text-cyan-300">
              <ShieldCheck className="h-4 w-4" /> OBSIDRAX MEMBER CARD
            </div>
            <h2 className="mt-4 text-2xl font-extrabold leading-tight">
              Your wallet card fills in as you complete each step.
            </h2>
            <p className="mt-2 text-sm text-white/80">
              Instant account activation protected by encrypted credentials.
            </p>
          </div>

          <div
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const x = (e.clientX - rect.left) / rect.width - 0.5;
              const y = (e.clientY - rect.top) / rect.height - 0.5;
              setTilt({ rx: -y * 10, ry: x * 12 });
            }}
            onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
            style={{
              transform: `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
              transition: "transform 160ms ease-out",
            }}
            className="mt-8 rounded-2xl border border-white/25 bg-gradient-to-br from-white/20 to-white/5 p-5 shadow-2xl backdrop-blur-md"
          >
            <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-widest opacity-85">
              <span>OBSIDRAX • PKR</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px]">
                <Sparkles className="h-3 w-3" /> Step {step}/3
              </span>
            </div>
            <div className="mt-5 text-xl font-extrabold tracking-tight">
              {name.trim() || "Full Name"}
            </div>
            <div className="text-sm font-semibold text-cyan-200">
              @{username.trim() || "username"}
            </div>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-white/20 pt-3 text-xs opacity-90">
              <span>{email.trim() || "Email address"}</span>
              <span>{phone.trim() || "Phone number"}</span>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-between text-xs text-white/75">
            <span>
              {signupBonusPkr > 0
                ? `Welcome gift: +PKR ${signupBonusPkr.toLocaleString("en-PK")} signup bonus`
                : "Referral bonus ready"}
            </span>
            <span>{referralCode.trim() ? `Ref: ${referralCode.trim().toUpperCase()}` : "Optional invite code"}</span>
          </div>
        </aside>

        <section
          className="animate-dash-in rounded-3xl border border-[var(--border)] bg-[var(--card)]/95 p-7 shadow-xl backdrop-blur-md"
          style={{ animationDelay: "80ms" }}
        >
          {signupBonusPkr > 0 && (
            <div className="mb-4 flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-[var(--ok-bg)] px-4 py-2.5 text-xs font-extrabold text-[var(--ok-t)]">
              <Sparkles className="h-4 w-4 shrink-0" />
              First-Time Signup Bonus Active: Get PKR {signupBonusPkr.toLocaleString("en-PK")} in your wallet automatically upon registration!
            </div>
          )}
          <div className="flex items-center justify-between gap-2">
            <div>
              <h1 className="text-2xl font-extrabold">Create your account</h1>
              <p className="mt-0.5 text-sm text-[var(--gray)]">
                Step {step} of 3 · {step === 1 ? "Identity" : step === 2 ? "Contact" : "Security"}
              </p>
            </div>
            <div className="flex gap-1.5" aria-label="Progress">
              {[1, 2, 3].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => n < step && setStep(n as 1 | 2 | 3)}
                  className={`h-2.5 w-8 rounded-full transition ${
                    n <= step ? "bg-[var(--primary)]" : "bg-[var(--light)]"
                  }`}
                />
              ))}
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-xl bg-[var(--bad-bg)] px-3.5 py-2.5 text-sm font-semibold text-[var(--bad-t)]"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-4">
            {step === 1 && (
              <>
                <div>
                  <label className="mb-1 block text-xs font-extrabold">Full name</label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Full name"
                    className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3.5 text-sm outline-none focus:border-[var(--primary)]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-extrabold">Choose username</label>
                  <input
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value.replace(/\s+/g, ""))}
                    placeholder="username"
                    className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3.5 text-sm outline-none focus:border-[var(--primary)]"
                  />
                  {username.trim() && (
                    <div
                      className={`mt-1.5 text-xs font-bold ${
                        usernameStatus.checking
                          ? "text-[var(--gray)]"
                          : usernameStatus.available
                            ? "text-[var(--ok-t)]"
                            : "text-[var(--bad-t)]"
                      }`}
                    >
                      {usernameStatus.checking ? "Checking availability..." : usernameStatus.reason}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleNextFromStep1}
                  className="mt-2 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[var(--primary)] font-bold text-[var(--on-primary)]"
                >
                  Continue <ArrowRight className="h-4 w-4" />
                </button>
              </>
            )}

            {step === 2 && (
              <>
                <div>
                  <label className="mb-1 block text-xs font-extrabold">Email address</label>
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@domain.com"
                    className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3.5 text-sm outline-none focus:border-[var(--primary)]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-extrabold">Phone number</label>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+92 300 0000000"
                    className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3.5 text-sm outline-none focus:border-[var(--primary)]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-extrabold">Referral code (optional)</label>
                  <input
                    value={referralCode}
                    onChange={(e) => setReferralCode(e.target.value)}
                    placeholder="Optional invite code"
                    className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3.5 text-sm uppercase outline-none focus:border-[var(--primary)]"
                  />
                </div>
                <div className="mt-2 grid grid-cols-[auto_1fr] gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setError("");
                      setStep(1);
                    }}
                    className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-[var(--border)] px-4 text-sm font-bold"
                  >
                    <ArrowLeft className="h-4 w-4" /> Back
                  </button>
                  <button
                    type="button"
                    onClick={handleNextFromStep2}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[var(--primary)] font-bold text-[var(--on-primary)]"
                  >
                    Continue <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </>
            )}

            {step === 3 && (
              <>
                <div>
                  <label className="mb-1 block text-xs font-extrabold">Create password</label>
                  <div className="relative">
                    <input
                      required
                      type={showPw ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 8 characters"
                      className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] pl-3.5 pr-10 text-sm outline-none focus:border-[var(--primary)]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPw((v) => !v)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-[var(--gray)]"
                    >
                      {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs">
                    <span className="text-[var(--gray)]">Strength</span>
                    <span className="font-extrabold">{pwStrengthLabel}</span>
                  </div>
                  <div className="mt-1 grid grid-cols-4 gap-1.5">
                    {[1, 2, 3, 4].map((idx) => (
                      <div
                        key={idx}
                        className={`h-1.5 rounded-full ${
                          pwScore >= idx
                            ? pwScore >= 3
                              ? "bg-emerald-500"
                              : "bg-amber-500"
                            : "bg-[var(--light)]"
                        }`}
                      />
                    ))}
                  </div>
                  <ul className="mt-2 grid grid-cols-2 gap-1 text-[11px] text-[var(--gray)]">
                    {rules.map((r) => (
                      <li
                        key={r.label}
                        className={`flex items-center gap-1 ${
                          r.ok ? "font-bold text-[var(--ok-t)]" : ""
                        }`}
                      >
                        <Check className="h-3 w-3" /> {r.label}
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold">Confirm password</label>
                  <input
                    required
                    type={showPw ? "text" : "password"}
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    placeholder="Repeat password"
                    className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3.5 text-sm outline-none focus:border-[var(--primary)]"
                  />
                </div>

                <label className="flex items-start gap-2 text-xs text-[var(--gray)]">
                  <input
                    type="checkbox"
                    checked={agree}
                    onChange={(e) => setAgree(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded accent-[var(--primary)]"
                  />
                  <span>
                    I agree to the OBSIDRAX Terms of Service and account verification policies.
                  </span>
                </label>

                <div className="mt-2 grid grid-cols-[auto_1fr] gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setError("");
                      setStep(2);
                    }}
                    className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-[var(--border)] px-4 text-sm font-bold"
                  >
                    <ArrowLeft className="h-4 w-4" /> Back
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[var(--primary)] font-bold text-[var(--on-primary)] disabled:opacity-60"
                  >
                    <UserPlus className="h-4 w-4" />
                    {loading ? "Creating account..." : "Create Account"}
                  </button>
                </div>
              </>
            )}
          </form>

          <div className="mt-5 flex items-center justify-between border-t border-[var(--border)] pt-4 text-xs text-[var(--gray)]">
            <span className="inline-flex items-center gap-1">
              <CheckCircle2 className="h-3.5 w-3.5 text-[var(--ok-t)]" />
              Instant activation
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

export default function SignupPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--bg)]" />}>
      <SignupWizard />
    </Suspense>
  );
}
