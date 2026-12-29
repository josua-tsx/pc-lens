# PC Lens Design System

A concise, code-first reference for keeping every screen, component, and theme update consistent.

**Source of truth:** [`src/app/globals.css`](../src/app/globals.css), [`src/app/layout.tsx`](../src/app/layout.tsx), [`src/components/pc-lens-logo.tsx`](../src/components/pc-lens-logo.tsx).

---

## 1. Visual Direction

- **Dark theme (default):** _Obsidian & Machined Chrome_ — deep matte black (`#040406`), dark-aluminum gradients, specular top bevels, brushed-chrome primary CTAs, warm amber accents reserved strictly for hardware debug LEDs.
- **Light theme (`html[data-theme="light"]`):** _Anodized Silver & Porcelain_ — cool porcelain canvas (`#f5f6f8`), crisp white aluminum surfaces, soft slate hairlines, inverted obsidian primary CTAs.
- **Theme persistence:** Stored in `localStorage` under `pc-lens-theme`; toggled by `<ThemeToggle />` (`src/components/theme-toggle.tsx`); flash-prevented by the synchronous inline script in `src/app/layout.tsx`.
- **Photo surfaces:** Any container sitting directly on top of a real dark PC photo must carry `data-photo-surface="true"` so light-theme ink remapping preserves bright white labels and pin callouts.

---

## 2. Color Tokens

| Token             | Dark (`:root`)             | Light (`html[data-theme="light"]`) | Usage                              |
| ----------------- | -------------------------- | ---------------------------------- | ---------------------------------- |
| `--bg-base`       | `#040406`                  | `#f5f6f8`                          | Page canvas & logo aperture cutout |
| `--bg-bay`        | `#030304`                  | `#eceef2`                          | Deep photo bay / backdrop          |
| `--bg-well`       | `#0a0b0e`                  | `#ffffff`                          | Input wells & recessed containers  |
| `--surface-card`  | `158deg #17181d → #0a0b0e` | `158deg #ffffff → #f1f3f6`         | Cards & floating surfaces          |
| `--surface-sec`   | `180deg #1b1c22 → #111216` | `180deg #ffffff → #f2f4f7`         | Secondary titanium buttons         |
| `--surface-glass` | `rgba(11,12,16,0.92)`      | `rgba(255,255,255,0.92)`           | Translucent sheets & popovers      |
| `--surface-hover` | `rgba(255,255,255,0.06)`   | `rgba(15,23,42,0.055)`             | Subtle icon/row hover wash         |
| `--border-subtle` | `rgba(255,255,255,0.085)`  | `rgba(15,23,42,0.09)`              | Hairlines & resting card borders   |
| `--border-strong` | `rgba(255,255,255,0.16)`   | `rgba(15,23,42,0.16)`              | Inputs & secondary buttons         |
| `--ink`           | `#f3f4f6`                  | `#0f1116`                          | Headings, titles, primary icons    |
| `--ink-2`         | `#aeb2bc`                  | `#4b5262`                          | Body copy & descriptions           |
| `--ink-muted`     | `#8f94a0`                  | `#697182`                          | Captions, hints, placeholders      |
| `--cta-bg`        | `#ffffff → #d8dbe2`        | `#252933 → #0f1116`                | Primary button fill                |
| `--cta-ink`       | `#050507`                  | `#ffffff`                          | Primary button label               |
| `--led-amber`     | `#f59e0b`                  | `#d97706`                          | Hardware debug LED indicator only  |
| `--status-ok`     | `#4ade80`                  | `#16a34a`                          | Power-off safety gate confirmed    |
| `--status-danger` | `#f87171`                  | `#dc2626`                          | Errors & validation alerts         |

---

## 3. Typography

Only **two** fonts are loaded in `src/app/layout.tsx`:

1. **`Plus Jakarta Sans`** (`--font-sans`) — default across the entire UI.
   - Page H1 (Screen 0): `29px` mobile / `42px` desktop, `font-semibold`, `tracking-[-0.032em]`, `leading-[1.08–1.1]`.
   - Row / card titles: `14–15px`, `font-semibold`, `tracking-[-0.015em]`.
   - Body / subtitles: `13–15px`, `font-normal`.
   - Quiet metadata / captions / inline links: `11.5–12.5px`, `font-medium`.
   - Step counters, pin numbers, Q-Codes: always use `tabular-nums`.
