# Naseem Product Page + Add to Cart Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `/products/{slug}` renders Naseem's product page from `GET /storefront/render`. "Add to cart" saves the line to `localStorage`, and the header cart icon shows the count.

**Architecture:**
- The page is a server component: the `productMain@1` section plus the existing `productGrid@1`.
- Sizes are native radios inside a `<form>`, so selecting works before any JS.
- Five tiny client islands (add-to-cart, quantity, variant price, share, cart count) read that form by id.
- Cart storage is platform code in `src/core/modules/cart`, with no React. HTML descriptions are sanitized on the server.

**Tech Stack:**
- Next.js 16.5 (cacheComponents), React 19, TypeScript 6, Tailwind v4 with prefix `nsm`.
- Vitest 5 (`node` + `themes`/jsdom projects), MSW 3, Playwright.
- New dependency: `sanitize-html` (server only).

**Spec:** `docs/superpowers/specs/2026-12-12-naseem-product-page-design.md`. The base spec, `docs/superpowers/specs/2026-12-12-storefront-architecture-design.md`, still governs.

## Global Constraints

- **Lint boundaries:**
  - A theme imports only `@/core`, never `@/lib`, `app` or `@/env`, and never another theme.
  - `src/core` imports no `react` or `next` (type imports are allowed), no app code and no `@/themes`.
  - Modules don't reach into each other's files; `shared` doesn't import `modules`.
- Theme classes carry the `nsm:` prefix. Theme copy lives in `src/themes/naseem/copy.ts`, in both `ar` and `en`.
- Money is in minor units and is shown with `formatMoney(amountMinor, currency, locale)`.
- The cart line shape is fixed by the backend: `{ product_id: string; variant_id?: string | null; quantity: number }` (`CartLine` in the contract).
- **Budgets:** JS ≤ 170 KB gzip and CSS ≤ 25 KB gzip. The product page adds ≤ 4 KB gzip JS over the home page.
- No CLS from the cart badge. Option selection must work before hydration.
- `dangerouslySetInnerHTML` is used in exactly one file: `src/themes/naseem/ui/rich-text.tsx`.
- Out of scope:
  - The reviews list, offers, `linked_products` (frequently bought together) and `input_fields` entry.
  - The cart page, quote and checkout.
- `pnpm check` (contract → build:themes → lint → typecheck → vitest) stays green after every task.

## Review Focus

1. **A variant whose option keys differ from the radios shown** (e.g. a variant missing `color`). Add-to-cart must not pick a wrong variant: no match means "اختار المقاس", never the first variant. *Tested in Task 7.*
2. **Two tabs open.** Adding in one updates the badge in the other through the `storage` event. *Tested in Task 3 (store) and Task 7 (badge).*
3. **`localStorage` is full or blocked** (Safari private mode throws on `setItem`). The button shows the "can't save" message instead of a false "✓". *Tested in Task 3 and Task 7.*
4. **Merchant HTML with `<a href="javascript:…">` or `<img onerror>`.** It must render as plain safe text and links. *Tested in Task 4.*
5. **A product name holding `</script>`.** The JSON-LD must not close the script tag. *Tested in Task 5.*

---

### Task 1: Paths the backend refuses are a 404

The backend answers `GET /storefront/render?path=` with **422 `validation_failed`** when `path` is longer than **500** characters (checked live on 12 Dec). `loadRender` only allows a 404, so today that page renders blank.

**Files:**
- Modify: `src/lib/request.ts`, which is `resolveIncoming`. It already throws on a malformed escape, and the proxy turns a throw into a 404.
- Test: `src/lib/request.test.ts`, `e2e/home.spec.ts`

**Interfaces:**
- Produces: `MAX_PATH = 500`. `resolveIncoming` throws when the **decoded** storefront path (`decodeURI` of the path after the locale prefix) is longer than `MAX_PATH`.

