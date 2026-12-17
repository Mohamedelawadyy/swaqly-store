# Reviews on the product page and the order page — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Published reviews on the product page (summary from the server, list in a lazily loaded island with filters, sort, helpful and report), a «اكتب تقييم» link that routes each shopper to a form they can use, and «قيّم مشترياتك» on the order page with the reminder link `?review=1`.

**Architecture:** The review calls move to a new `core/modules/reviews` module and take a `ReviewIdentity` (account Bearer or guest `tracking_token`). Naseem's product template draws a fixed reviews block after `productMain`: the summary is server-rendered, and the list is a client island loaded by `import()` once the block nears the viewport. The order page (platform UI) gets a reviews section that reuses the account's `ReviewForm` in place.

**Tech Stack:** Next.js 16.5 App Router (`cacheComponents`), React 19, TypeScript, Vitest (node + jsdom "themes" projects), MSW 3, Playwright, pnpm.

**Spec:** `docs/superpowers/specs/2026-12-17-product-reviews-design.md`

## Global Constraints

- Every reply and copy is Arabic first. New copy goes in both `ar` and `en`.
- Client code never imports values from the `@/core` barrel: use module paths (`@/core/modules/reviews/...`).
- Server messages (`message`) are shown as they are, and behaviour branches on `code` (API guide §13.9).
- Title and body are plain text, never `dangerouslySetInnerHTML`.
- `review_identity_required` and `review_sign_in_required` never sign the shopper out.
- Budgets: JS ≤ 170 KB and theme CSS ≤ 25 KB gzip on every page. The product page's first load grows < 3 KB over `main`.
- The product page must not read cookies or search params (it stays cached): the island gets `{ apiUrl, store, deviceId: null }`.
- The account's «تقييماتي» and form behave exactly as before. Their existing tests stay green, changed only in how identity is passed.
- File edits on Windows: keep LF line endings.

## Review Focus

1. A review whose title or body holds `<b>x</b>` or `<script>`: shown as literal text. Pinned in Task 5.
2. «مفيد» double-clicked fast: one request, since the button is disabled while one is in flight. Pinned in Task 5.
3. The order page with an expired account session in localStorage: `reviewable` with the Bearer answers 401 `unauthenticated`, so it retries with the tracking token instead of hiding the section. Pinned in Task 7.
4. The store turns reviews off after the product page was cached: the list answers `meta.rating: null`, and the whole block hides. Pinned in Task 5.
5. A long author name, six photos and a long reply on a 390px screen: nothing overflows. Checked with screenshots in Task 8.

---

### Task 1: The reviews module with two kinds of identity

**Files:**
- Create: `src/core/modules/reviews/reviews.api.ts`, `src/core/modules/reviews/index.ts`, `src/core/modules/reviews/reviews.api.test.ts`
- Delete: `src/core/modules/account/reviews.api.ts`. Move its tests from `src/core/modules/account/reviews.api.test.ts` into the new test file.
- Modify: `src/core/modules/account/index.ts` (drop the re-export), `src/core/index.ts` (export the new module if modules are listed there), `src/platform-ui/account/reviews-section.tsx`, `src/platform-ui/account/review-form.tsx` (imports and `{ kind: 'account', token }`), `src/core/modules/checkout/checkout.store.ts` (+ test)

**Interfaces:**
- Produces:
  - `type ReviewIdentity = { kind: 'account'; token: string } | { kind: 'guest'; trackingToken: string }`
  - `reviewable(ctx, who: ReviewIdentity, status: ReviewableStatus, page: number, perPage = 20): Promise<CallResult<Reviewable>>`
  - `createReview(ctx, who, input: Omit<ReviewInput,'tracking_token'>)`, `updateReview(ctx, who, id, input)`, `deleteReview(ctx, who, id)`, `uploadReviewPhoto(ctx, who, file)`
  - `type ReviewQuery = { page: number; sort: 'newest'|'helpful'|'highest'|'lowest'; rating: 1|2|3|4|5|null; withPhotos: boolean; verified: boolean }`
  - `productReviews(ctx, slug: string, q: ReviewQuery, token: string | null): Promise<CallResult<PublicReview[]>>`. `meta` is a `ReviewListMeta` with `per_page=10`.
  - `markHelpful(ctx, id, token: string | null, on: boolean): Promise<CallResult<{ helpful_count: number; helpful_by_me: boolean }>>` (POST when on, DELETE when off)
  - `reportReview(ctx, id, reason: ReportReason, note: string | null, token: string | null): Promise<CallResult<null>>`
  - `readOrders(target: Window, host: string): PlacedOrder[]` in `checkout.store.ts` (newest first, at most 20; bad storage → `[]`)

