# Store pages without JavaScript Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Store pages carry their content in the HTML, visible with JavaScript off.

**Architecture:** The store layout and every store page become blocking (`export const instant = false`) and lose their outer `<Suspense fallback={null}>`, so React renders them before the first flush instead of streaming hidden blocks.

**Tech Stack:** Next.js 16.5 (cacheComponents), Playwright.

**Spec:** docs/superpowers/specs/2026-12-19-pages-without-js-design.md

## Global Constraints

- `export const instant = false` on `app/[locale]/[store]/layout.tsx` and the 8 pages under it.
- No `<Suspense fallback={null}>` left in `app/[locale]/[store]`.
- JS budgets unchanged.

## Review Focus

- A store that cannot be shown (ghost-shop, closed-shop): the platform's page still renders (existing e2e/unit cover; run them).
- The catalogue's searchParams and cookies still read per request (category filters e2e).
- Preview mode still works (preview e2e).
- `next build` must not report blocking-route errors.
- The cart and checkout no-JS notes show (new e2e).

---

### Task 1: The no-JS e2e (red)

**Files:** Create `e2e/no-js.spec.ts`.

- [ ] Tests (`test.use({ javaScriptEnabled: false })`): `/`, `/products/basic-t-shirt`, `/categories/men`, `/pages/about-us` → `h1` and `contentinfo` visible; `/cart` → the cart's no-JS note visible (copy `needsJs` from `src/platform-ui/cart/copy.ts`).
- [ ] Build and run `npx playwright test e2e/no-js.spec.ts` → FAIL (nothing visible). Commit with Task 2.

### Task 2: Blocking store routes

**Files:** Modify the layout and the 8 pages listed in Global Constraints.

- [ ] In each: add `export const instant = false` with a one-line reason on the layout; render the content component directly; drop the `Suspense` import; fix comments.
- [ ] `pnpm check` green; build with no blocking-route errors; `npx playwright test e2e/no-js.spec.ts` → PASS.
- [ ] Full e2e (`--workers=2` on this machine) and `node tooling/check-budgets.mjs` pass.
- [ ] Commit `fix(storefront): store pages carry their content without JavaScript`.