- [ ] **Step 1: Failing test** in `request.test.ts`:
```ts
it('a path longer than the backend accepts (500) is refused', () => {
  expect(() => resolveIncoming(incoming('shop.test', '/' + 'a'.repeat(500)), env)).toThrow()
  expect(resolveIncoming(incoming('shop.test', '/' + 'a'.repeat(499)), env).path).toHaveLength(500)
  // counted decoded: 200 Arabic letters are 1200 characters encoded, 201 decoded with the slash
  expect(resolveIncoming(incoming('shop.test', '/' + '%D8%AA'.repeat(200)), env).locale).toBe('ar')
})
```
- [ ] **Step 2:** Run `pnpm vitest run src/lib/request.test.ts`. Expected: FAIL, "expected [Function] to throw".
- [ ] **Step 3:** Implement the check in `resolveIncoming`, after the malformed-escape check.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Add an e2e test in `stores, errors and search engines`: `request.get('/' + 'a'.repeat(600))` returns status **404**.
- [ ] **Step 6:** Commit with the message `fix: a path over the backend's 500 characters is a 404, not a blank page`.

### Task 2: Contract, fixture and mocks for the product page

`docs/frontend/types.ts` (and `D:\Platform\contracts\types.ts`, and the OpenAPI) predate the product fields the live backend sends. `curated.ts` is generated, so it is never edited by hand.

**Files:**
- Create: `src/core/contract/live-extensions.ts`, exported from `src/core/contract/index.ts`.
- Create: `src/core/test/fixtures/render-product.demo.json`. This is the `data` of the live answer to `GET /storefront/render?path=/products/white-cotton-shirt` (store `demo`, `ar`), saved at `C:\Users\YAHYA-STORE\AppData\Local\Temp\claude\s\580154063558\scratchpad\live_render_path__products_white-cotton-shirt.json`. If that file is gone, fetch it again with `curl -H "X-Store: demo" -H "Accept-Language: ar" "$NEXT_PUBLIC_API_URL/storefront/render?path=/products/white-cotton-shirt"`.
- Modify:
  - `src/core/modules/pages/pages.mocks.ts`
  - `src/core/theme-contract/module.ts` (`SectionProps`)
  - `src/core/test/contract.test.ts`
  - `e2e/home.spec.ts`: the test "a page this theme has no template for yet" now uses `/categories/men`.

**Interfaces:**
- Produces, in `live-extensions.ts`:
```ts
/** Sent by the live backend (12 Dec 2026) but not yet in docs/frontend/types.ts: ask the backend to document them. */
export type PurchaseBlock = 'none' | (string & {})
export interface StorefrontProductLive extends StorefrontProduct {
  brand: string | null
  description_format: 'text' | 'html'
  description_text: string | null
  purchasable: boolean
  purchase_block: PurchaseBlock
  /** Shape undocumented: only "is it empty" is used. */
  input_fields: unknown[]
  seo: { title: Bilingual; description: Bilingual }
}
export type ProductEntity = { type: 'product' } & StorefrontProductLive
export function isProductEntity(entity: StorefrontRender['entity']): entity is ProductEntity
```
- `isProductEntity` returns true only when `type === 'product'` and `purchasable` is a boolean. A backend without the new fields then falls back to `not_found` instead of crashing.
- `SectionProps` gains `entity?: StorefrontRender['entity']`.
- **Mocks** for `/render`:

  | Path | Answer |
  |---|---|
  | `/products/white-cotton-shirt` | The fixture |
  | `/products/basic-t-shirt` | The fixture with the entity replaced by `data.products` `basic-t-shirt`, with no variants (add `type: 'product'`, `purchasable: true`, `purchase_block: 'none'`, `input_fields: []`, `description_format: 'text'`, `description_text`, `seo` and `brand: null` when that product lacks them) |
  | `/products/sold-out` | `white-cotton-shirt` with `in_stock: false` and every variant `in_stock: false` |
  | `/categories/*` | type `category`, 200 (the "no template" path) |
  | Other `/products/*` | The 404 answer |

