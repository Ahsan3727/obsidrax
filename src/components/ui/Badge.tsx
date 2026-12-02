import React from "react";

type BadgeVariant = "ok" | "wait" | "bad" | "info" | "neu";

const BADGE_CLASSES: Record<BadgeVariant, string> = {
  ok: "bg-[var(--ok-bg)] text-[var(--ok-t)]",
  wait: "bg-[var(--wait-bg)] text-[var(--wait-t)]",
  bad: "bg-[var(--bad-bg)] text-[var(--bad-t)]",
  info: "bg-[var(--info-bg)] text-[var(--info-t)]",
  neu: "bg-[var(--light)] text-[var(--gray)] border border-[var(--border)]",
};

export function Badge({
  variant = "neu",
  children,
}: {
  variant?: BadgeVariant;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-extrabold whitespace-nowrap ${BADGE_CLASSES[variant]}`}
    >
      {children}
    </span>
  );
}
