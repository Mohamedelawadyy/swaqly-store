# Checkout and Order Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A guest `/checkout` that places a cash-on-delivery order from the browser cart, and an order page at `/orders/track/{token}` that thanks the shopper right after ordering and tracks the order afterwards.

**Architecture:** Two platform pages (like `/cart`): server shells inside the theme's layout, each holding one client island. The islands call the API straight from the browser (spec §5: rate limits are per device and per IP), through small `fetch` clients in `core/modules/checkout` that return results and never throw. The checkout form is a pure model built from `store.checkout_form` + `store.checkout_fields`; storage (attempt key, phone proof, draft, placed orders) lives in a small store module. Styling extends `platform.css` with the `--plt-*` tokens and the gradient/shadow look already there.

**Tech Stack:** Next.js 16.5 (App Router, `cacheComponents`, `proxy.ts`), React 19, TypeScript, plain CSS, `radix-ui` Dialog (already a dependency), Vitest 5 (node + jsdom), MSW 3, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-15-checkout-and-order-page-design.md` (Egyptian Arabic). Builds on `docs/superpowers/specs/2026-12-14-cart-page-design.md` and its code.

## Global Constraints

- Read the relevant guide in `node_modules/next/dist/docs/` before writing Next code (AGENTS.md).
- Every amount shown comes from the quote or the order. The amount due is `due_amount`, never `total_amount`. No total is shown while `quote.shipping.basis === 'region_required'`.
- The order request goes from the browser, never from the Next server (spec §5).
- One attempt = one `Idempotency-Key` (UUID). Same fingerprint (body without `phone_verification_token`) → same key. Changed body → new key. `409 idempotency_key_reused` → new key, resend once.
- The cart, coupon and draft are cleared only after a 200/201 from `POST /storefront/orders`.
- `402 order_limit_reached` copy never mentions plans or limits.
- The honeypot `website` field is never sent.
- Client code never imports values from the `@/core` barrel; use `@/core/modules/checkout`, `@/core/modules/cart`, `@/core/shared/*`. `tooling/client-imports.test.ts` guards this.
- No new dependencies. Radix `Dialog` only for the code screen.
- Budgets: JS ≤ 170 KB gzip, CSS ≤ 25 KB, on `/checkout` and `/orders/track/{token}` too.
- Amounts are minor units (45000 = 450 EGP); format with `formatMoney`. Numbers, codes and links are `dir="ltr"`.
- Storage keys start with `souqly:` and carry the host: `souqly:checkout-draft:{host}` (sessionStorage), `souqly:checkout-attempt:{host}` (sessionStorage), `souqly:phone-proof:{host}` (localStorage), `souqly:orders:{host}` (localStorage, last 20).
- Touch targets ≥ 44px, inputs 48px on phones. Both pages `noindex`. Copy in Arabic and English, Arabic in the voice of `src/platform-ui/cart/copy.ts`.
- `custom_fields` is an object keyed by field key (`CustomFieldValues` in `src/core/contract/curated.ts`): this answers the spec's §9 question 3; remove it from §9 in Task 1.

## Review Focus

1. **Double click on "تأكيد الطلب", or a click while the code screen is open**: one request in flight, never two orders. Test in Task 5 (`submits once while a request is in flight`).
2. **Connection drops after the backend saved the order**: pressing confirm again sends the same key and lands on the same order. Test in Task 5 (`retries a network failure with the same key`).
3. **Shopper edits the phone after a `422 phone_verification_required`, or a proof saved for another number**: the proof is sent only for the same normalised number. Test in Task 3 (`readPhoneProof ignores another number and expired proofs`).
4. **Zones store before a region is picked**: summary shows "اختار محافظتك عشان تشوف الشحن", no total and no due amount, button disabled. Test in Task 4 (`hides totals while the region is required`).
5. **A draft restored after the cart changed in another tab**: the form keeps the typed values, the summary reprices from the current cart. Test in Task 4 (`restores the draft and prices the current cart`).

---

### Task 1: Checkout form model

**Files:**
- Modify: `src/core/contract/live-extensions.ts` (add `CheckoutFormLive` and `readCheckoutForm`)
- Create: `src/platform-ui/checkout/form-model.ts`
- Test: `src/platform-ui/checkout/form-model.test.ts`
- Modify: `docs/superpowers/specs/2026-12-15-checkout-and-order-page-design.md` §9 (drop question 3, note the answer)

**Interfaces:**
- Produces:
  ```ts
  // live-extensions.ts
  export interface CheckoutFormLive {
    address_mode: 'structured' | (string & {})
    shipping_mode: 'flat' | 'zones' | (string & {})
    fields: { key: string; kind: 'built_in' | 'custom'; effective_visibility: 'required' | 'optional' | 'hidden'; applies_to: 'always' | 'shipping'; position: number; label_text: string }[]
    address_parts: { key: 'city' | 'area' | 'street' | 'building' | 'notes'; requirement: 'required' | 'optional' | 'hidden'; label_text: string }[]
  }
  export function readCheckoutForm(store: unknown): CheckoutFormLive | null
  // form-model.ts
  export type FieldId = 'name' | 'phone' | 'email' | 'marketing_consent' | 'customer_notes' | 'region' | `address.${'city'|'area'|'street'|'building'|'notes'}` | `custom.${string}`
  export type FormField = { id: FieldId; label: string; required: boolean; input: 'text' | 'tel' | 'email' | 'textarea' | 'select' | 'checkbox' | 'number' | 'date'; options?: { value: string; label: string; disabled?: boolean }[]; autoComplete?: string; section: 'contact' | 'address' | 'extra' }
  export type FormValues = Partial<Record<FieldId, string | boolean>>
  export function buildForm(input: { form: CheckoutFormLive | null; checkoutFields: CustomField[]; requiresShipping: boolean; regions: ShippingRegions | null; consentLabel: string }): FormField[]
  export function toOrderBody(input: { fields: FormField[]; values: FormValues; items: CartLine[]; coupon: string | null }): PlaceOrderInput
  export function missingRequired(fields: FormField[], values: FormValues): FieldId[]
  export function mapOrderErrors(errors: unknown): { byField: Partial<Record<FieldId, string>>; general: string[] }
  export const normalizePhone: (raw: string) => string // strips spaces, dashes and parentheses
  ```

- [ ] **Step 1: Write the failing tests** in `form-model.test.ts`, using `src/core/test/fixtures/store.demo.json`:
  - `readCheckoutForm` returns the demo form, and `null` for `{}` and for `{ checkout_form: 'x' }`.
  - `buildForm` on the demo store with `requiresShipping: true` and regions `mode: 'flat'` gives, in order: `name` (required), `phone` (required, `tel`, `autoComplete: 'tel'`), `email` (optional), `marketing_consent` (checkbox, not required), `address.city` (required), `address.area`, `address.street` (required), `address.building`, `address.notes`, `custom.delivery_time` (select with `morning`/`evening`), `customer_notes` (textarea). No `region`, `alternate_phone`, `national_address` or `country`.
  - With `requiresShipping: false`, no `address.*` fields.
  - With regions `mode: 'zones'`, a required `region` select comes before `address.city`, and a `not_served` region's option is `disabled`.
  - With `address_mode: 'free'`, the address parts are still built (spec §7).
  - `toOrderBody` maps values: `customer: { name, phone: normalizePhone(phone), email, marketing_consent }`, `shipping_address: { city, area, street, building, notes, region }` (empty optional parts left out), `custom_fields: { delivery_time: 'evening' }`, `customer_notes`, `payment_method: 'cod'`, `coupon_code` only when set, and never a `website` key. `marketing_consent` is sent only when `true`.
  - `missingRequired` lists required ids with empty or whitespace values.
  - `mapOrderErrors({ 'customer.name': ['x'], 'shipping_address.city': ['y'], 'custom_fields.delivery_time': ['z'], 'shipping_address.region': ['r'], items: ['i'] })` → `byField` `{ name: 'x', 'address.city': 'y', 'custom.delivery_time': 'z', region: 'r' }`, `general: ['i']`. Non-object input → `{ byField: {}, general: [] }`.
- [ ] **Step 2:** Run `pnpm vitest run src/platform-ui/checkout/form-model.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement** `readCheckoutForm` (checks `fields` and `address_parts` are arrays) and `form-model.ts`. Field order: built-ins by `position` with custom fields interleaved by their `checkout_form` entry's `position`; the address parts and region sit at the `address` entry's position. Custom field `input` from `CustomField.type` (`select`/`multiselect` → `select`; `boolean` → `checkbox`; `textarea`; `number`; `date`; everything else `text`). Labels from `label_text`.
- [ ] **Step 4:** Run the test. Expected: PASS. Run `pnpm typecheck`. Expected: no errors.
- [ ] **Step 5:** Update spec §9 (question 3 answered by `CustomFieldValues`). Commit: `feat(checkout): form model from the store's checkout settings`.

### Task 2: API clients and mocks

**Files:**
- Create: `src/core/modules/checkout/storefront-call.ts` (the shared `fetch` + envelope reader, extracted from `quote.api.ts`)
- Modify: `src/core/modules/checkout/quote.api.ts` (use it; `QuoteRequest` gains `shipping_address?: { region: string }`)
- Create: `src/core/modules/checkout/orders.api.ts`, `src/core/modules/checkout/otp.api.ts`, `src/core/modules/checkout/regions.api.ts`
- Modify: `src/core/modules/checkout/index.ts`, `checkout.mocks.ts`
- Create: `src/core/test/fixtures/order.demo.json` (a `PublicOrder`: number 10482, status `pending`, two items, `due_amount` 50000, a `timeline` with one `pending` entry)
- Test: `src/core/modules/checkout/orders.api.test.ts`, `otp.api.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type CallFailure = { ok: false; status: number; code: string; message: string; errors: unknown } // status 0 + code 'network' when nothing came back
  export type CallResult<T> = { ok: true; status: number; data: T } | CallFailure
  export function placeOrder(ctx: RequestContext, body: PlaceOrderInput, idempotencyKey: string): Promise<CallResult<PublicOrder>>
  export function trackOrder(ctx: RequestContext, token: string, signal?: AbortSignal): Promise<CallResult<PublicOrder>>
  export function answerConfirmation(ctx: RequestContext, token: string, answer: 'confirm' | 'decline'): Promise<CallResult<{ outcome: 'confirmed' | 'declined' | 'late_answer'; order: PublicOrder }>>
  export function requestOtp(ctx: RequestContext, phone: string): Promise<CallResult<OtpSent>>
  export function verifyOtp(ctx: RequestContext, phone: string, code: string): Promise<CallResult<PhoneProof>>
  export function fetchRegions(ctx: RequestContext): Promise<CallResult<ShippingRegions>>
  ```
  Every call sends `Accept`, `Accept-Language`, `X-Store`, and `X-Device-Id` when known; `placeOrder` adds `Idempotency-Key`. A 200 whose `data` lacks `number` (orders) is `{ ok: false, code: 'bad_answer' }`.
- MSW (`checkoutHandlers`): `POST /orders` → 201 with the fixture, and 422 `phone_verification_required` (`errors: { phone: ['…'] }`) when the body's phone is `01000000009` and no `phone_verification_token`. `POST /otp/request` → `{ expires_in: 300, resend_in: 60 }`. `POST /otp/verify` → proof for code `123456`, else 422 `otp_invalid` with `errors: { attempts_left: 2 }`. `GET /orders/track/:token` → the fixture for `demo-token`, else 404 `not_found`. `POST /orders/track/:token/confirm|decline` → `{ outcome, order }`. `GET /shipping/regions` → the demo regions (mode `flat`).

- [ ] **Step 1: Write the failing tests:** `placeOrder` sends the `Idempotency-Key` and `X-Device-Id` headers (read in an MSW handler) and returns `{ ok: true, status: 201, data.number: 10482 }`. A 422 returns `code: 'phone_verification_required'` with `errors`. A thrown `fetch` returns `{ ok: false, status: 0, code: 'network' }`. `trackOrder('nope')` returns `code: 'not_found'`, status 404. `verifyOtp` with a wrong code returns `errors.attempts_left === 2`. The existing `quote.api.test.ts` still passes, and a quote with `shipping_address: { region: 'EG-GZ' }` sends it in the body.
- [ ] **Step 2:** Run `pnpm vitest run src/core/modules/checkout`. Expected: the new tests FAIL.
- [ ] **Step 3:** Implement `storefrontCall<T>(ctx, method, path, { body?, headers?, signal?, accept: (data: unknown) => data is T })` in `storefront-call.ts`, port `fetchQuote` onto it, then the six clients and the mocks.
- [ ] **Step 4:** Run `pnpm vitest run src/core` and `pnpm typecheck`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(checkout): order, tracking, code and region clients with mocks`.

### Task 3: Checkout storage

**Files:**
- Create: `src/core/modules/checkout/checkout.store.ts` (export from `index.ts`)
- Test: `src/core/modules/checkout/checkout.store.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export function attemptKey(target: Window, host: string, fingerprint: string): string // same fingerprint → same key; new fingerprint → new crypto.randomUUID()
  export function forgetAttempt(target: Window, host: string): void
  export function fingerprint(body: PlaceOrderInput): string // stable JSON of the body without phone_verification_token
  export function readPhoneProof(target: Window, host: string, phone: string, now?: Date): string | null
  export function savePhoneProof(target: Window, host: string, proof: { phone: string; typed: string; token: string; expires_at: string }): void // phone: E.164 from verifyOtp; typed: the number as the shopper typed it
  export function clearPhoneProof(target: Window, host: string): void
  export function readDraft(target: Window, host: string): Record<string, string | boolean> | null
  export function saveDraft(target: Window, host: string, values: Record<string, string | boolean>): void
  export function clearDraft(target: Window, host: string): void
  export function rememberOrder(target: Window, host: string, order: { number: number; tracking_token: string; placed_at: string }): void // newest first, at most 20, no duplicate token
  ```
  Every function swallows storage errors (blocked or full storage) and degrades: `attemptKey` still returns a key held in memory for the page's life.

- [ ] **Step 1: Write the failing tests** (jsdom): `attemptKey` returns the same key twice for one fingerprint and a new one for another. `fingerprint` ignores `phone_verification_token` and key order. `readPhoneProof ignores another number and expired proofs`: saved as `{ phone: '+201001234567', typed: '01001234567', token: 't', expires_at: <tomorrow> }`; reading with `'0100 123 4567'` or `'+20 100 123 4567'` returns `'t'`; reading with `'01112223333'` returns null; the same proof with `expires_at` yesterday returns null. `rememberOrder` keeps 20, newest first, and replaces a duplicate token. With `localStorage.setItem` throwing, nothing throws.
- [ ] **Step 2:** Run `pnpm vitest run src/core/modules/checkout/checkout.store.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement. `readPhoneProof` compares `normalizePhone(phone)` with `normalizePhone(typed)` and with the saved E.164 `phone`.
- [ ] **Step 4:** Run the test. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(checkout): attempt key, phone proof, draft and placed-order storage`.

### Task 4: Checkout page: form, summary and states (no submit yet)

**Files:**
- Create: `app/[locale]/[store]/checkout/page.tsx` (shell like `cart/page.tsx`: title, `noindex`, `noscript`, passes `store` subset, `checkoutForm: readCheckoutForm(store)`, `deviceId`)
- Create: `src/platform-ui/checkout/checkout-view.tsx`, `src/platform-ui/checkout/field.tsx`, `src/platform-ui/checkout/summary.tsx`, `src/platform-ui/checkout/copy.ts`
- Modify: `src/platform-ui/platform.css` (`.plt-checkout*` classes; reuse `.plt-button`, `.plt-input`, `.plt-summary`; numbered section cards, steps bar)
- Test: `src/platform-ui/checkout/checkout-view.test.tsx`

**Interfaces:**
- Consumes: Task 1 (`buildForm`, `missingRequired`), Task 2 (`fetchQuote`, `fetchRegions`), Task 3 (draft), `priceCart` and cart storage from the cart.
- Produces: `CheckoutView({ apiUrl, store, locale, deviceId, copy, shop }: { …; shop: CheckoutShop })` where `CheckoutShop = { name: string; country: string; acceptingOrders: boolean; holiday: { stopOrders: boolean; until: string | null; message: string | null }; whatsapp: string | null; consentText: string | null; checkoutForm: CheckoutFormLive | null; checkoutFields: CustomField[] }`. Task 5 adds the submit handler inside this component.

- [ ] **Step 1: Write the failing tests** (jsdom + MSW, cart seeded in `localStorage`):
  - Renders the steps bar (السلة link → `/cart`, current step `aria-current="step"`), the contact, address and extra sections, the cash-on-delivery card selected, and the summary with lines, subtotal, shipping, total and «المطلوب عند الاستلام» = `due_amount`.
  - `hides totals while the region is required`: regions `mode: 'zones'` and a quote with `shipping.basis: 'region_required'` → the shipping row reads «اختار محافظتك عشان تشوف الشحن», no total and no due rows, confirm disabled; choosing a region re-quotes with `shipping_address.region` and shows them.
  - `shipping.cod: 'not_allowed'` → «الدفع عند الاستلام مش متاح للمحافظة دي», confirm disabled.
  - Empty cart → «سلتك فاضية» and a link home, no form. `acceptingOrders: false` or `holiday.stopOrders` → the closed message (with `until` when present), no form. `min_order_remaining.state === 'remaining'` or an unavailable line → message, link to `/cart`, confirm disabled.
  - `restores the draft and prices the current cart`: a saved draft fills the inputs; the summary shows the cart's current lines.
  - Required fields carry `required` and `aria-required`; the honeypot `website` input exists, is not focusable (`tabIndex -1`) and has no label in the accessibility tree.
- [ ] **Step 2:** Run `pnpm vitest run src/platform-ui/checkout`. Expected: FAIL.
- [ ] **Step 3:** Implement. Quote via `priceCart` (repair as on the cart), adding `shipping_address.region` once picked. Typed values saved to the draft on change (debounced 300 ms). Coupon box in the summary with the cart's behaviour (`saveCoupon`/`clearCoupon`). ETA line when `shipping.eta.mode !== 'none'`. Desktop two columns with a sticky summary (sticky rule after any `position: relative`, top `6rem`); phone stacks.
- [ ] **Step 4:** Run the tests, `pnpm typecheck`, `pnpm lint`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(checkout): checkout page form, summary and closed states`.

### Task 5: Placing the order, errors and the code screen

**Files:**
- Modify: `src/platform-ui/checkout/checkout-view.tsx`
- Create: `src/platform-ui/checkout/submit.ts` (pure: `nextStep(result: CallResult<PublicOrder>): SubmitStep`), `src/platform-ui/checkout/otp-dialog.tsx`
- Modify: `src/platform-ui/checkout/copy.ts`, `platform.css`
- Test: `src/platform-ui/checkout/submit.test.ts`, `src/platform-ui/checkout/checkout-view.test.tsx`

**Interfaces:**
- Produces: `type SubmitStep = { kind: 'done'; order: PublicOrder } | { kind: 'fields'; byField: …; general: string[] } | { kind: 'verify'; phone: string } | { kind: 'reprice'; message: string } | { kind: 'coupon'; message: string } | { kind: 'new_key' } | { kind: 'proof_expired' } | { kind: 'stop'; message: MessageId } | { kind: 'retry' }` where `MessageId` is a key of the copy (`closedLimit`, `holiday`, `windingDown`, `notAccepted`, `tooMany`, `network`, `generic`, `regionInvalid`, `regionNotServed`, `codNotInZone`).

- [ ] **Step 1: Write the failing tests.** `submit.test.ts` maps each row of spec §7's error table to its step: 201/200 → `done`; `validation_failed` → `fields` via `mapOrderErrors`; `phone_verification_required` → `verify` with `errors.phone[0]` or the typed phone; `out_of_stock`/`product_unavailable` → `reprice`; `coupon_*` → `coupon`; `idempotency_key_reused` → `new_key`; `verification_expired` → `proof_expired`; 402 `order_limit_reached` → `stop closedLimit`; 409 `store_on_holiday`/`store_winding_down`; `order_not_accepted`/`rejected` → `stop notAccepted`; 429 → `stop tooMany`; status 0 → `retry`; anything else → `stop generic` carrying the server message when present. In `checkout-view.test.tsx`:
  - Missing name → error under the field (`aria-invalid`, `aria-describedby`), focus on it, no request.
  - `submits once while a request is in flight`: two clicks → one `POST /orders`; the button reads «جاري التأكيد...».
  - `retries a network failure with the same key`: first call errors, second succeeds; both carry the same `Idempotency-Key`.
  - Editing a field after a failure → the next attempt has a new key.
  - Success → cart, coupon, draft and attempt cleared, `souqly:orders:{host}` holds the order, `location.replace` called with `/orders/track/demo-token?placed=1` (stub `location.replace`).
  - Phone `01000000009` → the dialog opens and requests a code; a wrong code shows «الكود غلط، فاضل 2 محاولات»; `123456` → the order is resent with the same key and `phone_verification_token`, and the proof is saved.
  - 402 → «المتجر مش بياخد طلبات دلوقتي، جرّب تاني بعدين», cart intact. The message is in `role="alert"` and focused.
  - A filled honeypot → no request, the button shows the busy state.
- [ ] **Step 2:** Run `pnpm vitest run src/platform-ui/checkout`. Expected: FAIL.
- [ ] **Step 3:** Implement. Submit: `missingRequired` → `toOrderBody` → attach a saved proof (`readPhoneProof`) → `attemptKey(fingerprint(body))` → `placeOrder` → `nextStep`. `new_key` resends once with `forgetAttempt` first. `proof_expired` clears the proof and opens the dialog. Dialog: Radix `Dialog`, `otp/request` on open, countdown from `resend_in` (or `errors.retry_after`), one input (`inputMode="numeric"`, `autoComplete="one-time-code"`, pattern `\d{4,8}`, `dir="ltr"`), «تغيير الرقم» closes and focuses the phone, the masked number (`+20 100 ••• 4567`). Errors per spec §7 (code screen).
- [ ] **Step 4:** Run the tests, `pnpm typecheck`, `pnpm lint`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(checkout): place the order, error handling and phone code`.

### Task 6: Order page

**Files:**
- Create: `app/[locale]/[store]/orders/track/[token]/page.tsx` (shell: title, `noindex`, `noscript`, passes `token`, `placed: searchParams.placed === '1'`, `deviceId`, `whatsapp`)
- Create: `app/[locale]/[store]/track/[token]/page.tsx` (`redirect` to the localized `/orders/track/{token}`, keeping the query)
- Create: `src/platform-ui/order/order-view.tsx`, `src/platform-ui/order/order-steps.ts`, `src/platform-ui/order/copy.ts`
- Modify: `platform.css` (`.plt-order*`: status badge colours from `docs/frontend/README.en.md` §7, steps with gradient fill, skeleton)
- Test: `src/platform-ui/order/order-steps.test.ts`, `src/platform-ui/order/order-view.test.tsx`

**Interfaces:**
- Consumes: Task 2 (`trackOrder`, `answerConfirmation`).
- Produces: `orderSteps(order: Pick<PublicOrder, 'status' | 'timeline'>): { key: 'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered'; state: 'done' | 'current' | 'todo'; at: string | null }[]` and `endedAs(order): 'cancelled' | 'returned' | null`.

- [ ] **Step 1: Write the failing tests.** `order-steps.test.ts`: `shipped` with a timeline → first three `done`, `shipped` `current`, `delivered` `todo`, each `at` from the latest timeline entry of that status. `cancelled` after `confirmed` → steps stop at `confirmed` (`current`) and `endedAs` is `cancelled`. `order-view.test.tsx` (MSW):
  - `placed` → «شكرًا {name}، وصلنا طلبك!»; without it → «طلب رقم #10482». Number and date always shown.
  - Copy button writes the page URL to `navigator.clipboard` and announces «اتنسخ».
  - Amounts: `prepaid_amount > 0` → «مدفوع مقدمًا»; `due_amount: 0` → «مدفوع بالكامل» and no due amount; `total_amount` never labelled as due.
  - `confirmation_can_answer` → two buttons; decline asks «متأكد؟» first; the answer re-renders from the returned order; `late_answer` → «الطلب اتغيّر قبل ردك».
  - `returned_quantity > 0` → «اترجع {n}»; `points_earned > 0` → «+{n} نقطة بعد الاستلام».
  - Unknown token → «مش لاقيين الطلب ده. اتأكد من الرابط» and a home link. Network failure → message and «جرّب تاني» that refetches.
  - Steps are an `<ol>` with `aria-current="step"` on the current one.
- [ ] **Step 2:** Run `pnpm vitest run src/platform-ui/order`. Expected: FAIL.
- [ ] **Step 3:** Implement. The skeleton keeps the final layout's heights (no layout shift). Dates with `Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' })`.
- [ ] **Step 4:** Run the tests, `pnpm typecheck`, `pnpm lint`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(order): order page with status, steps, amounts and confirmation`.

### Task 7: End-to-end, budgets and the full check

**Files:**
- Create: `e2e/checkout.spec.ts`, `e2e/order-mock.ts` (browser-side `page.route` answers for `orders`, `otp/*`, `orders/track/*`, `shipping/regions`, like `e2e/quote-mock.ts`)
- Modify: `tooling/check-budgets.mjs` (default URLs add `/checkout` and `/orders/track/demo-token`)

- [ ] **Step 1: Write the e2e tests:** product page → add → cart → «إتمام الطلب» → fill name, phone, city, street → confirm → `/orders/track/demo-token?placed=1` shows the thanks and the number, and the header cart badge is gone. Missing street → error under it. Phone code: wrong then right. A route that aborts the first `POST /orders` then answers 201: same `Idempotency-Key` both times. 402 → the generic message, cart kept. Holiday store (mocked `store.holiday`) → closed message. `/track/demo-token` → `/orders/track/demo-token`. Cancelled order → steps stop, «ملغي» badge. Phone viewport 390×844: no horizontal scroll, the confirm button visible after scrolling. `/en/checkout` in English.
- [ ] **Step 2:** `API_MOCKING=true DEV_STORE=demo NEXT_PUBLIC_API_URL=https://mock.invalid/api/v1 STOREFRONT_REVALIDATE_SECRET=e2e-secret-e2e-secret-e2e-secret-0001 pnpm build && npx playwright test`. Expected: all pass (the existing 39 too).
- [ ] **Step 3:** `pnpm check`. Expected: PASS. Then `pnpm budgets` against a started production server. Expected: every page within JS 170 KB and CSS 25 KB.
- [ ] **Step 4:** Screenshot `/checkout` and the order page at 1366×900 and 390×844 and check them by eye against `docs/design/storefront/checkout.html` and `order-confirmed.html`.
- [ ] **Step 5:** Commit: `test(e2e): checkout and order page; budgets on both`.
