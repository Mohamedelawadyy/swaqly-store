# Store pages that show without JavaScript — short design

**Approved:** 19 Dec 2026.

## Intent

Every store page sent its whole content inside `<div hidden id="S:…">` blocks that an inline script reveals, because
the store layout and each page wrapped their work in `<Suspense fallback={null}>` and there is no useful static shell
before them. A visitor with JavaScript off saw a blank page, and crawlers that do not run scripts found the text hidden.
(Social previews were fine: Next renders blocking metadata for WhatsApp, Facebook, X and Bing.)

## What gets built

- `export const instant = false` on `app/[locale]/[store]/layout.tsx` and on every page under it (catch-all,
  account, cart, checkout, orders, orders/track/[token], track/[token], unsubscribe/[token]): Next's documented choice
  for a route whose layout decides by tenant and has no static shell worth showing first.
- Their outer `<Suspense fallback={null}>` goes; the layout and pages render their content directly.
- Comments that say the shell "streams in behind Suspense" are corrected.
- A new e2e with JavaScript off: home, a product, a category and a free page show their `h1` and footer; the cart page
  shows its no-JS note.

## Measured in a spike (mock backend, production build)

- Hidden blocks: 1–2 per page → 0 on every page; `h1` and footer in the HTML.
- Whole page, warm cache: about +10–15 ms (e.g. product 35 → 51 ms); first byte still 5–11 ms.
- Full e2e passed (two resource-starved failures passed on rerun).

## Approaches

1. **Blocking store routes (picked).** Content in the HTML; cost: on a cold cache the first byte waits for the backend.
2. A `<noscript>` style that unhides the blocks. Rejected: the page's content lands after the footer, and it leans on
   React internals.
3. Leave it. Rejected by the user.

## Constraints

- JS budgets unchanged; no other behaviour change.
- Not in scope: a real 404 status for missing pages (now possible; a separate change).
