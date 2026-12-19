# Vercel's own addresses stay out of search engines — short design

**Approved:** 19 Dec 2026.

## Intent

Every `*.vercel.app` address (production and each preview deployment) shows the `DEV_STORE` store: the same content as
the store's own domain. Nothing tells search engines to leave them out, and `robots.txt` even names their sitemap, so a
duplicate copy can be indexed and outrank the real domain.

## What gets built

- `indexableHost(host: string): boolean` in `src/lib/request.ts`: false for `*.vercel.app` (port and case ignored),
  true for any other host. Local hosts stay indexable: nothing crawls them, and the e2e tests read their sitemap.
  `Resolved` gains `indexable` from it.
- The proxy: when the host is not indexable, every answer it gives (the rewrite and the preview 303) carries
  `X-Robots-Tag: noindex, nofollow`.
- `robots.txt` on such a host: the same rules, without the `Sitemap:` line. Crawling stays allowed on purpose: a crawler
  must fetch a page to see its `noindex`.
- `sitemap.xml` on such a host: `404`.

## Approaches

- **Chosen: `X-Robots-Tag` on every answer, no sitemap.** Removes copies already indexed and keeps new ones out.
- `Disallow: /` in robots.txt alone: blocks crawling, so the `noindex` is never seen and known pages stay indexed.
- A canonical link to the real domain: a `vercel.app` address does not know the store's domain.

## Tests

- `request.test.ts`: `indexableHost` false for `x.vercel.app` and `X.Vercel.App:443`; true for `shop.example.com`,
  `localhost:3210` and `vercel.app.example.com`; `Resolved.indexable` follows it.
- `proxy.test.ts`: the header on a `vercel.app` rewrite and 303; absent on `shop.example.com`.
- `app/robots.txt/route.test.ts`: no `Sitemap:` line on `x.vercel.app`, still there on `shop.example.com`.
- `app/sitemap.xml/route.test.ts`: `404` on `x.vercel.app`.
