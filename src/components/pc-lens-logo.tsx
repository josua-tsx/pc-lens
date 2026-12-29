"use client";

import { useId } from "react";

interface PcLensLogoProps {
  size?: number;
  className?: string;
}

export function PcLensLogo({ size = 36, className }: PcLensLogoProps) {
  const reactId = useId();
  const safeId = reactId.replace(/:/g, "");
  const gradPrimary = `pc-lens-chrome-a-${safeId}`;
  const gradSecondary = `pc-lens-chrome-b-${safeId}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      aria-label="PC Lens logo"
      className={className}
    >
      <defs>
        <linearGradient
          id={gradPrimary}
          x1="12"
          y1="8"
          x2="96"
          y2="62"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="28%" stopColor="#cfd5e0" />
          <stop offset="52%" stopColor="#22262e" />
          <stop offset="76%" stopColor="#e9ecf2" />
          <stop offset="100%" stopColor="#585f6d" />
        </linearGradient>
        <linearGradient
          id={gradSecondary}
          x1="20"
          y1="0"
          x2="80"
          y2="70"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#f3f5f8" />
          <stop offset="38%" stopColor="#17191f" />
          <stop offset="68%" stopColor="#bfc6d4" />
          <stop offset="100%" stopColor="#0b0c10" />
        </linearGradient>
      </defs>
      <g transform="translate(60 60)">
        <g>
          <path
            d="M-8 -18 C-4 -38 14 -50 39 -46 C22 -38 14 -24 12 -6 C28 -18 42 -16 50 -2 C32 -6 16 -2 4 10 Z"
            fill={`url(#${gradPrimary})`}
            stroke="#ffffff"
            strokeOpacity="0.32"
            strokeWidth="0.9"
          />
          <path
            d="M-6 -19 C-2 -36 14 -47 36 -44 C20 -36 13 -24 11 -10"
            stroke="#ffffff"
            strokeOpacity="0.82"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </g>
        <g transform="rotate(120)">
          <path
            d="M-8 -18 C-4 -38 14 -50 39 -46 C22 -38 14 -24 12 -6 C28 -18 42 -16 50 -2 C32 -6 16 -2 4 10 Z"
            fill={`url(#${gradSecondary})`}
            stroke="#ffffff"
            strokeOpacity="0.28"
            strokeWidth="0.9"
          />
          <path
            d="M-6 -19 C-2 -36 14 -47 36 -44 C20 -36 13 -24 11 -10"
            stroke="#e5e9f0"
            strokeOpacity="0.72"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
        </g>
        <g transform="rotate(240)">
          <path
            d="M-8 -18 C-4 -38 14 -50 39 -46 C22 -38 14 -24 12 -6 C28 -18 42 -16 50 -2 C32 -6 16 -2 4 10 Z"
            fill={`url(#${gradPrimary})`}
            stroke="#ffffff"
            strokeOpacity="0.26"
            strokeWidth="0.9"
          />
          <path
            d="M-6 -19 C-2 -36 14 -47 36 -44 C20 -36 13 -24 11 -10"
            stroke="#ffffff"
            strokeOpacity="0.65"
            strokeWidth="1"
            strokeLinecap="round"
          />
        </g>
        <circle cx="0" cy="0" r="10.5" fill="#040406" />
      </g>
    </svg>
  );
}
