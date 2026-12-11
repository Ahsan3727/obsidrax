"use client";

import React from "react";

const PARROT_STUDIO_IMAGES = [
  "/parrots/parrot-01.jpg",
  "/parrots/parrot-02.jpg",
  "/parrots/parrot-03.jpg",
  "/parrots/parrot-04.jpg",
] as const;

export function getParrotImageSrc(tierId: number = 1): string {
  const safeIdx = (Math.max(1, Math.round(tierId)) - 1) % PARROT_STUDIO_IMAGES.length;
  return PARROT_STUDIO_IMAGES[safeIdx]!;
}

/**
 * Photorealistic studio habitat frame showing each tier's Parrot species beside its
 * glowing crystal egg with smooth subtle breathing motion, vignette blend, and light motes.
 */
export function ParrotHabitatArt({
  tierId = 1,
  name = "Parrot",
  colour = "#4361ee",
  selected = false,
  active = false,
  className = "aspect-[4/3] w-full",
}: {
  tierId?: number;
  name?: string;
  colour?: string;
  selected?: boolean;
  active?: boolean;
  className?: string;
}) {
  const imgSrc = getParrotImageSrc(tierId);

  return (
    <div
      className={`relative overflow-hidden bg-[#081224] ${className}`}
      style={{
        boxShadow: selected || active ? `inset 0 0 38px ${colour}33` : undefined,
      }}
    >
      {/* Photorealistic Studio Portrait */}
      <img
        src={imgSrc}
        alt={`${name} studio portrait`}
        loading="lazy"
        className={`h-full w-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-105 ${
          selected || active ? "animate-parrot-studio" : ""
        }`}
      />

      {/* Cinematic Vignette Blend Into Dark Card Frame */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(circle at 50% 42%, transparent 48%, rgba(8, 18, 36, 0.72) 100%), linear-gradient(to top, rgba(8, 18, 36, 0.85) 0%, transparent 28%)`,
        }}
      />

      {/* Subtle Tier Colour Ambient Rim Tint */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-1.5 opacity-80"
        style={{
          background: `linear-gradient(90deg, transparent, ${colour}, transparent)`,
        }}
      />

      {/* Animated Floating Energy Motes on Selected / Active Habitats */}
      {(selected || active) && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <span
            className="animate-mote-rise absolute bottom-4 left-[18%] h-1.5 w-1.5 rounded-full bg-white/80 blur-[0.5px]"
          />
          <span
            className="animate-mote-rise absolute bottom-6 right-[22%] h-2 w-2 rounded-full blur-[0.5px]"
            style={{ backgroundColor: colour, animationDelay: "-1.1s" }}
          />
          <span
            className="animate-mote-rise absolute bottom-8 left-[58%] h-1.5 w-1.5 rounded-full bg-cyan-300/80 blur-[0.5px]"
            style={{ animationDelay: "-2.1s" }}
          />
        </div>
      )}
    </div>
  );
}

/** Smooth circular SVG progress ring for live cycle accrual & incubator dock. */
export function CycleProgressRing({
  percent,
  colour = "#4361ee",
  size = 64,
  strokeWidth = 6,
  label,
}: {
  percent: number;
  colour?: string;
  size?: number;
  strokeWidth?: number;
  label?: string;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const r = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (clamped / 100) * circ;

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.14"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={colour}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 700ms cubic-bezier(0.22, 1, 0.36, 1)" }}
        />
      </svg>
      <span className="absolute text-[11px] font-extrabold tabular-nums">
        {label ?? `${Math.round(clamped)}%`}
      </span>
    </div>
  );
}
