"use client";

import React, { useState } from "react";
import { Check, Copy, ExternalLink, Gift, ShieldCheck, Ticket, Users, Zap } from "lucide-react";
import {
  DEFAULT_WHATSAPP_SUBTITLE,
  DEFAULT_WHATSAPP_TITLE,
  normalizeWhatsappCommunityUrl,
} from "@/lib/reference";

function WhatsappMark({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M12.04 2C6.51 2 2.02 6.49 2.02 12.02c0 1.77.46 3.5 1.34 5.02L2 22l5.1-1.34a9.98 9.98 0 0 0 4.94 1.31h.01c5.53 0 10.02-4.49 10.02-10.02A9.96 9.96 0 0 0 19.12 4.9 9.95 9.95 0 0 0 12.04 2Zm5.83 14.23c-.25.7-1.46 1.34-2.01 1.41-.51.07-1.16.1-1.87-.12-.43-.14-.99-.32-1.7-.63-2.99-1.29-4.94-4.32-5.09-4.52-.15-.2-1.21-1.61-1.21-3.07 0-1.46.77-2.18 1.04-2.48.27-.3.59-.38.79-.38.2 0 .4 0 .57.01.18.01.43-.07.67.51.25.6.85 2.06.92 2.21.08.15.13.33.03.53-.1.2-.15.33-.3.5-.15.17-.31.39-.45.52-.15.15-.3.31-.13.61.18.3.78 1.29 1.68 2.09 1.15 1.02 2.12 1.34 2.42 1.49.3.15.48.13.66-.08.18-.2.75-.87.95-1.17.2-.3.4-.25.67-.15.27.1 1.74.82 2.04.97.3.15.5.22.57.35.08.13.08.73-.17 1.43Z" />
    </svg>
  );
}

export function WhatsappCommunityCard({
  url,
  title,
  subtitle,
  enabled = true,
  previewMode = false,
  onCopy,
}: {
  url?: string;
  title?: string;
  subtitle?: string;
  enabled?: boolean;
  previewMode?: boolean;
  onCopy?: (msg: string) => void;
}) {
  const [copied, setCopied] = useState(false);

  const norm = normalizeWhatsappCommunityUrl(url);
  const validUrl = norm.ok ? norm.url : "";
  const isActive = Boolean(enabled && validUrl);

  if (!isActive && !previewMode) {
    return null;
  }

  let hostBadge = "chat.whatsapp.com";
  if (validUrl) {
    try {
      hostBadge = new URL(validUrl).hostname;
    } catch {
      hostBadge = "whatsapp.com";
    }
  }

  const displayTitle = (title ?? "").trim() || DEFAULT_WHATSAPP_TITLE;
  const displaySubtitle = (subtitle ?? "").trim() || DEFAULT_WHATSAPP_SUBTITLE;

  async function handleCopyLink() {
    if (!validUrl) return;
    try {
      await navigator.clipboard.writeText(validUrl);
      setCopied(true);
      onCopy?.("WhatsApp community invite link copied!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onCopy?.("Could not copy link automatically. Use the Join button instead.");
    }
  }

  return (
    <section
      aria-label="WhatsApp Community"
      className="relative overflow-hidden rounded-3xl border border-emerald-400/35 bg-gradient-to-br from-[#05261c] via-[#0b4a36] to-[#08242c] p-5 text-white shadow-[0_20px_50px_-15px_rgba(16,185,129,0.35)] sm:p-6"
    >
      {/* Top shimmer accent line */}
      <div
        aria-hidden="true"
        className="animate-bar-shimmer pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-400 via-[#25D366] to-teal-300 opacity-90"
      />

      {/* Ambient decorative orbs */}
      <div
        aria-hidden="true"
        className="animate-orb pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-[#25D366]/20 blur-2xl"
      />
      <div
        aria-hidden="true"
        className="animate-orb pointer-events-none absolute -bottom-14 left-12 h-36 w-36 rounded-full bg-teal-300/15 blur-2xl"
        style={{ animationDelay: "-4s" }}
      />

      <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-4">
          {/* Glowing WhatsApp badge */}
          <div className="relative shrink-0">
            <div
              aria-hidden="true"
              className="animate-wa-glow absolute -inset-1 rounded-2xl bg-[#25D366]/40 blur-md"
            />
            <div className="relative grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-[#25D366] to-[#128C7E] text-white shadow-lg ring-1 ring-white/25">
              <WhatsappMark className="h-7 w-7" />
            </div>
            <span
              aria-hidden="true"
              className="absolute -right-1 -top-1 flex h-3.5 w-3.5 items-center justify-center"
            >
              {isActive && (
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#25D366] opacity-75" />
              )}
              <span
                className={`relative inline-flex h-2.5 w-2.5 rounded-full ring-2 ring-[#06291f] ${
                  isActive ? "bg-[#25D366]" : "bg-amber-400"
                }`}
              />
            </span>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/30 bg-emerald-400/15 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-emerald-200">
                <Users className="h-3 w-3" />
                {isActive ? "Official Community Live" : previewMode ? "Hidden Preview" : "Community"}
              </span>
              {validUrl && (
                <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11px] font-bold text-emerald-100/90">
                  <ShieldCheck className="h-3 w-3 text-[#25D366]" />
                  {hostBadge}
                </span>
              )}
            </div>

            <h2 className="mt-2 text-lg font-extrabold tracking-tight text-white sm:text-xl">
              {displayTitle}
            </h2>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-emerald-100/85 sm:text-sm">
              {displaySubtitle}
            </p>

            <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-bold text-emerald-50/90">
              <span className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/10 px-2.5 py-1 backdrop-blur-sm">
                <Zap className="h-3 w-3 text-[#25D366]" /> Instant Alerts
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/10 px-2.5 py-1 backdrop-blur-sm">
                <Gift className="h-3 w-3 text-amber-300" /> Giveaway Drops
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/10 px-2.5 py-1 backdrop-blur-sm">
                <Ticket className="h-3 w-3 text-cyan-300" /> Promo Codes
              </span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-col gap-2 sm:flex-row lg:flex-col xl:flex-row">
          {validUrl && (previewMode || isActive) ? (
            <>
              <a
                href={validUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-[#25D366] px-5 text-sm font-extrabold text-[#042411] shadow-[0_10px_28px_rgba(37,211,102,0.4)] transition hover:-translate-y-0.5 hover:bg-[#2be06f] hover:shadow-[0_14px_34px_rgba(37,211,102,0.55)]"
              >
                <WhatsappMark className="h-4 w-4 shrink-0" />
                <span>Join WhatsApp Community</span>
                <ExternalLink className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </a>
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex h-11 items-center justify-center gap-1.5 rounded-2xl border border-white/20 bg-white/10 px-4 text-xs font-extrabold text-white backdrop-blur-sm transition hover:bg-white/20"
              >
                {copied ? <Check className="h-4 w-4 text-[#25D366]" /> : <Copy className="h-4 w-4" />}
                {copied ? "Copied!" : "Copy Invite"}
              </button>
            </>
          ) : (
            <div className="rounded-2xl border border-amber-300/35 bg-amber-400/15 px-4 py-2.5 text-xs font-bold text-amber-100">
              {!enabled
                ? "Toggle on & add link to display this card on member dashboards."
                : "Paste a valid WhatsApp Community URL above to enable the Join button."}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
