# ADR 0002 — The platform console as a single app

- **Status:** superseded by [ADR 0003](0003-merchant-dashboard.md)
- **Date:** 2026-11-29
- **Supersedes:** [ADR 0001](0001-business-aligned-architecture.md)

## Context
ADR 0001 planned one monorepo for three apps (merchant dashboard, platform console, storefront) with shared
business domains. The scope changed: this repository builds **only the platform console** — the panel the Souqly
team uses to run the platform (stores, billing, plans, templates, admins, settings, system health). The merchant
dashboard and the storefront are out of scope here.

## Decision
- **One Vite + React + TypeScript app**, no workspaces, no Turborepo: nothing is shared with another app.
- `src/modules/<area>`, one per business area of the platform API (`docs/api`, "Platform: …" tags).
- `src/config/` holds every app setting (env, axios, query, i18n, paths, routes, navigation, permissions, modules).
- `src/layouts/` holds the four frames (console, auth, setup, blank); `src/guards/` the route guards.
- `src/shared/` has no business knowledge and never imports modules.
- Import rules (ARCHITECTURE.md §2.4) are enforced by ESLint. Layouts and guards may import the auth module's
  public API: they need the signed-in admin and their permissions.
- The session lives in `sessionStorage` (12-hour sessions, high-privilege accounts); sign-out reaches every tab.

## Consequences
- The merchant dashboard and storefront code from ADR 0001 was removed (it stays in git history, commit `f9acab5`).
- If another app ever needs the design system or API layer, `src/shared/` moves into a package as is.
- Any exception to the import rules needs a new ADR.
