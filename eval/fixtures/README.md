# Eval Fixtures

These fixtures power `pnpm eval` (`eval/run.ts`).

## Placeholder images notice

The JPEG files currently stored under `eval/fixtures/images/` are **lightweight placeholders** copied from `public/samples/` so that `pnpm eval --dry-run` and CI remain fast and deterministic.

Before running **live** Gemini benchmarking (`pnpm eval --suite scan --budget 0|512|1024`), replace each file in `eval/fixtures/images/` with real, labeled desktop PC photographs matching the scenario in `scan-manifest.json`:

- `back-cable-in-mobo.jpg` — Rear panel with discrete GPU and monitor cable plugged into motherboard I/O.
- `back-cable-in-gpu.jpg` — Rear panel with discrete GPU and monitor cable plugged into GPU ports.
- `back-igpu-only.jpg` — Rear panel with no discrete GPU (integrated graphics only).
- `back-incomplete-framing.jpg` — Cropped rear panel missing either motherboard I/O or lower expansion slots.
- `not-pc.jpg` — Non-PC photo (e.g., desk, keyboard, or wall) to verify abstention.
- `inside-dram-legible.jpg` — Inside-case photo with glowing DRAM debug LED and readable silkscreen label.
- `inside-glowing-illegible.jpg` — Inside-case photo with glowing debug LED obscured by glare or distance.
- `inside-none-postcode.jpg` — Inside-case photo with no glowing single debug LED and a readable 2-digit POST code display (e.g. `55`).
