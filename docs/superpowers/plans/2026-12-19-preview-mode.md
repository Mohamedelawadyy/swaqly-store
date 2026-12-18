# Storefront preview mode Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `?preview_token=` opens a merchant's unpublished theme on the real storefront, uncached, with a preview bar
and a way out.

**Architecture:** The proxy turns the query into an HttpOnly cookie and, while it is there, forwards the token to the
page as the internal header `x-souqly-preview`. The store layout and the catch-all page read that header and, only
then, load the theme and render answers through uncached, per-request-deduplicated loaders that send
`X-Preview-Token`. A platform bar in the layout says what is previewed; `POST /api/preview` drops the cookie.

**Tech Stack:** Next.js 16 (proxy, cacheComponents, route handlers), React 19, MSW, Vitest (node + themes jsdom),
Playwright.

**Spec:** docs/superpowers/specs/2026-12-19-preview-mode-design.md

## Global Constraints

- Cookie `sq_preview`: HttpOnly, SameSite=Lax, Secure, path `/`, max age 86400 s.
- A usable token matches `/^pv1\.[A-Za-z0-9._-]{1,1020}$/`.
- Internal header `x-souqly-preview`; API header `X-Preview-Token`; no `preview_token` query to the API any more.
- Preview responses: `Cache-Control: private, no-store` and `X-Robots-Tag: noindex, nofollow`.
- No `'use cache'` function ever receives the token. Pages without the cookie: unchanged output, unchanged budgets.
- Copy (ar / en):
  - store_theme: «معاينة: مش منشور» / "Preview: not published"
  - catalog_version: «بتعاين قالب {name} {version}: لسه ماتضافش» / "Previewing the template {name} {version}: not added yet"
  - invalid: «رابط المعاينة خلص: افتحه تاني من لوحة التحكم» / "The preview link has expired: open it again from the dashboard"
  - failed: «مقدرناش نحمّل المعاينة، جرّب تاني» / "Couldn't load the preview, try again"
  - button: «اخرج من المعاينة» / "Leave preview"
- Client code imports nothing from the `@/core` barrel.

## Review Focus

- `?preview_token=x&ref=AB12&page=2`: the redirect keeps `ref` and `page`, and the ref cookie is still set (Task 1).
- A browser sending its own `x-souqly-preview` header with no cookie gets no preview (Task 1, proxy test).
- The layout and the page disagreeing (one `ok`, one `invalid`) must not draw a preview template inside the published
  shell: both read one deduplicated theme answer (Task 3 test: one theme call per request).
- `Referer` from another host, or a `//evil.test` path, on `POST /api/preview` goes to `/` (Task 2).
- A catalogue preview whose `theme.key` differs from the published one: the page uses the preview theme's templates,
  matching the shell (Task 3 test).

---

### Task 1: Proxy starts and carries a preview

**Files:** Modify `src/lib/request.ts`, `src/lib/request.test.ts`, `proxy.ts`; create `proxy.test.ts` only if the
existing setup has no proxy test (else extend it).

**Interfaces:** Produces in `src/lib/request.ts`:
- `export const PREVIEW_COOKIE = 'sq_preview'`, `export const PREVIEW_HEADER = 'x-souqly-preview'`,
  `export const PREVIEW_TOKEN: RegExp`.
- `Resolved` gains `redirectTo: string | null` (the path + query without `preview_token`, when the query had one) and
  `preview: string | null` (the token the request carries: the query's usable token on a start, else the cookie's).
- `setCookies` gains `[PREVIEW_COOKIE, token]` on a start with a usable token.

