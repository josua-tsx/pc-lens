import { ImageResponse } from "next/og";

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";
export const alt = "PC Lens — Visual hardware triage for desktop PCs";

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "72px 84px",
        backgroundColor: "#040406",
        backgroundImage:
          "radial-gradient(ellipse 70% 55% at 16% -6%, rgba(226, 232, 240, 0.14), transparent 65%), radial-gradient(ellipse 50% 45% at 88% 96%, rgba(255, 255, 255, 0.05), transparent 68%)",
        color: "#f3f4f6",
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
        <svg width="56" height="56" viewBox="0 0 120 120" fill="none">
          <defs>
            <linearGradient id="og1" x1="12" y1="8" x2="96" y2="62" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="35%" stopColor="#cfd5e0" />
              <stop offset="60%" stopColor="#262a33" />
              <stop offset="100%" stopColor="#e5e9f0" />
            </linearGradient>
          </defs>
          <g transform="translate(60 60)">
            <path
              d="M-8 -18 C-4 -38 14 -50 39 -46 C22 -38 14 -24 12 -6 C28 -18 42 -16 50 -2 C32 -6 16 -2 4 10 Z"
              fill="url(#og1)"
              stroke="#ffffff"
              strokeOpacity="0.35"
              strokeWidth="1"
            />
            <path
              d="M-8 -18 C-4 -38 14 -50 39 -46 C22 -38 14 -24 12 -6 C28 -18 42 -16 50 -2 C32 -6 16 -2 4 10 Z"
              transform="rotate(120)"
              fill="#c2c8d4"
              stroke="#ffffff"
              strokeOpacity="0.28"
              strokeWidth="1"
            />
            <path
              d="M-8 -18 C-4 -38 14 -50 39 -46 C22 -38 14 -24 12 -6 C28 -18 42 -16 50 -2 C32 -6 16 -2 4 10 Z"
              transform="rotate(240)"
              fill="url(#og1)"
              stroke="#ffffff"
              strokeOpacity="0.28"
              strokeWidth="1"
            />
            <circle cx="0" cy="0" r="10.5" fill="#040406" />
          </g>
        </svg>
        <span style={{ fontSize: "30px", fontWeight: 600, letterSpacing: "-0.025em" }}>
          PC Lens
        </span>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "20px", maxWidth: "880px" }}>
        <h1
          style={{
            margin: 0,
            fontSize: "68px",
            lineHeight: 1.06,
            fontWeight: 700,
            letterSpacing: "-0.035em",
            color: "#f3f4f6",
          }}
        >
          Visual hardware triage for desktop PCs
        </h1>
        <p
          style={{
            margin: 0,
            fontSize: "28px",
            lineHeight: 1.4,
            color: "#aeb2bc",
            maxWidth: "780px",
          }}
        >
          Point your phone at your PC. Get clean hardware pins and one safe, reversible fix at a
          time.
        </p>
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "24px",
          borderTop: "1px solid rgba(255,255,255,0.14)",
          paddingTop: "28px",
          fontSize: "22px",
          color: "#8f94a0",
        }}
      >
        <span>No login</span>
        <span style={{ color: "rgba(255,255,255,0.28)" }}>·</span>
        <span>2D hardware pins</span>
        <span style={{ color: "rgba(255,255,255,0.28)" }}>·</span>
        <span>Power-off safety gate</span>
      </div>
    </div>,
    { ...size },
  );
}
