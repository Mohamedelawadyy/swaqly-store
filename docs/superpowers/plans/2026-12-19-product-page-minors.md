# Four small product-page fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** No false «added» at 99, a copied note that goes away, no empty description heading, and a cart count that follows a cleared storage.

**Architecture:** `addToCart` reports what it added; the theme's buttons, share button and product-main read it or fix their own state.

**Tech Stack:** React 19, Vitest (node and themes projects).

**Spec:** docs/superpowers/specs/2026-12-19-product-page-minors-design.md

## Global Constraints

- Copy key `full`, with the exact ar/en text in the spec.
- `MAX_LINE_QUANTITY` stays 99; other cart writers' results unchanged.

## Review Focus

- A partial add (97 + 5) still says «added».
- The sanitized-empty check keeps a description that is only an image.
- Quick add's check mark does not show for `full`.

---

### Task 1: The four fixes

**Files:** `src/core/modules/cart/cart.store.ts` (+test), `src/themes/naseem/ui/add-to-cart.tsx`, `quick-add.tsx`, `share-button.tsx` (+ their tests), `src/themes/naseem/sections/product-main.v1.tsx` (+test), `src/themes/naseem/copy.ts`.

**Interfaces:** `addToCart(...)` → `{ ok: true; lines: CartLine[]; added: number } | { ok: false }`; copy gains `full: string`.

- [ ] Tests from the spec; run `npx vitest run src/core/modules/cart src/themes/naseem` → the new ones FAIL.
- [ ] Implement.
- [ ] Same command → PASS; `pnpm check` (vitest `--maxWorkers=1` if memory runs out); build; product e2e.
- [ ] Commit `fix(naseem): four product page leftovers from the review`.