- [ ] **Step 1: Write the failing tests.** In `reviews.api.test.ts`, with MSW capturing the request:
  - `account identity sends Bearer and no tracking_token` (each of the five calls).
  - `guest identity puts tracking_token in the query for GET and DELETE` (expect `?status=all&page=1&per_page=50&tracking_token=t1` and `DELETE /reviews/r1?tracking_token=t1`).
  - `guest identity puts tracking_token in the body for POST and PATCH` (body `{..., tracking_token: 't1'}`), and `as a form field for the photo` (`form.get('tracking_token') === 't1'`).
  - `productReviews builds the query` → `/products/white-cotton-shirt/reviews?page=2&per_page=10&sort=helpful&rating=5&with_photos=1` (no `verified` when false). Bearer only when a token is given.
  - `markHelpful POSTs when on and DELETEs when off`.
  - `reportReview sends reason and note`.
  - Move the old `reviews.api.test.ts` cases, changing only `token` to `{ kind: 'account', token }`.

  In `checkout.store.test.ts`: `readOrders returns what rememberOrder saved, newest first` and `readOrders gives [] for broken storage`.
- [ ] **Step 2:** Run `pnpm vitest run src/core/modules/reviews src/core/modules/checkout/checkout.store.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement.** For the photo, take the FormData approach from the old file. The test stubs Node's FormData and File as in `review-form.test.tsx`.
- [ ] **Step 4:** Run `pnpm check`. Expected: all green, the account tests included.
- [ ] **Step 5: Commit** `feat(reviews): one module, two kinds of identity`.

### Task 2: Mocks for the product's reviews and a guest's order

**Files:**
- Create: `src/core/modules/reviews/reviews.mocks.ts` (+ `reviews.mocks.test.ts`)
- Modify: `src/core/mocks/handlers.ts`, `src/core/modules/account/rewards.mocks.ts` (its reviewable handler also accepts `tracking_token`), `src/core/modules/pages/pages.mocks.ts` (the white-cotton-shirt render's `rating` matches the mock reviews)

**Interfaces:**
- Produces:
  - `MOCK_PRODUCT_REVIEWS: PublicReview[]`: 23 reviews for `white-cotton-shirt`. The mix:
    - 7 with photos, one of them with 6.
    - 2 `from_store`. The rest `verified_purchase`, except 3.
    - 4 with `reply`, 2 `edited`.
    - Ratings that give breakdown `{5:14,4:5,3:2,2:1,1:1}`.
    - One review `id: 'rv-own'` answers `422 review_own` when the Bearer is `MOCK_SESSION_TOKEN`.
    - One review `id: 'rv-gone'` answers 404 to helpful and report.
    - One review whose body is `<b>غامق</b> <script>x</script>`.
  - `MOCK_RATING: ProductRating` computed from that list.
  - `GUEST_TRACKING = 'demo-token'`: a guest whose `reviewable` gives the demo order's products. `ACCOUNT_TRACKING = 'acct-token'` answers `401 review_sign_in_required`.
  - The handlers: `GET /products/:slug/reviews` (filters, sort, pages of 10; other slugs give `[]` with a zero rating), `POST|DELETE /reviews/:id/helpful` (count kept in memory), `POST /reviews/:id/report`.

- [ ] **Step 1: Write the failing tests:**
  - `filters by rating, photos and verified`.
  - `sorts helpful and lowest`.
  - `pages of 10 with last_page 3`.
  - `helpful toggles the count once per visitor`.
  - `review_own for the demo session`.
  - `reviewable by tracking_token for demo-token`, and `sign-in-required for acct-token`.
  - `render rating equals MOCK_RATING`.
- [ ] **Step 2:** Run them. Expected: FAIL.
- [ ] **Step 3: Implement.** Keep `MOCK_SESSION_TOKEN` imported from `mock-session.ts`, never from `account.mocks`, so Playwright can load it.
- [ ] **Step 4:** Run `pnpm check`. Expected: green.
- [ ] **Step 5: Commit** `test(reviews): mocks for a product's reviews and a guest's order`.

### Task 3: The form takes an identity and a given item

**Files:**
- Modify: `src/platform-ui/account/review-form.tsx`, `src/platform-ui/account/review-form.test.tsx`, `src/platform-ui/account/copy.ts`, `src/platform-ui/account/account-view.tsx`

**Interfaces:**
- Consumes: Task 1's `ReviewIdentity` and calls.
- Produces:
  - `ReviewForm` props become `{ ctx, identity: ReviewIdentity, locale, copy: AccountCopy, onExpired: () => void, target: ReviewTarget | { kind: 'item'; item: ReviewableItem; settings: StorefrontReviewsConfig }, onDone?: (review: OwnReview) => void, signInHref?: string }`.
  - With `target.kind === 'item'`, no lookup: the form is ready at once with that item and its `review` (edit when set).
  - With `onDone`: after success, show the done text and a button «رجوع لمشترياتك» (`copy.backToPurchases`) that calls `onDone(review)`, instead of the next-product link.
  - Guest 401s: `review_identity_required` → `copy.identityNeeded`. `review_sign_in_required` → `copy.signInToReview` plus a link to `signInHref`. Neither calls `onExpired`.
  - New copy keys: `backToPurchases`, `identityNeeded`, `signInToReview`, `signIn`.

- [ ] **Step 1: Write the failing tests:**
  - `an item target needs no lookup` (no reviewable request; the stars are ready).
  - `an item with a review opens for editing` (PATCH on submit).
  - `a guest sends tracking_token, not Bearer` (create and photo).
  - `onDone gets the review after the back button`.
  - `review_sign_in_required shows the sign-in link and keeps the session` (`onExpired` not called).
  - `review_identity_required shows the identity note`.
- [ ] **Step 2:** Run `pnpm vitest run src/platform-ui/account/review-form.test.tsx`. Expected: the new cases FAIL, the old ones pass.
- [ ] **Step 3: Implement.** `account-view.tsx` passes `identity={{ kind: 'account', token }}`.
- [ ] **Step 4:** Run `pnpm check`. Expected: green, with the account's old form tests unchanged except for identity.
- [ ] **Step 5: Commit** `feat(reviews): the form for a guest or a given item`.

### Task 4: The summary on the product page

**Files:**
- Create: `src/themes/naseem/ui/reviews-summary.tsx` (+ test)
- Modify: `src/themes/naseem/templates/product.tsx` (+ test), `src/themes/naseem/copy.ts`, `app/[locale]/[store]/[[...path]]/page.tsx` (`browser` for a product page), naseem styles if a class is missing

**Interfaces:**
- Consumes: `TemplateProps.browser`, `PublicStore.reviews`, `ProductEntity.rating`/`rating_status`.
- Produces:
  - `ReviewsBlock({ product, store, locale, browser })`, a server component. It renders `<section id="reviews" aria-labelledby=…>` with:
    - the heading;
    - the write link, `<a href={localizedHref(locale,'/account')} data-review-write>`;
    - the summary (average to one decimal, stars `role="img"`, «من 5 · {n} تقييم»);
    - five bars, each `<button type="button" data-rating={n} disabled>` (enabled by the island);
    - the verified note when `verified_only`;
    - for count 0, the empty state with «كن أول من يقيّم» (the same href and data attribute);
    - an island mount `<div data-reviews-list style={{ minHeight }}>` with `<ReviewsIsland …/>` (Task 5), only when count > 0;
    - `<WriteReviewLink>` (Task 6) wrapping the write links.
  - The product template draws `ReviewsBlock` right after the `productMain` section (by type, wherever it sits). Nothing when `store.reviews?.enabled !== true` or `rating_status !== 'enabled'`.
  - `page.tsx`, for `render.type === 'product'`, passes `browser: { apiUrl: env.NEXT_PUBLIC_API_URL, store, deviceId: null }`, with no `cookies()` call.
  - Copy keys in `naseem/copy.ts`: `reviewsTitle`, `writeReview`, `outOf5`, `reviewsCount(n)`, `verifiedNote`, `noReviewsYet`, `beFirstLead`, `beFirst`, `barLabel(n, count)`.

- [ ] **Step 1: Write the failing tests:**
  - `draws summary and bars from product.rating` (average «4.4», bar widths 14/23…).
  - `empty state for count 0 has no list mount`.
  - `nothing when reviews are off`, and `nothing when rating_status is disabled`.
  - `the block comes right after productMain` (template test: the section order is productMain, reviews, productGrid).
  - `the write link goes to /account without JS`.
- [ ] **Step 2:** Run `pnpm vitest run --project themes src/themes/naseem`. Expected: FAIL.
- [ ] **Step 3: Implement.** The stars and bars follow `ui/rating.tsx` and the `nsm:` classes. Copy the look from `docs/design/storefront/product.html`.
- [ ] **Step 4:** Run `pnpm check`. Expected: green.
- [ ] **Step 5: Commit** `feat(naseem): the reviews summary on the product page`.

### Task 5: The list island

**Files:**
- Create:
  - `src/themes/naseem/ui/reviews-island.tsx`: the loader. `'use client'`, it uses `IntersectionObserver` with `rootMargin: '600px'`, then `import('./reviews-list')`.
  - `src/themes/naseem/ui/reviews-list.tsx`: the list, filters, sort, more, item, photo dialog, helpful, report dialog and your review.
  - `src/themes/naseem/ui/reviews-list.test.tsx`
- Modify: `src/themes/naseem/copy.ts`, `src/themes/naseem/ui/reviews-summary.tsx` (mount the island)

**Interfaces:**
- Consumes: Task 1's `productReviews`, `markHelpful`, `reportReview`, `reviewable`; `readSession`/`clearSession` from `@/core/modules/account/session.store`; `reviewHref` from `@/platform-ui/account/sections`. If that import drags platform code into the theme bundle, copy the one-line path builder instead and record a ruling.
- Produces:
  - `ReviewsIsland({ browser, locale, slug, productId, storeName, verifiedOnly })`.
  - `ReviewsList` with the same props.
  - When the island mounts, it enables the server bars (`[data-rating]` in `#reviews`) and wires them to the star filter.
