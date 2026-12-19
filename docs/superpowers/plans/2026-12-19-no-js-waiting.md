# No "loading" next to the no-JS note Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** With JavaScript off, the browser-only platform pages show only their "needs JavaScript" note.

**Architecture:** Islands mark their first waiting state with `data-plt-waiting`; a shared `NoScriptNote` server component hides that mark with a style inside `<noscript>`.

**Tech Stack:** React 19, Vitest (themes/jsdom project), Playwright.

**Spec:** docs/superpowers/specs/2026-12-19-no-js-waiting-design.md

## Global Constraints

- The attribute is exactly `data-plt-waiting` (empty value); the rule is exactly `[data-plt-waiting]{display:none}`.
- No change for visitors with JavaScript: the waiting states keep their markup, roles and classes.

## Review Focus

- The order page's waiting state is a skeleton `div` (`aria-busy`), not a `<p>`: the mark goes on that outer `div`.
- Account sub-sections' own loading states are drawn only after JavaScript runs: not marked.
- The orders lookup page has a working form markup and no waiting state: it gets `NoScriptNote` only.

---

### Task 1: Mark waiting states and share the note

**Files:**
- Create: `src/platform-ui/no-script-note.tsx`, `src/platform-ui/no-script-note.test.tsx`
- Modify: `src/platform-ui/{cart/cart-view,checkout/checkout-view,account/account-view,order/order-view,unsubscribe/unsubscribe-view}.tsx` and their `.test.tsx`
- Modify: the six pages' `<noscript>` blocks under `app/[locale]/[store]/`
- Modify: `e2e/no-js.spec.ts`

**Interfaces:**
- Produces: `NoScriptNote({ text }: { text: string }): JSX.Element` from `@/platform-ui/no-script-note`.

- [ ] Tests first: in each of the five view tests, `it('the waiting state drawn on the server is marked for no-JS pages')` → `expect(renderToString(<View …same props as the file's helper/>)).toContain('data-plt-waiting')`. `no-script-note.test.tsx`: `renderToStaticMarkup(<NoScriptNote text="x" />)` equals `<noscript><style>[data-plt-waiting]{display:none}</style><p class="plt-cart__loading">x</p></noscript>`. e2e cart test: the `<noscript>` in `<main>` also contains `[data-plt-waiting]{display:none}`.
- [ ] Run `pnpm vitest run src/platform-ui` → the six new tests FAIL.
- [ ] Add `data-plt-waiting=""` to each first waiting state; write `NoScriptNote`; use it in the six pages.
- [ ] `pnpm check` green; build; `npx playwright test e2e/no-js.spec.ts` PASS; full e2e `--workers=2`; budgets.
- [ ] Commit `fix(platform-ui): no loading state next to the no-JS note`.