- [ ] **Step 1: Failing test** in `contract.test.ts`, `the live product fixture is a product entity`: `isProductEntity(fixture.entity)` is true, and `fixture.document.sections.map(s => \`${s.type}@${s.version}\`)` equals `['productMain@1','productGrid@1']`. Also: `isProductEntity({ ...fixture.entity, purchasable: undefined })` is false.
- [ ] **Step 2:** Run `pnpm vitest run src/core/test/contract.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3:** Add the fixture, `live-extensions.ts`, the `SectionProps.entity` field and the mocks. Update `pages.mocks.ts`'s doc comment.
- [ ] **Step 4:** Run `pnpm check`. Expected: PASS. `check:contract` is unaffected, because `live-extensions.ts` is not generated.
- [ ] **Step 5:** Commit with the message `feat(core): live product fields, product fixture and mocks`.

### Task 3: Cart storage in core

**Files:**
- Create: `src/core/modules/cart/{cart.store.ts,cart.store.test.ts,index.ts}`, and export `./modules/cart` from `src/core/index.ts`.

**Interfaces:**
- Produces:
```ts
export const CART_EVENT = 'souqly:cart'
export const MAX_LINE_QUANTITY = 99
export function cartKey(host: string): string            // `souqly:cart:${host}`
export function readCart(storage: Storage, host: string): CartLine[]   // [] on missing / bad JSON / bad shape; drops bad lines
export function addToCart(storage: Storage, host: string, line: CartLine): { ok: true; lines: CartLine[] } | { ok: false }
export function cartCount(lines: CartLine[]): number
export function subscribeCart(target: Window, host: string, onChange: (lines: CartLine[]) => void): () => void
```
- `addToCart` merges lines with the same `product_id` and the same `variant_id`, treating null and undefined as equal. It caps the line at 99 and clamps the quantity to 1–99. It writes, then dispatches `new CustomEvent(CART_EVENT)` on `globalThis`. It returns `{ ok: false }` when `setItem` throws.
- `subscribeCart` listens to `CART_EVENT`, and to `storage` events whose `key === cartKey(host)`. It returns the unsubscribe function.
- `storage` and `host` are passed in, because core never touches `window` on its own.

- [ ] **Step 1: Failing tests** (node project, with an in-memory `Storage` fake in the test file):
  - `adds a line`
  - `same product and variant add up`: 2 + 3 gives one line of 5.
  - `null and missing variant_id are the same line`
  - `caps a line at 99`: 98 + 5 gives 99.
  - `bad JSON reads as an empty cart`
  - `lines of the wrong shape are dropped`: `[{product_id:1},{product_id:'a',quantity:2}]` keeps 1 line.
  - `each store has its own key`
  - `a storage that throws on setItem is ok:false and the event is not sent`
  - `subscribeCart hears the event and other tabs' storage events, and stops after unsubscribe`: use an `EventTarget` as the window.
  - `cartCount sums quantities`
- [ ] **Step 2:** Run `pnpm vitest run src/core/modules/cart`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the same command. Expected: PASS. Then run `pnpm lint`. Expected: no boundary errors.
- [ ] **Step 5:** Commit with the message `feat(core): cart stored in the browser`.

### Task 4: Server-side rich text sanitizer

**Files:**
- Create: `src/core/shared/rich-text/{rich-text.ts,rich-text.test.ts,index.ts}`, exported from `src/core/index.ts`.
- Modify: `package.json`. Run `pnpm add sanitize-html` and `pnpm add -D @types/sanitize-html`.

**Interfaces:**
- Produces: `sanitizeRichText(html: string, locale: Locale): string`.
- Allowed tags: `p br strong b em i u ul ol li h2 h3 h4 blockquote a`.
- Allowed attributes: `a[href]` only.
- Hrefs pass through `linkHref({ type: 'url', url }, emptyData, locale)`. If that returns null, the `<a>` is unwrapped and its text is kept.
- Absolute links get `rel="nofollow noopener" target="_blank"`.
- Disallowed tags are dropped and their text kept (`disallowedTagsMode: 'discard'`, with `script` and `style` content removed).

