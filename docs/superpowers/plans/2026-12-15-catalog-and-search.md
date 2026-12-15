# Catalogue and Search Pages Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Naseem `category` and `search` templates: `/categories/{slug}` and `/search?q=` list products with filters, sort and "show more", all state in the URL, drawn on the server.

**Architecture:** The app page (`[[...path]]`) sees `render.type` `category` or `search`, reads `searchParams` and the device cookie (only then, so home and product pages stay as they are), and loads a `CatalogListing` (filters first, then products, cached under grid tags) through `src/lib/data.ts`. The theme template draws it: crumbs, title, sub-category chips, the merchant's sections, then a fixed listing (filter `GET` form, sort form, active chips, grid, pager). Three small client islands: auto-submit, the phone filter panel, and "show more" (browser → API, like the cart). The URL ⇄ API mapping is one pure module in core.

**Tech Stack:** Next.js 16.5 (App Router, `cacheComponents`), React 19, TypeScript, Tailwind (Naseem's `nsm:` prefix), Vitest 5 (node + jsdom), MSW 3, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-15-catalog-and-search-design.md` (Egyptian Arabic).

## Global Constraints

- Read the relevant guide in `node_modules/next/dist/docs/` before writing Next code (AGENTS.md); `searchParams` is a Promise.
- URL keys (spec §7): `q`, `sort` (`price_asc` | `price_desc` | `top_rated`; absent = newest), `rating=4`, `f.{key}={value}` repeated, `page` (≥ 2). Built URLs list keys in the fixed order `q, f.* (key then value sorted), rating, sort, page`.
- A hand-edited URL never yields an error page or a 500 (spec §4, §7).
- `top_rated` and the rating filter are hidden and ignored when `store.reviews.enabled` is false.
- Per page: 24. "Show more" never adds a product id already on the page.
- SEO: clean category URL indexed with a self canonical; any `q`/`f.*`/`rating`/`sort`/`page` → `noindex, follow` + canonical to the clean category; search always `noindex, follow`.
- Client code never imports values from the `@/core` barrel (`tooling/client-imports.test.ts`).
- No new dependencies. Budgets: JS ≤ 170 KB gzip, CSS ≤ 25 KB, `/categories/men` and `/search?q=shirt` added to `tooling/check-budgets.mjs`.
- Touch targets ≥ 44px. Copy in Arabic and English in Naseem's `copy.ts` voice. Numbers `dir="ltr"`/Inter as elsewhere.
- Existing home, product, cart, checkout and order tests stay green.

## Review Focus

1. **A shared filtered link opens the same results**: parse(build(q)) round-trips, values not in the options are kept. Test in Task 1 (`round-trips a query through the URL`, `keeps an unknown value of a known key`).
2. **Hand-edited URL** (`?page=abc&sort=x&rating=2&f.nope=1`): sanitised, products load. Tests in Task 1 (`sanitises bad values`) and Task 2 (`retries without the keys a 422 names`).
3. **Store with reviews off**: no "الأعلى تقييمًا", no rating fieldset, `sort=top_rated` dropped. Tests in Task 1 and Task 4 (`hides rating controls when reviews are off`).
4. **"Show more" twice fast, or a page that repeats ids**: one request at a time, no duplicate cards. Test in Task 5 (`never adds a product twice`).
5. **`page` beyond `last_page`, and `/storefront/filters` failing**: an empty-page message with a link to page 1; the page drawn without filters while `f.*` still applies. Tests in Task 2 and Task 4.

---

### Task 1: The catalogue query model

**Files:**
- Create: `src/core/modules/catalog/catalog.query.ts`
- Test: `src/core/modules/catalog/catalog.query.test.ts`
- Modify: `src/core/modules/catalog/index.ts` (export it)

**Interfaces:**
- Produces:
  ```ts
  export type CatalogSort = 'newest' | 'price_asc' | 'price_desc' | 'top_rated'
  export interface CatalogQuery { q: string; sort: CatalogSort; rating: 4 | null; fields: Record<string, string[]>; page: number }
  export const PER_PAGE = 24
  /** From searchParams (string | string[] | undefined values). Drops bad sort/rating/page; trims q (max 100 chars). */
  export function parseCatalogQuery(params: Record<string, string | string[] | undefined>, opts: { reviews: boolean }): CatalogQuery
  /** Keeps only keys present in filters when filters is not null. */
  export function keepKnownFields(query: CatalogQuery, filters: StorefrontFilter[] | null): { query: CatalogQuery; dropped: string[] }
  /** API query for GET /storefront/products: search, category, sort (omitted for newest), min_rating, page, per_page, fields[k][] (select/multiselect or unknown type) or fields[k]=1 (boolean, value "true"). Returns [key, value][] (keys repeat). */
  export function toProductsParams(query: CatalogQuery, opts: { category: string | null; filters: StorefrontFilter[] | null }): [string, string][]
  /** Relative href "?..." (or "" when empty) in the fixed key order; `change` overrides parts, page resets to 1 unless given. */
  export function catalogHref(query: CatalogQuery, change?: Partial<CatalogQuery>): string
  export function isFiltered(query: CatalogQuery): boolean // q, any field, rating, non-newest sort or page > 1
  ```
- [ ] **Step 1: Write the failing tests:** `round-trips a query through the URL`; `sanitises bad values` (`page=abc`→1, `page=0`→1, `sort=x`→newest, `rating=2`→null, `q` of 300 chars → 100); `drops top_rated and rating when reviews are off`; `keeps an unknown value of a known key`; `keepKnownFields drops unknown keys and reports them`, and keeps all when filters is null; `toProductsParams` sends `fields[organic]=1` for a boolean `true`, `fields[material][]` twice for two values, omits sort for newest and page for 1, adds `per_page=24`; `catalogHref` with `{ fields: {} }` resets page and keeps q.
- [ ] **Step 2:** `pnpm vitest run src/core/modules/catalog/catalog.query.test.ts` → FAIL (module missing).
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Same command → PASS.
- [ ] **Step 5:** Commit `feat(catalog): catalogue query model`.

### Task 2: Products and filters from the API, mocks and loaders

**Files:**
- Modify: `src/core/shared/http/client.ts` (`storefrontGet` also returns `meta` when present; `query` accepts `[string, string][]` too)
- Modify: `src/core/modules/catalog/catalog.api.ts` (+ `listProducts`, `getFilters`), `catalog.api.test.ts`
- Modify: `src/core/modules/catalog/catalog.mocks.ts`; Create `src/core/test/fixtures/catalog-products.ts` (≈30 products built from the render fixtures' products: varied price, `compare_at_amount`, `in_stock`, ratings, `custom_fields.material` cotton/linen/wool, `custom_fields.size`, `custom_fields.organic` boolean, categories men/women and a child `men-shirts`)
- Modify: `src/core/modules/pages/pages.mocks.ts` (`/search` → type `search` with no sections; `/categories/{men|women|men-shirts}` → type `category` with the category as `entity`, a `hero` section, tags `category:{id}`, `grid:category:{id}`; other `/categories/*` → 404)
- Modify: `src/lib/data.ts` (+ `loadListing`)
- Test: `src/lib/data.test.ts` (or the nearest existing loader test pattern)

**Interfaces:**
- Produces:
  ```ts
  export interface PageMeta { current_page: number; per_page: number; total: number; last_page: number }
  export function listProducts(ctx: RequestContext, params: [string, string][]): Promise<{ items: StorefrontProduct[]; meta: PageMeta }>
  export function getFilters(ctx: RequestContext, category: string | null): Promise<StorefrontFilter[]>
  // src/core/modules/catalog/catalog.types.ts (the theme contract uses it too)
  export interface CatalogListing {
    query: CatalogQuery          // after keepKnownFields and any 422 retry
    products: StorefrontProduct[]
    meta: PageMeta
    filters: StorefrontFilter[] | null   // null = the filters call failed
    dropped: string[]            // field keys removed (unknown, or named by a 422)
    failed: boolean              // the products call failed: draw the error state
  }
  // src/lib/data.ts
  export function loadListing(store: string, locale: Locale, args: { category: Category | null; query: CatalogQuery }): Promise<CatalogListing>
  ```
- Mock `GET /storefront/products`: honours `category` (with children), `search` (name contains, case-insensitive), `fields[k][]`/`fields[k]`, `min_rating`, `sort`, `page`, `per_page`; sold-out last within newest; a key not in the filters list → 422 `validation_failed` with `errors: { 'fields.k': [...] }`. Mock `GET /storefront/filters?category=`: material (select), size (multiselect), organic (boolean), counts from the products, zero-count options left out.
- Caching (`'use cache'`, spec §9): filters → `site:{store}`, `grid:category:{id}` or `grid:store`, `hours`. Products → same tags; `minutes` when `q` is set, else `hours`. A failure returns `failed: true` / `filters: null` as values (never thrown out of the cache scope, like `loadRender`).
- [ ] **Step 1: Write the failing tests:** `listProducts returns items and meta`; `getFilters by category`; `loadListing drops unknown keys`; `retries without the keys a 422 names` (dropped holds them, products load); `keeps f.* when filters fail` (filters null, products filtered); `failed when products fail`; `page beyond last_page gives no products and the meta`.
- [ ] **Step 2:** Run them → FAIL.
- [ ] **Step 3:** Implement client, API, fixture, mocks, loader.
- [ ] **Step 4:** `pnpm vitest run src/core src/lib` → PASS (existing included).
- [ ] **Step 5:** Commit `feat(catalog): products and filters loaders with mocks`.

### Task 3: Template contract, page wiring, SEO, card and header

**Files:**
- Modify: `src/core/theme-contract/module.ts` (`TemplateProps` + `categories: Category[]`, `listing?: CatalogListing`, `browser?: { apiUrl: string; store: string; deviceId: string | null }`)
- Modify: `app/[locale]/[store]/[[...path]]/page.tsx`: take `searchParams`; only when `render.type` is `category` or `search`: await it, `parseCatalogQuery`, `loadListing`, read `DEVICE_COOKIE`, pass `listing`, `browser`, and for every type `categories`. Robots/canonical per Global Constraints.
- Modify: `src/lib/seo.ts`: `pageMeta` titles: category → `{name} | {store}`; search with q → `نتايج البحث عن «q» | {store}` / `Search results for “q” | {store}`; search without q → `كل المنتجات | {store}` / `All products | {store}`. Add `catalogRobots(render, query): { noindex: boolean; canonical: string | null }`.
- Modify: `src/themes/naseem/ui/product-card.tsx` (sold-out badge «نفدت الكمية» / "Sold out", image dimmed)
- Modify: `src/themes/naseem/sections/header.v2.tsx` (a search icon link to `/search`, phones only, 44px, `aria-label`)
- Test: `src/lib/seo.test.ts`, `src/themes/naseem/ui/product-card.test.tsx` (create if missing), header test

**Interfaces:**
- Consumes: Task 1 `CatalogQuery`, `parseCatalogQuery`, `isFiltered`; Task 2 `loadListing`, `CatalogListing`.
- [ ] **Step 1: Write the failing tests:** seo titles (category, search with and without q, en and ar); `catalogRobots`: clean category → index + canonical self, filtered → noindex + canonical clean, search → noindex; product card shows «نفدت الكمية» when `in_stock` false; header has a link to `/search` named «بحث».
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement. Existing templates ignore the new props.
- [ ] **Step 4:** `pnpm check` → PASS.
- [ ] **Step 5:** Commit `feat(catalog): template props, page wiring, SEO, sold-out card, phone search link`.

### Task 4: Naseem category and search templates (server)

**Files:**
- Create: `src/themes/naseem/templates/category.tsx`, `search.tsx`
- Create: `src/themes/naseem/catalog/` — `listing.tsx` (layout of the listing), `crumbs.tsx`, `sub-categories.tsx`, `filter-form.tsx`, `sort-form.tsx`, `active-filters.tsx`, `pager.tsx`, `empty.tsx`, `copy.ts`
- Modify: `src/themes/naseem/index.ts` (register `category`, `search`)
- Test: `src/themes/naseem/templates/category.test.tsx`, `search.test.tsx`

**Interfaces:**
- Consumes: Task 3 `TemplateProps` (`render`, `store`, `locale`, `categories`, `listing`, `browser`), Task 1 `catalogHref`.
- Behaviour (spec §8): category = crumbs (ancestors from `parent_id`), `<h1>` name, «{total} منتج», chips for direct children («الكل» + each, count only when `products_count` is a number, current marked `aria-current`), merchant sections via `resolveSections`, then the listing. Search = `<h1>` (q or «كل المنتجات»), a `role=search` form with `q`, the listing (no counts beside options when `q` is set). Listing: filter `<form method="get">` with a `fieldset` per filter (checkbox per option, boolean as one checkbox «نعم»), the rating radios when reviews are on, hidden `q`/`sort`, «تطبيق»; sort `<form method="get">` with a `select` and «رتّب» inside `<noscript>`-equivalent (the button hidden once the island mounts); active chips as links from `catalogHref` minus that value, «مسح الكل»; «عرض {n} من {total}»; grid 2 cols / 3 cols ≥ 52rem with `ProductCard` (first 4 `priority`); pager: «شاهدت {n} من {total}» and «عرض المزيد» `<a href>` to page+1 when `page < last_page`; when `page > 1`, «عرض المنتجات اللي قبل كده» to page 1. States: empty category, no results (q/filters) with «مسح الفلاتر» and top-level category links, page beyond last, `listing.failed` («ما قدرناش نحمّل المنتجات» + «جرّب تاني» to the same URL), `dropped` non-empty («بعض الفلاتر مش متاحة دلوقتي»).
- [ ] **Step 1: Write the failing tests:** `draws crumbs, title, total and sub-category chips`; `filter form holds one checkbox per option and the current choices checked`; `hides rating controls when reviews are off`; `active chip removes only its value`; `show more links to the next page with the same filters`; `no results offers clear filters and categories`; `page beyond the last links to page 1`; `failed products show retry`; `search page shows q in the title and the search box`; `search hides option counts when q is set`; `merchant hero drawn above the listing`.
- [ ] **Step 2:** `pnpm vitest run src/themes/naseem` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Same → PASS; `pnpm check` green.
- [ ] **Step 5:** Commit `feat(naseem): category and search templates`.

### Task 5: Client islands

**Files:**
- Create: `src/themes/naseem/catalog/auto-submit.tsx` (client: submits its parent form on `change` at ≥ 52rem, hides the form's submit button once mounted)
- Create: `src/themes/naseem/catalog/filter-panel.tsx` (client: on phones the filter form sits in a `<dialog>`; «فلترة · n» opens `showModal()`, × and Esc close, focus returns to the button; without JS the form is shown inline)
- Create: `src/themes/naseem/catalog/show-more.tsx` (client: props `browser`, `apiParams: [string,string][]` for the next page, `page`, `lastPage`, `seen`, `total`, `knownIds: string[]`, labels; fetches `GET {apiUrl}/storefront/products` with `X-Store`, `Accept-Language`, `X-Device-Id`; appends server-identical cards (a client `ProductCard` twin is NOT allowed — render cards through a shared presentational `product-card.tsx` that has no server-only imports); skips known ids; `history.replaceState` with the new `page`; one request at a time; failure → «ما قدرناش نجيب منتجات أكتر» + «جرّب تاني»)
- Test: `src/themes/naseem/catalog/show-more.test.tsx`, `filter-panel.test.tsx`, `auto-submit.test.tsx`

**Interfaces:**
- Consumes: Task 4 markup; Task 1 `toProductsParams` (server computes `apiParams` for page+1).
- [ ] **Step 1: Write the failing tests:** `appends the next page and updates seen and the URL`; `never adds a product twice` (two clicks in a row → one request; a repeated id skipped); `shows retry on failure and retries`; `hides itself after the last page`; panel opens, closes on Escape, focus back on the button; auto-submit submits on change.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement. `product-card.tsx` must stay importable from a client component (only `@/core/shared/*` and `@/core/modules/catalog/catalog.rules` imports).
- [ ] **Step 4:** Run → PASS; `pnpm check` green (client-imports guard included).
- [ ] **Step 5:** Commit `feat(naseem): filter panel, auto-submit and show more`.

### Task 6: End-to-end, budgets and a look

**Files:**
- Create: `e2e/catalog.spec.ts`
- Modify: `tooling/check-budgets.mjs` (add `/categories/men`, `/search?q=shirt`)

- [ ] **Step 1: Write the e2e tests (spec §10):** header «رجالي» → category; tick two filters → URL holds both → open that URL in a new page → same product names; sort price low→high orders prices; «عرض المزيد» adds cards and «شاهدت» grows, URL has `page=2`; `/search?q=zzz` → no results with «مسح الفلاتر»; phone 390×844: panel opens and closes, no horizontal scroll; `/en/categories/men` in English; `/categories/men?page=abc&sort=x&f.nope=1&rating=2` loads products; with `javaScriptEnabled: false` ticking a filter + «تطبيق» filters; `/categories/nope` → 404 page; the mobile header search icon opens `/search`.
- [ ] **Step 2:** `API_MOCKING=true DEV_STORE=demo NEXT_PUBLIC_API_URL=https://mock.invalid/api/v1 STOREFRONT_REVALIDATE_SECRET=e2e-secret-e2e-secret-e2e-secret-0001 pnpm build && npx playwright test` → all pass (existing included).
- [ ] **Step 3:** `next start -p 3123` with the same env, `node tooling/check-budgets.mjs` → within budgets.
- [ ] **Step 4:** Screenshots of category and search on desktop and phone, checked by eye; fix what is off.
- [ ] **Step 5:** Commit `test(e2e): catalogue and search; budgets on both`.