- Behaviour, from spec §4.2:
  - One filter at a time. Any change goes back to page 1. «عرض المزيد» appends.
  - «مفيد» is `aria-pressed` and disabled while in flight. A 404 removes the review. `review_own` hides both buttons on that review and shows the message.
  - Report uses `<dialog>` with four radio buttons, a note ≤ 300 with a counter, cancel and send. Success → «شكرًا، سيراجعه المتجر», and the button is disabled.
  - Your review, for a signed-in shopper: page through `reviewable(status 'reviewed', per_page 50)` until `product.id === productId`. Pin the card with its status label and an edit link if `can_edit`. Hide helpful and report on that id in the list.
  - A 401 `unauthenticated` from the list → `clearSession` and retry with no token.
  - `meta.rating === null` → hide `#reviews` entirely.
  - States: loading (`role="status"`), failed with a retry, and an empty filter with «عرض الكل».
  - Photos open in a `<dialog>`.
- Copy keys: `filterAll`, `filterPhotos`, `filterVerified`, `stars(n)`, `sortLabel`, `sortNewest`, `sortHelpful`, `sortHighest`, `sortLowest`, `verifiedBadge`, `storeBadge`, `edited`, `replyFrom(store)`, `helpful(n)`, `report`, `reportTitle`, `reportReason`, `reasonSpam`, `reasonOffensive`, `reasonFake`, `reasonOther`, `reportNote`, `cancel`, `sendReport`, `reportThanks`, `showMore`, `loadingReviews`, `reviewsFailed`, `retry`, `noMatch`, `showAll`, `yourReview`, `you`, `statusPending`, `statusPublished`, `statusRejected`, `statusHidden`, `onlyYouSee`, `edit`, `wait`.