- [ ] **Step 1: Failing tests:**
  - `keeps the allowlist`: `<p><strong>x</strong></p>` comes out unchanged.
  - `removes scripts with their content`: `<p>a</p><script>alert(1)</script>` gives `<p>a</p>`.
  - `drops event handlers and styles`: `<p onclick="x" style="color:red">a</p>` gives `<p>a</p>`.
  - `img, svg and iframe are removed`: `<img src=x onerror=alert(1)>`, `<svg onload=alert(1)>` and `<iframe src=//e>` all give `''`.
  - `javascript: and /\ links lose their link but keep the text`: `<a href="javascript:alert(1)">x</a>` and `<a href="/\\evil.test">x</a>` both give `x`.
  - `internal links are localized`: `<a href="/pages/about">x</a>` with `en` gives `href="/en/pages/about"`.
  - `external links get rel and target`
  - `an unknown tag keeps its text`: `<marquee>hi</marquee>` gives `hi`.
- [ ] **Step 2:** Run `pnpm vitest run src/core/shared/rich-text`. Expected: FAIL.
- [ ] **Step 3:** Implement with `sanitize-html` and the `transformTags.a` hook.
- [ ] **Step 4:** Run the same command. Expected: PASS. Then run `pnpm lint`. Expected: green.
- [ ] **Step 5:** Commit with the message `feat(core): sanitize merchant rich text on the server`.

### Task 5: Product SEO in the page

**Files:**
- Create: `src/lib/seo.ts`, `src/lib/seo.test.ts`
- Modify: `app/[locale]/[store]/[[...path]]/page.tsx`

**Interfaces:**
- Consumes: `isProductEntity` and `ProductEntity` (Task 2).
- Produces:
```ts
export function productJsonLd(product: ProductEntity, url: string): string   // a JSON string safe inside <script>
export function pageMeta(render: StorefrontRender, storeName: string, locale: Locale): { title: string; description: string | null }
```
- **`productJsonLd`** builds schema.org `Product`:
  - Fields: `name`, `image` (an array, omitted when empty), `description` (`description_text`), `sku` (omitted), and `brand` (`{ '@type': 'Brand', name }` when set).
  - `offers`: an `Offer`, or an `AggregateOffer` with `lowPrice`/`highPrice` when the variant prices differ. It holds `priceCurrency`, the `price` in major units as a string with 2 decimals (`(45000/100).toFixed(2)` gives `"450.00"`), `availability` (`https://schema.org/InStock` or `OutOfStock`) and `url`.
  - `aggregateRating`, only when `rating_status === 'enabled' && rating.count > 0`.
  - Escape every `<` as `\u003c`.
- **`pageMeta`:**
  - For a product: title `seo.title[locale] || name` + ` | ` + storeName, and description `seo.description[locale] || null`.
  - Otherwise: title storeName and description null.
- **`page.tsx`** uses `pageMeta` for `<title>` and `<meta name="description">`. When `isProductEntity(render.entity)`, it adds `<script type="application/ld+json" dangerouslySetInnerHTML={{ __html: productJsonLd(...) }} />`. That is the JSON-LD exception to the one-file rule, and it lives in `app/`, not the theme. Put the exception in a code comment.

- [ ] **Step 1: Failing tests** with the Task 2 fixture:
  - `price in pounds`: `offers.price === '450.00'`, `priceCurrency 'EGP'`.
  - `in stock`
  - `sold out is OutOfStock`
  - `no aggregateRating when count is 0`
  - `aggregateRating when count > 0`: average 4.5, count 2.
  - `different variant prices make an AggregateOffer`
  - `a name with </script> cannot close the tag`: the output contains no `</script>`, and `JSON.parse` of the output gives back the name.
  - `pageMeta uses seo.title then name`
  - `pageMeta for a non-product is the store name`