2. **`JetBrains Mono`** (`--font-mono`) — reserved **strictly** for the copyable `<pre>` summary in `HandoffCard`.

---

## 4. Brand Mark & Iconography

- **Logo (`<PcLensLogo />`):** 3-blade optical aperture SVG using CSS variable stops (`--logo-stop-*`, `--logo-stroke`, `--logo-highlight`) and a center cutout filled with `var(--bg-base)` so it adapts seamlessly to dark and light themes.
- **Icons:**
  - Symptom glyphs use **Precision Line** monoline SVGs (`22×22`, `1.5px` stroke, no surrounding icon box): `MonitorOff`, CPU outline with glowing `var(--led-amber)` center, and universal Power symbol (`⏻`).
  - UI icons come from `lucide-react` (`strokeWidth={1.75}` by default).
  - Never wrap icons in nested bordered squares inside list rows.

---

## 5. Reusable Primitives (`src/app/globals.css`)

| Class                          | Purpose                                                                                                    |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| `.lens-card` / `.lens-surface` | Machined card surface with subtle border and top specular bevel                                            |
| `.lens-btn-chrome`             | Primary high-contrast action button (chrome on dark, obsidian on light)                                    |
| `.lens-btn-titanium`           | Secondary bordered button                                                                                  |
| `.lens-hud-btn`                | Smoked/frosted `10px` glass control used over photo bays and drawers                                       |
| `.lens-chrome-rule`            | `1px` gradient metallic divider                                                                            |
| `.lens-pin-chrome`             | Sculpted brushed-chrome circular pin orb overlaid on PC photos                                             |
| `.lens-tactile`                | Smooth `180ms` hover/press transition with `scale(0.975)` active feedback                                  |
| `.lens-orbit-card`             | Smooth `620ms cubic-bezier(0.22, 1, 0.36, 1)` transform/opacity transition for the 3-card diagonal cascade |

---

## 6. Layout & Component Patterns

- **Primary lists:** Use **Hairline Rows** (`divide-y border-y` with soft hover wash and sliding `→` arrow) rather than stacked bordered boxes.
- **Secondary problems / actions:** Keep borderless inline text links or `minimal` popovers (`<SamplePcPicker minimal />`) that open upward on desktop to avoid clipping above the fold.
- **Right-column showcase (`<HowItWorksReel />`):** 3 floating cards (`356×244`) in a Diagonal Cascade + Sculpted 3D Fan (`-5° / 0° / +5°`), starting on **Step 1** with explicit `Step X · Title` headers and quiet `1. Pick  2. Scan  3. Fix` controls.
- **Root container:** `<main>` must stay `bg-transparent` so `body`'s theme gradient shows cleanly across dark and light modes.
- **Safety gate:** Internal troubleshooting steps stay locked behind the full-row native overlay checkbox (`opacity-0 inset-0`) until power-off is confirmed, and auto-relock on step advance.
- **Responsive baseline:** Must fit cleanly with zero horizontal overflow at `390×844` (mobile), `1280×800` (laptop), and `1440×900` (desktop).

---

## 7. Motion & Accessibility

- Wrap entrance and looping animations inside `@media (prefers-reduced-motion: no-preference)`.
- Auto-pause `<HowItWorksReel />` when `prefers-reduced-motion: reduce` matches.
- Keep `aria-hidden="true"` on purely illustrative preview decks so real interactive button queries remain unique.
- Use `focus-visible:outline-2 focus-visible:outline-offset-2` on all interactive controls.

---

## 8. Hard Rules (Do Not Do)

- No uppercase pill badges or active colored card borders.
- No extra font families beyond `Plus Jakarta Sans` and `JetBrains Mono`.
- No hardcoded `bg-[#040406]` on `<main>` or top-level wrappers that mask the light theme.
- No nested boxes inside cards (e.g., bordered icon squares inside bordered list cards).
- No destructive hardware advice in UI copy or prompts.
