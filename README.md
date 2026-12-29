# PC Lens

Zero-login, phone-first visual hardware triage for desktop PCs — point your camera (or upload a photo), get clean tappable pins on your real PC, and follow one safe, reversible fix at a time.

**Live demo:** [pc-lens.vercel.app](https://pc-lens.vercel.app)

## Covered Hardware Problems

- **Fans spin, screen is black** (`no_display`) — checks back-panel monitor cable and GPU placement before asking you to open the case.
- **Glowing motherboard debug light & 2-digit POST / Q-Codes** (`debug_light`) — locates `CPU`, `DRAM`, `VGA`, and `BOOT` LEDs, abstains honestly under glare with close-up and manual label fallbacks, and decodes common 2-digit POST codes.
- **Won't turn on at all** (`no_power` → `front_panel`) — walks through wall outlet and PSU switch checks, then escalates to motherboard front-panel power header (`F_PANEL` / `PWR_SW`) checks if board lights glow.
- **Beeping on startup** (`beep_codes`) — visual dot-dash rhythm decoder for common AMI, Award, and Phoenix POST beep patterns.
- **Loud fans / overheating** (`cooling_airflow`) — guides `CPU_FAN` / `AIO_PUMP`, fan obstruction, and airflow direction checks.
- **Missing SSD / drive** (`storage_missing`) — guides `M.2` and `SATA` cable/reseat checks.
- **Try sample PC** — includes 8 real CC/CC0 hardware photos ([credits](public/samples/CREDITS.md)) so anyone can run a real scan without opening a PC.

## Architecture: AI Perception + Deterministic Safety

PC Lens separates messy human/visual input from safety-critical troubleshooting advice:

### AI Routes (Gemini 2.5 Flash via `@google/genai` + Zod contracts)

- **`POST /api/triage`** — classifies 1-line free-text symptoms into 8 structured buckets (and honestly declines non-hardware issues like Windows BSODs or Wi-Fi).
- **`POST /api/scan`** — returns normalized `box_2d` pin coordinates, framing checks, glare abstention, and optional problem-specific landmark pinning.
- **`POST /api/ask`** — powers the optional `? Ask` drawer scoped to the tapped pin, captured photo, and active playbook step (5-turn cap with 1-tap contextual suggestions).

### Deterministic Safety Layer

- Hand-written, reversible troubleshooting playbook (`src/lib/playbook.ts`) paired with deterministic Q-Code and beep-code decoders (`src/lib/post-codes.ts`, `src/lib/beep-codes.ts`).
- Inline power-off safety gate (**"PSU switch flipped to O (OFF) & front power button pressed once"**) locks every internal step and automatically relocks when advancing to the next step.
- Zero login and local-only state (`sessionStorage` + IndexedDB photo persistence), ending with a copyable 1-card hand-off summary ready for `r/buildapc` or a repair shop.

## Tech Stack

- **Framework:** Next.js 16 (App Router, Turbopack), React 19, TypeScript
- **Styling & State:** Tailwind CSS v4, Zustand, Lucide icons
- **AI & Validation:** `@google/genai` (`gemini-2.5-flash`), Zod v4
- **Testing & Hosting:** Vitest, Playwright, Vercel

## Local Setup

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

### Environment Variables

| Variable               | Required | Default | Description                                                                          |
| ---------------------- | -------- | ------- | ------------------------------------------------------------------------------------ |
| `GEMINI_API_KEY`       | Yes      | —       | Server-only Google AI Studio API key. Never expose with `NEXT_PUBLIC_`.              |
| `SCAN_THINKING_BUDGET` | No       | `512`   | Gemini 2.5 Flash thinking token budget for `POST /api/scan` (`0`, `512`, or `1024`). |

## Checks & Evals

```bash
pnpm typecheck
pnpm lint
pnpm format:check
pnpm test:unit
pnpm test:integration
pnpm build && pnpm test:e2e
```

Run the eval suite offline (no API calls):

```bash
pnpm eval --suite all --dry-run
```

Run the eval suite live against Gemini using `.env.local`:

```bash
(set -a && source .env.local && set +a && pnpm eval --suite all --budget 512)
```

## Documentation

- [Design System](docs/design-system.md)
- [Design & Spec](docs/design.md)
- [Deployment & Protection Guide (Vercel + WAF + Billing)](docs/deployment.md)
- [Sample PC Photo Credits](public/samples/CREDITS.md)
