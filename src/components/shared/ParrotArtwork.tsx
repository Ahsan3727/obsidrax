"use client";

import React, { useId } from "react";

/**
 * High-detail, layered SVG illustration of a perched Parrot beside a 3D-shaded Tier Egg
 * inside an incubator aura, dynamically shaded to each tier's accent colour.
 */
export function ParrotHabitatArt({
  colour = "#4361ee",
  selected = false,
  active = false,
  className = "h-36 w-48",
}: {
  colour?: string;
  selected?: boolean;
  active?: boolean;
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const ids = {
    aura: `aura-${uid}`,
    body: `body-${uid}`,
    wing: `wing-${uid}`,
    wingTip: `tip-${uid}`,
    tail: `tail-${uid}`,
    egg: `egg-${uid}`,
    eggBand: `band-${uid}`,
    beak: `beak-${uid}`,
    pedestal: `ped-${uid}`,
    nest: `nest-${uid}`,
  };

  return (
    <svg
      viewBox="0 0 220 156"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <radialGradient id={ids.aura} cx="50%" cy="52%" r="50%">
          <stop offset="0%" stopColor={colour} stopOpacity={selected || active ? "0.48" : "0.26"} />
          <stop offset="55%" stopColor={colour} stopOpacity="0.12" />
          <stop offset="100%" stopColor={colour} stopOpacity="0" />
        </radialGradient>

        <linearGradient id={ids.pedestal} x1="40" y1="122" x2="180" y2="144" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1e293b" stopOpacity="0.9" />
          <stop offset="50%" stopColor={colour} stopOpacity="0.45" />
          <stop offset="100%" stopColor="#0f172a" stopOpacity="0.95" />
        </linearGradient>

        <linearGradient id={ids.body} x1="65" y1="22" x2="112" y2="105" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={colour} />
          <stop offset="55%" stopColor={colour} stopOpacity="0.88" />
          <stop offset="100%" stopColor="#0f172a" stopOpacity="0.95" />
        </linearGradient>

        <linearGradient id={ids.wing} x1="78" y1="45" x2="128" y2="108" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.45" />
          <stop offset="28%" stopColor={colour} />
          <stop offset="100%" stopColor="#09111f" stopOpacity="0.92" />
        </linearGradient>

        <linearGradient id={ids.wingTip} x1="88" y1="62" x2="124" y2="115" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.9" />
          <stop offset="55%" stopColor={colour} />
          <stop offset="100%" stopColor="#0b1324" />
        </linearGradient>

        <linearGradient id={ids.tail} x1="100" y1="90" x2="136" y2="146" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={colour} />
          <stop offset="65%" stopColor="#1e3a8a" />
          <stop offset="100%" stopColor="#090d16" />
        </linearGradient>

        <radialGradient id={ids.egg} cx="36%" cy="28%" r="68%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="28%" stopColor="#fef3c7" />
          <stop offset="68%" stopColor={colour} stopOpacity="0.82" />
          <stop offset="100%" stopColor="#0f172a" />
        </radialGradient>

        <linearGradient id={ids.eggBand} x1="142" y1="94" x2="176" y2="112" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.7" />
          <stop offset="50%" stopColor={colour} />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0.1" />
        </linearGradient>

        <linearGradient id={ids.beak} x1="56" y1="30" x2="40" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="65%" stopColor="#d97706" />
          <stop offset="100%" stopColor="#78350f" />
        </linearGradient>

        <linearGradient id={ids.nest} x1="130" y1="118" x2="188" y2="136" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#b45309" />
          <stop offset="50%" stopColor="#d97706" />
          <stop offset="100%" stopColor="#451a03" />
        </linearGradient>
      </defs>

      {/* Ambient Backdrop Glow */}
      <ellipse cx="110" cy="80" rx="95" ry="66" fill={`url(#${ids.aura})`} />

      {/* Glass Showcase Pedestal & Rim */}
      <ellipse cx="110" cy="136" rx="84" ry="12" fill={`url(#${ids.pedestal})`} />
      <ellipse
        cx="110"
        cy="134"
        rx="82"
        ry="10"
        stroke={colour}
        strokeOpacity={selected ? "0.75" : "0.35"}
        strokeWidth="1.2"
      />
      <ellipse cx="110" cy="134" rx="64" ry="6" stroke="#ffffff" strokeOpacity="0.16" strokeWidth="0.8" />

      {/* Elevated Floating Mote Particles */}
      {(selected || active) && (
        <g aria-hidden="true">
          <circle cx="44" cy="96" r="2.1" fill="#ffffff" fillOpacity="0.7" className="animate-mote-rise" />
          <circle
            cx="176"
            cy="72"
            r="1.8"
            fill={colour}
            fillOpacity="0.9"
            className="animate-mote-rise"
            style={{ animationDelay: "-1.1s" }}
          />
          <circle
            cx="132"
            cy="40"
            r="1.6"
            fill="#67e8f9"
            fillOpacity="0.85"
            className="animate-mote-rise"
            style={{ animationDelay: "-2.2s" }}
          />
        </g>
      )}

      {/* Sculpted Perch Branch / Stand */}
      <path
        d="M36 105 C56 101, 96 101, 118 106"
        stroke="#475569"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <path
        d="M37 103.5 C57 99.8, 95 99.8, 117 104.5"
        stroke="#94a3b8"
        strokeOpacity="0.55"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path d="M74 104 L74 132" stroke="#334155" strokeWidth="4" strokeLinecap="round" />
      <ellipse cx="74" cy="132" rx="14" ry="3.5" fill="#1e293b" stroke={colour} strokeOpacity="0.4" />

      {/* Realistic Layered Perched Parrot */}
      <g className="animate-parrot-float">
        {/* Tail Plumes */}
        <g className="animate-tail-sway" style={{ transformOrigin: "96px 94px" }}>
          <path d="M92 92 C104 108, 115 126, 126 143 C114 134, 102 118, 86 98 Z" fill={`url(#${ids.tail})`} />
          <path
            d="M96 90 C112 106, 125 122, 138 136 C123 128, 109 112, 92 96 Z"
            fill={colour}
            fillOpacity="0.82"
          />
          <path d="M98 92 L129 135" stroke="#ffffff" strokeOpacity="0.28" strokeWidth="0.9" strokeLinecap="round" />
        </g>

        {/* Sculpted Chest & Head Silhouette */}
        <path
          d="M54 36 C54 22, 66 15, 79 18 C89 20, 96 29, 97 42 C102 58, 102 79, 92 97 C84 106, 70 105, 63 94 C55 81, 56 62, 61 50 C57 46, 54 42, 54 36 Z"
          fill={`url(#${ids.body})`}
        />
        {/* Chest Specular Feather Highlight */}
        <path
          d="M64 52 C61 64, 62 79, 69 91 C67 78, 68 64, 71 53 Z"
          fill="#ffffff"
          fillOpacity="0.2"
        />

        {/* Crest Feather Crown */}
        <path
          d="M64 20 C68 11, 79 9, 86 15 C80 14, 73 16, 68 20 Z"
          fill="#ffffff"
          fillOpacity="0.35"
        />

        {/* Facial Cheek Patch */}
        <path
          d="M56 34 C56 26, 65 22, 72 26 C77 29, 77 38, 70 41 C64 44, 56 41, 56 34 Z"
          fill="#f8fafc"
          fillOpacity="0.92"
        />
        {/* Realistic Eye with Specular Catchlight */}
        <circle cx="64.5" cy="31.5" r="4.1" fill="#0f172a" />
        <circle cx="64.5" cy="31.5" r="2.8" fill="#020617" />
        <circle cx="65.6" cy="30.2" r="1.2" fill="#ffffff" />

        {/* Hooked Upper & Lower Beak */}
        <path d="M55 29 C44 29, 39 37, 43 46 C46 41, 50 38, 56 38 Z" fill={`url(#${ids.beak})`} />
        <path d="M56 38 C51 39, 48 42, 48 46 C52 46, 56 44, 58 41 Z" fill="#451a03" />
        <path d="M53 31 C47 32, 44 35, 43 40" stroke="#fef3c7" strokeOpacity="0.6" strokeWidth="1" strokeLinecap="round" />

        {/* Overlapping Layered Wing Feathers */}
        <g className="animate-wing-breathe" style={{ transformOrigin: "78px 46px" }}>
          <path
            d="M75 44 C92 46, 108 62, 114 88 C117 101, 112 112, 102 115 C92 106, 82 91, 75 72 C71 61, 70 51, 75 44 Z"
            fill={`url(#${ids.wing})`}
          />
          <path
            d="M80 56 C94 60, 106 75, 111 97 C113 107, 109 114, 101 116 C93 107, 85 93, 80 76 Z"
            fill={`url(#${ids.wingTip})`}
          />
          {/* Feather Scallop Rim Highlights */}
          <path
            d="M76 52 C88 57, 98 69, 103 85 M79 65 C89 71, 98 83, 103 98"
            stroke="#ffffff"
            strokeOpacity="0.32"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </g>

        {/* Perched Talons */}
        <path
          d="M70 98 C69 102, 71 106, 74 106 M75 98 C75 102, 77 106, 79 105"
          stroke="#cbd5e1"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      </g>

      {/* Woven Nest Cradle + 3D Shaded Tier Egg */}
      <g>
        {/* Nest Shadow */}
        <ellipse cx="158" cy="131" rx="26" ry="5.5" fill="#020617" fillOpacity="0.55" />

        {/* 3D Shaded Tier Egg */}
        <g className="animate-egg-wobble" style={{ transformOrigin: "158px 124px" }}>
          <path
            d="M158 76 C171 76, 179 97, 179 111 C179 124, 169 130, 158 130 C147 130, 137 124, 137 111 C137 97, 145 76, 158 76 Z"
            fill={`url(#${ids.egg})`}
            stroke="#ffffff"
            strokeOpacity="0.35"
            strokeWidth="0.9"
          />
          {/* Decorative Metallic Equator Band */}
          <path
            d="M139 104 C149 110, 167 110, 177 104 C178 107, 178 109, 177 112 C166 118, 150 118, 139 112 C138 109, 138 107, 139 104 Z"
            fill={`url(#${ids.eggBand})`}
            fillOpacity="0.7"
          />
          {/* Glossy Studio Specular Highlight */}
          <ellipse
            cx="150"
            cy="93"
            rx="4.2"
            ry="8.5"
            transform="rotate(-18 150 93)"
            fill="#ffffff"
            fillOpacity="0.62"
          />
          {/* Subtle Incubation Energy Vein when active */}
          {(active || selected) && (
            <path
              d="M156 89 L161 96 L157 102 L162 108"
              stroke="#ffffff"
              strokeOpacity="0.75"
              strokeWidth="1.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
        </g>

        {/* Woven Front Nest Rim */}
        <path
          d="M130 118 C139 127, 177 127, 186 118 C184 128, 173 133, 158 133 C143 133, 132 128, 130 118 Z"
          fill={`url(#${ids.nest})`}
        />
        <path
          d="M135 121 C146 126, 170 126, 181 121 M138 125 C148 129, 168 129, 178 125"
          stroke="#fde68a"
          strokeOpacity="0.45"
          strokeWidth="1.1"
          strokeLinecap="round"
        />
      </g>
    </svg>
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