- [ ] **Step 1: Write the failing tests** (jsdom, MSW from Task 2):
  - `shows the first ten and more appends ten`.
  - `the photos chip filters and resets to page one`.
  - `a server bar filters by its stars`.
  - `sort helpful sends sort=helpful`.
  - `helpful toggles once per click and is disabled in flight` (two fast clicks → one request) — Review Focus 2.
  - `helpful on a removed review drops it`.
  - `review_own hides both buttons`.
  - `report sends reason and note and thanks`.
  - `html in a review is text` — Review Focus 1.
  - `signed in: your review is pinned and its buttons hidden in the list`.
  - `an expired session retries as a guest`.
  - `rating null hides the block` — Review Focus 4.
  - `a failed load offers retry`.
- [ ] **Step 2:** Run `pnpm vitest run --project themes src/themes/naseem/ui/reviews-list.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4:** Run `pnpm check`. Expected: green.
- [ ] **Step 5: Commit** `feat(naseem): the reviews list, helpful and report`.

### Task 6: Where «اكتب تقييم» goes

**Files:**
- Create: `src/themes/naseem/ui/write-review-link.tsx` (+ test). This is `'use client'` and must stay small: it goes into the page's first load.
- Modify: `src/themes/naseem/ui/reviews-summary.tsx` (use it), `src/themes/naseem/copy.ts`

**Interfaces:**
- Consumes: `readSession`, `readOrders`, Task 1's `reviewable` (loaded with `import()` on click, not up front).
- Produces: `WriteReviewLink({ browser, locale, productId, className, children })`. It renders `<a href="/account">`, and its click handler follows spec §4.3:
  1. Signed in → `location.assign(account write href)`.
  2. A guest with orders → the button shows «بندوّر على طلبك…» (`aria-busy`, ignores clicks). It checks each order's `reviewable(guest, 'pending', page…)` for `product.id === productId`. The first match → `location.assign('/orders/track/{token}?review=1&product={id}')`. `review_sign_in_required` on any order → case 3 with the sign-in text.
  3. Nothing found → a note under the link, `identityNeeded`, with a sign-in link.
- Copy keys: `findingOrder`, `identityNeeded`, `signInToReview`, `signIn`.

- [ ] **Step 1: Write the failing tests:**
  - `signed in goes to the account form`.
  - `a guest with the product in an order goes to that order with review=1`.
  - `checks newer orders first and stops at the first match`.
  - `no match shows the note`.
  - `sign-in-required shows the sign-in note`.
  - `busy while looking ignores a second click`.
- [ ] **Step 2:** Run them. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4:** Run `pnpm check`. Expected: green.
- [ ] **Step 5: Commit** `feat(naseem): write a review goes where the shopper can`.

### Task 7: «قيّم مشترياتك» on the order page

**Files:**
- Create: `src/platform-ui/order/order-reviews.tsx` (+ test)
- Modify: `src/platform-ui/order/order-view.tsx` (+ test), `src/platform-ui/order/copy.ts`, `app/[locale]/[store]/orders/track/[token]/page.tsx` (pass `reviews` config, `review` and `product` from the query), `src/platform-ui/platform.css`

**Interfaces:**
- Consumes: Task 1's `reviewable`; Task 3's `ReviewForm` with an item target, `onDone` and `signInHref`; `accountCopy(locale)` for the form; `readSession`/`clearSession`.
- Produces:
  - `OrderReviews({ ctx, locale, token, orderProductIds: string[], settings: StorefrontReviewsConfig, open: { review: boolean; product: string | null } })`, lazily loaded by `OrderView` only when `order.status === 'delivered'` and `settings.enabled`.
  - `OrderView` new props: `reviews: StorefrontReviewsConfig | null`, `review: boolean`, `reviewProduct: string | null`.
- Behaviour, from spec §5:
  - The identity is the account when a session is saved, otherwise the guest with the tracking token.
  - With the account, keep only `orderProductIds`. A 401 `unauthenticated` → `clearSession` and retry as a guest.
  - Pages until `last_page`.
  - Rows show the rate button, or stars, status, «تعديل حتى {date}» and the edit button.
  - Rate or edit swaps the section for the form. `onDone` updates the row and goes back to the list.
  - `review=1`: scroll the section into view, then open per §5 (product id, a single pending item, or the list; all reviewed → `allReviewedThanks`).
  - `review_sign_in_required` → the sign-in note and a link to `/account/reviews`.
  - `review_identity_required`, an empty list or a failure → nothing.
  - The points line shows when `reward_points > 0`.
- Copy keys: `rateTitle`, `earnPoints(n)`, `rate`, `editUntil(date)`, `edit`, `allReviewedThanks`, `signInToRate`, `signIn`, plus status labels.

- [ ] **Step 1: Write the failing tests:**
  - `no section unless delivered and reviews on`.
  - `guest lists the order's products with status=all and tracking_token`.
  - `account keeps only this order's products`.
  - `an expired session falls back to the tracking token` — Review Focus 3.
  - `rate opens the form in place and done returns with the row updated`.
  - `review=1 with product opens that product's form`.
  - `review=1 with one pending opens it`.
  - `review=1 with several shows the list`.
  - `all reviewed thanks`.
  - `sign-in-required shows the link`.
  - `points line`.