- [ ] **Step 2:** Run `pnpm vitest run src/lib/seo.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement `seo.ts` and wire it into `page.tsx`.
- [ ] **Step 4:** Run `pnpm vitest run src/lib/seo.test.ts && pnpm typecheck`. Expected: PASS.
- [ ] **Step 5:** Commit with the message `feat: product title, description and JSON-LD`.

### Task 6: Naseem product template and the server-drawn productMain

**Files:**
- Modify:
  - `src/themes/naseem/manifest.json`: add `{ "type": "productMain", "version": 1, "templates": ["product"] }`, and add `"product"` to `productGrid`'s templates.
  - `src/themes/naseem/sections/index.ts`: register `'productMain@1'`.
  - `src/themes/naseem/index.ts`: `templates.product`.
  - `src/themes/naseem/copy.ts`
- Create:
  - `src/themes/naseem/templates/product.tsx`
  - `src/themes/naseem/sections/product-main.v1.tsx`
  - `src/themes/naseem/ui/gallery.tsx`
  - `src/themes/naseem/ui/rating.tsx`
  - `src/themes/naseem/ui/rich-text.tsx`
  - `src/themes/naseem/ui/product-specs.tsx`
  - `src/themes/naseem/ui/option-picker.tsx` (server: the radios)
  - `src/themes/naseem/rules/purchase.ts` + test
  - `src/themes/naseem/sections/product-main.test.tsx`
  - `src/themes/naseem/templates/product.test.tsx`

**Interfaces:**
- Consumes:
  - `isProductEntity` and `ProductEntity` (Task 2), `sanitizeRichText` (Task 4).
  - `discountPercent(amount, compareAt): number | null`, `formatMoney`.
  - `Price` and `Media` from `ui/`.
- Produces:
  - `ProductTemplate(props: TemplateProps)`: like `IndexTemplate`, but it passes `entity={render.entity}` to every section. It renders `NotFoundTemplate` when `!isProductEntity(render.entity)`.
  - `ProductMainV1(props: SectionProps<{ show_share?: boolean; show_quantity?: boolean }>)`: returns null when `!isProductEntity(entity)`.
  - `PRODUCT_FORM_ID = 'nsm-product-form'`
  - `purchaseState(p: ProductEntity): 'available' | 'sold_out' | 'blocked' | 'needs_input'`, checked in this order:

    | Condition | State |
    |---|---|
    | `input_fields.length > 0` | `needs_input` |
    | `!purchasable \|\| purchase_block !== 'none'` | `blocked` |
    | `!in_stock` | `sold_out` |
    | Otherwise | `available` |

  - `optionGroups(variants): { key: string; values: { value: string; inStock: boolean }[] }[]`. Keys are in first-seen order. A value is `inStock` when any in-stock variant has it.
- **The form** (`<form id={PRODUCT_FORM_ID}>`):
  - One `<fieldset>` per option group, with a `<legend>` from `copy.optionNames[key] ?? key`.
  - Radios: `name={key}` and `value`. A value whose `inStock` is false gets `disabled` and an `aria-label` ending «— نفدت الكمية».
  - When exactly one value of a group is in stock, it is `defaultChecked`.
  - `<input type="hidden" name="product_id">`.
  - When `show_quantity` is not false: `<input type="number" name="quantity" min=1 max=99 defaultValue=1>`.
- **Price:**
  - When the variant prices differ, render `copy.from(formatMoney(min))`; otherwise use `Price`.
  - A discount badge shows `-{discountPercent}%` when it is not null.
  - Wrap the price in `<div data-nsm-price>`; Task 7 replaces its contents on the client.
- **Rating:**
  - `rating_status === 'disabled'` draws nothing.
  - `count === 0` shows `copy.noReviews`.
  - Otherwise: 5 stars + `copy.ratingShort(average, count)`, plus `role="img"` and an `aria-label`.
- **Gallery:** an `nsm:aspect-square` scroll-snap track.
  - Each image is `Media` with `ratio="1/1"`, and the first gets `priority`.
  - Thumbnails link to `#nsm-img-{i}`, shown at ≥820px only.
  - With no images: a `div` with the token background and the first letter of the name, with `aria-hidden` plus an `sr-only` name.
- **Specs:** `<dl>` with `store.product_fields` in order, using only fields with a value in `custom_fields`.
  - `select` and `multiselect` show the option's `label_text`.
  - `boolean` shows `copy.yes` or `copy.no`.
  - Other types show the value as text.
- **Description:**
  - `text` splits on blank lines into `<p>`.
  - `html` goes through `<RichText html={sanitizeRichText(...)} />`.
