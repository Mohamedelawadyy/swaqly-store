# sitemap.xml, robots.txt and Open Graph — short design

**Approved:** 19 Dec 2026.

## Intent

Search engines find every public page of a store in both languages and leave its private pages alone. A shared link
(WhatsApp, Facebook, X) shows the product's name, picture and description instead of a bare address.

## What gets built

- **`/robots.txt`** (per store, from the request's host): allow everything, except `/cart`, `/checkout`, `/account`,
  `/orders`, `/track`, `/unsubscribe`, `/search` and their `/en/...` forms, plus `/api/`. Last line:
  `Sitemap: {origin}/sitemap.xml`.
- **`/sitemap.xml`** (per store):
  - The home page, every active category (`/categories/{slug}`), every product (`/products/{slug}`, all pages of
    `GET /storefront/products` at `per_page=60`), and the free pages the published theme links to (`theme.data.pages`
    with `status: 'published'`).
  - Each address once per language (Arabic without prefix, English under `/en`), each with
    `<xhtml:link rel="alternate" hreflang>` for `ar`, `en` and `x-default` (Arabic), as the pages' own links do.
  - Absolute addresses on the request's origin (`x-forwarded-host`/`host`, as the pages do now).
  - Cached for hours under `site:{store}`, the theme's `cache_tags` (`store:{id}`), `grid:store` and `categories:top`,
    so the backend's notifications for products and categories clear it.
  - The backend unreachable or the store not shown: `503` with `Retry-After: 3600`, never an empty sitemap (an empty
    one would tell search engines the pages are gone). An unknown store: `404`.
- **Open Graph and X cards** on the storefront's catch-all page (home, products, categories, free pages, 404):
  `og:title` and `og:description` (the page's title and description as today), `og:type` (`product` on a product page,
  else `website`), `og:url` (the page's own address), `og:site_name` (the store), `og:locale` (`ar_{country}` /
  `en_{country}` from the store's country), and `og:image`: the product's first image, else the logo the theme shows
  (`theme.brand.logo.url`), else the store's `branding.logo_url`, else none. `twitter:card` is `summary_large_image`
  with an image, else `summary`. Cart, checkout, account and the other private pages get none (they are `noindex`).

## Approaches

1. **Route handlers on the store's host (picked).** `app/robots.txt/route.ts` and `app/sitemap.xml/route.ts` resolve
   the store from the host as the proxy does (`resolveIncoming`), since the proxy skips these two paths.
2. Next's metadata files (`app/robots.ts`, `app/sitemap.ts`). Rejected: they are built per app, not per host, and give no
   control over the 503 answer.
3. Let the proxy rewrite them into the `[locale]/[store]` tree. Rejected: the page tree is HTML with a layout; these
   are plain files.

## Calls made (correct me if wrong)

- Free pages: only those the theme links to, because the API has no list of pages. Question for the backend partner:
  "Can `/storefront/pages` list the published pages (slug, title, updated_at) so the sitemap can include all of them?"
- No `<lastmod>`: the product list gives no dependable date for every entry.
- A catalogue larger than 50,000 addresses (25,000 products in two languages) is cut at 50,000; a sitemap index is
  left for when a store gets near it.

## Constraints

- Theme page budgets unchanged (meta tags only, server-rendered).
- No undocumented store fields (`canonical_base_url`, `site_verification`) are used.
