# Agent Guide

- Source of truth: [docs/design.md](docs/design.md).
- Package manager: `pnpm` (Node >= 22).
- Checks: `pnpm typecheck && pnpm lint && pnpm test:unit && pnpm test:integration && pnpm test:e2e`.
- Keep modules cleanly typed (`strict: true`, no `@ts-ignore` or `eslint-disable`).
- Keep Day-0 Gemini connectivity probes under `tests/probe/` rather than `src/`.
