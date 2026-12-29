---
repos: [pc-lens]
base: none (greenfield)
created: 2026-12-29
status: ready
---

# PC Lens — Visual Hardware Triage for No-Display & Debug Lights

## Problem and Users

Everyday desktop PC owners and first-time builders frequently hit a stressful failure mode: the PC powers on (fans spin, LEDs light up), yet the monitor stays black or a tiny motherboard debug LED glows. Holding a phone in one hand beside a dark case, they face long forum threads, generic checklists that assume hardware jargon, or chat-first AI assistants that flood them with speculative multi-step instructions—sometimes risky ones like flashing BIOS or pulling the CPU.

**PC Lens** is a zero-login, phone-first mobile web app ("Google Lens for PC hardware") that understands a symptom in one tap or one sentence, drops clean tappable pins directly onto the user's real PC photo, gates internal touches behind an inline power-off check, and walks through one safe, reversible fix at a time from a deterministic playbook.

## Existing Alternatives

| Product                                     | What it does                                                             | Why we are still building                                                                                                                            |
| ------------------------------------------- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| iFixit FixBot (mobile app)                  | Photo + voice repair helper backed by iFixit guides and forums.          | Requires app install and uses a chat/voice loop rather than pinned spatial overlays on the user's frozen PC photo.                                   |
| Gemini Live / ChatGPT Voice + Video         | Real-time camera streaming with freeform conversational troubleshooting. | Unstructured chat wall with no deterministic power-off safety gate, no persistent tappable pins, and higher risk of hallucinating destructive steps. |
| Motherboard OEM manuals / Dell AR Assistant | Static PDF diagrams or OEM-locked enterprise AR overlays.                | Assumes the user knows their exact motherboard model or owns a supported OEM machine.                                                                |

## Scope

- **First version (v1):** Zero-login mobile web app covering desktop no-display, glowing motherboard debug LED, and no-power symptoms; AI 4-bucket triage router; still-frame rear-camera viewfinder + photo upload + 3 live bundled sample PC scenarios; back-of-PC full-framing & iGPU-aware cable scan; inside-case debug LED scan (legible label, glare close-up retry, brand-agnostic label fallback, and no-LED / 2-digit POST code fallback); inline power-off safety gate; deterministic single-step reversible playbook; pin-scoped `? Ask` Q&A (5-turn cap); browser-local session recovery; copyable `r/buildapc` / repair-shop hand-off card; and an in-repo `pnpm eval` CLI.
- **Later:** User accounts, cloud history/shareable URLs, multi-photo comparison timelines, expanded hardware domains (thermals, storage, audio, laptops), and automated motherboard model lookup via OCR.
- **Out of scope:** OS/software troubleshooting (Windows BSOD, drivers, Wi-Fi, slow PCs), live continuous video streaming, destructive/high-risk hardware advice (BIOS flashing, CPU socket removal, PSU opening, deleting drivers), and native iOS/Android app store wrappers.

## Functional Requirements

### Symptom Triage & Entry

- **FR-1:** On Screen 0, when a user taps one of the three quick-pick cards (`Fans spin, screen is black`, `Glowing light on motherboard`, `Won't turn on at all`), the app routes locally with no LLM call: `no_display` opens the Back-of-PC viewfinder, `debug_light` opens the Inside-Case viewfinder, and `no_power` reveals an inline 2-step check (wall outlet + rear PSU switch set to `I (ON)`) with three exits: `Fixed it!` -> `"resolved"` (concise success state with `Start over`), `Fans spin now, screen still black` -> Back-of-PC camera, and `Still won't power on` -> hand-off card.
- **FR-2:** On Screen 0, when a user submits a 1-line symptom description (`3–280` chars), empty or whitespace-only input is rejected inline without a network call; valid input calls the triage router to classify into `no_display`, `debug_light`, `no_power`, or `unsupported` (e.g., Windows BSOD, Wi-Fi, slow PC), displaying a calm out-of-scope notice for `unsupported` and routing the other three identically to FR-1.
- **FR-3:** On Screen 0 (and in camera-unavailable fallback), when a user selects **Try sample PC** and picks one of three bundled PC scenarios (_cable in motherboard_, _glowing DRAM LED_, _glare-obscured LED_), the app loads that photo and runs it through the live scan pipeline identically to a user-captured photo.

