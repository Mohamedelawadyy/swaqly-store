# Product SEO guard and honest JSON-LD Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A product without SEO text renders, and JSON-LD says `InStock` only for a product that can be bought.

**Architecture:** Optional `seo` in the live contract extension; two reads and one availability rule in `src/lib/seo.ts`.

**Tech Stack:** TypeScript, Vitest (node project).

**Spec:** docs/superpowers/specs/2026-12-19-product-seo-guard-design.md

## Global Constraints

- Free pages' `seo` handling unchanged.
- No other reader of a product's `seo` (checked: only `src/lib/seo.ts`).

## Review Focus

- `seo: null` and `seo: { title: {}, description: {} }` both fall back.
- A variant product (AggregateOffer) gets the same availability rule.

---

### Task 1: Guard and availability

**Files:** Modify `src/core/contract/live-extensions.ts`, `src/lib/seo.ts`, `src/lib/seo.test.ts`.

- [ ] Tests from the spec in `seo.test.ts`; run `npx vitest run --project node src/lib/seo.test.ts` → FAIL (a throw for the missing `seo`, `InStock` for the blocked ones).
- [ ] Implement.
- [ ] Same command → PASS; `pnpm check` (vitest `--maxWorkers=1` if memory runs out).
- [ ] Commit `fix(seo): a product without SEO text renders, and JSON-LD sells only what can be bought`.
