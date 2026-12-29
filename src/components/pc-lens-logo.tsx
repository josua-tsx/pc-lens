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
          <stop offset="0%" style={{ stopColor: "var(--logo-stop-1)" }} />
          <stop offset="28%" style={{ stopColor: "var(--logo-stop-2)" }} />
          <stop offset="52%" style={{ stopColor: "var(--logo-stop-3)" }} />
          <stop offset="76%" style={{ stopColor: "var(--logo-stop-4)" }} />
          <stop offset="100%" style={{ stopColor: "var(--logo-stop-5)" }} />
        </linearGradient>
        <linearGradient
          id={gradSecondary}
          x1="20"
          y1="0"
          x2="80"
          y2="70"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" style={{ stopColor: "var(--logo-stop-2a)" }} />
          <stop offset="38%" style={{ stopColor: "var(--logo-stop-2b)" }} />
          <stop offset="68%" style={{ stopColor: "var(--logo-stop-2c)" }} />
          <stop offset="100%" style={{ stopColor: "var(--logo-stop-2d)" }} />
        </linearGradient>
      </defs>
      <g transform="translate(60 60)">
        <g>
          <path
            d="M-8 -18 C-4 -38 14 -50 39 -46 C22 -38 14 -24 12 -6 C28 -18 42 -16 50 -2 C32 -6 16 -2 4 10 Z"
            fill={`url(#${gradPrimary})`}
            stroke="var(--logo-stroke)"
            strokeOpacity="0.32"
            strokeWidth="0.9"
          />
          <path
            d="M-6 -19 C-2 -36 14 -47 36 -44 C20 -36 13 -24 11 -10"
            stroke="var(--logo-highlight)"
            strokeOpacity="0.82"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </g>
        <g transform="rotate(120)">
          <path
            d="M-8 -18 C-4 -38 14 -50 39 -46 C22 -38 14 -24 12 -6 C28 -18 42 -16 50 -2 C32 -6 16 -2 4 10 Z"
            fill={`url(#${gradSecondary})`}
            stroke="var(--logo-stroke)"
            strokeOpacity="0.28"
            strokeWidth="0.9"
          />
          <path
            d="M-6 -19 C-2 -36 14 -47 36 -44 C20 -36 13 -24 11 -10"
            stroke="var(--logo-highlight)"
            strokeOpacity="0.72"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
        </g>
        <g transform="rotate(240)">
          <path
            d="M-8 -18 C-4 -38 14 -50 39 -46 C22 -38 14 -24 12 -6 C28 -18 42 -16 50 -2 C32 -6 16 -2 4 10 Z"
            fill={`url(#${gradPrimary})`}
            stroke="var(--logo-stroke)"
            strokeOpacity="0.26"
            strokeWidth="0.9"
          />
          <path
            d="M-6 -19 C-2 -36 14 -47 36 -44 C20 -36 13 -24 11 -10"
            stroke="var(--logo-highlight)"
            strokeOpacity="0.65"
            strokeWidth="1"
            strokeLinecap="round"
          />
        </g>
        <circle cx="0" cy="0" r="10.5" fill="var(--bg-base)" />
      </g>
    </svg>
  );
}