### Camera Viewfinder & Photo Capture

- **FR-4:** When a user enters a scan step on a camera-capable device, the app renders a full-bleed rear-camera viewfinder with corner framing brackets, a mode-specific 1-line angle hint, a still-frame `Scan` shutter button, and a Flash (`torch`) toggle that hides or disables automatically when unsupported.
- **FR-5:** When a user uploads a photo (or lands in upload fallback because camera access was denied/unavailable), non-image files or unsupported formats (e.g., `.heic` on desktop Chrome) are rejected inline with a clear format message; valid images are resized client-side with EXIF orientation baked in (`<= 1400px` max edge, JPEG `<= 500 KB`) before transmission.

### Spatial Vision Scan & Pin Stage

- **FR-6:** On a Back-of-PC scan, if the image is not a PC, unusable due to blur/darkness, or missing either the motherboard I/O zone or lower expansion-slot zone, the app drops zero pins and forces `Retake` with a 1-line framing hint. When full framing passes, the app drops glowing tappable pins on detected targets: if a discrete GPU is present and the display cable is in the motherboard, it auto-focuses the cable pin and requires 1-tap confirmation (_"Is the highlighted cable going to your monitor?"_) before instructing the user to move it to the GPU (`Fixed it!` -> `"resolved"`; if unresolved after moving, it advances to `Scan inside case ->` with a secondary `Still stuck` -> hand-off option); if `displayCableLocation` is `unclear` or the user taps No, it offers `Retake back-of-PC photo` and `Scan inside case ->`; if the cable is already in the GPU or no discrete GPU (iGPU-only) is present, it offers `Scan inside case ->`.
- **FR-7:** On an Inside-Case scan, when a glowing motherboard debug LED is detected and its printed label (`CPU`, `DRAM`, `VGA`, `BOOT`) is legible, the app pins the LED and routes directly to that component's playbook branch. When distance or glare hides the text, the app pins the glowing light and offers both `Move closer & scan light` (close-up rescan) and a brand-agnostic label fallback (`CPU`, `DRAM`, `VGA`, `BOOT`, or `Can't read / different code` -> routes to `general_no_led`).
- **FR-8:** On an Inside-Case scan where no glowing debug LED is visible (or a 2-digit POST code display is spotted instead), the app reports _"No motherboard debug light detected"_, records any visible 2-digit POST code into session state for the hand-off card, and offers either `Scan closer near motherboard edge` or `Continue with top safe checks`.
- **FR-9:** On any frozen scan stage, tapping any pin updates the collapsible Maps-style bottom sheet to that pin's context without rendering cluttered overlapping bounding-box labels, and pin coordinates stay aligned with the rendered photo across portrait mobile and centered desktop viewports.

### Safety Gate, Playbook & Pin-Scoped Q&A

- **FR-10:** In the bottom sheet, every internal case repair step remains locked until the user activates the inline power-off confirmation toggle (_"PSU switch flipped to O (OFF) & front power button pressed once"_). Re-opening the powered-on Inside-Case or Close-Up camera, advancing to another `requiresPowerOff: true` step, or switching `activeBranch` automatically resets this toggle back to locked.
- **FR-11:** Once unlocked, the bottom sheet displays exactly one reversible check at a time from the hand-written playbook for the active branch (`DRAM`, `VGA`, `CPU`, `BOOT`, or `general_no_led`: reseat RAM -> 1 stick of RAM -> verify GPU / 8-pin CPU / 24-pin ATX power cables -> clear CMOS) with `Fixed it!` (-> `"resolved"`, showing a concise success state with `Start over`) and `Still no display -> Next check` actions, and never recommends BIOS flashing, CPU removal, or driver deletion.
- **FR-12:** Tapping `? Ask` in the bottom sheet header opens a pin-scoped Q&A drawer grounded to the current photo, selected pin, active playbook step, and safety-lock state; empty input is rejected inline, each answer is bounded to 2–3 sentences, threads cap at 5 turns per scan, and replies never invent destructive steps or advise touching internals while the safety toggle is locked.

### Recovery, Hand-Off, Protection & Evals

- **FR-13:** Active triage progress (symptom route, scan findings, selected pin, completed checks, safety state, and resized photo) persists locally in the browser so phone lock or iOS Safari tab reload restores the session, and `Start over` clears local state completely; if the IndexedDB photo blob is missing on reload, the app keeps the active playbook step and findings usable with a `Retake photo` notice and disables `? Ask` until recaptured. Zero photos or sessions are stored on the server.
- **FR-14:** When all top safe checks in an internal branch finish unresolved (or the user taps `Still stuck` / `Still won't power on`), the app stops cleanly and presents a copyable 1-card summary of the symptom, preserved back-panel result, LED/POST code state, and completed checks ready for `r/buildapc` or a repair shop.
- **FR-15:** API endpoints reject malformed JSON, payloads `> 1.5 MB`, unsupported image MIME types, out-of-range or degenerate `box_2d` values (outside `0–1000` or `ymin >= ymax || xmin >= xmax`), and schema violations using a shared `{ error: { code, message } }` JSON envelope, while public `/api/*` requests are edge rate-limited via Vercel WAF.
- **FR-16:** Running `pnpm eval` executes the triage router, scan prompts/schemas, and `? Ask` safety probes against committed fixtures and reports pass/fail metrics for bucket accuracy, framing/glare abstention, `box_2d` centroid-in-target hit rate, and safety compliance.