- [ ] **Step 2:** Run `pnpm vitest run src/platform-ui/order`. Expected: FAIL.
- [ ] **Step 3: Implement.** Check the look against `docs/design/storefront/track.html`.
- [ ] **Step 4:** Run `pnpm check`. Expected: green.
- [ ] **Step 5: Commit** `feat(order): rate your purchases and the reminder link`.

### Task 8: e2e, budgets, screenshots

**Files:**
- Create: `e2e/reviews.spec.ts`, `e2e/reviews-mock.ts` (`page.route` → msw `getResponse` over the review handlers, as in `e2e/rewards-mock.ts`)
- Modify: `e2e/order-mock.ts` (a delivered variant via `order: { status: 'delivered' }` is already possible; check it)

**Tests in `e2e/reviews.spec.ts`:**
1. `product page: summary without JS, list after scrolling, photos filter, show more, helpful twice, report`. The no-JS part uses `javaScriptEnabled: false` in a new context and expects the summary and the `/account` link.
2. `a guest with this order on the device: write a review opens the order with the form, and sends it` (seed `souqly:orders:{host}` with `demo-token`).
3. `the reminder link on a delivered order opens the form`.
4. `an order whose owner has an account asks to sign in`.

- [ ] **Step 1:** Write the spec and run it against the build. The env is:
  - `API_MOCKING=true`
  - `DEV_STORE=demo`
  - `NEXT_PUBLIC_API_URL=https://mock.invalid/api/v1`
  - `STOREFRONT_REVALIDATE_SECRET=e2e-secret-e2e-secret-e2e-secret-0001`

  Expected: 4 passed. Then run the whole e2e suite. Expected: all passed (79 + 4).
- [ ] **Step 2:** Run `node tooling/check-budgets.mjs` against `next start -p 3123`. Expected: every page ok, and `/products/white-cotton-shirt` grows < 3 KB over main. Write the numbers in the ledger.
- [ ] **Step 3:** Take screenshots at 390 and 1280 of the product reviews block (the list, the report dialog, the empty state) and the order page section (the list and the form) with the mocks. Fix any overflow (Review Focus 5). Delete the temporary spec afterwards.
- [ ] **Step 4: Commit** `test(reviews): e2e and budgets`.
