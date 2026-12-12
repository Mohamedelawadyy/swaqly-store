# ADR 0003 — The merchant dashboard instead of the platform console

- **Status:** accepted
- **Date:** 2026-12-02
- **Supersedes:** [ADR 0002](0002-platform-console-single-app.md)

## Context
After ADR 0002 the scope changed again: this repository builds **the merchant dashboard** — the panel where a
merchant and their team run their store (orders, products, customers, marketing, design, team, settings, plan).
The platform console and the storefront are out of scope. The platform-console work was not kept (owner's decision).

## Decision
- Keep the single-app structure of ADR 0002 unchanged: `config`, `layouts`, `guards`, `modules`, `state`, `shared`.
- 14 modules from the dashboard's API tags: auth, home, orders, customers, catalog, media, marketing, reviews,
  design, shipping, team, settings, billing, reports.
- **Access = permission × plan entitlement × business capability × store status** (`shared/access`), with one
  rule per screen in `config/permissions.config.ts`. Hidden when denied or unused by the business; shown with a
  lock when the plan doesn't include it; disabled with a reason when the store's status forbids it.
- 13 store permissions: the 12 in `types.ts` plus `shipping` (docs §30), while `types.ts` lags behind.
- The session lives in `localStorage` (30 days, renewed a day before it expires, cross-tab sign-out), with a strict
  CSP on the build and `dangerouslySetInnerHTML` banned.
- No store switcher and no notifications: the API has neither.
- The theme editor's live preview needs the storefront (out of scope): `design` is built without it (option A).

## Consequences
- The execution plan (`docs/plan/merchant-execution-plan.md`) builds the modules with agents in three waves,
  after the foundation and the shared kit.
- Any exception to the import rules (ARCHITECTURE.md §2.4) needs a new ADR.
