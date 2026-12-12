# ADR 0001 — Business-aligned modular monorepo

- **Status:** superseded by [ADR 0002](0002-platform-console-single-app.md)
- **Date:** 2026-11-28

## Context
Souqly is a multi-tenant commerce SaaS with three audiences (merchant, platform, shopper), plan-driven features,
and a team that will grow into several squads.

## Decision
One pnpm + Turborepo monorepo with four layers: `apps` (composition), `packages/domains` (business, split by
audience entry points), `packages/theme` (storefront rendering engine) and `packages/core` (no business knowledge).
Boundaries are enforced by pnpm strict dependencies and ESLint (`eslint.config.js`).

## Consequences
See ARCHITECTURE.md §13 (weaknesses) and §14 (alternatives and when to revisit them).
Any exception to the dependency rules in ARCHITECTURE.md §3.1 needs a new ADR.
