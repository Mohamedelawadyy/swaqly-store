# An unused coupon survives an order Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An order placed while the store's coupons are off keeps the shopper's saved code.

**Architecture:** One condition in `placed()`.

**Tech Stack:** React 19, Vitest (themes/jsdom project).

**Spec:** docs/superpowers/specs/2026-12-19-keep-unused-coupon-design.md

## Global Constraints

- With coupons on, an order still clears the saved code.

## Review Focus

- The cart, the draft, the friend code and the attempt key are still cleared on every order.

---

### Task 1: Clear only a used coupon

**Files:** Modify `src/platform-ui/checkout/checkout-view.tsx`, `src/platform-ui/checkout/checkout-view.test.tsx`.

- [ ] Test: `it('coupons off: placing the order keeps the saved code for later')` — seed a code, `ready(phone, { coupons: false })`, place the order, then `readCoupon(window, location.host)` is the code; also check (existing or new) that with coupons on it is `null` after the order.
- [ ] Run `npx vitest run --project themes src/platform-ui/checkout/checkout-view.test.tsx` → the new test FAILS.
- [ ] `if (shop.coupons) clearCoupon(window, host)` in `placed()`.
- [ ] Same command → PASS; `pnpm check` (vitest `--maxWorkers=2` if memory runs out).
- [ ] Commit `fix(checkout): an order placed with coupons off keeps the saved code`.
