# Preview mode on the storefront — design

**Approved:** 19 Dec 2026.

## Intent

A merchant presses «معاينة» in the dashboard and a new tab opens `{storefront}/?preview_token={token}`. They see their
unpublished work on their real store, with their own products: either a library theme's drafts or a catalogue version
they have not added yet. Nobody else sees it, and nothing of it is cached or indexed. Today the storefront ignores the
token, so a merchant cannot check a change before publishing it.

Source of truth: the frontend guide, sections 20.15 (preview links) and 20.24 (preview before adding).

## Goals

- `?preview_token=` on any storefront address starts a preview, kept in a cookie, and the address is cleaned.
- While the cookie is there, `/storefront/theme` and `/storefront/render` are asked with `X-Preview-Token`, never from or
  into any cache, and the pages are drawn from those answers: shell (header, footer, colours, fonts) and page.
- A bar at the top says what is previewed, with a «اخرج من المعاينة» button that works without JavaScript.
- A bad or expired token: the published store is shown with a notice, and the cookie goes.
- Preview responses are `noindex` and `no-store`.

## Non-goals

- Talking to the theme editor (`postMessage`): later, once the editor exists.
- Showing a template alternate by name (`render(path, template)`): nothing in the storefront asks for one yet.
- An «Add to library» button on the catalogue bar: the storefront does not know the dashboard's address.

## Anti-goals

- A shopper ever seeing a draft, or a draft answer ending up in a shared cache.
- Pages without a preview cookie becoming slower or changing in any way.

## Approaches

1. **Cookie read in the proxy, uncached loaders when it is there (picked).** The proxy turns the query into a cookie
   and hands the token to the page as an internal request header; the layout and the catch-all page switch to
   uncached loaders only when that header is present.
2. A separate route tree for previews (`/__preview/...`). Rejected: every page would be written twice.
3. Keep the token in the address and carry it on every link. Rejected: the guide asks for a cookie, links in theme
   sections would all need rewriting, and the token would leak into shared screenshots and history.

## What gets built

### The proxy (`proxy.ts`, `src/lib/request.ts`)

- **Starting:** a request whose query has `preview_token` gets a `303` to the same address without that parameter
  (other parameters kept). If the token looks like a token (`pv1.` then letters, digits, `.`, `_`, `-`, at most 1024
  characters) the redirect sets the cookie `sq_preview` (HttpOnly, SameSite=Lax, Secure, path `/`, max age 24 hours —
  my call: the storefront does not know `expires_at`; the backend decides when the token is dead). A token that does
  not look like one is dropped and no cookie is set.
- **During:** with the cookie, the rewritten request carries the internal header `x-souqly-preview: {token}`, and
  the response gets `Cache-Control: private, no-store` and `X-Robots-Tag: noindex, nofollow`. Any
  `x-souqly-preview` header the browser sent itself is removed first.

### Leaving (`app/api/preview/route.ts`)

- `POST /api/preview` deletes the cookie and answers `303` back to the page it came from: the path and query of the
  `Referer` when that is the same host, else `/`. (The layout that draws the bar does not know the page's path, and a
  browser posting a form sends its address as the referrer.) `POST /api/preview?quiet=1` answers `204` instead, for the
  island. The bar's button is a plain form posting here.

### Loading (`src/lib/data.ts`, `src/lib/preview.ts`)

- `previewToken()` reads `x-souqly-preview` from the request headers (null without).
- `loadPreviewTheme(store, locale, token)` and `loadPreviewRender(store, locale, path, token)`: no `'use cache'`,
  deduplicated per request with React's `cache`, the token passed in the request context.
  Each answers `{ kind: 'ok', value }`, `{ kind: 'invalid' }` (401 `preview_token_invalid`), or `{ kind: 'failed' }`
  (anything else).
- The HTTP client sends the token as the `X-Preview-Token` header (today it is a query parameter) and still uses
  `cache: 'no-store'`.
- The store layout: with a token, the published bundle is loaded as today (store and categories do not change in a
  preview), and its theme is replaced by the preview theme when that is `ok`. The catch-all page does the same for the
  theme and uses the preview render when `ok`. On `invalid` or `failed`, both fall back to the published answers.
  Cart, checkout, account, order and unsubscribe pages need only the store, so they do not change; they get the
  preview shell through the layout.

### The bar (`src/platform-ui/preview/`)

- Drawn by the store layout above the theme's shell, only with a token. Platform look (`plt-preview`), both
  languages, `dir` from the language.
- `store_theme`: «معاينة: مش منشور» / "Preview: not published".
- `catalog_version`: «بتعاين قالب {name} {version}: لسه ماتضافش» / "Previewing the template {name} {version}: not added
  yet" (`theme.name` in the page's language, `version.version`).
- `invalid`: «رابط المعاينة خلص: افتحه تاني من لوحة التحكم» / "The preview link has expired: open it again from the
  dashboard". A small island posts to `/api/preview` once on load to drop the cookie; without JavaScript, the bar's
  button does it.
- `failed`: «مقدرناش نحمّل المعاينة، جرّب تاني» / "Couldn't load the preview, try again". The cookie stays.
- Every state has the «اخرج من المعاينة» / "Leave preview" button.

### Mocks

- `/theme` and `/render` read `X-Preview-Token`:
  - `pv1.demo.theme.sig`: the demo theme as a library draft (`preview: true`, `preview_kind: 'store_theme'`, primary
    colour `#7C3AED`), and render answers with `preview: true`.
  - `pv1.demo.catalog.sig`: a catalogue version (`store_theme_id: null`, `preview_kind: 'catalog_version'`, version
    `2.0.0`).
  - `pv1.demo.expired.sig`: 401 `preview_token_invalid`, reason `expired`.
  - Any other `pv1.` token: 401, reason `unknown`.

## Constraints

- Next.js 16 with `cacheComponents`: the preview loaders must not run inside `'use cache'`, and nothing cached may take
  the token as an argument.
- Pages without the cookie render exactly as today; theme page JavaScript budgets stay within +1 KB (the island loads
  only in the `invalid` state).
- Copy in Egyptian Arabic and English, in the platform copy pattern.

## Left to the builder

- The bar's exact spacing and colours, within the platform look.
- File names inside `src/platform-ui/preview/`.
