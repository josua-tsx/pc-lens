# PC Lens

Visual hardware triage for desktop PC no-display and motherboard debug light issues.

## Local Setup

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

Set `GEMINI_API_KEY` in `.env.local` for live AI routes (`/api/triage`, `/api/scan`, `/api/ask`).

## Checks

```bash
pnpm typecheck
pnpm lint
pnpm test:unit
pnpm test:integration
pnpm test:e2e
```
