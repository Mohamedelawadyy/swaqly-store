# Shopper account (round two) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** «نقاطي ورصيدي» (balances, statements, points → credit), «ادعي صاحبك» with the friend's code carried from
`?ref=` to the order, «استخدم رصيدي» at checkout, and «تقييماتي» with a full review form (stars, title, text, photos,
edit, delete).

**Architecture:** Same platform page and island as round one: new sections in `src/platform-ui/account`, calls in
`src/core/modules/account`, all from the browser with `Authorization: Bearer`. The friend's code is caught by
`proxy.ts` into a readable cookie and handed to checkout by its server page. Heavy sections load on demand.

**Spec:** `docs/superpowers/specs/2026-12-17-account-rewards-design.md`

## Global Constraints

- Round one's constraints hold (client imports, headers, 401 → signed out, ar + en copy).
- Budgets: JS ≤ 170 KB gzip on every page; `/account` was 161.3, `/checkout` 162.7 before this work.
- Review text is always rendered as text, never HTML.
- Hidden features (store.loyalty.referrals null, store.reviews.enabled false) never show in the nav; their addresses fall back to orders.

## Review Focus

1. Friend's code with a coupon, `referral_invalid` from the quote and from the order, and the cookie cleared after a placed order.
2. «استخدم رصيدي» ticked, then the session ends (401 / `credit_requires_account`): the quote is redone as a guest without `use_credit`, nothing is placed.
3. Redeem: exactly the minimum, more than the balance, a non-integer, a double click — one request at most.
4. Review form: submitting while a photo is still uploading; editing keeps the kept photos in order; `409 review_exists` opens edit.
5. A write/edit link for a product not in the list, or a review past its edit window; a hidden section opened by its address.

---

### Task 1: Core — loyalty and reviews API, quote options, mocks

**Files:** `src/core/modules/account/{loyalty.api.ts,reviews.api.ts,rewards.mocks.ts,index.ts}` + tests;
`src/core/modules/checkout/{storefront-call.ts,quote.api.ts,price-cart.ts,mock-pricing.ts}` + tests; `src/core/mocks/handlers.ts`.

**Produces:**
- `storefrontCall` accepts `body: FormData` (no `Content-Type`, not stringified).
- `getLoyalty(ctx, token)` → `LoyaltySummary`; `redeemPoints(ctx, token, points)` → `LoyaltySummary & { credit_added_amount }`;
  `creditStatement(ctx, token, page)` → `CreditEntry[]` + `meta`; `pointsStatement(ctx, token, page)` → `PointEntry[]` + `meta` (20 per page).
- `reviewable(ctx, token, status, page, perPage = 20)` → `{ settings, items }` + `meta`; `createReview(ctx, token, input)`, `updateReview(ctx, token, id, input)` → `OwnReview`; `deleteReview(ctx, token, id)`; `uploadReviewPhoto(ctx, token, file)` → `{ id, url }`.
- `QuoteRequest` gains `use_credit?: boolean`, `referral_code?: string`; `fetchQuote(ctx, body, signal?, sessionToken?)`.
- `priceCart(lines, coupon, quote, referral?: string | null)`: sends `referral_code` only with no coupon; `referral_invalid` drops it and prices again; results carry `referralIssue: { message } | null`.
- Mocks (`resetRewardsMocks()`): points 1260 (min 100, value 10), credit 24000, code `K7MNP2QR` (3 invited, 2 rewarded); 25 points lines and 3 credit lines; reviewable: 2 pending (shirt, mug) + 1 reviewed (published, can_edit); media upload answers `{ id: 'media-n', url }`; quote mock: `use_credit` with the demo token takes min(credit, total), `referral_code` `FRIEND50` gives 5000 off, anything else `422 referral_invalid`.

### Task 2: Friend's code caught by the proxy

**Files:** `src/lib/request.ts` (`REF_COOKIE = 'souqly_ref'`, `Incoming.search`), `proxy.ts` + `src/lib/request.test.ts`.

- `resolveIncoming` adds `[REF_COOKIE, CODE]` to `setCookies` when `?ref=` matches `^[A-Za-z0-9]{4,32}$` (upper-cased); anything else is ignored.
- `proxy.ts` sets it with `path=/`, `sameSite=lax`, `secure`, `maxAge` 30 days, **not** httpOnly.

### Task 3: Account shell — new sections, features, nav, lazy loading

**Files:** `src/platform-ui/account/{sections.ts,account-view.tsx,copy.ts,section-props.ts}` + tests.

- `Section` adds `'rewards' | 'reviews' | 'invite'`; `sectionOf(path, signup, features)` → also `review: { kind: 'write', productId } | { kind: 'edit', reviewId } | null`; a hidden section → orders.
- `Features = { invite: boolean; reviews: boolean }` prop on `AccountView`; nav order per spec §4.
- Rewards, reviews and the review form are `lazy()` imports behind `Suspense` with the loading line.

### Task 4: «نقاطي ورصيدي» — `rewards-section.tsx` + test (spec §5).
### Task 5: «ادعي صاحبك» — `invite-section.tsx` + test (spec §6).
### Task 6: Checkout — friend's code and «استخدم رصيدي»

**Files:** `src/platform-ui/checkout/{checkout-view.tsx,summary.tsx,copy.ts}` + tests; `app/[locale]/[store]/checkout/page.tsx` (`referral` prop from the cookie).

- Signed in: the quote carries the session; `credit_balance > 0` shows the unticked «استخدم رصيدي»; ticked → `use_credit` on quote and order, a «من رصيدك» row.
- Friend's code per spec §7; cookie cleared on `referral_invalid`, on «شيله», when a coupon is applied, and after a placed order.
- 401 / `credit_requires_account` on the quote or the order → round one's session-ended path, repriced as a guest.

### Task 7: «تقييماتي» list — `reviews-section.tsx` + test (spec §9).
### Task 8: Review form — `review-form.tsx` + test (spec §10).
### Task 9: Route features, e2e, budgets — account `page.tsx` passes `features`; `e2e/{account-rewards.spec.ts,account-mock.ts,quote-mock.ts}`; budgets measured.