- **Blocked states:** the reason is `copy.soldOut`, `copy.unavailable` or `copy.needsInput`. The button itself comes in Task 7. For this task, render a disabled `<button>` with the reason text whenever the state is not `available`, and leave a slot for Task 7's client button when it is.
- **Copy to add** (`ar` / `en`):

  | Key | ar | en |
  |---|---|---|
  | `optionNames` | `{ size: 'المقاس', color: 'اللون' }` | `{ size: 'Size', color: 'Colour' }` |
  | `from(p)` | `من ${p}` | `From ${p}` |
  | `noReviews` | 'لا توجد تقييمات بعد' | 'No reviews yet' |
  | `ratingShort(a,n)` | `${a.toFixed(1)} (${n} تقييم)` | `${a.toFixed(1)} (${n} reviews)` |
  | `soldOutOption` | 'نفدت الكمية' | 'Sold out' |
  | `soldOut` | 'نفدت الكمية' | 'Sold out' |
  | `unavailable` | 'غير متاح للشراء حاليًا' | 'Not available to buy right now' |
  | `needsInput` | 'المنتج ده محتاج بيانات إضافية، قريبًا' | 'This product needs extra details, coming soon' |
  | `addToCart` | 'أضف للسلة' | 'Add to cart' |
  | `added` | 'اتضاف للسلة ✓' | 'Added to cart ✓' |
  | `pickOption(name)` | `اختار ${name}` | `Choose a ${name.toLowerCase()}` |
  | `cantSave` | 'مش قادرين نحفظ السلة على المتصفح ده' | "We can't save the cart in this browser" |
  | `quantity` | 'الكمية' | 'Quantity' |
  | `increase` | 'زيادة' | 'Increase' |
  | `decrease` | 'تقليل' | 'Decrease' |
  | `share` | 'مشاركة' | 'Share' |
  | `linkCopied` | 'اتنسخ الرابط' | 'Link copied' |
  | `specs` | 'المواصفات' | 'Details' |
  | `description` | 'الوصف' | 'Description' |
  | `yes` / `no` | 'نعم' / 'لا' | 'Yes' / 'No' |
  | `cartWithCount(n)` | `السلة (${n})` | `Cart (${n})` |

- [ ] **Step 1: Failing tests:**
  - **`purchase.test.ts`:** the 4 states in priority order, and `optionGroups` keeps first-seen order and marks L as not in stock (from the fixture).
  - **`product-main.test.tsx`** (jsdom, rendering `ProductMainV1` with the fixture and the demo store):
    - It shows the name «قميص قطن أبيض», the price «450» and the discount «-25%».
    - The radios S and M are enabled, and L is disabled with an aria-label containing «نفدت الكمية».
    - No radio is checked (2 sizes in stock).
    - With only M in stock, M is checked.
    - With no images, the placeholder shows «ق».
    - Specs show «الخامة» and «قطن»: label_text of option `cotton`. If the demo store's option label is not «قطن», assert its `label_text`.
    - Rating:
      - `count 0` shows «لا توجد تقييمات بعد».
      - `rating_status 'disabled'` draws no rating text.
      - `average 4.5, count 2` shows «4.5 (2 تقييم)».
    - Blocked states:
      - `purchasable false` gives a disabled button «غير متاح للشراء حاليًا».
      - `purchase_block 'unknown_future_value'` gives the same.
      - `input_fields [{}]` gives «…بيانات إضافية…».
      - sold out gives «نفدت الكمية».
    - Description:
      - An `html` description `<p>a</p><script>x</script>` renders `a`, with no `script` element.
      - A `text` description `"a\n\nb"` renders 2 paragraphs.
    - Variants with prices 45000 and 50000 show «من».
  - **`templates/product.test.tsx`:**
    - With the fixture it renders `productMain` then the related grid's title «قد يعجبك أيضًا».
    - With `entity: null` it renders the not-found template.