- [ ] Tests in `request.test.ts`:
  - `/products/x?preview_token=pv1.a.b.c&ref=AB12&page=2` → `redirectTo` `/products/x?ref=AB12&page=2`, setCookies has
    `[PREVIEW_COOKIE, 'pv1.a.b.c']` and the ref cookie.
  - `?preview_token=nope` → `redirectTo` `/` (path kept, param gone), no preview cookie, `preview` null.
  - `/en/cart?preview_token=pv1.x` → `redirectTo` `/en/cart` (the language prefix is kept: it is the browser's address).
  - cookies `{ sq_preview: 'pv1.k' }` and no query → `redirectTo` null, `preview` `'pv1.k'`.
  - cookie value that is not a usable token → `preview` null.
- [ ] Run `pnpm vitest run src/lib/request.test.ts` → FAIL.
- [ ] Implement in `resolveIncoming`.
- [ ] In `proxy.ts`: when `redirectTo` is set, answer `NextResponse.redirect(new URL(redirectTo, request.url), 303)`
  with the cookies; else rewrite as today, deleting any incoming `PREVIEW_HEADER` and setting it from `preview`; when
  `preview` is set, put the two preview response headers on. Cookie options for `PREVIEW_COOKIE` as in Global
  Constraints.
- [ ] Proxy test (node project, `app/` or root include — add `proxy.test.ts` to the node project's include if needed):
  start → 303 with `Location` free of `preview_token` and a `Set-Cookie: sq_preview=…; HttpOnly`; with the cookie →
  rewrite carries `x-middleware-request-x-souqly-preview` and the response has `X-Robots-Tag`; a request with the
  header but no cookie → the forwarded header is absent.
- [ ] `pnpm vitest run src/lib/request.test.ts proxy.test.ts` → PASS. Commit `feat(preview): the proxy keeps a preview token in a cookie`.

### Task 2: Leaving a preview

**Files:** Create `app/api/preview/route.ts`, `app/api/preview/route.test.ts`.

**Interfaces:** Produces `POST(request: Request): Response`.

- [ ] Tests: with `Referer: http://shop.test/products/x?a=1` and `Host: shop.test` → 303 `Location: /products/x?a=1`
  and `Set-Cookie` clearing `sq_preview` (Max-Age=0); Referer on another host → `Location: /`; Referer path
  `//evil.test/x` → `/`; no Referer → `/`; `?quiet=1` → 204 and the cookie cleared.
- [ ] Run `pnpm vitest run app/api/preview` → FAIL. Implement. → PASS.
- [ ] Commit `feat(preview): leave a preview`.

### Task 3: Preview loaders, client header, mocks

**Files:** Modify `src/core/shared/http/client.ts`, `client.test.ts`, `src/core/modules/store/store.mocks.ts`,
`src/core/modules/pages/pages.mocks.ts`; create `src/lib/preview.ts`, `src/lib/preview.test.ts`, fixtures helpers as
needed in `src/core/test/fixtures/`.

**Interfaces:** Produces in `src/lib/preview.ts` (server-only):
- `type PreviewAnswer<T> = { kind: 'ok'; value: T } | { kind: 'invalid' } | { kind: 'failed' }`
- `previewToken(): Promise<string | null>` (reads `PREVIEW_HEADER`, checks `PREVIEW_TOKEN`).
- `loadPreviewTheme(store: string, locale: Locale, token: string): Promise<PreviewAnswer<StorefrontTheme>>`
- `loadPreviewRender(store: string, locale: Locale, path: string, token: string): Promise<PreviewAnswer<StorefrontRender>>`
- Both wrapped in React `cache` so one request asks once.
- Mocks: tokens `pv1.demo.theme.sig` (store_theme draft, `brand.color_primary.value` and `settings.color_primary`
  `#7C3AED`, `preview: true`), `pv1.demo.catalog.sig` (`store_theme_id: null`, `preview_kind: 'catalog_version'`,
  `version.version: '2.0.0'`, `preview: true`), `pv1.demo.expired.sig` (401 `preview_token_invalid`, errors
  `{ reason: ['expired'] }`), any other `pv1.` → 401 reason `unknown`. `/render` with a usable token answers the
  normal page with `preview: true`, and the same 401s.

- [ ] Client test: replace "preview disables cache" — the token arrives as the `X-Preview-Token` header, the URL has no
  `preview_token`, and `cache: 'no-store'`. Run → FAIL. Change `client.ts`. → PASS.
- [ ] `preview.test.ts` (MSW with storeHandlers + pagesHandlers): theme token → ok with `preview_kind: 'store_theme'`;
  catalog → ok `catalog_version`; expired → `invalid`; network error (`down-shop.test`) → `failed`; render with theme
  token → ok `preview: true`; calling `loadPreviewTheme` twice in one `cache` scope fetches once.
- [ ] Run `pnpm vitest run src/lib/preview.test.ts src/core/shared/http` → FAIL, implement, → PASS.
- [ ] Commit `feat(preview): load drafts with the preview token, never cached`.

### Task 4: The bar, layout and page

**Files:** Create `src/platform-ui/preview/copy.ts`, `preview-bar.tsx`, `forget-preview.tsx` (client island),
`preview-bar.test.tsx`; modify `app/[locale]/[store]/layout.tsx`, `app/[locale]/[store]/[[...path]]/page.tsx`,
`src/platform-ui/platform.css`.

**Interfaces:**
- `PreviewState = { kind: 'store_theme' } | { kind: 'catalog_version'; name: string; version: string } | { kind: 'invalid' } | { kind: 'failed' }`
- `PreviewBar({ state, locale }: { state: PreviewState; locale: Locale })` — server component; a `<form method="post" action="/api/preview">` with the leave button; renders `<ForgetPreview />` only for `invalid`.
- `ForgetPreview()` — client; on mount `fetch('/api/preview?quiet=1', { method: 'POST' })` once.
- Consumes Task 3's loaders and `previewToken()`.

- [ ] Bar tests (themes project): each state shows its copy in ar and en (catalog fills name and version); the form
  posts to `/api/preview`; `ForgetPreview` posts once to `/api/preview?quiet=1` (mock fetch), and only in `invalid`.
- [ ] Run `pnpm vitest run src/platform-ui/preview` → FAIL, implement, → PASS.
- [ ] Layout: `const token = await previewToken()`; without it, unchanged. With it, `loadPreviewTheme`; `ok` →
  bundle with that theme and the bar (`store_theme` or `catalog_version` from `preview_kind`); otherwise the published
  bundle and the bar in `invalid`/`failed`.
- [ ] Catch-all page: with a token, theme from `loadPreviewTheme` when `ok` (for `loadTheme(key)`), render from
  `loadPreviewRender` when `ok`, else the published ones.
- [ ] `pnpm check` green. Commit `feat(preview): the preview bar and draft pages`.

### Task 5: e2e and budgets

**Files:** Create `e2e/preview.spec.ts`.

- [ ] Tests:
  - `/?preview_token=pv1.demo.theme.sig` → lands on `/` (no token in the URL), bar «معاينة: مش منشور», `--primary` on
    the page is `#7C3AED`, response header `x-robots-tag` contains `noindex`; going to `/products/basic-t-shirt` keeps
    the bar.
  - Pressing «اخرج من المعاينة» on a product page → same product page, no bar, published primary `#0F766E`.
  - Same with JavaScript off (`javaScriptEnabled: false` context).
  - `/?preview_token=pv1.demo.catalog.sig` → «بتعاين قالب سوقلي الأساسي 2.0.0: لسه ماتضافش».
  - `/?preview_token=pv1.demo.expired.sig` → expired notice, published colour; reload → no bar (the island dropped the
    cookie).
  - No cookie: the home page has no bar and no `x-robots-tag`.
- [ ] Run full e2e (env from the repo's usual build) and `node tooling/check-budgets.mjs` → all pass, theme pages within
  +1 KB of main.
- [ ] Commit `test(preview): preview mode e2e`.