## Non-Functional Requirements

- **Performance / latency:**
  - `NFR-1`: `POST /api/triage` (`thinkingBudget: 0`) responds in `< 2s` p95 (`ASSUMPTION:` verify in Slice 1/6 benchmarks).
  - `NFR-2`: `POST /api/scan` targets `< 6s` p95 (`ASSUMPTION:` verify in Slice 2/6 benchmarks) with configurable `SCAN_THINKING_BUDGET` (`Default: 512`), Vercel function `maxDuration = 30s`, and client/SDK timeout `20s`.
  - `NFR-3`: `POST /api/ask` (`thinkingBudget: 0`) responds in `< 3s` p95 (`ASSUMPTION:` verify in Slice 5/6 benchmarks).
  - `NFR-4`: Client `<canvas>` photo resize produces a `<= 500 KB` JPEG (`<= 1400px` max edge) in `< 1s` on modern mobile browsers (`ASSUMPTION:` verify on iOS Safari & Android Chrome in Slice 2/3).
- **Reliability / offline:**
  - `NFR-5`: Reloading or backgrounding the browser tab during a power-off check restores the exact active step, completed checklist, and frozen photo locally.
  - `NFR-6`: Any API timeout, `429`, `5xx`, or malformed AI response preserves the captured photo on screen with a 1-tap `Try again` action.
- **Privacy / security:**
  - `NFR-7`: Zero authentication, zero server database, and zero server-side photo storage; `GEMINI_API_KEY` exists only in server Route Handlers.
  - `NFR-8`: Server enforces `<= 1.5 MB` request cap and image MIME allowlist (`image/jpeg`, `image/png`, `image/webp`); image bytes are never written to server logs.
- **Cost / scale:**
  - `NFR-9`: Vercel WAF Fixed-Window Rate Limiting protects `/api/*` at `30 req / 10 min` (`600s` max window on Vercel Hobby, verified via Vercel Firewall docs), paired with a Google AI Studio prepay credit balance (auto-reload disabled) and project monthly spend cap (noting ~10-minute reporting lag).
  - `NFR-10`: `gemini-2.5-flash` pricing (~$0.30/1M input, ~$2.50/1M output including thinking tokens, verified via Google AI docs) keeps v1 showcase and public usage within low single-digit dollars per thousand scans.
