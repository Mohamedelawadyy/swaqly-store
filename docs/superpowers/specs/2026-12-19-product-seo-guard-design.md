# A product without SEO text, and JSON-LD that matches what can be bought — short design

**Approved:** 19 Dec 2026.

## Intent

Two leftovers from the product page review (13 Dec):
1. `pageMeta` reads `entity.seo.title[locale]` for a product. `seo` is not in the documented contract; a product sent
   without it (or without a language) throws, and the whole page is a 500.
2. `productJsonLd` says `InStock` from `in_stock` alone, so a product the store will not sell (`purchasable: false`, or a
   `purchase_block`) is advertised to search engines as buyable.

## What gets built

- `StorefrontProductLive.seo` becomes optional and nullable in `src/core/contract/live-extensions.ts`; `pageMeta` reads
  `entity.seo?.title?.[locale]` and `entity.seo?.description?.[locale]`: the title falls back to the product's name, the
  description to none. Free pages are untouched (their `seo` is documented).
- `productJsonLd`: `availability` is `InStock` only when `in_stock && purchasable && purchase_block === 'none'`, else
  `OutOfStock`.
- A product with `input_fields` keeps its stock-based availability (decided 19 Dec): the merchant sells it; only the
  storefront cannot carry the answers until the backend replies (`docs/backend-requests.md` 1.1).

## Approaches

- **Chosen: guard the read, tie availability to purchasability.**
- `input_fields` as `OutOfStock` too: matches the disabled button, but hides a product the merchant sells because of a
  temporary storefront gap.

## Tests (`src/lib/seo.test.ts`)

- A product without `seo`, and one whose `seo` lacks this language: `pageMeta` gives `{name} | {store}`, no description.
- `purchasable: false` → `OutOfStock`; `purchase_block: 'paused'` → `OutOfStock`; non-empty `input_fields` and in stock
  → `InStock`.
