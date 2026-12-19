# Vercel's own addresses stay out of search engines Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `*.vercel.app` addresses answer with `noindex` and advertise no sitemap.

**Architecture:** One host test in `request.ts`, used by the proxy and by the robots and sitemap routes.

**Tech Stack:** Next.js proxy and route handlers, Vitest (node project).

**Spec:** docs/superpowers/specs/2026-12-19-vercel-noindex-design.md

## Global Constraints

- Header value exactly `noindex, nofollow`, as preview mode uses.
- A store's own domain: nothing changes.

## Review Focus

- A host with a port or in capitals (`X.Vercel.App:443`): still a Vercel address.
- A preview on a `vercel.app` host: both reasons give the same header, once.
- A domain that only contains `vercel.app` (`vercel.app.example.com`): indexable.

---

### Task 1: Not indexable on Vercel addresses

**Files:** Modify `src/lib/request.ts`, `src/lib/request.test.ts`, `proxy.ts`, `proxy.test.ts`, `src/lib/sitemap.ts`, `app/robots.txt/route.ts` (+test), `app/sitemap.xml/route.ts` (+test).

**Interfaces:** Produces `indexableHost(host: string): boolean`, `Resolved.indexable: boolean`, `robotsTxt(origin: string, sitemap: boolean)`.

- [ ] Tests from the spec; `npx vitest run --project node src/lib/request.test.ts proxy.test.ts src/lib/sitemap.test.ts app/robots.txt app/sitemap.xml` → FAIL.
- [ ] Implement.
- [ ] Same command → PASS; `pnpm check` (vitest `--maxWorkers=2` if memory runs out); build; full e2e `--workers=2`.
- [ ] Commit `fix(seo): Vercel's own addresses stay out of search engines`.