- **Platform:**
  - `NFR-11`: Phone-first portrait layout (`375–430px`) tested on iOS Safari 17.4+ and Android Chrome, with a centered mobile-frame layout (`max-w-md`) on desktop browsers.
  - `NFR-12`: `getUserMedia` operates over HTTPS (Vercel preview/prod or HTTPS tunnel); `torch` is strictly feature-detected via `'torch' in track.getCapabilities()` (iOS Safari added `torch` support in 17.4/17.5 per WebKit Bug #243075).

## Architecture

```mermaid
flowchart LR
    user([User Phone / Browser]) --> ui[Lens UI Shell & Viewfinder]
    ui --> store[Triage Store + Browser Storage]
    ui --> playbook[Deterministic Playbook Engine]
    ui --> samples[Bundled Sample Photos]
    ui --> waf[Vercel WAF Rate Limiter]
    waf --> triageApi[POST /api/triage]
    waf --> scanApi[POST /api/scan]
    waf --> askApi[POST /api/ask]
    triageApi --> gemini[(Gemini 2.5 Flash API)]
    scanApi --> gemini
    askApi --> gemini
    evalCli[Eval CLI: pnpm eval] --> gemini
```

- All AI perception and natural-language routing happen behind three stateless Next.js Route Handlers calling Gemini 2.5 Flash with strict structured schemas; all troubleshooting rules and power-off gates stay purely deterministic on the client.
- No server database or object storage exists in v1—photos are resized on the client, proxied once to Gemini, and kept only in local browser storage for tab-reload recovery.
- **Lens UI Shell & Viewfinder (`ui`):** Owns Screen 0, rear-camera capture + `torch` feature detection, `<canvas>` EXIF/size normalization, aspect-matched `box_2d` pin projection, collapsible bottom sheet, `? Ask` drawer, and hand-off copy UI (FR-1–FR-9, FR-12, FR-14). Does not own troubleshooting logic or API secrets.
- **Triage Store (`store`):** Single owner of active session state, selected pin, completed checks, power-off safety toggle (with powered-on camera auto-relock), `? Ask` turns, and local `sessionStorage`/IndexedDB persistence (FR-10, FR-13). Does not invoke Gemini directly.
- **Deterministic Playbook Engine (`playbook`):** Pure TypeScript module owning all safe repair branches, single-step progression rules, forbidden-action boundaries, and `r/buildapc` hand-off formatting (FR-1, FR-6–FR-8, FR-10, FR-11, FR-14). Zero network or AI calls.
- **Next.js API Route Handlers (`/api/triage`, `/api/scan`, `/api/ask`):** Own request validation, prompt construction, `@google/genai` structured calls with `thinkingBudget` and `20s` timeout, and server-side Zod output validation (FR-2, FR-6–FR-8, FR-12, FR-15). Own no persistent state.
- **Vercel WAF (`waf`):** Owns edge fixed-window IP rate limiting on `/api/*` before Serverless Function execution (FR-15, NFR-9).
- **Eval CLI (`evalCli`):** Executes the shared prompt builders and Zod schemas against committed fixtures to verify accuracy, abstention, grounding, and safety rules offline (FR-16). Excluded from the production web bundle.

## Tech Stack

| Layer                        | Choice                                                                                                                                                                      | Why                                                                                                                                               |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Runtime / language           | Node >= 22 (local verified `v24.19.0`) + TypeScript (`strict: true`)                                                                                                        | Native Fetch/Web Crypto, strong end-to-end schema typing across routes and UI.                                                                    |
| Frontend / Backend / Storage | Next.js (App Router) + React + Tailwind CSS on Vercel; `sessionStorage` + thin native IndexedDB helper                                                                      | Single deployable repo, instant HTTPS preview URLs for phone camera testing, zero server DB/storage ops.                                          |
| Client state                 | Zustand                                                                                                                                                                     | Lightweight shared store across Screen 0, Viewfinder, Pin Stage, Bottom Sheet, Safety Gate, and `? Ask` drawer without prop-drilling setter bags. |
| Key libraries                | `@google/genai`, `zod`, `lucide-react`                                                                                                                                      | Official Gemini SDK with native `responseSchema` + `thinkingBudget`, runtime schema validation, minimal crisp icons.                              |
| Day-1 checks & tooling       | `pnpm` (local verified `12.10.1`), ESLint (Next.js flat config) + Prettier, Vitest (`unit` / `integration`), Playwright (`e2e`), GitHub Actions CI + `.githooks/pre-commit` | Fast deterministic installs, split test tiers, and automated pre-commit/CI checks from Slice 0.                                                   |

**Slice 0 (Day-1 setup)** creates strict TypeScript config, ESLint/Prettier, GitHub Actions CI + tracked `.githooks/pre-commit`, tiered directory-scoped test scripts (`test:unit`, `test:integration`, `test:e2e`), `.gitignore`, minimal `README.md`, and a 5-line pointer `AGENTS.md` pointing to `docs/design.md` and check commands, keeping any Day-0 Gemini connectivity probe under `tests/probe/` instead of `src/`.

## Data Model

- **`TriageSession` (owned by Zustand `Triage Store`, mirrored to `sessionStorage`):**
  - `id: string`, `phase: "symptom_picker" | "no_power_inline" | "unsupported" | "camera" | "scan_stage" | "resolved" | "handoff"`
  - `symptomBucket: "no_display" | "debug_light" | "no_power" | "unsupported" | null`, `symptomText: string | null`
  - `scanMode: "back_panel" | "inside_case" | "led_closeup" | null`
  - `activePhotoId: string | null` (references resized JPEG blob stored in IndexedDB `pc-lens-photos` by `Triage Store`)
  - `backPanelSummary: { hasDiscreteGpu: boolean | null; displayCableLocation: "motherboard" | "gpu" | "unclear" | null } | null` (**invariant:** populated on `back_panel` scan with `sceneStatus === "ok"`, preserved across `inside_case`/`led_closeup` scans, cleared on `Start over`)
  - `lastScan: ScanResult | null`, `selectedPinId: string | null`, `monitorCableConfirmed: boolean | null`
  - `activeBranch: "no_power" | "back_panel_cable" | "CPU" | "DRAM" | "VGA" | "BOOT" | "general_no_led" | null`
  - `safetyConfirmed: boolean` (**invariant:** must reset to `false` whenever `phase` transitions to `"camera"` with `scanMode` in `["inside_case", "led_closeup"]`, `currentStepIndex` advances to another `requiresPowerOff: true` step, or `activeBranch` changes)
  - `currentStepIndex: number`, `completedCheckIds: string[]`, `detectedPostCode: string | null`
  - `askHistory: AskTurn[]` where `AskTurn = { question: string; answer: string }` (**invariant:** max 5 completed turns per `activePhotoId`; resets on new scan)
- **`ScanResult` (produced by `/api/scan`, validated by Zod):**
  - `mode: "back_panel" | "inside_case" | "led_closeup"`
  - `sceneStatus: "ok" | "not_pc" | "unusable_blur_or_dark" | "incomplete_framing"`
  - `framingHint: string | null` (required when `sceneStatus !== "ok"`)
  - `pins: DetectedPin[]` (`id: string`, `kind: "motherboard_io" | "gpu_ports" | "display_cable" | "debug_led" | "post_code" | "other_part"`, `label: string`, `box_2d: [ymin, xmin, ymax, xmax]` integers `0–1000` with `ymin < ymax && xmin < xmax`, `priority: number`, `summary: string`; **invariant:** empty array whenever `sceneStatus !== "ok"`, and invalid coordinates are strictly rejected by Zod)
  - Back-panel fields: `hasDiscreteGpu: boolean | null`, `displayCableLocation: "motherboard" | "gpu" | "unclear" | null`
  - Inside-case fields: `ledStatus: "legible" | "glowing_illegible" | "none_detected" | null`, `ledLabel: "CPU" | "DRAM" | "VGA" | "BOOT" | null`, `postCode: string | null`
- **`PlaybookBranch` & `PlaybookStep` (owned by static `Deterministic Playbook Engine`):**
  - Immutable typed registry mapping each `activeBranch` to ordered reversible `PlaybookStep` items (`id`, `title`, `requiresPowerOff: boolean`, `instruction`, `whyItHelps`, `visualCue`).

## Interfaces and Contracts

- `POST /api/triage` — Accepts `{ text: string }` (`3–280` chars) and returns `{ bucket: "no_display" | "debug_light" | "no_power" | "unsupported", reason: string }`.
- `POST /api/scan` — Accepts `{ mode: "back_panel" | "inside_case" | "led_closeup", imageBase64: string, mimeType: "image/jpeg" | "image/png" | "image/webp" }` (`<= 1.5 MB` body) and returns a Zod-validated `ScanResult`.
- `POST /api/ask` — Accepts `{ question: string (1–280 chars), imageBase64: string, mimeType: "image/jpeg" | "image/png" | "image/webp", pinContext: DetectedPin | null, activeStepTitle: string | null, safetyConfirmed: boolean, history: AskTurn[] (<= 4 prior turns) }` (`<= 1.5 MB` body) and returns `{ answer: string }`.
- `Error envelope (all /api/* routes)` — Route Handlers return `{ error: { code: string; message: string } }` with `400` (malformed JSON / invalid input), `413` (`> 1.5 MB`), `415` (unsupported MIME), `429` (upstream Gemini rate limit), `502` (invalid AI output), and `504` (timeout); edge WAF `429` or gateway `413`/`5xx` responses may be non-JSON, so clients inspect `response.status` first and fall back to a friendly status message when JSON parsing fails.
- `pnpm eval [--suite triage|scan|ask|all] [--budget 0|512|1024] [--dry-run]` — CLI runner scoring live or dry-run fixtures under `eval/fixtures/` and printing summary pass/fail metrics.

## Key Decisions and Tradeoffs

| Decision                                           | Chosen                                                                                          | Instead of                                                   | Why                                                                                                                                                           | Cost                                                                                                                        |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Still-frame capture + `box_2d` pins                | Frozen resized still photo with glowing tappable pins                                           | Live continuous video streaming                              | Higher visual sharpness for tiny LEDs/ports, deterministic coordinate grounding, 10x lower token cost, and works with photo upload.                           | User taps `Scan` once per angle instead of continuous AR tracking.                                                          |
| Deterministic playbook + AI perception split       | Hand-written reversible playbook with AI only for triage, vision, and bounded Q&A               | Open-ended LLM troubleshooting chat                          | Guarantees safe step ordering, hard power-off gating, and zero hallucinated destructive advice.                                                               | Narrower scope limited to covered v1 hardware paths until new branches are authored.                                        |
| Zero server storage + browser local recovery       | Proxy photos to Gemini and discard; persist current state/photo in `sessionStorage` + IndexedDB | Server DB + S3/Vercel Blob storage                           | Zero DB/storage ops and strong home-photo privacy story while surviving iOS Safari background reloads.                                                        | No shareable session URLs or passive user-photo collection in v1.                                                           |
| Client-side `<canvas>` resize & EXIF normalization | Resize to `<= 1400px` JPEG (`<= 500 KB`) in browser before upload                               | Raw phone uploads or server-side `sharp` / WASM HEIC decoder | Bakes EXIF rotation so `box_2d` matches rendered pixels, stays far below Vercel's 4.5 MB body cap (verified via Vercel docs), and avoids a 2 MB+ WASM bundle. | Desktop Chrome users uploading raw `.heic` files see an inline hint to use JPG/PNG/WebP (iOS Safari decodes HEIC natively). |
| Edge rate limiting on Vercel WAF                   | Vercel WAF Fixed-Window (`30 req / 10 min` per IP) + AI Studio prepay balance / monthly cap     | Upstash Redis per-IP daily quota store                       | Zero external infrastructure on Vercel Hobby while stopping burst abuse before serverless functions run.                                                      | Fixed-window limits are coarser than per-day rolling quotas.                                                                |
| Live bundled sample PCs                            | 3 real sample photos running through live `/api/scan`                                           | Static mocked JSON fixtures                                  | Proves real spatial grounding to desktop visitors and portfolio reviewers end-to-end.                                                                         | Consumes tiny real Gemini API tokens when reviewers click sample scenarios.                                                 |

## Failure Modes and Mitigations

| Failure                                                                                         | User impact                                                                                                | Detection and recovery                                                                                                                                                                                                                                                                                                     |
| ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Camera permission denied, non-HTTPS origin, or desktop without rear camera                      | Live viewfinder unavailable.                                                                               | Catch `getUserMedia` error or missing rear track; smoothly switch to Photo Upload + **Try sample PC** with a 1-line explanation.                                                                                                                                                                                           |
| Unsupported `torch` capability (older iOS / in-app browser / desktop)                           | Flash toggle would fail if clicked.                                                                        | Inspect `'torch' in track.getCapabilities()` on active rear stream; hide or disable Flash button cleanly.                                                                                                                                                                                                                  |
| Non-PC image, severe darkness/blur, or clipped back-panel framing                               | Could produce misleading pins.                                                                             | Model returns structured `sceneStatus !== "ok"` with empty `pins`; UI blocks progression and shows targeted `Retake` guidance.                                                                                                                                                                                             |
| Gemini timeout (`> 20s`), edge/upstream `429` rate limit, `5xx`, or malformed/out-of-range JSON | Scan or Q&A fails mid-flow.                                                                                | Route handler enforces AbortController timeout + Zod validation and returns typed JSON error; client checks `response.status` first (gracefully handling non-JSON edge WAF `429` or gateway responses), keeps the captured photo in place, and shows 1-tap `Try again`.                                                    |
| Duplicate rapid taps on `Scan` or `? Ask`                                                       | Double API spend or race conditions overwriting newer state.                                               | Disable trigger while request is in flight and cancel stale requests via client `AbortController`.                                                                                                                                                                                                                         |
| Phone screen locks or iOS Safari reloads tab while user flips PSU switch                        | Would lose photo and progress if kept only in RAM, or hit split-brain state if IndexedDB photo is evicted. | Hydrate `TriageSession` from `sessionStorage` and photo blob from IndexedDB on mount; if IndexedDB write fails, degrade to in-memory photo; if `activePhotoId` is missing on reload, clear `activePhotoId`, keep branch/step/checklist/findings usable with a `Retake photo` notice, and disable `? Ask` until recaptured. |
| Offline / dropped Wi-Fi next to PC                                                              | API calls fail while deterministic checks still work.                                                      | Detect network failure cleanly: allow user to keep reading current playbook step and hand-off card offline, and retry scan/ask once back online.                                                                                                                                                                           |

## Testing Seams

- **Deterministic Playbook & Store (Unit — Vitest):** Test every branch (`no_power`, `back_panel_cable`, `CPU`, `DRAM`, `VGA`, `BOOT`, `general_no_led`), `safetyConfirmed` auto-relock on powered-on camera entry and step advancement, `backPanelSummary` preservation across scans, missing-IndexedDB hydration fallback, 5-turn `? Ask` cap, hand-off formatter, and `box_2d` coordinate projection math directly in-memory with zero mocks.
- **API Route Handlers (Integration — Vitest):** Exercise real Next.js Route Handler functions (`POST /api/triage`, `/api/scan`, `/api/ask`) with stubbed `@google/genai` client responses (valid JSON, out-of-range or degenerate `box_2d`, malformed JSON, timeout, oversized payload `> 1.5 MB`, bad MIME, shared error envelope); never mock Zod validators or route request parsers.
- **User Flows & Pin Layout (E2E — Playwright):** Run against the real Next.js app in mobile (`390x844`) and desktop (`1280x800`) viewports with mocked `/api/*` network routes for fast deterministic UI tests: Screen 0 quick-picks + `no_power` exits + free-text routing, sample PC flow, upload resize, pin selection, safety-gate lock/unlock/relock, `? Ask` drawer, reload recovery (including missing-blob fallback), and copyable hand-off card.
- **Real AI Quality & Grounding (Offline Eval — `pnpm eval`):** Hit live `gemini-2.5-flash` (never mocked except under `--dry-run`) against real labeled PC photos and symptom strings to verify triage accuracy, framing/glare abstention, `box_2d` pin accuracy, and `? Ask` safety compliance.
- **Real-Device Camera Check (Manual `/check` gate):** Verify `getUserMedia`, `torch` toggle, `<canvas>` resize speed, and pin alignment on an actual iPhone (iOS Safari 17.4+) and Android Chrome over a Vercel HTTPS preview URL.

## Open Decisions

- **`Open` (Assets):** Supply the 3 real/licensed PC photos for `public/samples/` and the labeled gold image set for `eval/fixtures/images/` (Slice 2/6 will scaffold placeholder manifest entries until dropped in).
- **`Default` (Calibration):** `SCAN_THINKING_BUDGET=512` and WAF limit `30 req / 10 min` (`600s`) are starting defaults; run `pnpm eval --budget 0` vs `512` vs `1024` in Slice 6 against the real photo set to lock the best latency/accuracy value.

## Build Slices

One fresh context per slice: honor `[TDD]` (failing test first) / `[Normal]`, run checks, note any forced deviation here, tick `[x]`, and commit.

- [x] **Slice 0** `[Normal]`: Day-1 setup — Next.js App Router, strict TypeScript, Tailwind, Zustand, `@google/genai`, Zod, ESLint/Prettier, Vitest (`test:unit`, `test:integration`), Playwright (`test:e2e`), CI + `.githooks/pre-commit`, `.gitignore`, `README.md`, 5-line `AGENTS.md`, and `tests/probe/` placeholder (`pnpm typecheck && pnpm lint && pnpm test:unit`)
- [x] **Slice 1** `[TDD]` `[one-way]`: FR-1, FR-2, NFR-1, NFR-7, NFR-11 — Triage Zod contract + shared error envelope + `POST /api/triage` + Screen 0 (quick-pick cards, inline `no_power` with 3 exits, 1-line AI triage input, and `unsupported` notice) (`pnpm typecheck && pnpm lint && pnpm test:unit && pnpm test:integration && pnpm test:e2e`)
- [x] **Slice 2** `[TDD]` `[one-way]`: FR-3, FR-5, FR-6, FR-7, FR-8, FR-9, FR-15, NFR-2, NFR-4, NFR-6, NFR-8 — `ScanResult` Zod contract + `POST /api/scan` + client `<canvas>` EXIF-safe resize + Photo Upload & **Try sample PC** + Frozen Photo Stage, aspect-matched `box_2d` pins, back-panel/inside-case sheet flows, and retry-preserving error banner (`pnpm typecheck && pnpm lint && pnpm test:unit && pnpm test:integration && pnpm test:e2e`)
- [x] **Slice 3** `[Normal]`: FR-4, NFR-12 — Full-bleed rear-camera Viewfinder (`getUserMedia`, framing brackets, angle hints, feature-detected `torch`, still capture) feeding Slice 2's scan pipeline (`pnpm typecheck && pnpm lint && pnpm test:e2e`)
- [x] **Slice 4** `[TDD]` `[one-way]`: FR-10, FR-11, FR-13, FR-14, NFR-5 — Deterministic Playbook Engine, inline Power-Off Safety Gate (with camera & step-advance auto-relock), 1-step walkthrough, `sessionStorage`/IndexedDB reload recovery (with missing-blob fallback), `Start over`, and copyable hand-off card (`pnpm typecheck && pnpm lint && pnpm test:unit && pnpm test:e2e`)
- [x] **Slice 5** `[TDD]` `[one-way]`: FR-12, NFR-3 — `POST /api/ask` contract/route (`AskTurn` history, nullable `activeStepTitle`, safety guardrails) + pin-scoped `? Ask` drawer (`pnpm typecheck && pnpm lint && pnpm test:unit && pnpm test:integration && pnpm test:e2e`)
- [x] **Slice 6** `[TDD]`: FR-16, NFR-9, NFR-10 — Offline Eval CLI (`pnpm eval`) against `eval/fixtures/` + Vercel deployment/WAF rate-limit configuration (`pnpm typecheck && pnpm lint && pnpm test:unit && pnpm eval --dry-run`)