- [ ] **Step 2:** Run `pnpm vitest run src/themes/naseem`. Expected: FAIL.
- [ ] **Step 3:** Implement.
  - Layout: one column under 820px. At ≥820px (`nsm:nav:`), the gallery and the info sit side by side, the gallery first in reading order.
  - Use the existing UI kit (`Button`, `Badge`, `Container`) and the `--accent-text` / `:focus-visible` rules from M1.
- [ ] **Step 4:** Run `pnpm check`. Expected: PASS. `build:themes` rebuilds the CSS, so check its size stays ≤ 25 KB gzip.
- [ ] **Step 5:** Commit with the message `feat(naseem): product page, server-drawn`.

### Task 7: The client islands: add to cart, quantity, price, share, cart count

**Files:**
- Create (each starts with `'use client'`):
  - `src/themes/naseem/ui/add-to-cart.tsx`
  - `src/themes/naseem/ui/quantity-stepper.tsx`
  - `src/themes/naseem/ui/variant-price.tsx`
  - `src/themes/naseem/ui/share-button.tsx`
  - `src/themes/naseem/ui/cart-count.tsx`
- Create: `src/themes/naseem/ui/islands.test.tsx`
- Modify:
  - `src/themes/naseem/sections/product-main.v1.tsx`: mount the islands, and add the mobile sticky bar.
  - `src/themes/naseem/sections/header.v2.tsx`: put `CartCount` inside the cart link.

**Interfaces:**
- Consumes: `addToCart`, `readCart`, `cartCount`, `subscribeCart` and `MAX_LINE_QUANTITY` (Task 3); `PRODUCT_FORM_ID` and the copy (Task 6).
- Produces, all with plain-data props (strings and the copy subset, no functions):
  - `AddToCart({ formId, productId, variants: { id, options, in_stock }[], optionKeys: string[], optionNames: Record<string,string>, labels: { add, added, pickOption, cantSave }, compact?: boolean })`
    - It renders `<button type="button">` + `<p aria-live="polite">`.
    - On click, it reads `new FormData(document.getElementById(formId))`.
    - **Option check:** for each key in `optionKeys`, if there is no value, show `labels.pickOption(optionNames[key])`, focus the first enabled radio of that group, and stop.
    - **Finding the variant:** with no variants, use `variant_id: null`. Otherwise the variant is the one whose `options` equal the chosen values for **every** key, and that is `in_stock`. If there is none, treat it like a missing option.
    - `quantity` is `Number(form.quantity) || 1`.
    - `addToCart(localStorage, location.host, …)`: if it returns `ok`, show `labels.added` for 3 s; otherwise show `labels.cantSave`.
    - `pickOption` is a function and can't cross the server/client boundary. Pass it as a template string `'اختار {name}'` and replace `{name}` on the client.
  - `QuantityStepper({ inputName: 'quantity', formId, labels })`: − and + buttons around the server-rendered input, found by `form.elements.namedItem('quantity')`, clamped 1–99.
  - `VariantPrice({ formId, variants: { options, price_amount, compare_at_amount }[], currency, locale })`: listens to `change` on the form. When the chosen options match one variant, it replaces the contents of `[data-nsm-price]` with that variant's price (React state that renders `Price`). Before that, it keeps the server's markup.
  - `ShareButton({ title, labels })`: uses `navigator.share` when present; otherwise `navigator.clipboard.writeText(location.href)` and then `labels.linkCopied` in a live region.
  - `CartCount({ label, labelWithCount })`: `labelWithCount` is a template string `'السلة ({n})'`.
    - It renders a `<span>` badge that always takes space (`nsm:min-w-5 nsm:h-5`), with `visibility:hidden` when the count is 0.
    - It reads in `useEffect` and subscribes with `subscribeCart(window, location.host, …)`.
    - It sets `aria-label` on the closest `a` to `label` or `labelWithCount(n)`.
  - **Mobile sticky bar:** under 820px, a `fixed` bottom bar with the price and `<AddToCart compact formId={PRODUCT_FORM_ID} …/>`. The section reserves `nsm:pb-20` under 820px so the bar never covers content. Hidden at ≥820px.

