# sitemap.xml, robots.txt and Open Graph Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Per-store `robots.txt` and `sitemap.xml`, and Open Graph / X card tags on the storefront's public pages.

**Architecture:** Pure text builders in `src/lib/sitemap.ts`; one cached loader in `src/lib/data.ts` collects the store's
public paths; two route handlers resolve the store from the host and answer the files; `openGraph()` in
`src/lib/seo.ts` feeds meta tags in the catch-all page.

**Tech Stack:** Next.js 16 route handlers and `'use cache'`, MSW, Vitest (node), Playwright.

**Spec:** docs/superpowers/specs/2026-12-19-sitemap-og-design.md

## Global Constraints

- Disallowed in robots.txt: `/cart`, `/checkout`, `/account`, `/orders`, `/track`, `/unsubscribe`, `/search`, the same
  under `/en`, and `/api/`. Last line `Sitemap: {origin}/sitemap.xml`.
- Sitemap: at most 50,000 `<url>` entries; ar address without prefix, en under `/en`; alternates `ar`, `en`,
  `x-default` (= ar). Products at `per_page=60`.
- Failure: `503` + `Retry-After: 3600`; unknown store: `404`. Never an empty sitemap for a failure.
- Cache tags on the loader: `site:{store}`, the theme's `cache_tags`, `grid:store`, `categories:top`; `cacheLife('hours')`.
- `og:locale`: `ar_{country}` / `en_{country}`. `twitter:card`: `summary_large_image` with an image, else `summary`.
- No undocumented store fields beyond `branding.logo_url` (typed in the contract).

## Review Focus

- A product page of a product with no images and a theme with no logo: no `og:image`, `twitter:card` `summary`
  (Task 4 test).
- A slug with characters that need escaping (`&`, Arabic): valid XML, encoded once (Task 1 test).
- Products failing on page 2 of 3: the whole sitemap is a 503, not a partial file (Task 2 test).
- Inactive or archived categories and unpublished theme pages are left out (Task 2 test).
- `/sitemap.xml` on an unknown host is a 404, on `down-shop.test` a 503 (Task 3 test).

---

### Task 1: Text builders

**Files:** Create `src/lib/sitemap.ts`, `src/lib/sitemap.test.ts`.

**Interfaces:** Produces `robotsTxt(origin: string): string` and `sitemapXml(origin: string, paths: string[]): string`
(`paths` are storefront paths without language, e.g. `/`, `/products/x`; the builder writes both languages).

- [ ] Tests: robots lists every disallowed path (ar and en forms) and ends with `Sitemap: https://shop.test/sitemap.xml`;
  sitemap for `['/', '/products/a&b']` has 4 `<url>` with `<loc>https://shop.test/</loc>`, `<loc>https://shop.test/en</loc>`,
  `&amp;` once, three `xhtml:link` per url, the `xmlns:xhtml` namespace; an Arabic slug stays percent-encoded as given;
  30,000 paths → 50,000 urls.
- [ ] Run `pnpm vitest run src/lib/sitemap.test.ts` → FAIL; implement (use `localizedHref` from `@/core`); → PASS.
- [ ] Commit `feat(seo): robots.txt and sitemap.xml text`.

### Task 2: The store's public paths

**Files:** Modify `src/lib/data.ts`, `src/lib/data.test.ts`.

**Interfaces:** Produces `loadSitemapPaths(store: string): Promise<Loaded<string[]>>` ('use cache', Arabic context).
Order: `/`, categories, products, pages.

- [ ] Tests (MSW with store, catalog, pages handlers): the demo store gives `/`, its active categories' paths, all six
  products (two pages with a `per_page=3` override in the test's handler, or the mock's own paging), and no inactive
  category; a theme with `data.pages` `{ a: published 'about-us', b: draft 'x' }` adds `/pages/about-us` only;
  products failing on page 2 → `{ ok: false, problem: 'unavailable' }`; `ghost-shop.test` → `store_not_found`.
- [ ] Run → FAIL; implement (theme via `getTheme`, categories via `getCategories`, products via `listProducts` with
  `[['per_page','60'],['page', n]]` until `last_page`); → PASS.
- [ ] Commit `feat(seo): the store's public paths for the sitemap`.

### Task 3: Route handlers

**Files:** Create `app/robots.txt/route.ts`, `app/sitemap.xml/route.ts`, tests beside them.

**Interfaces:** `GET(request: Request): Promise<Response>` in each. Store from `resolveIncoming({ host, pathname: '/',
cookies: new Map() }, { DEV_STORE })`; origin from `x-forwarded-proto`/`x-forwarded-host`/`host` as the page's
`requestOrigin` (move that helper to `src/lib/origin.ts` and use it in both places).

- [ ] Tests: robots → 200 `text/plain` with the origin's Sitemap line; sitemap (loader mocked) → 200
  `application/xml`; loader `unavailable` → 503 with `Retry-After: 3600`; `store_not_found` → 404; a bad host → 404.
- [ ] Run → FAIL; implement; → PASS. Commit `feat(seo): serve robots.txt and sitemap.xml per store`.

### Task 4: Open Graph tags

**Files:** Modify `src/lib/seo.ts`, `src/lib/seo.test.ts`, `app/[locale]/[store]/[[...path]]/page.tsx`.

**Interfaces:** Produces `openGraph(args: { render: StorefrontRender; store: PublicStore; theme: StorefrontTheme;
locale: Locale; url: string; title: string; description: string | null }): Array<{ property?: string; name?: string;
content: string }>`.

- [ ] Tests: product with images → `og:type product`, `og:image` = first image, `twitter:card summary_large_image`;
  home → `website`, image = theme logo, else store logo; nothing → no `og:image`, `summary`; `og:locale` `ar_EG` / `en_EG`;
  no description → no `og:description`.
- [ ] Run → FAIL; implement; render the tags in the page (`property` for og, `name` for twitter); → PASS;
  `pnpm check` green. Commit `feat(seo): Open Graph and X card tags`.

### Task 5: e2e and budgets

**Files:** Create `e2e/seo.spec.ts`.

- [ ] Tests: `/robots.txt` disallows `/checkout` and names `http://localhost:3210/sitemap.xml`; `/sitemap.xml` is XML with
  `http://localhost:3210/products/basic-t-shirt` and `http://localhost:3210/en/products/basic-t-shirt`; the product page
  has `og:type` `product` and an `og:image`; the home page has `og:type` `website`.
- [ ] Full e2e and `node tooling/check-budgets.mjs` pass. Commit `test(seo): sitemap, robots and Open Graph e2e`.
