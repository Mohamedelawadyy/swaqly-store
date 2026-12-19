# A broken preview link ends the preview Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A malformed preview link, or a malformed `sq_preview` cookie, clears the cookie.

**Architecture:** `resolveIncoming` reports cookies to clear; the proxy clears them on its answer.

**Tech Stack:** Next.js proxy, Vitest (node project).

**Spec:** docs/superpowers/specs/2026-12-19-preview-cookie-clear-design.md

## Global Constraints

- The clearing cookie has the attributes the cookie was set with, plus `maxAge: 0`.
- No `Set-Cookie` for `sq_preview` when the browser did not send it.

## Review Focus

- A good link while an old cookie exists: the new token replaces it (set, not cleared in the same answer).
- The 303 and the rewrite both carry the clearing cookie.

---

### Task 1: Clear the preview cookie

**Files:** Modify `src/lib/request.ts`, `src/lib/request.test.ts`, `proxy.ts`, `proxy.test.ts`.

**Interfaces:** Produces `Resolved.clearCookies: string[]`.

- [ ] Tests (from the spec) in `request.test.ts` and `proxy.test.ts`; run `npx vitest run --project node src/lib/request.test.ts proxy.test.ts` → FAIL.
- [ ] Implement in `resolveIncoming` and in the proxy's `withCookies`.
- [ ] Same command → PASS; `pnpm check` (vitest `--maxWorkers=2` if memory runs out); preview e2e.
- [ ] Commit `fix(preview): a broken preview link ends the preview`.
