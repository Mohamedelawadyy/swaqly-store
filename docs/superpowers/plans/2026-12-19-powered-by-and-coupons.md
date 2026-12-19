# «سوقلي» footer mark and coupons capability Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show the platform mark when `branding.powered_by` is true, and hide the coupon box (and stop sending a saved code) when `capabilities.coupons` is off.

**Architecture:** The footer section reads `store.branding.powered_by`; the cart and checkout pages compute `coupons` on the server and pass it to the client views, which skip the form and read the saved coupon through one helper that answers null when off.

**Tech Stack:** Next.js 16, React 19, Vitest (themes jsdom), MSW, Playwright.

**Spec:** docs/superpowers/specs/2026-12-19-powered-by-and-coupons-design.md

## Global Constraints

- Copy: ar «سوقلي», en "Powered by Souqly". No link.
- `coupons = store.capabilities?.coupons !== 'off'`.
- A saved coupon is never deleted because coupons are off.

## Review Focus

- A saved coupon with coupons off: the quote request has no `coupon` (Task 2 and 3 tests check the request body).
- `capabilities` missing: the box is there (Task 2 and 3 tests).
- `powered_by` missing: no mark (Task 1 test).
- Placing an order with coupons off sends no coupon (Task 3 test).
- The footer mark readable on the brand gradient: same text colour as the copyright (Task 1, by class).

---

### Task 1: Footer mark

**Files:** Modify `src/themes/naseem/sections/footer.v1.tsx`, `src/themes/naseem/copy.ts`, the footer's test file (find it with `grep -rl FooterV1 src/themes/naseem --include=*.test.tsx`).

- [ ] Tests: `powered_by: true` → text «سوقلي» (ar) / "Powered by Souqly" (en) in an element with `data-powered-by`; `false` and missing → none.
- [ ] Run the test file → FAIL; implement (copy key `poweredBy`); → PASS. Commit `feat(naseem): the platform's mark in the footer when the plan keeps it`.

### Task 2: Cart

**Files:** Modify `app/[locale]/[store]/cart/page.tsx`, `src/platform-ui/cart/cart-view.tsx`, `src/platform-ui/cart/cart-view.test.tsx`.

**Interfaces:** `CartView` props gain `coupons: boolean`.

- [ ] Tests: `coupons={false}` with a saved coupon → no «كود الخصم» field, and the quote request body has no `coupon`; `coupons` true → as today.
- [ ] Run → FAIL; implement (`const savedCoupon = () => (coupons ? readCoupon(window, location.host) : null)` used for every read); page passes `coupons`; → PASS. Commit `feat(cart): no coupon box when the store's coupons are off`.

### Task 3: Checkout

**Files:** Modify `app/[locale]/[store]/checkout/page.tsx`, `src/platform-ui/checkout/checkout-view.tsx`, `src/platform-ui/checkout/checkout-view.test.tsx`.

**Interfaces:** `CheckoutShop` gains `coupons: boolean`.

- [ ] Tests: `coupons: false` with a saved coupon → no coupon field, the quote body and the order body have no `coupon`; missing capabilities in `shopOf` → `coupons: true` (unit on `shopOf` if exported, else via the page's e2e).
- [ ] Run → FAIL; implement the same helper; → PASS; `pnpm check` green. Commit `feat(checkout): no coupon box when the store's coupons are off`.

### Task 4: e2e and budgets

**Files:** Modify the demo store fixture only if needed; create `e2e/store-flags.spec.ts`.

- [ ] Tests: the demo footer shows «سوقلي» only if the fixture has `powered_by: true` (assert what the fixture says); coupons off via a mock store variant (a host like the `holiday-shop.test` pattern in `store.mocks.ts`: `no-coupons-shop.test`) is only reachable through DEV_STORE, so instead cover coupons in unit tests and assert in e2e that the demo cart still shows «كود الخصم».
- [ ] Full e2e and budgets pass. Commit `test: footer mark and coupon box e2e`.
