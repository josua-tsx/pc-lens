# Agent Guide

- Source of truth: [docs/design.md](docs/design.md).
- UI & themes: follow [docs/design-system.md](docs/design-system.md) before editing styles, icons, or components (keep dark & light themes in sync; no uppercase pills, nested icon boxes, or top-level `bg-[#040406]`).
- Package manager: `pnpm` (Node >= 22).
- Checks: `pnpm typecheck && pnpm lint && pnpm test:unit && pnpm test:integration && pnpm test:e2e`.
- Keep modules cleanly typed (`strict: true`, no `@ts-ignore` or `eslint-disable`).
- Keep Day-0 Gemini connectivity probes under `tests/probe/` rather than `src/`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