- [ ] **Step 1: Failing tests** (`islands.test.tsx`, jsdom). Render a minimal form (id, radios S/M/L with L disabled, a quantity input) next to the island, and use the real `localStorage`, cleared in `beforeEach`:
  - `no size chosen: message and focus on the first size`
  - `S chosen, quantity 2: one cart line {product_id, variant_id: S.id, quantity: 2}, then "اتضاف للسلة ✓"`
  - `a variant missing one of the chosen keys is not picked`: Review Focus 1. With variants `{size:'S',color:'red'}` and keys `['size','color']`, choosing size only shows the pick message and adds nothing.
  - `a product with no variants adds variant_id null`
  - `setItem throwing shows the can't-save message, never ✓`: `vi.spyOn(Storage.prototype,'setItem').mockImplementation(() => { throw new Error('quota') })`.
  - `QuantityStepper clamps to 1..99`
  - `VariantPrice shows M's price after choosing M`
  - `CartCount starts hidden, shows 3 after addToCart of 3, and updates on a storage event from another tab`: Review Focus 2. Dispatch `new StorageEvent('storage', { key: cartKey(location.host) })` after writing directly to `localStorage`.
  - `CartCount sets the link's aria-label to "السلة (3)"`
  - `ShareButton falls back to copying the link`
- [ ] **Step 2:** Run `pnpm vitest run src/themes/naseem/ui/islands.test.tsx`. Expected: FAIL.
- [ ] **Step 3:** Implement. Keep each island free of dependencies beyond React and `@/core`. No Radix.
- [ ] **Step 4:** Run `pnpm check`. Expected: PASS.
- [ ] **Step 5:** Commit with the message `feat(naseem): add to cart, quantity, variant price, share and cart count`.

### Task 8: End to end and budgets

**Files:**
- Create: `e2e/product.spec.ts`
- Modify: `tooling/check-budgets.mjs`. Accept several URLs (`node tooling/check-budgets.mjs <url>...`), print one result per URL, and fail if any is over budget. Add `budgets:product`, or make `budgets` measure `/` and `/products/white-cotton-shirt`.

- [ ] **Step 1: Write the e2e tests** (mock API, Playwright port 3210):
  - `a product card on the home page opens the product page`: click the first card link, and the URL is `/products/…`. `<title>` contains the product name, there is no `meta[name=robots]`, and the `h1` is the name.
  - `choose a size and add to cart: the header badge shows 1, and still 1 after reload`
  - `adding without a size asks for one`
  - `the sold-out size cannot be chosen`: L's radio `isDisabled()`.
  - `keyboard: Tab reaches the sizes, arrows choose, and Enter on the button adds`
  - `the JSON-LD is valid and says InStock at 450.00 EGP`: parse `script[type="application/ld+json"]`.
  - `/products/sold-out has a disabled button "نفدت الكمية"`
  - `/products/basic-t-shirt (no variants) adds without choosing anything`
  - `phone: the sticky add-to-cart bar is visible and adds`
  - `no layout shift from the cart badge`: `PerformanceObserver` `layout-shift` entries total `< 0.01` after hydration and one add.
  - `/products/unknown is the 404 page and not indexed`
- [ ] **Step 2:** Run `pnpm build && pnpm e2e`. Expected: all pass. If one fails, fix the code, not the test, unless the test is wrong about the spec.
- [ ] **Step 3:** Start `next start -p 3123` with the mock env (same as `playwright.config.ts`), then run `pnpm budgets` on `/` and `/products/white-cotton-shirt`.
  - Expected: both within 170 KB JS and 25 KB CSS.
  - The product page is ≤ 4 KB gzip JS more than `/`.
  - Record both numbers in the commit message.
  - Stop the server.
- [ ] **Step 4:** Commit with the message `test(e2e): product page, add to cart, budgets on the product page`.

---

## After the last task

- Run the final whole-branch review per the execution skill.
- Draft a message to the backend partner, in Arabic, for the user to send. It asks them to document in `docs/frontend/types.ts` and the OpenAPI:
  - The product fields typed in `live-extensions.ts`.
  - The full list of `purchase_block` values.
  - The shape of `input_fields`.
  - That `GET /storefront/render` returns 422 for a path over 500 characters.
