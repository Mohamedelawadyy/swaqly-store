# Frontend guide — Souqly API v1

The backend is API-only (JSON) and completely separate from the frontend. This guide has everything you need to build on it.

| File | What's in it |
|---|---|
| `README.md` | The general rules, all the endpoints, and the design |
| [`types.ts`](types.ts) | TypeScript types for every request and response. Since 25 November 2026 every pull request compiles it with `api-client.ts` under `tsc --noEmit --strict --target es2022 --lib es2022,dom`, TypeScript 7.0.2 (the CI job `types`), so both files always compile as they are |
| API documentation | `/docs/api` (an interactive page, Arabic with `?lang=ar`), and the Postman collection and curl commands in [`docs/api/`](../api/README.en.md): section 19 |
| [`api-client.ts`](api-client.ts) | A ready-made client built on `fetch` (copy it as is or use it as a reference) |
| Design | [`docs/design/`](../design/README.en.md): 69 screens as local HTML pages (section 23); nothing is published online |

---

## 1. The big picture

Three frontend apps talk to one API:

| App | Who uses it | How it identifies the store | Endpoints |
|---|---|---|---|
| **Dashboard** (control panel) | The merchant and their team | From the token (the user belongs to one store) | `/auth/*` and `/admin/*` |
| **Storefront** (the store's public site) | The customer | The `X-Store` header | `/storefront/*` |
| **Platform admin panel** (section 9) | Whoever runs the platform itself (platform administrators) | Doesn't belong to a store: it sees all stores | `/platform/*` |

**Base URL:** `{API_HOST}/api/v1` — locally: `http://127.0.0.1:8000/api/v1`

### Running the backend locally

```bash
composer install
php artisan migrate:fresh --seed   # بيعمل متجر تجريبي
php artisan storage:link           # عشان الصور المرفوعة تتفتح
php artisan serve
```

**The demo store:**
- Dashboard: `demo@souqly.test` / `password`
- Storefront: `X-Store: demo`
- It has 6 products, two categories, 4 orders in different statuses, a `WELCOME10` coupon, and 3 custom fields.

---

## 2. Rules that apply to every request

### Headers

| Header | When | Value |
|---|---|---|
| `Accept: application/json` | Always | — |
| `Authorization: Bearer {token}` | Dashboard | The token from login/register |
| `X-Store` | Storefront | The store slug (`demo`) **or** the domain the storefront is running on (`shop.example.com`) |
| `Accept-Language` | Always (since November 20) | The UI's language, `ar` or `en` (regional tags such as `ar-EG` are read as `ar`; any other language is ignored). It decides the language of every `message`; without it: the signed-in account's `locale`, then the store's `default_locale`, then the platform setting `accounts.default_locale` (`ar`). Every answer names the language it used in `Content-Language` — section 18 |
| `Idempotency-Key` | When creating an order (section 6); and since audit wave 1 on the dashboard's money and status writes: `POST /admin/orders/{id}/status`, `/returns`, `/exchange`, `/payments`, `/payments/{paymentId}/reverse` and `POST /admin/products` | A UUID, **one per user action and the same one on every retry** of it — section 22.3 |
| `X-Device-Id` | Storefront (since November 20) | A random id for the device (16–128 characters: English letters, digits, `-` `_`), **generated once and kept** (`localStorage`) and sent with every call. Limits are counted on it instead of the IP address — section 16.8 |

> In production the Storefront sends `window.location.hostname` in `X-Store`, and a fixed slug in development.
> CORS is open to all origins, and auth is by Bearer token (no cookies).

### Response shape (Envelope)

Every response has the same shape, **and the HTTP status is always correct**:

```jsonc
// نجاح
{ "success": true, "message": "OK", "data": { }, "errors": null, "code": null }

// قائمة بصفحات
{ "success": true, "message": "OK", "data": [ ], "errors": null, "code": null,
  "meta": { "current_page": 1, "per_page": 20, "total": 57, "last_page": 3 } }

// خطأ
{ "success": false, "message": "…", "data": null, "errors": { }, "code": "out_of_stock" }
```

- `message` is ready to show **as it is**, in the request's language (since November 20: Arabic in Modern Standard, or English — section 18). **Rely on `code`** (and on `errors.reason` where there is one) in your logic, never on the text.
- Pagination: `?page=2&per_page=20`.
- **Never depend on the order of keys inside an object** (since 25 November): an object the server stored (a `{ar, en}` name, settings, custom field values, theme documents, permissions) may come back with its keys in another order than you sent them, because the database orders them (shorter keys first). Read each key by its name, compare objects by their content and never as JSON text, and show a list built from an object in an order of your own (a `position`, a sorted key). Arrays keep their order — section 27.

### Errors

| HTTP | `code` | Meaning | What to do |
|---|---|---|---|
| 422 | `validation_failed` | Invalid data | `errors` = `{ "customer.phone": ["…"] }` — show each message under its field |
| 422 | `validation_failed` (`nul_character`, since 25 November) | A text in the request holds the NUL character (code 0, `\u0000`), in any field or key, the query string included | `errors` names each field; remove control characters from pasted text before sending — section 27 |
| 401 | `unauthenticated` | No token, or it has expired | Clear the token and go to login |
| 401 | `invalid_credentials` | Wrong email or password | A message on the login form |
| 429 | `too_many_attempts` | Too many failed login attempts: 5 for the same email from the same address, **or** 20 on the same account from any address (since November 20) — both platform settings | Show a countdown from `errors.retry_after` (seconds) |
| 422 | `invalid_reset_token` | Reset link is wrong or expired | Ask for a new link |
| 403 | `forbidden` | The staff member has no permission for this section (also: a manual discount or a different delivery price without the `pricing` permission). If it comes with `errors.permissions`: they tried to grant (through a role or directly) permissions they don't have. In the platform panel it comes with `errors.requires` | Hide the section in the first place based on `user.permissions` (or `admin.permissions` in the platform panel). Details and texts in section 14 |
| 409 | `role_in_use` | Deleting a role someone holds | `errors.staff` (store) or `errors.admins` (platform) = `[{id, name}]` — show them in a dialog (section 14) |
| 409 | `last_super_admin` | (Platform) Disabling, or removing "super admin" from, the last active super admin | Section 14.2 |
| 403 | `account_disabled` | (Platform) The admin account is disabled. **And since November 20 in the merchant dashboard too:** a deactivated team member (after a correct password) | Clear the token and go back to the login screen with a message (section 14.2 / 16.4) |
| 409 | `order_not_editable` | Editing the name / address / prepaid amount after the order has shipped | `errors.status` — hide the edit buttons after `processing` |
| 403 | `origin_not_allowed` | The dashboard is opened from an unregistered domain | A configuration error — check `DASHBOARD_ORIGINS` |
| 403 | `owner_protected` | Trying to edit/delete the store owner | — |
| 403 | `no_store` / `store_suspended` | Not allowed | An error page |
| 409 | `option_in_use` | Deleting an option that is used in a custom field | `errors.options` = `{ "القيمة": عدد العناصر }` (`{ "value": item count }`) |
| 422 | `custom_field_limit_reached` | Reached the technical ceiling (50 fields by default, platform setting `catalog.custom_fields.max_per_entity`). The plan limit comes before it as `402 plan_limit_reached` | Suggest archiving a field |
| 422 | `rejected` | The order was rejected as a bot | A generic message |
| 422 | `order_not_accepted` | The store does not accept orders from this customer | «تعذّر إتمام الطلب، برجاء التواصل مع المتجر» (The order could not be completed, please contact the store) — without giving any reason |
| 402 | `order_limit_reached` | The store has used up its plan's monthly order limit, and its plan's policy stops this order | **Storefront:** no details — a generic message «المتجر مش بياخد طلبات دلوقتي» (The store isn't taking orders right now) (section 6). **Dashboard:** `errors` = `{ limit, used, policy }` — section 5.7 |
| 422 | `import_invalid` | The customer import file is invalid | Show `message` and the required columns from `errors.expected_columns` |
| 404 | `not_found` | The item doesn't exist (or belongs to another store) | A 404 page |
| 404 | `store_not_found` | `X-Store` is unknown | A «المتجر غير موجود» (Store not found) page |
| 503 | `store_unavailable` | The store is suspended (and a closed one, since wave 2: `410 store_closed`, section 17.8) | A «المتجر غير متاح حاليًا» (Store currently unavailable) page |
| 422 | `product_unavailable` | A product was deleted/hidden | `errors.product_ids` — remove them from the cart |
| 422 | `variant_required` | A size/option must be chosen | `errors.product_id` |
| 422 | `out_of_stock` | The quantity isn't available | `errors.items[]` has `available` for each product — adjust the quantity |
| 422 | `coupon_invalid` | The coupon isn't valid | `message` contains the reason |
| 422 | `payment_method_unavailable` | The payment method is turned off | — |
| 409 | `invalid_status_transition` | A status change that isn't allowed | `errors.allowed` — refresh the order |
| 429 | `too_many_requests` | Too many calls (the per-minute limits are platform settings: the `limits` group, section 9). On the storefront since November 20 they are counted per device (`X-Device-Id`) and per phone number, with the address as a wide outer bound (section 16.8) | Wait and try again |
| 401 | `review_identity_required` | A review without a customer token or a `tracking_token` | **Don't log out**: show «ادخل حسابك أو افتح رابط طلبك» (Log in to your account or open your order link) (section 13) |
| 403 | `reviews_disabled` · `review_not_allowed` · `review_purchase_required` · `review_photos_disabled` | Reviewing isn't available (the store turned it off / the customer is blocked / they haven't received the product / photos are turned off) | Full error table in section 13 |
| 409 | `review_exists` · `review_not_editable` · `review_not_yours` · `invalid_review_status` | A conflict in reviews | Section 13 |
| 422 | `review_own` | Voting on or reporting your own review | Hide both buttons on the author's own review |
| 429 | `review_limit_reached` | Too many reviews in a day, or too many photos uploaded without a review | Section 13 |
| 401 | `review_sign_in_required` | (Reviews, since November 20) A tracking link (`tracking_token`) used for a customer who **has an account** (a password): writing, `reviewable`, photos, editing, deleting | **Don't log out** and don't show the form: send the shopper to sign in («ادخل حسابك عشان تكمّل» (Sign in to your account to continue)), come back to the same page, and repeat the call with the customer token (section 15) |
| 409 | `order_status_changed` | A scheduled job (closing shipped orders / expiring pending ones) found the order changed in the meantime and left it as it is; `errors.status` = its status now | Dashboard calls don't get it today; if it ever arrives, refresh the order as for `invalid_status_transition` |
| 429 | `otp_limit_reached` | Too many verification codes for this number: 5 an hour in one store, **or** 10 an hour across all stores together (since November 20, with `errors.retry_after`) | «طلبت أكواد كتير للرقم ده، جرّب بعد ساعة» (Too many codes for this number, try again in an hour) — a countdown if `retry_after` is there |
| 503 | `email_not_sent` | (Dashboard, since November 20) `POST /auth/email/resend` couldn't send the email | «ما قدرناش نبعت الإيميل دلوقتي، جرّب كمان شوية» (We couldn't send the email right now, try again shortly) + a retry button |
| 409 / 422 | `payment_not_allowed` · `payment_exceeds_due` · `refund_exceeds_due` · `payment_already_reversed` · `payment_not_reversible` | (Since November 20) The order's money record: receiving after shipping (since 22 November allowed on a delivered order with something left to collect), more than is left, a refund above what is owed back, reversing a line already reversed or one that cannot be (since 22 November also an exchange line) | Sections 16.2 and 21.2 |
| 409 | `stock_changed` · `stock_insufficient` | (Since November 20) The stock changed since it was read, or the adjustment would take it below zero; `errors.current_stock_quantity` | Show the current number and ask to confirm — section 16.5 |
| 409 | `return_window_passed` | (Since November 20) "Returned" on an order delivered longer ago than the return window (30 days by default); `errors` = `{ delivered_at, return_window_days, window_closed_at }` | Section 16.6 |
| 401 / 422 / 409 / 403 | `two_factor_challenge_expired` · `invalid_two_factor_code` · `two_factor_already_enabled` · `two_factor_not_pending` · `two_factor_not_enabled` · `two_factor_setup_required` · `two_factor_required_by_platform` | (Since November 20) Two-step sign-in | Section 16.9 |
| 409 / 422 | `duplicate_payment_reference` · `payment_exceeds_balance` · `invoice_has_payments` · `confirmation_required` | (Platform panel, since November 20) Paying invoices, and a plan change that reduces what stores get (since 22 November also an add-on change or a refresh of its holders) | Sections 16.10, 16.12 and 21.7 |
| 409 / 410 / 403 / 402 / 422 / 404 | `store_winding_down` · `store_closed` · `store_on_holiday` · `terms_acceptance_required` · `terms_version_mismatch` · `message_allowance_reached` · `store_email_unverified` · `customer_merged` · `return_not_allowed` · `return_lines_invalid` · `coupon_first_order_only` · `coupon_used_up_for_customer` · … | (Wave 2, 26 codes) store statuses, holiday, terms, messages, the merged customer, partial returns, coupons, above the plan, closing, privacy | The full table and suggested texts in section 17.17 |
| 409 / 404 / 422 | `conflict` · `not_found` · `out_of_range` · `idempotency_key_conflict` · `idempotency_key_in_progress` | (Since audit wave 1) Another request created the same thing a moment earlier; a malformed id in the URL (404, never 500); a number too large to store; an `Idempotency-Key` reused for a different request, or its first request still running | Section 22.4 and 22.14 |
| 500 | `server_error` | A server error | A generic message |

### Money — the most important rule

All amounts are **integers in the currency's smallest unit**: `25000` = `250.00 ج.م` (EGP 250.00).

- For display: `formatMoney(25000, 'EGP', 'ar')` (in `api-client.ts`).
- For sending from a form: `toMinorUnits('250.50', 'EGP')` → `25050`.
- **Never** calculate a total, discount, or shipping in the browser — it all comes from `/checkout/quote`.

### Translated fields

- **Dashboard:** receives and sends an object: `"name": { "ar": "قميص", "en": "Shirt" }` — at least one language is required. Use `translate(value, locale)` for display.
- **Storefront:** the text arrives ready in the request's language: `"name": "قميص"`.
- Categories and custom fields have both: `name` (object) and `name_text` / `label_text` (ready for display).

### Partial updates (PATCH)

Every `PATCH` is partial: send only the fields that change. One exception: `variants` on a product — if sent, it **replaces** the whole list (items with an `id` are updated, items without an `id` are added, and items that are missing are deleted).

---

## 3. Registration and login

| Method | Path | Description |
|---|---|---|
| GET | `/platform/blueprints` | Business types for the registration screen (since 26 November each with `capabilities`, its preset: section 28) |
| GET | `/platform/slug-availability?slug=` | Check the domain name's availability as they type |
| GET | `/platform/terms` | (Wave 2, public) the platform's terms in force `{ version, url }` — section 17.9 |
| POST | `/auth/register` | Create a store + its owner's account → `Session`. **Since wave 2** it needs `accept_terms: true` and `terms_version` (from `/platform/terms`), otherwise `422` — section 17.9 |
| POST | `/auth/login` | `{email, password}` → `Session` |
| GET | `/auth/me` | The current user and store |
| PATCH | `/auth/me` | `{name?, phone?, locale?}` — their own name, mobile and (since November 20) language `ar` / `en`: their emails, and messages when no `Accept-Language` is sent. Answers like `/auth/me`, with the message "Your settings are saved." — section 18 |
| POST | `/auth/logout` | Revoke the current token |
| POST | `/auth/logout-all` | Log out of all devices |
| POST | `/auth/refresh` | A new token in place of the current one (the old one is revoked) |
| POST | `/auth/change-password` | `{current_password, password}` — logs out the other devices |
| POST | `/auth/forgot-password` | `{email}` — always responds with success |
| POST | `/auth/reset-password` | `{email, token, password}` — logs out all devices |
| POST | `/auth/email/resend` | Resend the verification email |
| GET | `/auth/email/verify/{id}/{hash}` | A signed link — the frontend doesn't build it, it receives it ready (see below) |
| POST | `/auth/2fa/verify` | (Since November 20, no token) `{challenge, code}` or `{challenge, recovery_code}` → `Session` — the second step of signing in |
| POST | `/auth/2fa/setup` · `/auth/2fa/confirm` | Turning two-step sign-in on: a new secret → `{code}` the first code → the recovery codes (once) |
| POST | `/auth/2fa/disable` · `/auth/2fa/recovery-codes` | `{password, code}` (or `recovery_code`) — turn it off, or get new recovery codes. Screens and errors in section 16.9 |

`Session` = `{ two_factor_required: false, token, token_type, expires_at, user, store }`. Store the token, and call `/auth/me` every time the app opens. **Since November 20:** if the account has two-step sign-in on, `login` answers `200` with `{ two_factor_required: true, challenge, challenge_expires_at, methods }` **and no token**: open the code screen and call `/auth/2fa/verify` (section 16.9). Check `two_factor_required` before looking for `token`.

`user` (in login, `/auth/me` and `/admin/staff`) = `{ id, name, email, email_verified, phone, role, locale, status, disabled_at, permissions, direct_permissions, roles }` (`status`: `active` / `disabled`, since November 20, and `disabled_over_limit` since wave 2: section 17.6; and `/auth/me` now also carries `two_factor`: section 16.9; and `locale` since November 20: section 18). **`permissions` is the effective permissions** (their direct permissions + the permissions of all their roles), `direct_permissions` is only what was granted to them directly, and `roles` = `[{id, name}]`. For the store owner the last two are `[]`. (Section 14)

**Token lifetime:** 30 days by default (`expires_at`; platform setting `accounts.sessions.merchant_days`, and if `0`, `expires_at` comes as `null` = until sign-out). Before it expires call `/auth/refresh` and store the new token. If you get 401 `unauthenticated`, go to login.

**Password:** at least 8 characters, containing letters and numbers.

**Login lockout:** 5 failed attempts for the same email from the same IP = a 15-minute lockout (`too_many_attempts`). Both numbers are defaults (platform settings `accounts.login.*`): rely on `errors.retry_after`, not a fixed number.

**Two pages that must be built in the dashboard** (the email links open them):

| Page | The link that arrives in the email | What it does |
|---|---|---|
| `/reset-password` | `?token=…&email=…` | A new-password form → `POST /auth/reset-password` |
| `/verify-email` | `?url={signed API link}` | Do a `GET` on the `url` value exactly as it is, and show success or failure |

Email verification is **not required** for using the app at the moment; show a notice if `user.email_verified` is `false`. (Since wave 2 shoppers' verification codes need the store owner's email to be verified — `messaging_blocked_reason`, section 17.11.)

### Permissions

`user.permissions` is a list from (12): `products` · `orders` · `customers` · `coupons` · `custom_fields` · `loyalty` · `pricing` · `payments` · `reviews` · `themes` · `settings` · `staff`. (**`themes` is new since November 20:** design, the theme library and the media library — section 20.) (**`payments` is new since November 20:** recording money received and refunded on an order, and reversing it — section 16.2. Existing staff **don't** have it until it is granted to them.)

- **Since November 19 there are roles:** a staff member holds one or more roles + their own permissions, and `user.permissions` is now the **effective** set (the union of both, in the order of this list). Base all the dashboard's hiding and showing on it as before; don't assemble it from `roles` yourself. The Arabic names of the permissions come from `GET /admin/permissions`. Details in **section 14**.
- The store owner (`role: owner`) has everything. This is a flag on the account, not a role: it can't be removed, and the store can never lock out its owner.
- **`reviews`** (new): the whole "Reviews" section (reading, publishing, rejecting, hiding, replying, and adding a review by hand). The review settings themselves fall under `settings`. Existing staff **don't** have this permission until it is granted to them. Details in section 13.
- Each permission covers viewing and editing its section. `products` includes categories and image uploads, `settings` includes the audit log, the store's invoices, payment claims and plan-change previews (and since wave 2 the above-the-plan's-limits screen), and `loyalty` is for adding to and deducting from customers' credit and points. Exports need their area's permission (`orders` / `customers` / `products`), and privacy requests `customers`.
- **`pricing` is not a section**: it is permission for the staff member to give a **manual discount** or a **different delivery price** in "New order" (`POST /admin/orders` and `POST /admin/orders/quote`). A staff member with only `orders` can record a normal order, but can't change the price. (**Since November 20** a deposit needs `payments` too.) See the orders section.
- Available to the whole team without a permission: the home page, `GET /admin/store`, `GET /admin/billing`, `GET /admin/categories`, `GET /admin/custom-fields`. For the store owner only (`403 owner_only` for others, since wave 2): accepting the terms, confirming their phone, and asking to close the store (section 17).
- **Hide** sections that aren't in the list — the API responds 403 `forbidden` to them.

**The Blueprint decides the dashboard's shape:** `store.modules` is the list of enabled sections (`catalog`, `variants`, `orders`, `customers`, `coupons`, `shipping`, `delivery`). Build the sidebar from it, and hide the sizes/options section in the product form if `variants` isn't there. `store.default_product_type` is the default type for a new product.

---

## 4. Dashboard endpoints

They are all under `/admin` and require `Authorization`.

### Home

| Method | Path | Description |
|---|---|---|
| GET | `/admin/dashboard` | All the screen's data in one call: `today`, `last_7_days`, `last_30_days`, `pending_orders`, `orders_needing_closing`, `refunds_overdue`, `refund_overdue_days`, `low_stock_at`, `reviews_pending`, `products_count`, `loyalty`, `sales_by_day` (14 days by default, `?chart_days=`), `orders_by_status`, `low_stock_products`, `recent_orders`, and `timezone` (wave 2: the days are on the store's clock, section 17.5) |

- **`orders_needing_closing`** (number): orders that have been sitting at "Shipped" longer than the platform's alert period (14 days by default). If it's greater than zero, show an alert card «عندك N طلب مشحون من فترة: اتسلّم ولا رجع؟» (You have N orders shipped a while ago: delivered or returned?) and link it to `GET /admin/orders?needs_closing=1`. It is always zero if the platform has turned the alert off.
- **`refunds_overdue`** (number, since November 20): cancelled or returned orders still owing the customer money (`refund_status` = `due` or `partly_refunded`) for more than `refund_overdue_days` days (the store setting `settings.orders.refund_overdue_days`, default 3). If it's greater than zero, show a red card «عندك N طلب متأخر رد فلوسه (أكتر من {refund_overdue_days} أيام)» (You have N orders whose refund is overdue (more than {refund_overdue_days} days)) and link it to `GET /admin/orders?refund_overdue=1`. Section 16.3.
- **`low_stock_at`** (number): this store's low-stock threshold (`settings.catalog.low_stock_at`, default 5). Write the heading from it («مخزونها 5 أو أقل» (Stock of 5 or less)) instead of a fixed number. `low_stock_products` are the **listed** products whose stock is tracked and at or below the threshold (on the product or on any size), up to 10.
- **`reviews_pending`** (number or `null`): reviews waiting for the store to moderate them (`status = pending`). If it's greater than zero, show a card «عندك N تقييم مستني مراجعة» (You have N reviews waiting for moderation) and link it to `GET /admin/reviews?status=pending`, and use the same number as a badge on "Reviews" in the sidebar. It comes as **`null`** for a staff member without the `reviews` permission: hide the card. (Section 13)
- **`?chart_days=`** (new November 19): the number of days in `sales_by_day`, from 7 to 90 (`422` outside), default 14. The screen chooses: put a «7 أيام / 14 يوم / 30 يوم / 90 يوم» (7 / 14 / 30 / 90 days) choice above the chart and request `GET /admin/dashboard?chart_days=30`, and remember the user's choice in the browser. The other numbers (`today`, `last_7_days`, `last_30_days`, `orders_by_status`) aren't affected.

### Store and settings

| Method | Path | Description |
|---|---|---|
| GET | `/admin/store` | The store's data (since wave 2 also its status and why, the trial and the owner's phone, the terms, why messages are blocked, the holiday, the time zone, and `return_window_days` — section 17) |
| PATCH | `/admin/store` | `name`, `default_locale`, `settings` — settings are merged, send only the section that changes |
| GET | `/admin/store/capabilities` | (Since 26 November, any team member) What the store's business uses: every capability, on or off, and why — section 28 |
| PATCH | `/admin/store/capabilities` | (`settings`) `{ capabilities: { key: "on" \| "off" }, reason }` — switch capabilities; nothing is deleted — section 28 |
| GET | `/admin/store/capabilities/history` | Capability switches (`kind=capability`) or business type changes (`kind=blueprint`), newest first — section 28 |
| POST | `/admin/store/blueprint` | (The store owner only) Change the business type, or preview the change with `dry_run` — section 28.3 |

`settings`: `branding` (`logo_url`, `primary_color` in `#RRGGBB` form) · `contact` (`phone`, `whatsapp`, `email`) · `shipping` (`flat_rate_amount`, `free_over_amount`) · `checkout` (`cod_enabled`, `phone_verification`: `off` / `new_and_risky` / `always`) · `orders` · `risk` · `catalog` (table below) · `reviews` (13 review settings: the table is in section 13) · `loyalty` (`points.*`, `referrals.*`: section 5.6) · `timezone` and `holiday` (wave 2, section 17.5).

**Order, risk and stock settings** — all changed by the **merchant** (the `settings` permission) through `PATCH /admin/store`, at any time, and they take effect immediately. `GET /admin/store` always returns them with their current value (the default if the merchant hasn't changed it):

| Key | Meaning | Default | Limits | In the UI |
|---|---|---|---|---|
| `settings.orders.pending_expires_after_hours` | A storefront order that stays `pending` this long is cancelled automatically | `48` | 1–720 hours, or **`null` = never cancelled** | A number + unit (hours/days, maximum 30 days) with a **"Never"** option that sends `null` |
| `settings.orders.first_number` | The store's first order number (orders after it count up from it) | `1001` | 1–1,000,000,000 · **before the first order only** | A number. After the first order show it read-only (locked) with «بيتحدد قبل أول طلب بس» (Set before the first order only) next to it |
| `settings.orders.refund_overdue_days` | (New November 20) Money owed back to a customer for more than this many days (since the cancellation or return) counts as "overdue" on the home page and in the filter | `3` | 1–60 days | A number + "days" |
| `settings.timezone` | (Wave 2) the store's clock: the home page, date filters, coupon dates and the monthly referral limit run on it | `"Africa/Cairo"` | A time-zone name (otherwise → `422`) | A searchable zone list |
| `settings.holiday.*` | (Wave 2) holiday mode: `enabled`, `until` (the date back), `message.ar/en`, `stop_orders` | Off | `until` after today; the message up to 500 | A "holiday" card (section 17.5) |
| `settings.risk.window_orders` | The risk flag is calculated over how many of the customer's last finished orders | `10` | 3–100 | A number |
| `settings.risk.high_min_refused` | "High" needs at least how many refusals… | `2` | 1–20 | A number |
| `settings.risk.high_min_refused_percent` | …and they must be at least this share of the counted orders | `50` | 1–100 (%) | A number or slider |
| `settings.catalog.low_stock_at` | The home page alerts on a product whose stock is this number or less | `5` | 0–10000 (`0` = only sold-out ones) | A number |

- The `risk.*` and `catalog.low_stock_at` keys **can't be sent as `null`** (422); `pending_expires_after_hours` is the only one where `null` means something.
- **Since audit wave 1** nothing here means "off" by `null` any more: `pending_expires_after_hours` became `settings.orders.pending_expiry` = `{ mode: after_hours | never, hours }`, and `shipping.free_over_amount` became `shipping.free_shipping` = `{ mode: over_amount | none, over_amount }` (the old keys are still shown and accepted for one release; `null` → the off mode). `contact.phone` / `whatsapp` must be real numbers. Section 22.7.
- **`orders.first_number` after the first order:** any different value → `422` on `settings.orders.first_number` ("Order numbers can only be changed before the first order."). Sending the current value is fine, so the form can send the whole `orders` section as normal. Tell whether there are orders from `GET /admin/orders?per_page=1` (`meta.total`).
- Next to the risk settings, show a sentence explaining the rule with the current numbers: «عالية = رفض {high_min_refused} أو أكتر، وهم {high_min_refused_percent}% أو أكتر من آخر {window_orders} طلبات» (High = {high_min_refused} or more refusals, making up {high_min_refused_percent}% or more of the last {window_orders} orders).
- Changing the risk settings changes every customer's flag immediately (it is calculated at read time, not stored).
- Two periods are **not** up to the merchant: the alert and closing of shipped orders (`shipped_orders.*`) belong to the platform admin — section 9.

### Staff and audit log

| Method | Path | Permission | Description |
|---|---|---|---|
| GET | `/admin/staff` | `staff` | The whole team (store owner first), each with `roles`, `direct_permissions` and the effective `permissions` (since wave 2 possibly `status: "disabled_over_limit"`: section 17.6) |
| POST | `/admin/staff` | `staff` | `{name, email, password, phone?, role_ids?, permissions?}` — **`permissions` is now optional** (it used to be required even if empty) |
| PATCH | `/admin/staff/{id}` | `staff` | `name`, `phone`, `role_ids[]`, `permissions[]` (each list replaces itself if sent) |
| DELETE | `/admin/staff/{id}` | `staff` | **Since November 20: deactivate, not delete** — logged out of all their devices, kept in the records under their name, and answers the `User` with `status: "disabled"` (section 16.4) |
| POST | `/admin/staff/{id}/reactivate` | `staff` | (New November 20) Brings a deactivated member back, with no permissions and no roles; `402 plan_limit_reached` if the plan is full |
| GET | `/admin/permissions` | `staff` | The 12 permissions with their Arabic and English names (section 14) |
| GET · POST | `/admin/roles` | `staff` | The store's roles (section 14) |
| PATCH · DELETE | `/admin/roles/{id}` | `staff` | Edit and delete a role (section 14) |
| GET | `/admin/audit-log` | `settings` | Filters: `user_id`, `action`, `from`, `to` |

- The store owner can't be edited from here (`owner_protected`).
- Roles and the "don't grant more than you have" rules are in **section 14**.
- The **audit log** is recorded automatically for every successful change in the dashboard + logins and password changes. `action` looks like `POST admin/orders/{id}/status` or `auth.login`. Build a dictionary in the frontend that turns them into readable sentences.

### Products and categories

| Method | Path | Description |
|---|---|---|
| GET | `/admin/products` | Filters: `search`, `status`, `type`, `category_id`, `sort` (`newest`/`oldest`/`price_asc`/`price_desc`), `page`, `per_page` |
| POST | `/admin/products` | Create — required: `name`, `price_amount` |
| GET | `/admin/products/{id}` | — |
| PATCH | `/admin/products/{id}` | Partial update |
| DELETE | `/admin/products/{id}` | Delete (soft delete — old orders aren't affected) |
| GET | `/admin/categories` | A flat list — build the tree with `parent_id` |
| POST · PATCH · DELETE | `/admin/categories[/{id}]` | — |
| POST | `/admin/media` | Upload an image (`multipart`, field `file`, up to 4MB) → `{url, path}`, and since November 20 the whole media item with its `id` (section 20) |
| GET | `/admin/exports/products` | (Wave 2, permission `products`) a CSV file with the same filters + `from` / `to` — section 17.12 |

- Stock: `stock_quantity: null` = not tracked (always available). If the product has variants, stock is calculated from the variants. **Since November 20** tracked stock isn't changed by `stock_quantity` alone in a `PATCH`: send `stock_adjustment` (+5 / −2) or `stock_quantity` together with `expected_stock_quantity` (the number the merchant was looking at) — section 16.5.
- The `slug` is generated automatically from the name if you don't send it.
- The currency is taken from the store; don't send it.
- Images: upload with `/admin/media` (JPG / PNG / WebP, up to 4MB and 6000px by default — platform settings `catalog.images.*`) and put the returned `url` in `images[]`.
- **Any field holding an image link** (`images[]`, `image_url`, `logo_url`, and custom `image` / `url` fields) accepts only `https` or links returned by `/admin/media`.
- Filtering by custom fields: `?fields[material]=cotton` (see the custom fields section).
- Every product (`AdminProduct`) has **`rating`**: `{ average, count, breakdown }` from **published** reviews only. It is always present here (even if the store has reviews turned off), with `count: 0` if there are none. Read-only: not sent on create or update. Show it as a "Rating" column in the products list and as a link to `GET /admin/reviews?product_id=`. Since wave 2 it also has `plan_status` (`active` / `paused_over_limit`) and `plan_paused_at`: a product paused above the plan's limit is not on the storefront (section 17.6).

### Custom fields

The merchant defines extra fields, and the frontend **renders them dynamically** according to `type`.

| Method | Path | Description |
|---|---|---|
| GET | `/admin/custom-fields?entity=product` | `entity`: `product` / `order` / `customer` · `include_archived=1` |
| POST | `/admin/custom-fields` | See `CustomFieldInput` in `types.ts` |
| PATCH | `/admin/custom-fields/{id}` | `entity`, `key` and `type` can't change after creation |
| DELETE | `/admin/custom-fields/{id}` | **Archive** (values are kept, and it comes back with restore) |
| DELETE | `/admin/custom-fields/{id}?force=1` | Refused since 22 November (`422 custom_field_purge_not_allowed`): a field is only archived, never deleted for good (section 21.5) |
| POST | `/admin/custom-fields/{id}/restore` | Unarchive |

**Types (12):**

| `type` | Input | Value | Constraints (`rules`) |
|---|---|---|---|
| `text` | Text input | string | `min_length`, `max_length` |
| `textarea` | textarea | string | `min_length`, `max_length` |
| `number` | Number input | number | `min`, `max` |
| `boolean` | checkbox / switch | boolean | — |
| `select` | select / radio from `options[]` | `option.value` | — |
| `multiselect` | checkboxes / multi-select | `string[]` | — |
| `date` | date picker | `YYYY-MM-DD` | `min_date`, `max_date` |
| `url` | Link input | An `https` link | — |
| `email` | Email input | string | — |
| `phone` | Phone input | string | — |
| `color` | color picker | `#RRGGBB` | — |
| `image` | Image upload via `/admin/media` | The returned `url` | — |

**Properties of each field** (all in `CustomField`):

| Property | What the frontend does with it |
|---|---|
| `label_text` / `placeholder_text` / `help_text_text` | The field's label, the placeholder, and help text under it |
| `rules` | Apply them as `min` / `max` / `maxlength` on the input (the server validates too) |
| `default_value` | Pre-fill new forms with it |
| `group_text` | Fields with the same group are rendered under one heading |
| `is_required` | Required marker |
| `position` | The order |
| `category_ids` | (Product fields) If not empty, show the field only when the product is in one of these categories |
| `is_filterable` | The field appears in the store's filters (available for `select` / `multiselect` / `boolean`) |
| `archived_at` | Archived — not rendered in forms. With `archived_reason` (wave 2): `none` · `merchant` (you archived it) · `over_limit` (above the plan's limit, comes back by itself) |

Values are sent and returned in `custom_fields: { "{key}": value }`. Validation errors come back on `custom_fields.{key}`.

- `entity: product` → the "Your store's fields" section in the product form, and they show as specifications on the product page.
- `entity: order` + `show_on_storefront` → **extra questions at checkout** (example: «ميعاد التوصيل المفضل» (Preferred delivery time)).
- `entity: customer` → in the customer profile, sent with `PATCH /admin/customers/{id}`.

**On the order screen** show `order.custom_field_entries` (not `custom_fields`): it has `label_text` and `value_text` as they were at order time, even if the merchant later changed or archived the field.

**Deleting an option from a list:** if items use it, the API responds 409 `option_in_use` with the number of items. Renaming an option is always allowed.

**A new store comes with ready-made fields** according to its business type (for example «الخامة» (Material) and «الفئة» (Category) for clothing), and the merchant can edit or archive them.

**Limits:** the plan limit `max_custom_fields` for active fields per entity (3 Free / 10 Basic / 20 Growth / unlimited Pro, responding `402 plan_limit_reached`), a technical ceiling of 50 above that, and 100 options per list.

### Orders

| Method | Path | Description |
|---|---|---|
| GET | `/admin/orders` | Filters: `search` (number/name/mobile), `status`, `payment_status`, `source`, `customer_id`, `requires_review`, `needs_closing`, `close_reason`, `refund_status`, `refund_overdue` (since November 20), `return_status` (`none` / `partial` / `full`, wave 2), `from`, `to` (`YYYY-MM-DD`, on the store's day) |
| GET | `/admin/orders/{id}` | Details + `items` + `timeline` + `payments` (the money record, since November 20) |
| POST | `/admin/orders/quote` | Price the "New order" form before saving: `{items, coupon_code?, manual_discount_amount?, shipping_amount?}` |
| POST | `/admin/orders` | An order taken over WhatsApp/phone — the same body as checkout + `source` + the merchant fields (below). If the store's plan is `block_all` and the cycle's orders are used up → `402 order_limit_reached` with `{ limit, used, policy }` (section 5.7). With `block_storefront`, recording from here works as normal |
| PATCH | `/admin/orders/{id}` | `notes` always · `customer_name`, `shipping_address`, `prepaid_amount`, `prepaid_method`, `prepaid_note` until the order ships |
| POST | `/admin/orders/{id}/status` | `{status, note?, reason?}` — `reason` is **required** with `cancelled` and `returned` since wave 2 (section 17.3) |
| GET | `/admin/orders/{id}/payments` | (Since November 20, `orders`) The order's money record: `{ order: {…the numbers}, payments: [...] }` |
| POST | `/admin/orders/{id}/payments` | (`orders` **and** `payments`) `{kind: received\|refunded, amount, method, reference?, note?}` — section 16.2 |
| POST | `/admin/orders/{id}/payments/{paymentId}/reverse` | (`orders` **and** `payments`) `{reason}` — reverse a line recorded by mistake |
| POST | `/admin/orders/{id}/returns` | (Wave 2, `orders`) a partial or full return of a delivered order: `{lines, reason, restock, note?}` — section 17.2 |
| POST | `/admin/orders/{id}/exchange` | (Wave 2, `orders`) an exchange: the pieces come back and a new, linked order — section 17.2 |
| GET | `/admin/exports/orders` | (Wave 2, `orders`) a CSV file with the list's filters — section 17.12 |

**Order lifecycle:**

```
pending ──► confirmed ──► processing ──► shipped ──► delivered ──► returned
   │            │              │            │
   └────────────┴──────────────┴─► cancelled └─► returned
```

- **Don't hard-code this lifecycle in the frontend.** Every order comes with `allowed_transitions` — render a button only for each status in it.
- `cancelled` restores stock automatically. `delivered` makes a cash-on-delivery order `paid`. **Since November 20:** `confirmed` may answer `402 order_limit_reached` under a blocking limit policy (section 16.6), `delivered → returned` after the return window → `409 return_window_passed`, and marking a cash-on-delivery order "Delivered" **by a person** records a "collected at the door" line for the amount collected. **Since wave 2:** partial returns and exchanges have their own endpoints (section 17.2), and `delivered → returned` brings every remaining piece back in one return record.
- `customer.cod_risk` (`new` / `low` / `medium` / `high`): an indicator of the risk of refusing delivery, based on the customer's **most recent** orders with the store (the rule is in the customers section). Show it clearly next to the customer's name — this is a key feature for the merchant.

**New order fields (`AdminOrder`)**

| Field | Meaning | In the UI |
|---|---|---|
| `prepaid_amount` · `prepaid_method` · `prepaid_note` | Money the merchant received before delivery (a deposit or the full amount), how it arrived, and a note | A «مدفوع مقدمًا» (Prepaid) line in the order summary |
| `due_amount` | **Amount to collect** = `total_amount − credit_amount − prepaid_amount − collected_amount` (never below zero; `collected_amount` since 22 November: section 21.2) | This is the courier's number. If zero, show «مدفوع بالكامل — لا يوجد تحصيل» (Fully paid — nothing to collect) |
| `manual_discount_amount` · `manual_discount_reason` | The manual part of `discount_amount` and its reason. `discount_amount` = coupon/referral discount + manual | A «خصم خاص» (Special discount) line with the reason |
| `close_reason` | Reason for cancellation or return (`null` if not recorded) | Next to the «ملغي» (Cancelled) / «مرتجع» (Returned) status |
| `refund_due_amount` | **Amount to refund** to the customer after cancellation or return = everything recorded as received (since November 20). Zero = none | A clear alert «مطلوب رد X للعميل» (X must be refunded to the customer). The platform doesn't move money: the merchant refunds and records the refund (section 16.2) |
| `refunded_amount` · `refund_outstanding_amount` · `refund_status` | (Since November 20, **always present**) What was handed back so far, what is left, and the state: `none` / `due` / `partly_refunded` / `refunded` | A state badge next to "to refund" (names and colours in section 16.15), and «اترد X من Y» (X of Y refunded) |
| `confirmed_at` · `delivered_at` | (Since November 20, **always present**, `null` if it didn't happen) When it was confirmed (kept as the order moves on) and delivered (kept if it is returned) | Two lines in the order details («اتأكد في …» (Confirmed on …) and «اتسلّم في …» (Delivered on …)) |
| `payments` | (Details only) The money record's lines, oldest first (`OrderPayment`) | The "Money" table on the order page (section 16.2) |
| `status_changed_at` | When the order entered its current status (may be `null` for an old order) | «مشحون من 16 يوم» (Shipped 16 days ago) |
| `needs_closing` | `true` when the order has been at `shipped` longer than the platform's alert period | A «محتاج قفل» (Needs closing) flag on the row + «تم التسليم» (Delivered) / «مرتجع» (Returned) buttons |
| `return_status` · `returned_amount` · `returns` · `exchange_for_order_id` · `exchanged_by_order_id` | (Wave 2, **always present** except `returns`, detail only) what came back from the order, its net, the returns record, and the order linked by an exchange; and in `items[]`: `returned_quantity` and `returnable_quantity` | A "partly returned" badge and a "returns" table (section 17.2) |

**Prepaid (deposit or full payment)**

- Only the merchant records it: at creation (`POST /admin/orders`) or afterwards (`PATCH /admin/orders/{id}`) with `prepaid_amount` (in the smallest unit), `prepaid_method` and `prepaid_note` (up to 300 characters). **Since November 20 it needs the `payments` permission too** (`403 forbidden` without it), and every change writes a line on the money record: a higher amount the same way = a line for the difference; any other change = a reversal of what was recorded (reason "Corrected through the order form") + a new line. The clearer way for money that arrives after creation: `POST /admin/orders/{id}/payments` (section 16.2).
- `prepaid_method`: `instapay` إنستاباي (InstaPay) · `wallet` محفظة (Wallet) · `bank_transfer` تحويل بنكي (Bank transfer) · `cash` كاش (Cash) · `card` كارت (Card) · `other` أخرى (Other) (or `null`).
- **Since wave 2** an amount larger than `total_amount − credit_amount` **is refused** (`422` on `prepaid_amount`, the message states the limit) instead of being clipped: show the limit next to the field (section 17.15).
- When `due_amount` reaches zero before delivery, `payment_status` becomes `paid`; otherwise it stays `unpaid` until delivery. (Since 22 November `payment_status` is worked out from the money record, the same rule for every status: section 21.2.)
- A `PATCH` with `prepaid_amount: 0` removes the prepayment (and the method and note with it), and `payment_status` goes back to `unpaid` (unless credit covers the whole order).
- Editing is only available in `pending` / `confirmed` / `processing`. After shipping: `409 order_not_editable` (with `errors.status`) — the courier has already left with the amount.
- The storefront silently ignores these fields (don't send them from the storefront).
- On cancellation or return when the merchant is holding money: `refund_due_amount` is set and `payment_status = "refunded"`:

| Transition | `refund_due_amount` |
|---|---|
| Cancellation before shipping, or `shipped → returned` | `prepaid_amount` |
| `delivered → returned` | Everything recorded as received (prepaid + at the door if a person marked it "Delivered"); since November 20 it is worked out from the money record, and an order delivered automatically has no at-the-door line |

Credit (`credit_amount`) goes back to the customer's wallet automatically and is not included in this number. **Since November 20** the refund itself is recorded (`kind: refunded`), and it changes `refunded_amount` and `refund_status` (section 16.2).

**A price agreed by hand (manual discount / different delivery price)** — the **`pricing`** permission

- In `POST /admin/orders` and `POST /admin/orders/quote` only:
  - `manual_discount_amount`: a discount on top of the coupon. The maximum is `subtotal − coupon discount`; anything more gives `422` on the field.
  - `manual_discount_reason`: **required** when the amount is greater than zero (up to 300 characters), and saved on the order.
  - `shipping_amount`: replaces the store's delivery price for this order. `0` is allowed (free delivery).
- The quote returns `manual_discount_amount` too (inside `discount_amount`), and the total is calculated with it: re-price with the quote after every change, and don't calculate in the browser.
- **Without `pricing`:** sending a `manual_discount_amount` greater than zero **or any `shipping_amount` (even `0` or the store's own price)** responds `403 forbidden` on create and quote. That means: hide both inputs from anyone without the permission, and **don't send the two keys at all** (not even with the default value). The store owner always has the permission.
- There is no editing the discount or delivery after the order is created (`PATCH` doesn't accept them).
- The platform commission is calculated on the agreed price (section 5.7).

**Cancellation / return reason (`reason`)**

`POST /admin/orders/{id}/status` takes `reason` with `cancelled` and `returned`, and **since wave 2 it is required** (without it → `422`); with any other status it is ignored. An unknown value (or `expired` / `exchange`) → `422`. It is stored in `close_reason`, and you can filter by it: `GET /admin/orders?close_reason=refused_at_door`.

| `reason` | Suggested text | Counts against the customer? |
|---|---|---|
| `customer_changed_mind` | العميل غيّر رأيه (Customer changed their mind) | Yes |
| `customer_unreachable` | العميل ما بيردّش (Customer not answering) | Yes |
| `refused_at_door` | رفض الاستلام (Refused delivery) | Yes |
| `other` | سبب تاني (Other reason) | Yes |
| *(no reason)* | — | Yes (the old behaviour) |
| `out_of_stock` | المنتج خلص عندنا (We ran out of the product) | No |
| `merchant_error` | خطأ من المتجر (Store error) | No |
| `expired` | انتهت مهلة التأكيد (النظام) (Confirmation period expired (system)) | No |
| `fake_order` | طلب وهمي (Fake order: someone used the number) — wave 2 | No |
| `duplicate` | طلب مكرر (Duplicate order) — wave 2 | No |
| `exchange` | استبدال (Exchange: the system, from `…/exchange`) — wave 2 | No |

- Open a reason-picker dialog with the «إلغاء» (Cancel) and «مرتجع» (Returned) buttons; the reason is **required** (the API enforces it since wave 2). Older orders closed without a reason count against the customer.
- `expired` is set by the system: show it as text, and don't put it in the picker list.

**Unconfirmed orders are cancelled automatically**

Every hour, an order that came from the storefront (`source = storefront`), is still `pending` and has passed the store's period (`settings.orders.pending_expires_after_hours`, default 48 hours, `null` = never) is cancelled through the normal path: stock, coupon and credit are restored, `close_reason = "expired"`, and a line is added to the `timeline` with `by: null` (the system). Orders the merchant entered by hand aren't touched. In the pending orders list show «هيتلغي بعد X ساعة» (Will be cancelled in X hours) from `placed_at` + the setting. **Since wave 2:** nothing is cancelled while the store is on holiday, and afterwards each order gets the whole period again from the holiday's end (section 17.5).

**Orders stuck at "Shipped"**

- `needs_closing: true` after the alert period (14 days by default): filter `GET /admin/orders?needs_closing=1`, and the `orders_needing_closing` counter on the home page.
- After the closing period (30 days by default) a daily command turns them `delivered` through the normal path (`payment_status = paid`, platform commission, customer points, referral reward), writes the note `Closed automatically: 30 days after shipping with no update.` in the `timeline` with `by: null`, and the store owner receives **a single email** with the order numbers (Arabic and English).
- If one of them really wasn't delivered: the merchant changes it to `returned` (allowed from `delivered`) and everything is reversed (commission, points, and `refund_due_amount`).
- Both periods are platform settings, not store settings (section 9), and the merchant can't turn them off. The timeline note is in English: if `by` is `null` and the text starts with `Closed automatically`, show an Arabic sentence of your own.

### Customers and coupons

| Method | Path | Description |
|---|---|---|
| GET | `/admin/customers` | Filters: `search`, `status`, `tag`, `cod_risk`, `marketing_consent`, `archived` (`exclude` the default / `include` / `only`, wave 2) |
| POST | `/admin/customers` | Add a customer without an order: `name`, `phone` + optional fields |
| GET | `/admin/customers/{id}` | The customer + `addresses` (a merged or archived one opens too, since wave 2) |
| PATCH | `/admin/customers/{id}` | `name`, `email`, `notes`, `status`, `tags`, `marketing_consent`, `trusted`, `custom_fields` |
| POST | `/admin/customers/{id}/merge` | `{source_id}` — merge another record into this one (the other stays, archived and read-only, wave 2) |
| POST | `/admin/customers/import` | Upload Excel / CSV (`file`, `dry_run`); a real import keeps the file (`file` in the answer, section 26) |
| GET | `/admin/customers/import-files` | The kept import files (section 26.2) |
| POST | `/admin/customers/import-files/{id}/link` | A new signed link to a kept file (section 26.2) |
| GET · POST | `/admin/customers/{id}/addresses` | The customer's addresses |
| PATCH · DELETE | `/admin/customers/{id}/addresses/{addressId}` | `DELETE` now **archives**, it does not delete (wave 2, section 17.14) |
| GET · POST · PATCH · DELETE | `/admin/coupons[/{id}]` | `type: percent` (value 1–100) or `fixed` (an amount in the smallest unit); and since wave 2 `max_uses_per_customer` and `first_order_only` (section 17.4) |
| GET | `/admin/privacy-requests` | (Wave 2, `customers`) the store's privacy requests — section 17.13 |
| GET · POST | `/admin/customers/{id}/privacy-requests[/{requestId}/handle]` · `…/consent-history` · `…/privacy-export` | (Wave 2, `customers`) the customer's requests, consent history, and all their data — section 17.13 |
| GET | `/admin/exports/customers` | (Wave 2, `customers`) a CSV file — section 17.12 |

**Mobile number**

- It is always stored and returned in international format: `phone: "+201001234567"`, with `phone_display: "010 01234567"` for display.
- The API accepts it in any form (`0100 123 4567`, `+20 100…`, Arabic digits) and reads it against the store's country (`store.country`) if there is no country code. A number that isn't real is rejected with 422.
- The same number = the same customer however it is written. And search finds it in any form.
- The number is the customer's identity and can't be edited; if there are two records for the same person, use merge.

**Customer status (`status`)**

| Value | Meaning | In the UI |
|---|---|---|
| `active` | Normal | — |
| `watch` | Under watch | Their order is recorded with `requires_review: true` — show a clear flag on the order |
| `blocked` | Blocked | The storefront rejects their order with `order_not_accepted`. The merchant can enter an order for them from the dashboard (and it is flagged for review) |

Filter for orders needing review: `GET /admin/orders?requires_review=1`. And a specific customer's orders: `GET /admin/orders?customer_id=`.

**Delivery risk (`cod_risk`) and "trusted customer" (`trusted`)**

The flag is calculated over the customer's **last `settings.risk.window_orders` finished orders** (default 10), newest first by `placed_at`. "Finished" = delivered, or cancelled/returned for a reason that **counts against them** (the reasons table is in the orders section). In order:

| Condition | `cod_risk` |
|---|---|
| `trusted: true` | Always `low` |
| No finished orders | `new` |
| Refused ≥ `risk.high_min_refused` (2) **and** their share ≥ `risk.high_min_refused_percent` (50%) of the counted orders | `high` |
| Refused ≥ 1 | `medium` |
| Otherwise | `low` |

- **Behaviour change:** previously one refusal out of one order was `high`. Now by default one refusal = `medium`, and `high` needs two refusals that are at least half of the recent orders. A store that wants the old strictness sets `high_min_refused = 1`. The three numbers are store settings (their table is in "Store and settings").
- The flag **improves over time**: an old refusal drops out of the calculation once the customer completes new orders after it.
- `stats` (`orders_count`, `delivered_count`, `refused_count`, `spent_amount`) are still **over the whole history**, so you may find `refused_count: 3` with a `low` flag: that's intended. Show both.
- `trusted` (boolean): `PATCH /admin/customers/{id}` with `{ "trusted": true }` means "I know this customer" → `low` whatever their history. `false` puts them back on the normal calculation. Show it as a «عميل موثوق» (Trusted customer) switch in the customer profile (the `customers` permission), and a small marker next to the badge so the merchant knows this `low` is their own decision.
- `trusted` doesn't change `status`: a `blocked` customer who is trusted is still blocked.
- The `GET /admin/customers?cod_risk=` filter matches exactly the same rule (and trusted customers come out with `low`).

**Name:** a new storefront order with an existing customer's number **doesn't change** the customer's saved name. `order.customer.name` is the name typed on this order, and `customer.name` is the record's name.

**Addresses:** saved automatically with every order shipped to a new place (without duplicates). On the "New order" screen show the customer's addresses to choose from. The first address becomes the default, and there is always exactly one default. Since wave 2 "removing" an address archives it (out of the list, kept with who removed it) — section 17.14.

**Tags and marketing consent:** `tags` is a list of strings (up to 20) that replaces the list on update. `marketing_consent` is recorded with its date. Checkout can only turn it on (`customer.marketing_consent: true`); turning it off is done from the dashboard. Since wave 2 every change is recorded with its source (`marketing_consent_source`) in the consent history, and the customer can turn it off with the unsubscribe link (section 17.13).

**Import**

1. Upload the file with `dry_run=1` and show the report: `total`, `created`, `updated`, and `skipped[]` (the row number and the reason).
2. If the merchant approves, upload the same file with `dry_run=0`.

The file is `.xlsx` or `.csv`, up to 2MB and 5000 rows (by default: `data.import_max_rows`). The first row is the column names in any order, Arabic or English: `name / الاسم` and `phone / الموبايل` (required), and `email / الإيميل`, `notes / ملاحظات` and `tags / وسوم` (comma-separated). An existing number updates the customer, and the tags are added to the old ones. Since 25 November a real import keeps the file as sent and answers with `file: { id, status, url, expires_at }`: a download link that expires (section 26.3 and 26.4).

**Merge:** `POST /admin/customers/{id}/merge` with `source_id`. Record `{id}` keeps its data and takes the other's orders, addresses and tags, and the other is **no longer deleted** (wave 2): it stays, archived as `merged` and read-only, and its number leads to this record (section 17.14). **It can't be undone** — ask for confirmation. If the other record (`source_id`) has a customer account, the response is `409 customer_has_account`: offer the merchant to merge in the opposite direction.

---

## 5. Storefront endpoints

They are all under `/storefront` and require `X-Store`. Customer accounts (optional) are in section 5.5.

| Method | Path | Description |
|---|---|---|
| GET | `/storefront/store` | **The first call when the site opens** (since 26 November also `capabilities`: section 28) |
| GET | `/storefront/categories` | A flat list + `products_count` (since November 20: the products of the category **and all its visible sub-categories**; a category under an inactive parent is hidden with its whole branch) |
| GET | `/storefront/products` | `search`, `category` (slug), `fields[...]`, `sort` (`newest`/`price_asc`/`price_desc`/`top_rated`), `min_rating` (1–5), `page`, `per_page` (up to 60) |
| GET | `/storefront/filters?category=` | The available filters with the number of products for each option |
| GET | `/storefront/products/{slug}` | The product page |
| POST | `/storefront/checkout/quote` | Price the cart |
| POST | `/storefront/orders` | Place the order |
| GET | `/storefront/orders/track/{token}` | Track the order by link |
| GET | `/storefront/orders/{number}?phone=` | An alternative for someone who lost the link (5 attempts per minute) |
| GET | `/storefront/products/{slug}/reviews` | The product's published reviews + its numbers in `meta.rating` — section 13 |
| GET · POST · PATCH · DELETE | `/storefront/reviews…` · `/storefront/me/reviews` | Writing a review, its photos and editing it, "Helpful", and reporting — section 13 |
| GET · POST | `/storefront/unsubscribe/{token}` | (Wave 2, no sign-in) the marketing unsubscribe page — section 17.13 |

### What `/storefront/store` returns

- `name`, `currency`, `locale`, `default_locale`
- The storefront's colour → put it in a CSS variable (`--accent`) from the theme's `brand.color_primary.value` (`GET /storefront/theme`, section 20.8), not from `branding.primary_color`, which serves emails, invoices and the dashboard.
- `branding.logo_url`, `contact.whatsapp` (WhatsApp button)
- `shipping` → a «شحن مجاني فوق …» (Free shipping over …) banner
- `payment_methods` → currently `["cod"]`
- `product_fields[]` → the specifications shown on the product page (values in `product.custom_fields`)
- `checkout_fields[]` → the extra fields rendered in the checkout form
- `reviews` → `{ enabled, verified_only, requires_approval, max_photos, photo_max_kb, max_body_chars, edit_days, reward_points }`: everything the review form and the reviews block need, **after** the plan is applied (`max_photos: 0` = no photos). If `enabled: false`, don't render anything about reviews. Explained in section 13.
- (Wave 2) `timezone` (the store's clock), `holiday` (the holiday now: a banner, and with `stop_orders` ordering is closed), and `accepting_orders` (`false` while winding down: close the cart). A closed store answers `410 store_closed` — sections 17.5 and 17.8.

### Filters

`GET /storefront/filters` returns, for every filterable field, its options and the number of products (options with no products aren't returned):

```json
[{ "key": "material", "type": "select", "label_text": "الخامة",
   "options": [{ "value": "cotton", "label_text": "قطن", "count": 12 }] }]
```

Apply the choice to the products list:

| Need | Query |
|---|---|
| One value | `?fields[material]=cotton` |
| Any of several values (OR) | `?fields[material][]=cotton&fields[material][]=linen` |
| A yes/no field | `?fields[organic]=1` (the values in `/filters` come as `"true"` / `"false"`) |
| Two fields together (AND) | `?fields[material]=cotton&fields[organic]=1` |

If you send a key that isn't filterable you get 422 on `fields.{key}`. The `api-client` builds this query from an object: `products({ fields: { material: ['cotton', 'linen'] } })`.

### Product

- Empty `variants` → an «أضف للسلة» (Add to cart) button directly.
- `variants` with items → the customer must pick one, and you send `variant_id`. An option with `in_stock: false` is shown disabled.
- `price.compare_at_amount` if greater than `price.amount` → show it struck through with the discount percentage.
- `requires_shipping: false` (digital/service) → no address at checkout.
- `rating` → `{ average: 4.37, count: 12, breakdown: { "1": 0, "2": 1, "3": 1, "4": 1, "5": 9 } }` from published reviews, on the product card and page. **`null`** if the store has reviews turned off (don't render stars at all). `count: 0` = «لا توجد تقييمات بعد» (No reviews yet) (not zero stars).
- List sort `sort=top_rated` (highest average, ties broken by most reviews; those without reviews last) and the `min_rating=4` filter («4 نجوم وأكتر» (4 stars and up); those without reviews **are removed**). Hide both if `store.reviews.enabled` is `false` (since November 20 the API ignores `min_rating` and turns `top_rated` into `newest` in that case).

---

## 5.5 Customer accounts

Guest checkout is still the default. An account is optional and gives the customer "My orders", their addresses and re-ordering.

**The rule:** a verification code (OTP) is a paid message, so it is sent in only two cases: **account creation** and **forgotten password** (and at guest checkout if the store requires verification). Everyday login is **mobile + password** with no code at all.

| Method | Path | Description |
|---|---|---|
| POST | `/storefront/otp/request` | `{phone}` — sends a 6-digit code (by default: `messaging.otp.length`, and the length is not in the response, so let the code box take 4 to 8 digits). Since wave 2 possibly `402 message_allowance_reached` or `403 store_email_unverified`: a generic message (section 17.11) |
| POST | `/storefront/otp/verify` | `{phone, code}` → `verification_token` + `has_account` |
| POST | `/storefront/auth/register` | `{verification_token, name, password, email?, marketing_consent?}` → session |
| POST | `/storefront/auth/login` | `{phone, password}` → session |
| POST | `/storefront/auth/reset-password` | `{verification_token, password}` → session, and logs out the other devices |
| POST | `/storefront/auth/change-password` | `{current_password, password}` — requires login |
| POST | `/storefront/auth/logout` | Requires login |
| GET · PATCH | `/storefront/me` | The customer's data: `name`, `email`, `marketing_consent` |
| GET | `/storefront/me/orders` · `/storefront/me/orders/{number}` | My orders — only orders whose number was **proven** (`phone_proven`, section 15); another order → `404` |
| POST | `/storefront/me/orders/{number}/reorder` | The order's items that are still available |
| GET · POST | `/storefront/me/addresses` | My addresses |
| PATCH · DELETE | `/storefront/me/addresses/{addressId}` | `DELETE` archives (wave 2); orders keep their own copy |

### Flows

**Creating an account**
1. `otp/request` with the mobile → show the code screen with a resend countdown from `resend_in` (60 seconds).
2. `otp/verify` → if `has_account: true`, send them to login or password reset; if `false`, continue.
3. `auth/register` with the `verification_token`, name and password → store the returned `token`.

**Login:** `auth/login` with mobile and password. 5 failed attempts = a 15-minute lockout (`too_many_attempts`). The error message is the same whether the number doesn't exist or the password is wrong.

**Forgot password:** `otp/request` → `otp/verify` → `auth/reset-password` with the token and the new password.

### Tokens — there are two different kinds

| | Comes from | How it is sent | How long it lives |
|---|---|---|---|
| **Customer session** (`token`) | register / login / reset-password | `Authorization: Bearer …` along with `X-Store` | 90 days, with no refresh — they log in again |
| **Number proof** (`verification_token`) | otp/verify | Inside the body | 30 days — store it per store + number |

- The customer session is **not** a dashboard token: it has no access at all to `/admin`, and it only works in its own store.
- Password: at least 8 characters, containing letters and numbers.

### Code errors

| `code` | Meaning | What to do |
|---|---|---|
| `otp_too_soon` (429) | A code was just sent | A countdown from `errors.retry_after` |
| `otp_limit_reached` (429) | 5 codes per hour for the number | «جرّب بعد ساعة» (Try again in an hour) |
| `otp_invalid` (422) | Wrong code | Show `errors.attempts_left` |
| `otp_expired` (422) | Expired (5 minutes by default), already used, or 5 wrong attempts (by default) | A «ابعت كود جديد» (Send a new code) button |
| `message_not_sent` (503) | The message wasn't sent | «حاول تاني» (Try again) — it doesn't count against them |
| `verification_expired` (422) | The `verification_token` has expired or isn't for the same store | Go back to the code step |
| `account_exists` (409) | The number has an account | Send them to login |
| `account_not_found` (404) | Reset for a number with no account | Send them to account creation |
| `message_allowance_reached` (402) · `store_email_unverified` (403) | (Wave 2) the store can't send codes right now | «مش قادرين نبعت الكود دلوقتي، جرّب بعدين» (We can't send the code right now, try later) — no details |

### At checkout

- **Customer logged in to their account:** send `Authorization` with `POST /storefront/orders`. `customer` isn't required (the name and number come from the account), and the addresses come from `/storefront/me/addresses`.
- **Guest:** as before. And if they have a saved `verification_token` for the same number, send it in `phone_verification_token`.
- **If the store requires verification** (`store.phone_verification` is not `off`) and the order comes back `422 phone_verification_required`: open the code screen for the number in `errors.phone`, and after `otp/verify` send **the same order with the same `Idempotency-Key`** along with `phone_verification_token`.
- The proof lasts 30 days, so the customer isn't asked for another code on the same device.
- **Expired session:** if you send `Authorization` with a wrong or expired token, the response is `401 unauthenticated` and the order **is not recorded**. Clear the token and let the customer choose: log in again or continue as a guest (without the header).
- **`409 idempotency_key_reused`:** the key was used before for an order with a different mobile number (for example, the customer changed the number after a successful attempt). Generate a new key and send again. The same key with the same number returns the original order.
- **Product custom fields on the storefront:** `product.custom_fields` contains only the fields the merchant has enabled "show on store" for.

### In development

`MESSAGING_DRIVER=log` (the default): the code **isn't sent**; it is written to `storage/logs/laravel.log` in this form:
`[messaging] verification code for +2010… (اسم المتجر): 123456`

---

## 5.6 Credit, points and referrals

Three linked features. **Credit** is the foundation: points convert into it, the referral reward is put into it, and it is the only thing spent at checkout.

| | How it is earned | How it is spent | Account needed? |
|---|---|---|---|
| **Credit** (money in the store's currency) | The merchant adds it, points conversion, referral reward, credit returned from a cancelled order | `use_credit: true` at checkout | Yes |
| **Points** | With every **delivered** order (even for guests, on their mobile number) | Converted into credit | Only to convert |
| **Referral** | The code's owner gets credit when their friend's order is delivered | The friend gets a discount on their first order | Only for the referrer |

Points and referrals are off by default. Find out what is enabled from `GET /storefront/store`: `loyalty.points` and `loyalty.referrals` (each is `null` if off).

### Customer endpoints (all with the customer token)

| Method | Path | Description |
|---|---|---|
| GET | `/storefront/me/loyalty` | **Everything for the "My rewards" page in one request** |
| GET | `/storefront/me/wallet` | Credit transaction statement (paginated, newest first) |
| GET | `/storefront/me/points` | Points transaction statement |
| POST | `/storefront/me/points/redeem` | `{points}` — convert points to credit; returns the same shape as `/me/loyalty` + `credit_added_amount` |

`GET /storefront/me/loyalty`:

```json
{
  "credit":   { "balance_amount": 5000, "currency": "EGP" },
  "points":   { "enabled": true, "balance": 250, "worth_amount": 2500, "point_value_amount": 10,
                "min_redeem_points": 100, "can_redeem": true, "expires_at": "2027-11-17T10:00:00+00:00" },
  "referral": { "enabled": true, "code": "K7MNP2QR", "friend_discount_amount": 5000, "reward_amount": 5000,
                "min_order_amount": 0, "invited_count": 3, "rewarded_count": 2, "earned_amount": 10000 }
}
```

- `worth_amount`: the value of all the points if converted to credit. Show it next to the count («250 نقطة = 25 ج» (250 points = EGP 25)).
- `expires_at`: all the points expire on this date if the customer neither earns nor converts. Any activity postpones it. `null` = no expiry.
- `referral.code`: build a share link from it in the frontend (for example `/?ref=K7MNP2QR`), and keep the visitor's `ref` until checkout.

A statement line (`/me/wallet` and `/me/points`):

```json
{ "id": "…", "amount": -10000, "balance_after": 0, "debt_change": 0, "debt_after": 0, "reason": "order_payment", "order_number": 1005, "note": null, "created_at": "…" }
```

(For points the field is called `points` instead of `amount`.) Positive is an addition and negative a deduction. `note` is the merchant's note on a manual adjustment and **the customer sees it**. **Since November 20:** `debt_change` (positive = a debt recorded, negative = a debt settled) and `debt_after` (the debt after the line) are always present — debts are in section 16.7.

| `reason` (credit) | Display it as |
|---|---|
| `manual` | تعديل من المتجر (Adjustment by the store) (+ the note) |
| `order_payment` | دفع طلب #… (Payment for order #…) |
| `order_refund` | استرجاع من طلب #… (Refund from order #…) |
| `points_redeemed` | تحويل نقط (Points conversion) |
| `referral_reward` | مكافأة دعوة صديق (Friend invitation reward) |
| `referral_reversed` | استرجاع مكافأة (الطلب اترجّع) (Reward reversed (the order was returned)) |
| `merged` | مرحّل من سجل تاني (Carried over from another record) |
| `debt_recorded` | (Since November 20) دين: رصيد كان لازم يتسحب واتصرف خلاص (Debt: credit to take back had already been spent) |
| `debt_settled` | (Since November 20) سداد دين من رصيد جديد (Debt settled from new credit) |

| `reason` (points) | Display it as |
|---|---|
| `order_earned` | نقط طلب #… (Points from order #…) |
| `order_reversed` | سحب نقط طلب مرتجع (Points withdrawn for a returned order) |
| `redeemed` | تحويل لرصيد (Converted to credit) |
| `expired` | انتهت (Expired) |
| `review_reward` | مكافأة تقييم منتج (Product review reward) |
| `review_reversed` | سحب مكافأة تقييم (التقييم اترفض أو اتخفى أو اتحذف) (Review reward withdrawn (the review was rejected, hidden or deleted)) |
| `debt_recorded` | (Since November 20) دين: نقط كان لازم تتسحب واتصرفت خلاص (Debt: points to take back had already been used) |
| `debt_settled` | (Since November 20) سداد دين من نقط جديدة (Debt settled from new points) |
| `manual` / `merged` | Same as credit |

### At checkout

`POST /storefront/checkout/quote` and `POST /storefront/orders` accept two new fields:

- `use_credit: true` — pay as much as possible from credit. **Only for a customer logged in to their account**; a guest gets `422 credit_requires_account`. (On "New order" in the dashboard staff with the `loyalty` permission can send it too: section 15.)
- `referral_code` — a friend's code. First order only, and it can't be combined with `coupon_code`.

And the quote returns:

| Field | Meaning |
|---|---|
| `credit_balance` | The logged-in customer's credit (`null` for a guest). If greater than zero, show «استخدم رصيدي» (Use my credit) |
| `credit_amount` | What will be deducted from credit (with `use_credit`) |
| `due_amount` | **Amount to pay on delivery** = `total_amount − credit_amount`. This is the number shown as «المطلوب» (Amount due) (on the order itself `prepaid_amount` is deducted from it as well) |
| `manual_discount_amount` | The manual discount (inside `discount_amount`). Always zero on the storefront; used in `POST /admin/orders/quote` |
| `referral_code` | The code if accepted; its discount is inside `discount_amount` |
| `points_to_earn` | The points the order will earn when delivered (zero if points are off) |

- Send the quote **with the customer token** if they're logged in, so `credit_balance` comes back.
- The order itself (`PublicOrder`) has `credit_amount`, `prepaid_amount`, `due_amount`, `referral_code` and `points_earned`. And `due_amount` here = `total_amount − credit_amount − prepaid_amount`.
- If credit covered the whole order: `due_amount = 0` and `payment_status = "paid"`.
- **A referral code always needs a verified number** (even if the store doesn't require verification): a guest without `phone_verification_token` gets `422 phone_verification_required`. Same code flow as in 5.5.
- Points are on **the money paid for the goods**: not on shipping, nor on the part paid with credit.

| `code` | Meaning | What to do |
|---|---|---|
| `credit_requires_account` (422) | A guest sent `use_credit` | Send them to login |
| `referral_invalid` (422) | The code doesn't exist / it's your own code / used with a coupon / not the first order / the order is below the minimum / the code has hit its monthly limit / the feature is off | Show `message` and remove the code |
| `points_unavailable` (422) | The store hasn't enabled points | Hide the convert button |
| `points_insufficient` (422) | Below the minimum or more than the balance | `errors.balance` and `errors.min_redeem_points` |

### Dashboard

| Method | Path | Permission | Description |
|---|---|---|---|
| GET | `/admin/customers/{id}/credit` | `customers` | Credit statement (includes `by`: the staff member's name) |
| GET | `/admin/customers/{id}/points` | `customers` | Points statement |
| POST | `/admin/customers/{id}/credit` | **`loyalty`** | `{amount, note}` — positive adds, negative deducts. `note` is required and the customer sees it |
| POST | `/admin/customers/{id}/points` | **`loyalty`** | `{points, note}` |
| GET | `/admin/referrals` | `customers` | `?status=pending\|rewarded\|void` and `?referrer_id=` |

- The **`loyalty`** permission: hide the "Add/deduct credit" buttons from anyone without it.
- Deducting more than the balance: `422 insufficient_credit` (or `points_insufficient`) with `errors.balance`.
- `Customer` has `credit_balance`, `points_balance` and `referral_code`, and since November 20 `credit_debt` and `points_debt` (always, 0 when none; section 16.7). And statement lines in the dashboard carry `by` (the staff member's name at the time, even if it changed or they were deactivated) and `user_id`.
- `AdminOrder` has `credit_amount`, `prepaid_amount`, `due_amount`, `referral_code` and `points_earned`. **Show `due_amount` to the courier, not `total_amount`** (`due_amount` = total − credit − prepaid).
- Home page: `loyalty.credit_outstanding_amount` and `loyalty.points_outstanding` (what the store owes its customers).
- Settings: `PATCH /admin/store` with `settings.loyalty.points.*` and `settings.loyalty.referrals.*` (see `StoreSettings` in `types.ts`). Amounts are in piastres.

### What happens automatically

| Event | Result |
|---|---|
| The order is delivered | The customer earns their points; and the referrer gets their reward |
| The order is cancelled or returned | Used credit comes back; earned points are withdrawn; the referral is voided (and the reward withdrawn if already paid); and the coupon use is restored if the order was never delivered. **Since November 20:** what can't be taken back because it was spent is recorded as a debt (`debt_recorded`) instead of being lost |
| Two customers are merged | Credit, points **and debts** move to the surviving record |
| Every day at 3 AM | Inactive points expire (`php artisan loyalty:expire-points` — needs the scheduler running) |

---

## 5.7 Plans: what is available to the store

Every store is on a plan, and the plan determines **features** (on or off) and **limits** (a number, or `null` = unlimited). The plans themselves are data managed by the platform admin, so don't hard-code their names or numbers in the frontend.

### Where to find what is available

`store.entitlements` is in the login response, `GET /auth/me` and `GET /admin/store`:

```json
{
  "coupons": true, "customer_import": true, "loyalty_points": false, "referrals": false,
  "phone_verification": false, "reviews_plus": true, "remove_branding": false,
  "max_products": 500, "max_staff": 3, "max_custom_fields": 10, "max_orders_per_month": 500, "max_messages_per_month": 200
}
```

Along with it come `store.plan` (the store's own plan), `store.on_trial`, `store.trial_ends_at` and `store.billing_status` (`active` / `past_due` / `restricted`), and since wave 2 `store.trial_status` (the trial waits for the owner's phone: section 17.7).

**The rule:** show a feature whose value is `false` as locked with «رقّي باقتك» (Upgrade your plan) — don't hide it. The API enforces this anyway.

| Key | What it locks |
|---|---|
| `coupons` | Creating and editing coupons (reading and deleting stay open) |
| `customer_import` | Importing customers from a file |
| `loyalty_points` | Turning on points in settings |
| `referrals` | Turning on referrals in settings |
| `phone_verification` | Choosing `new_and_risky` or `always` for number verification |
| `reviews_plus` | Review photos, automatic review requests after delivery, and the points reward for reviews. (Writing, displaying, moderating and replying to reviews are in **all** plans.) Default: off in Free and on in Basic, Growth and Pro, and the platform admin changes it per plan — section 13 |
| `remove_branding` | (Storefront) Hiding the platform's branding |
| `max_products` | Number of products |
| `max_staff` | Number of staff besides the store owner |
| `max_custom_fields` | Custom fields **per entity** (product / order / customer) |
| `max_orders_per_month` | Orders in the cycle. What happens past the limit **depends on the plan** (`order_limit_policy`): carry on, carry on and be billed for the extra, close the storefront only, or stop all orders — below |
| `max_messages_per_month` | (Wave 2) messages to shoppers in the cycle; past it billed at `message_overage_amount`, or refused when that is 0 — section 17.11 |
| `max_store_themes` | (Since November 20) themes in the library outside the archive, the published one included — section 20 |

### `GET /admin/billing` — the "My plan" page

```json
{
  "plan": { "key": "growth", "name_text": "نمو", "price_amount": 80000, "currency": "EGP", "interval": "month",
            "commission_bps": 50, "commission_cap_amount": null, "overage_per_order_amount": 300, "order_limit_policy": "charge", "entitlements": { … } },
  "on_trial": true,
  "trial_ends_at": "2026-12-01T10:00:00+00:00",
  "own_plan": "free",
  "entitlements": { … },
  "usage": { "max_products": 12, "max_staff": 1, "max_custom_fields": { "product": 3, "order": 1, "customer": 0 }, "max_orders_per_month": 40 },
  "order_limit": { "limit": 500, "used": 40, "policy": "charge", "warning_percent": 80 },
  "addons": [ { "id": "…", "quantity": 2, "ends_at": null, "addon": { "key": "extra_seats", "name_text": "موظفين إضافيين", … } } ]
}
```

- `plan`: the plan whose terms apply **right now** (the trial plan during the trial). `own_plan`: the plan it returns to after the trial.
- `usage` has the same keys as the limits: show a «12 من 500» (12 of 500) bar. If the limit is `null`, show «بلا حد» (Unlimited). And `usage.max_orders_per_month` counts the orders of **the current billing cycle** (from `subscription.period_start`), not the calendar month. **Since November 20** it counts only orders **confirmed** in the cycle (`confirmed_at`): a pending one never counts, and cancelled and returned ones drop out.
- `commission_bps`: a share of sales in basis points (`50` = 0.5%). Show it as `commission_bps / 100` %.
- **What the commission is calculated on:** for every **delivered** order: `max(0, subtotal_amount − discount_amount)`. That is, after all discounts (coupon, referral, and manual discount), and without shipping. **Credit the customer paid with is not deducted from the base** (credit is a payment method, not a price reduction), and neither is the prepaid amount. Example: goods 250.00, of which 100.00 paid by credit, a 2% rate → 5.00. If you write an explanation of the commission on the "My plan" page, make it «على قيمة البضاعة بعد الخصم» (On the value of the goods after discount). **Since November 20** the base = the goods after discount **+ any delivery fee above the store's normal fee** for that order (the flat rate, or zero when the order reached the free-shipping threshold), for orders delivered from now on. So the sentence becomes «على قيمة البضاعة بعد الخصم، وعلى أي توصيل فوق سعرك العادي» (On the goods after discount, and on any delivery above your normal fee). The invoice's commission line carries `goods_amount` and `extra_shipping_amount`.
- `entitlements` here is the final set: plan + add-ons + any exception from the platform.
- **`order_limit`** (new November 19, for the whole team): `{ limit, used, policy, warning_percent }`. Make it a block of its own on "My plan": a usage bar «{used} من {limit} طلب في الدورة دي» ({used} of {limit} orders this cycle) (if `limit` is `null` write «طلبات بلا حد» (Unlimited orders) with no bar), colour the bar as a warning when `used × 100 ≥ warning_percent × limit` and red when `used ≥ limit`. Under it the policy sentence from the table below. And a small line: «هيوصلك إيميل لما توصل {warning_percent}% وإيميل لما توصل للحد» (You'll get an email at {warning_percent}% and an email when you reach the limit) (if `warning_percent` is `0`, mention only the limit email). Cancelled and returned orders aren't counted. **Since November 20** there are also `counting_rule` (`"confirmed_in_cycle"`) and `counting_rule_text` (`{ar, en}`): show the text under the bar as it is ("Orders confirmed within the cycle count…").

| `policy` | The sentence for the merchant on "My plan" |
|---|---|
| `allow` | «لو عدّيت الحد، طلباتك بتكمّل عادي ومن غير أي رسوم زيادة.» (If you go past the limit, your orders carry on as normal with no extra charge.) |
| `charge` | «لو عدّيت الحد، طلباتك بتكمّل، وكل طلب زيادة بيتحسب بـ {overage_per_order_amount} في فاتورتك الجاية.» (If you go past the limit, your orders carry on, and each extra order is charged {overage_per_order_amount} on your next invoice.) (the price from `subscription.terms`) |
| `block_storefront` | «لو وصلت للحد، واجهة متجرك هتوقف استقبال الطلبات لحد الدورة الجاية، وتقدر تسجّل طلبات بإيدك من اللوحة. رقّي باقتك عشان ما تقفش.» (When you reach the limit, your storefront stops taking orders until the next cycle, and you can still record orders by hand from the dashboard. Upgrade so you don't stop.) |
| `block_all` | «لو وصلت للحد، مش هتقدر تاخد طلبات جديدة لحد الدورة الجاية. رقّي باقتك عشان ما تقفش.» (When you reach the limit, you won't be able to take new orders until the next cycle. Upgrade so you don't stop.) |

### Subscription and invoices

`GET /admin/billing` now also includes:

```json
{
  "billing_status": "active",
  "subscription": {
    "plan_key": "basic",
    "terms": { "price_amount": 30000, "currency": "EGP", "interval": "month",
               "commission_bps": 100, "commission_cap_amount": null, "overage_per_order_amount": 500 },
    "period_start": "2026-11-17T10:00:00+00:00", "period_end": "2026-12-17T10:00:00+00:00",
    "paid_through": "2026-12-17T10:00:00+00:00",
    "pending_plan_key": null, "pending_invoice_id": null, "past_due_since": null
  },
  "balance_due_amount": 30000,
  "accrued": { "commission_amount": 1250, "orders": 40, "overage_orders": 0, "overage_amount": 0 },
  "pay": { "method": "manual_transfer", "accounts": { "instapay": "…", "bank_name": "…" }, "reference": null, "checkout_url": null }
}
```

- **`subscription.terms` is the prices the store actually pays.** They are locked in the moment it takes the plan, and later changes to the plan's price don't change them. Show the price and commission from it, not from `plan`.
- `accrued`: what has built up in the open cycle and hasn't been invoiced yet (commission and overage orders). Show it as «المستحق حتى الآن» (Accrued so far).
- `balance_due_amount`: the total of unpaid invoices.
- `billing_status`:

| Value | Meaning | UI |
|---|---|---|
| `active` | Nothing is overdue | — |
| `past_due` | An invoice is past its due date (7-day grace period) | A fixed warning bar + a «ادفع الفاتورة» (Pay the invoice) button |
| `restricted` | The grace period ended: the store was moved to the Free plan | A red bar. The store is running and receiving orders, and nothing was deleted |

**Suspension for non-payment (on by default since wave 2; the platform admin can turn it off):** a store that still hasn't paid after dropping to Free **winds down** (`winding_down`: no new orders, section 17.8) for `wind_down_days`, then is suspended. Once suspended:

- `store.status = "suspended"` and `store.suspended_for_billing = true` (in the login response and `GET /auth/me`).
- All `/admin/*` routes respond `403 store_suspended` with `errors.reason`: `"billing"` (unpaid invoices) or `"platform"` (a platform decision).
- **The `/admin/billing*` routes keep working** in the `"billing"` case only: show a single page «متجرك متوقف — ادفع الفواتير» (Your store is suspended — pay the invoices) with the invoices and an «أنا حوّلت» (I've transferred) button. The storefront responds `503 store_unavailable`.
- The store comes back automatically as soon as the platform **confirms** the payment (the claim alone doesn't reopen it).

**When is an invoice issued?** A daily command issues whatever is due: the fixed subscription **in advance** when the paid period ends, and commission, overage orders and add-ons **for the cycle that ended** (the cycle is always a month). Whatever falls due on the same day comes out in a single invoice. During the trial there are no charges at all. If runs were missed, **one invoice per missed cycle** comes out (each with its own commission, overage and add-ons; the fixed fee on the latest). An invoice whose total is 0 is still issued as the record and comes out `paid` at once (`payment.method: "credit"`, no email).

| Method | Path | Permission | Description |
|---|---|---|---|
| GET | `/admin/billing/invoices` | `settings` | `?status=open\|partly_paid\|paid\|void` (`partly_paid` since November 20) · paginated, without `lines` |
| GET | `/admin/billing/invoices/{id}` | `settings` | The invoice with its lines |
| POST | `/admin/billing/invoices/{id}/claim` | `settings` | `{reference, note?, amount?}` — «أنا حوّلت» (I've transferred) (`amount` since November 20: what the merchant says they sent, optional) |
| GET | `/admin/billing/plan-change?plan=growth` | `settings` | Preview: how much it will cost and when it starts |
| POST | `/admin/billing/plan-change` | **Owner only** | `{plan}` |
| DELETE | `/admin/billing/plan-change` | **Owner only** | Cancel a change that hasn't happened yet |

**The invoice:**

```json
{
  "id": "…", "number": "INV-000042", "kind": "cycle", "status": "open", "is_overdue": false,
  "currency": "EGP", "total_amount": 31250, "paid_amount": 0, "balance_amount": 31250,
  "period_start": "…", "period_end": "…", "issued_at": "…", "due_at": "…",
  "paid_at": null, "voided_at": null, "void_reason": null, "plan_key": null,
  "claim": null, "payment": null, "payments": [], "allowance_usage": [],
  "pay": { "method": "manual_transfer", "accounts": { … }, "reference": "INV-000042", "checkout_url": null },
  "lines": [
    { "type": "plan_fee", "description_text": "اشتراك باقة أساسية", "quantity": 1, "unit_amount": 30000, "amount": 30000,
      "meta": { "plan_key": "basic", "interval": "month", "from": "…", "to": "…" } },
    { "type": "commission", "description_text": "نسبة المنصة من المبيعات المُسلَّمة", "quantity": 1, "unit_amount": 1250, "amount": 1250,
      "meta": { "sales_amount": 125000, "orders": 5, "commission_bps": 100, "uncapped_amount": 1250, "capped_amount": 1250, "earlier_returns_amount": 0, "carried_in_amount": 0, "carried_out_amount": 0 } }
  ]
}
```

- `kind`: `cycle` (the periodic invoice), `plan_change` (an upgrade: the plan starts when it is paid) or, since themes phase D, `theme_license` (a paid template: the licence starts when it is paid in full; `purchase_pending`, `refunded_amount` and refunds in `payments`: section 20.35).
- **Since November 20:** `status` can be `partly_paid` (part of it paid); `paid_amount` (received less reversed) and `balance_amount` (what is left, zero once paid in full or written off) are always present — show «مدفوع X من Y، الباقي Z» (X of Y paid, Z left). `payments` = every payment confirmed and every reversal (oldest first, for display only). `allowance_usage` (cycle invoices) = per plan in the cycle: `counted_orders`, `allowance`, `orders_above_allowance` and `rule_text`. And the `overage` line now carries `counted_orders`, `rule` and `rule_text`. `claim` carries `amount` and `amount_stated`; when the platform confirms part of the invoice the report is closed (`claim: null`) and the payment shows in `payments`.
- `lines[].type`: `plan_fee` · `credit` (negative) · `commission` · `overage` · `addon`. **The details in `meta` (since November 20):** `commission` → `uncapped_amount` (the cycle's own share before the plan's cap) · `capped_amount` (after the cap) · `earlier_returns_amount` (returns of orders invoiced in earlier cycles, ≤ 0, taken off after the cap) · `carried_in_amount` (a remainder from the previous invoice, ≤ 0) · `carried_out_amount` (left over for the next one, ≤ 0). `overage` → one line **per plan** when the plan changed during the cycle: `plan_key`, `from`, `to`, `orders`, `allowance`. `plan_fee` → `from`/`to`, and one line per period if several were due. Show them under the line, the non-zero ones only («حد أقصى للنسبة» (Cap) · «مرتجعات من فواتير سابقة» (Returns from earlier invoices) · «مرحَّل» (Carried over) · «من … لـ … على باقة …» (From … to … on the … plan)).
- **Payment (manual transfer for now):** show `pay.accounts` and `pay.reference` (to be written in the transfer description). After the merchant transfers, they send a `claim`; the invoice stays `open` and shows `claim` («في انتظار التأكيد» (Awaiting confirmation)) until the platform confirms. When `pay.checkout_url` has a value (a payment gateway later), send the merchant to it instead.

- **As long as there is a `claim`** the invoice isn't counted as overdue and isn't cancelled: the clock is **paused** until the platform responds (since November 20 it continues from where it stopped, instead of starting again). If the platform can't find the transfer, `claim` goes back to `null` and `claim_rejection: { reason, reference, rejected_at }` appears: show the reason and a «بلّغ تاني» (Report again) button. (A periodic invoice whose claim is rejected after its due date gets a new 7-day grace period from the time of rejection.)

**Changing plan** — `POST /admin/billing/plan-change` returns `{ outcome, quote, invoice, subscription }`:

| `outcome` | What happened | UI |
|---|---|---|
| `invoiced` | **Upgrade:** an invoice was issued, and the plan starts when it is paid | Go to the invoice page |
| `scheduled` | **Downgrade:** it will happen at `quote.effective_at` (the end of the paid period) | «باقتك هتتغيّر يوم …» (Your plan will change on …) + a cancel button |
| `switched` | Changed immediately (no paid period, or credit covered the upgrade) | Refresh `store` |

- `quote`: `{ plan, direction: "upgrade"|"downgrade", price_amount, credit_amount, due_amount, currency, effective_at, covers_until }`. In an upgrade, `credit_amount` is the value of the remaining period of the current plan and is deducted, and `covers_until` is the date the new plan will be paid up to (if the credit is more than its price, the period is extended proportionally instead of the difference being lost). Credit is calculated only on a period that was **actually invoiced**: a free period from the platform, or one whose invoice was voided, has zero credit. **The credit is worked out again when the invoice is paid** (since November 20): if it is paid late and less time is left than the invoice credited, the new plan's first period is **shorter** in proportion (nothing extra is charged). After payment show the date from `subscription.paid_through`, not `covers_until`.
- A new request cancels the previous one (and its invoice). Requesting **the same plan** again (a double click) returns the same invoice. An upgrade invoice not paid on time is cancelled automatically with no penalty. **Since November 20:** an unpaid upgrade **lapses when the current paid time ends** (`void_reason`: "Not paid before the current paid period ended.") and the renewal of the current plan is invoiced from the end of the paid time. Only an upgrade whose transfer was reported (`claim`) holds the renewal back until the platform answers.
- `subscription.pending_plan_key` ≠ `null` means a change is pending: show it.
- Errors: `409 already_on_plan` · `409 billing_overdue` (they must settle what is overdue first) · `403 owner_only` · `409 invoice_not_open` (the invoice is paid or cancelled) · `409 payment_being_confirmed` (they reported a transfer for the pending upgrade invoice, or since November 20 part of it was paid: they can't change or cancel until the platform responds; `errors.invoice_id`).

### Plan errors (HTTP 402)

| `code` | `errors` | What to do |
|---|---|---|
| `feature_not_in_plan` | `{ entitlement, plan }` | A «الميزة دي مش في باقتك» (This feature isn't in your plan) dialog + an upgrade button |
| `plan_limit_reached` | `{ entitlement, limit, used, plan }` | «وصلت لحد الباقة (2 من 2)» (You've reached the plan limit (2 of 2)) + an upgrade button |
| `order_limit_reached` | Dashboard: `{ limit, used, policy }` · storefront: nothing | (Dashboard, "New order", with `block_all` only; **and since November 20 also on "Confirm"**: a storefront order under `block_storefront`, and any order under `block_all`) «خلّصت طلبات باقتك الشهر ده ({used} من {limit}). الطلبات الجديدة واقفة لحد الدورة الجاية أو لحد ما ترقّي» (You've used up your plan's orders this month ({used} of {limit}). New orders are paused until the next cycle or until you upgrade) + an upgrade button and a "My plan" link |

Handle 402 once in the client (like 401), not on every screen. Exception: `order_limit_reached` on the **storefront** is a generic message for the shopper (section 6).

### Pricing page (public, no login)

`GET /platform/plans` → `{ plans, addons, entitlements, trial_days }`. `entitlements` has each key's name in the request's language (`label_text`) for drawing the comparison table. It returns only **public and active** plans.

### Downgrading to a lower plan

Data isn't deleted. Whatever is above the limit stays and is readable (since wave 2, after a grace period it is paused until the plan allows it, and the store chooses what stays: section 17.6), and a feature that left the plan stops working without its settings being wiped (old coupons aren't accepted, points aren't earned). When the store upgrades, everything comes back as it was.

### On the storefront

`GET /storefront/store` now has `branding.powered_by`: if `true`, show "Powered by Souqly" in the footer. And `phone_verification`, `loyalty` and `reviews` return the **effective** state (after the plan), so you don't need to check the plan on the storefront. (Example: a store on a plan without `reviews_plus` gets `reviews.max_photos: 0` and `reviews.reward_points: 0` whatever its settings.)

---

## 6. Checkout flow

The cart is **in the browser** (`localStorage`), and the API is stateless.

```ts
// شكل السلة المخزّنة
type Cart = { product_id: string; variant_id?: string | null; quantity: number }[];
```

1. **Showing the cart / any change to it or to the coupon** → `POST /storefront/checkout/quote`
   ```json
   { "items": [{ "product_id": "…", "variant_id": "…", "quantity": 2 }], "coupon_code": "WELCOME10" }
   ```
   The response has the names, images and current prices, plus `subtotal_amount`, `discount_amount`, `shipping_amount`, `total_amount`, `requires_shipping`.
   If it returns `out_of_stock` or `product_unavailable`, adjust the cart and show a message.

2. **Clicking «تأكيد الطلب» (Place order)** → generate an `Idempotency-Key` (once per attempt), then `POST /storefront/orders`
   ```json
   {
     "items": [{ "product_id": "…", "variant_id": "…", "quantity": 2 }],
     "customer": { "name": "أحمد علي", "phone": "01001234567" },
     "shipping_address": { "city": "القاهرة", "area": "المعادي", "street": "9 شارع …" },
     "payment_method": "cod",
     "coupon_code": "WELCOME10",
     "custom_fields": { "delivery_time": "evening" }
   }
   ```
   - If the network drops, **send the same request with the same key** — it returns the same order (200) and won't duplicate it.
   - The key must be 8–100 characters (letters, digits, `-` `_` `:` `.`) — a UUID fits.
   - **Bot protection:** put a field named `website` in the form, hidden with CSS, and leave it empty. If it gets filled (a bot) the order is rejected with `rejected`. Never send this field with a value.
   - Per-store limits (by default, platform settings `limits.*`): 20 orders per minute from the same **device** (`X-Device-Id`; without it, the IP), 10 for the same **mobile number**, and 100 from the same IP (a wide outer bound, since November 20), 300 for the whole store, and 15 tracking attempts. Always send `X-Device-Id` (section 16.8).
   - `shipping_address` is required if `requires_shipping`. Since 26 November it carries `region`, required when the store charges by zone (section 30.2).
   - Success (201) → empty the cart and go to the confirmation page with the order number.
   - **`402 order_limit_reached`:** the store has used up its plan's monthly order limit and its plan closes the storefront. There are no `errors` and no details for the shopper: show a generic message «المتجر مش بياخد طلبات دلوقتي، جرّب تاني بعدين» (The store isn't taking orders right now, try again later), and leave the cart as it is. Don't mention plans or limits. (This 402 must **not** go to the storefront's general "upgrade your plan" handler.)
   - **(Wave 2)** `409 store_on_holiday` (the holiday stops orders: "the store is on holiday until {until}"), `409 store_winding_down` (the store is not taking new orders), and `422 coupon_first_order_only` / `coupon_used_up_for_customer` (drop the coupon and say why) — section 17.

3. **Confirmation / tracking page** → the returned order has a `tracking_token`. Build a `/track/{tracking_token}` page on the storefront that calls `GET /storefront/orders/track/{token}`, and show its link to the customer on the confirmation page so they can save it. The `timeline` has the statuses in order.
   - **Money on the tracking page and "My orders":** if `prepaid_amount` is greater than zero, show a line «مدفوع مقدمًا: X» (Prepaid: X), and if `credit_amount` is greater than zero «مدفوع من رصيدك: Y» (Paid from your credit: Y), and below them in clear type **«المطلوب عند الاستلام: `due_amount`» (Due on delivery: `due_amount`)**. If `due_amount = 0`, show «مدفوع بالكامل» (Fully paid) instead of the amount. Don't show `total_amount` as the amount due.
   - **Reviewing from the tracking page:** when the order is `delivered` and `store.reviews.enabled`, this page is where a guest reviews (the `tracking_token` is their key). The reminder link the customer receives looks like `/orders/track/{token}?review=1`: **the storefront must serve this path** and open the review form by itself when `review=1`. Details in section 13.
   - The prepayment method, the merchant's note and the cancellation reason are **not** returned to the customer (dashboard only).
   - Someone who lost the link: a form with the order number + mobile → `GET /storefront/orders/{number}?phone=…` (limited to 5 attempts per minute by default).
   - In the checkout form: choose the default country code from `store.country`, and add an optional checkbox for consenting to marketing messages (`customer.marketing_consent`).

---

## 7. Design

The screens on the canvas (the link above): **Dashboard** — home, orders (list + details), product edit. **Storefront** — products page (desktop), checkout (mobile).

### Basics

- **Direction:** RTL by default (`<html lang="ar" dir="rtl">`), flipping to LTR with English. Use logical properties (`margin-inline-start`, `inset-inline-end`).
- **Numbers, amounts and codes** are always `dir="ltr"`, even inside Arabic text.
- **Font:** IBM Plex Sans Arabic (400 / 500 / 600 / 700) — it covers Arabic and Latin.
- **Minimum touch target:** 44px. Mobile inputs 48px.
- **Radius:** 8px for inputs and buttons, 12px for cards, 22px for pills.

### Colours

| Token | Value | Use |
|---|---|---|
| `--ground` | `#F3F5F4` | Page background |
| `--surface` | `#FFFFFF` | Cards |
| `--border` | `#DDE3E1` | Card borders |
| `--border-strong` | `#C9D2CF` | Input and secondary-button borders |
| `--ink` | `#13211E` | Main text |
| `--muted` | `#51615D` | Secondary text |
| `--primary` | `#0F766E` | Primary button and links (fixed on the Dashboard) |
| `--primary-tint` | `#E3F1EF` | Selected row/option |
| `--sidebar` | `#10201D` | The sidebar |
| `--danger` | `#8E1B1B` | Errors and dangerous actions |
| `--accent` | From the theme's `brand.color_primary.value` | **Storefront only** — the store's colour |

### Order statuses (Badge: background / text)

| `status` | Label | Background | Text |
|---|---|---|---|
| `pending` | بانتظار التأكيد (Awaiting confirmation) | `#FDF0D5` | `#7A4A00` |
| `confirmed` | مؤكد (Confirmed) | `#DCEBFB` | `#0B4A8F` |
| `processing` | قيد التجهيز (Being prepared) | `#E6E4FA` | `#3B2F9E` |
| `shipped` | تم الشحن (Shipped) | `#D9F0F4` | `#0B5563` |
| `delivered` | تم التسليم (Delivered) | `#DDF2E3` | `#17603A` |
| `cancelled` | ملغي (Cancelled) | `#ECEEED` | `#48524F` |
| `returned` | مرتجع (Returned) | `#FBE3D6` | `#8A3A0E` |

### Delivery risk (`cod_risk`)

| Value | Label | Background | Text |
|---|---|---|---|
| `new` | عميل جديد (New customer) | `#ECEEED` | `#48524F` |
| `low` | منخفضة (Low) | `#DDF2E3` | `#17603A` |
| `medium` | متوسطة (Medium) | `#FDF0D5` | `#7A4A00` |
| `high` | عالية (High) | `#FBDADA` | `#8E1B1B` |

- The flag is based on the customer's **most recent** orders, not their whole history, and it changes with the store's settings (`settings.risk.*`): don't calculate it in the frontend from `stats`; take it ready-made from `cod_risk`.
- A `trusted: true` customer comes out `low`: show a «موثوق» (Trusted) marker next to the badge (a small icon in `--primary`) so it's clear it is the merchant's decision.
- Suggested tooltip on `high`: «رفض {n} من آخر طلباته» (Refused {n} of their recent orders) — and the advice for the merchant: «اطلب عربون» (Ask for a deposit) (and record it in `prepaid_amount`).

### Cancellation / return reason (`close_reason`)

`customer_changed_mind` العميل غيّر رأيه (Customer changed their mind) · `customer_unreachable` العميل ما بيردّش (Customer not answering) · `refused_at_door` رفض الاستلام (Refused delivery) · `out_of_stock` المنتج خلص عندنا (We ran out of the product) · `merchant_error` خطأ من المتجر (Store error) · `expired` انتهت مهلة التأكيد (Confirmation period expired) · `other` سبب تاني (Other reason) · `fake_order` طلب وهمي (Fake order) · `duplicate` طلب مكرر (Duplicate) · `exchange` استبدال (Exchange) · `null` من غير سبب (No reason; older orders only)

Secondary text (`--muted`) next to the «ملغي» (Cancelled) / «مرتجع» (Returned) badge. `expired` isn't shown in the picker list.

### Prepayment (`prepaid_method`)

`instapay` إنستاباي (InstaPay) · `wallet` محفظة (Wallet) · `bank_transfer` تحويل بنكي (Bank transfer) · `cash` كاش (Cash) · `card` كارت (Card) · `other` أخرى (Other)

- **«المطلوب تحصيله» (Amount to collect)** (`due_amount`) is the biggest number in the order summary and on any printed sheet for the courier; `total_amount` sits above it in normal type.
- **«مطلوب رده» (Amount to refund)** (`refund_due_amount` > 0): a bar with background `#FBE3D6` and text `#8A3A0E` on the cancelled/returned order page. Since November 20 its colour follows `refund_status` (colours in section 16.15): once it is `refunded` the bar turns green «اترد بالكامل» (Refunded in full).
- **«محتاج قفل» (Needs closing)** (`needs_closing`): a badge in the `pending` colours (`#FDF0D5` / `#7A4A00`) next to «تم الشحن» (Shipped).

### Order sources (`source`)

`storefront` المتجر (Store) · `dashboard` لوحة التحكم (Dashboard) · `whatsapp` واتساب (WhatsApp) · `instagram` إنستجرام (Instagram) · `facebook` فيسبوك (Facebook) · `phone` تليفون (Phone)

### Fixed patterns

- **Order status buttons** = `allowed_transitions`. A forward transition is a primary button, and `cancelled` / `returned` are secondary buttons in `--danger`.
- **Field error:** a 2px border in `--danger` + a message under the field linked with `aria-describedby`.
- **Tables on mobile:** inside a container with `overflow-x: auto`.
- **Empty state:** every list has a message and a button for the first action («لسه مفيش منتجات — أضف أول منتج» (No products yet — add your first product)).

---

## 9. Platform admin panel (Platform API)

A third app, separate from the merchant dashboard and the storefront: for whoever runs the platform itself. All routes are under `/api/v1/platform`.

- **Accounts:** a separate table. There is no registration. The first account is created from the server: `php artisan platform:create-admin you@example.com` (it becomes a **super admin** if there is no active super admin, or with `--super`). The rest are created from the **Admins** screen (section 14.2). (Locally: `admin@souqly.test` / `platform-password`.)
- **Login:** `POST /platform/auth/login` with `{email, password}` → `{ token, token_type, expires_at, admin }`, and `admin` has the same shape as `GET /platform/auth/me`: `{ id, name, email, is_super, status, locale, roles, direct_permissions, permissions, last_login_at, disabled_at, created_at }`. The session lasts **12 hours** by default (`accounts.sessions.platform_hours`) with no refresh. 5 failed attempts → a 15-minute lockout (by default: `accounts.login.*`). A disabled account → `403 account_disabled` (only after a correct password). **Since November 20 two-step sign-in is required for administrators by default** (setting `accounts.platform_two_factor_required`): an administrator who has it on gets a `challenge` instead of the token, and one who hasn't set it up yet gets a token that reaches only the setup screen (`two_factor_setup_required: true`) — section 16.9.
- **Every route of the platform admin API (signed in as a platform administrator) needs a permission** (since November 19) except `auth/me`, `auth/logout`, `auth/change-password` and `auth/2fa/*`. The public routes `/platform/blueprints`, `/platform/slug-availability` and `/platform/plans` are something else: they need no sign-in at all. Without it → `403 forbidden` with `errors.requires`. The table (screen → permission) is in **section 14.2**, and hide every part based on `admin.permissions`.
- A merchant token on platform routes → `403`. And an admin token on merchant routes → `403`.
- Every change is logged: `GET /platform/audit-log` (`?subject_id=` for everything done to a store or plan) — the `audit` permission. This includes changes to admins and roles.

### Stores

Reading `stores.view` · `PATCH` `stores.manage` (and since November 20 changing the plan, paid time, trial or prices needs **`billing` too** and a reason) · exceptions and add-ons `stores.entitlements` · billing (below): reading `stores.view` and actions `billing` · the store health report `stores.view` (section 16.13).

| Method | Path | Description |
|---|---|---|
| GET | `/platform/stores` | `?search=` (name, slug, owner email) · `?status=` (`active` / `winding_down` / `suspended` / `closed`) · `?plan=` · `?on_trial=1` · `?billing_status=past_due` · `?payment_claimed=1` (transfers awaiting confirmation, oldest first) |
| GET | `/platform/stores/{id}` | Details: the current plan, final entitlements, usage, exceptions, add-ons, and `order_limit: { policy, store_override, ends_at, open_ended, store_override_expired, expired_override }`, and `billing_changes[]` (since November 20: section 16.11), and since wave 2 `status_history[]`, `over_limit`, `close_request`, `obligations`, `ownership_changes[]` and `terms_acceptances[]` (section 17.16) |
| GET | `/platform/reports/stores` | (Since November 20, `stores.view`) The store health report: `from` and `to` required — section 16.13 |
| PATCH | `/platform/stores/{id}` | `plan` · `status` (`active` / `winding_down` / `suspended`; `closed` → `422`, wave 2; since 22 November a closed store → `409 store_closed`, reopened only by `POST …/reopen`) · `trial_ends_at` (`null` = end the trial) · `paid_through` (a free period up to this date) · `refresh_terms: true` (move the store to its current plan's prices and order-limit policy) · `auto_suspend_exempt: true` (this store is never suspended automatically) · `order_limit_policy` (`allow` / `charge` / `block_storefront` / `block_all` for this one store, or `null` = back to its terms) · `order_limit_policy_ends_at` (since November 20: a future date, `null` = no end) · `reason` (3–300, **required** with `plan`, `paid_through`, `trial_ends_at` and `refresh_terms` when the value changes — section 16.11; since 22 November also with a status change, `order_limit_policy`, its end date and `auto_suspend_exempt` — section 21.6 and 21.7) |
| POST | `/platform/stores/{id}/overrides` | `{key, value, reason, expires_at?}` — an exception for a single store. Since 22 November: `reason` 3–300; setting a key again ends the one in force (kept) and adds a new one; on `max_orders_per_month` / `max_messages_per_month` it needs `billing` (21.7) |
| DELETE | `/platform/stores/{id}/overrides/{overrideId}` | Since 22 November `?reason=` (3–300) is required: the override ends now and its row is kept; already ended → `409 entitlement_ended` |
| POST | `/platform/stores/{id}/addons` | `{addon_id, quantity?, ends_at?, billable?, reason}` — `billable: false` = a gift that isn't invoiced. Since 22 November a billing decision, gift or not: `billing` and `reason` (3–300) required; the add-on's price and entitlements are frozen on the store's copy (21.7) |
| DELETE | `/platform/stores/{id}/addons/{tenantAddonId}` | Since 22 November `?reason=` (3–300) and `billing` are required: the add-on ends now and its row is kept; already ended → `409 entitlement_ended` |
| POST | `/platform/stores/{id}/reopen` | (Since 22 November) `{reason}` (3–300): reopen a closed store; super administrators only (section 21.6) |
| POST | `/platform/stores/{id}/owner` | (Wave 2, `stores.manage`) `{email, name?, reason}` — ownership transfer (section 17.16) |
| POST | `/platform/stores/{id}/close` | (Wave 2, `stores.manage`) `{reason}` — close the store after its owner asked and acknowledged (section 17.10) |
| POST | `/platform/stores/{id}/users/{userId}/2fa/reset` | (Wave 2, `stores.manage`) `{reason}` — reset a merchant's or team member's two-step sign-in |
| GET | `/platform/stores/{id}/capabilities` | (Since 26 November, `stores.view`) The store's capabilities — section 28 |
| PATCH | `/platform/stores/{id}/capabilities` | (`stores.manage`) `{capabilities, reason}` — switch a store's capabilities; not counted in the store's 24-hour limit — section 28 |

**Billing and collection:**

| Method | Path | Description |
|---|---|---|
| GET | `/platform/stores/{id}/billing` | `{ billing_status, payment_claimed_at, subscription, balance_due_amount, accrued, invoices[] }` (the last 100 invoices with their lines, `?status=`) |
| POST | `/platform/stores/{id}/invoices/{invoiceId}/pay` | `{amount, method?, reference?, note?, confirm_duplicate?}` — confirm a payment that arrived **with its amount** (`amount` required since November 20; less than the balance = `partly_paid`) → `{ invoice, billing_status, plan }` — section 16.10 |
| POST | `/platform/stores/{id}/invoices/{invoiceId}/payments/{paymentId}/reverse` | (Since November 20) `{reason}` (3–500) — reverse a payment confirmed by mistake → the same answer |
| POST | `/platform/stores/{id}/invoices/{invoiceId}/void` | `{reason}` — void the invoice (it won't be collected or invoiced again). Since November 20: an invoice with money received on it → `409 invoice_has_payments` |
| POST | `/platform/stores/{id}/invoices/{invoiceId}/reject-claim` | `{reason}` — the transfer the merchant reported doesn't exist: the invoice goes back to unpaid and the merchant sees the reason |
| POST | `/platform/stores/{id}/billing/run` | Run this store's billing now instead of waiting for the daily command |

- **The daily work queue:** `?payment_claimed=1` (merchants who said they transferred), then `?billing_status=past_due`. Every store in the list has `billing_status` and `payment_claimed_at`.
- Confirming an upgrade invoice (`plan_change`) is what switches the store's plan. And the plan starts **at the prices shown at the time of the request**, even if the plan's price changed afterwards. If the plan itself was deleted → `409 plan_unavailable` (void the invoice and put the store on a plan directly).
- **Every transfer claim must be answered** (`pay` or `reject-claim`): while the claim is pending, the merchant's invoice doesn't become overdue or get cancelled. `409 no_payment_claim` if there is no claim.
- Changing `plan` for a `restricted` store → `409 billing_overdue`: settle or void its overdue invoices first, otherwise it will drop back to Free again.
- Changing `plan` from here is immediate and without an invoice, and the fixed subscription is invoiced on the first run unless you sent `paid_through`.
- **Exception (override):** gives a store a feature not in its plan or changes one of its limits, with a written reason (`reason` is required) and an optional expiry date. One exception per key; sending it again replaces it. `value`: `true/false` for a feature, a number or `null` (unlimited) for a limit.
- Expired exceptions and add-ons stay visible in the details with `is_current: false`.
- **This store's monthly order limit:** on the store page show `order_limit.policy` (the policy actually in force, with the same Arabic names as in "Plans and add-ons") with a select of the four options + «زي باقته» (Same as its plan, sends `null`). If `store_override` is `null` write «من شروط باقته» (From its plan's terms), otherwise «مختارة للمتجر ده» (Chosen for this store; it wins over the plan and the trial). During a trial with no choice made for the store, the trial plan's policy applies. **Since November 20** put an optional date picker «لحد يوم …» (Until …) next to the select (`order_limit_policy_ends_at`), and write «لحد {ends_at}» (Until {ends_at}) or «من غير نهاية» (No end date) (`open_ended`); and if `store_override_expired`, show «السياسة الخاصة ({expired_override.policy}) خلصت يوم {expired_override.ended_at}، ورجعت شروط باقته» (The store's own policy ({expired_override.policy}) ended on {expired_override.ended_at}; its plan's terms apply again).

### Platform settings

The **`settings`** permission. `GET /platform/settings` → `{ billing, reviews, roles, accounts, messaging, limits, catalog, data, orders, jobs, store_health, terms }` (and since then `themes`, `pagination` and, since 25 November, `security`: section 26.5, and since 26 November `blueprints`: section 28.5) · `PATCH /platform/settings` with any of these groups (`{ billing?: { … }, limits?: { … }, … }`) → the same shape with every group (partial: whatever isn't sent stays as it is, it takes effect immediately with no deploy, and it survives a server restart).

- **Ten groups:** `billing` (billing, shipped orders and the order-limit warning), `reviews` (the review limits held by the platform), **`roles`** (the ready-made roles for new stores — `roles.store_presets`, explanation and screen in section 14.2), and since November 19: **`accounts`**, **`messaging`**, **`limits`**, **`catalog`**, **`data`** and **`jobs`** (tables below), and since November 20 **`orders`**, and then **`store_health`** (the store health report's bounds — section 16.13), and since wave 2 **`terms`** (the platform's terms: below; so **12 groups**). Build the screen as tabs, one tab per group. **And since November 20:** a `PATCH` with `dry_run: true` shows the changes and their impact without saving, and every change is recorded in `GET /platform/settings/history` — section 16.14.
- No group is **required** in the `PATCH`. Send only the group that changes (`{ "reviews": { "photo_max_kb": 2048 } }` on its own is valid). A body without any known key changes nothing and responds with the current values.
- The response always contains **every** group, so refresh the screens from that same response. Every number has bounds (the tables); outside them → `422` on `{group}.{key}` (e.g. `limits.login`). The fixed numbers mentioned in the rest of this guide (session length, login attempts, requests per minute, image size…) are the **defaults** of these groups.
- **`roles.store_presets` is a list:** if sent, it **replaces the whole old list** (it isn't merged). Send it in full.

```json
{
  "reviews": { "max_per_customer_per_day": 10, "photo_max_kb": 4096, "unattached_photo_hours": 24, "request_lookback_days": 7 },
  "roles": { "store_presets": [ { "key": "order_manager", "name": { "ar": "مسؤول الطلبات", "en": "Order manager" }, "permissions": ["orders", "customers", "pricing"] } ] },
  "billing": {
    "due_days": 7,
    "grace_days": 7,
    "claims_honoured": 2,
    "shipped_orders": { "alert_after_days": 14, "auto_deliver_after_days": 30 },
    "auto_suspend": { "enabled": true, "after_days": 14, "wind_down_days": 14, "reactivate_on_payment": true },
    "trial": { "plan": "growth", "days": 14, "requires_verified_phone": true }, "over_limit_grace_days": 7,
    "manual_transfer": { "account_name": null, "bank_name": null, "account_number": null, "iban": null, "instapay": null, "wallet_number": null },
    "order_limit_warning_percent": 80, "renewal_restart_after_days": 3, "return_window_days": 30
  },
  "accounts": { "login": { "max_attempts": 5, "lockout_seconds": 900, "max_attempts_per_account": 20, "account_lockout_seconds": 900 }, "sessions": { "merchant_days": 30, "platform_hours": 12 }, "passwords": { "merchant_reset_minutes": 60, "shopper_reset_window_minutes": 15, "email_verification_minutes": 60 }, "platform_two_factor_required": true, "two_factor_challenge_minutes": 5, "two_factor_recovery_codes": 8, "two_factor_drift_steps": 1 },
  "messaging": { "otp": { "length": 6, "ttl_seconds": 300, "resend_after_seconds": 60, "max_per_hour": 5, "max_per_phone_platform_per_hour": 10, "max_attempts": 5, "verified_for_days": 30 }, "customer_session_days": 90, "mail_timeout_seconds": 10, "allowance_warning_percent": 80, "daily_alert_threshold": 2000 },
  "limits": { "storefront_orders": 20, "storefront_orders_per_phone": 10, "storefront_orders_per_ip": 100, "storefront_orders_per_store": 300, "storefront_quotes": 60, "login": 20, "…": "…" },
  "catalog": { "max_product_images": 12, "max_variants": 100, "filters_cache_minutes": 10, "images": { "max_upload_kb": 4096, "max_dimension": 6000, "max_pixels": 16000000 }, "custom_fields": { "max_per_entity": 50, "max_options": 100 } },
  "data": { "import_max_rows": 5000, "import_max_kb": 2048, "retention": { "otp_days": 2, "message_log_days": 180 } },
  "orders": { "max_lines": 100, "max_line_quantity": 1000 },
  "jobs": { "timezone": "UTC", "billing_run_at": "02:00", "expire_points_at": "03:00", "prune_at": "04:00", "close_shipped_at": "05:00", "review_requests_at": "10:00", "expire_pending_every_minutes": 60 },
  "store_health": { "anomaly_factor_percent": 200, "min_orders": 20, "max_range_days": 366 },
  "terms": { "version": "1", "url": null }
}
```

All these fields are changed **by the platform admin only** (the merchant has no access to them), at any time.

| Field | Meaning | Default | Limits |
|---|---|---|---|
| `due_days` | Days to pay after the invoice is issued | `7` | 1–60 |
| `grace_days` | Grace days after the due date and before dropping to the default plan | `7` | 0–90 |
| `claims_honoured` | How many false «أنا حوّلت» (I've transferred) claims on the same invoice, after which a new claim **doesn't stop** the overdue clock (it is only recorded) | `2` | 0–10 (`0` = no claim stops the clock) |
| `shipped_orders.alert_after_days` | Days at "Shipped" after which the order gets `needs_closing` and is counted in `orders_needing_closing` | `14` | 0–365 (`0` = no alert) |
| `shipped_orders.auto_deliver_after_days` | Days at "Shipped" after which the order turns `delivered` automatically and the merchant gets an email | `30` | 0–365 (`0` = never closed automatically) |
| `auto_suspend.enabled` | `false`: winding down and suspension are manual only. `true`: a store that still hasn't paid winds down, then is suspended automatically | `true` (since wave 2) | |
| `auto_suspend.after_days` | Days after dropping to the default plan and before winding down | `14` | 0–365 |
| `auto_suspend.wind_down_days` | (Wave 2) days of winding down (no new orders) before suspension | `14` | 0–90 (`0` = suspended at once) |
| `auto_suspend.reactivate_on_payment` | It comes back automatically when there is no overdue invoice. `false`: an admin reopens it by hand | `true` | |
| `trial.plan` · `trial.days` | The trial plan for new stores and its length (`0` = no trial) | `growth` · `14` | An active plan · 0–90 |
| `manual_transfer.*` | The transfer accounts shown on every open invoice (`null` removes the account) | `null` | ≤ 100 characters |
| `order_limit_warning_percent` | The owner gets a warning email (once per cycle) when their orders reach this share of their plan's monthly order limit. Show it as a slider with a % sign | `80` | 0–100 (`0` = no warning email; the limit-reached email is still sent) |
| `renewal_restart_after_days` | (New November 20) The fixed fee's next period normally follows on from the end of the paid time, so a late billing run doesn't move the store's billing date. If the paid time ran out more than this many days ago (the run didn't happen for that long), the new period starts on the day it is invoiced instead | `3` | 1–60 |
| `return_window_days` | (New November 20) For how many days after `delivered_at` a delivered order can be marked "Returned"; after it `409 return_window_passed`, and the commission already counted is not given back (section 16.6). Since wave 2 it reaches the dashboard (`store.return_window_days`) and applies to partial returns and exchanges | `30` | 1–365 |
| `trial.requires_verified_phone` | (Wave 2) the trial starts only after the owner confirms their phone, one trial per phone (section 17.7). A switch | `true` | `true` / `false` |
| `over_limit_grace_days` | (Wave 2) the store's grace period before what is above the plan's limit stops (section 17.6) | `7` | 0–60 |

**The `reviews` group** — also **platform admin only**, at any time, and applies to all stores. (The merchant's review settings are 13 other settings in `PATCH /admin/store`: section 13.)

| Field | Meaning | Default | Limits |
|---|---|---|---|
| `reviews.max_per_customer_per_day` | The maximum number of reviews one customer writes in 24 hours in one store; after that `429 review_limit_reached` | `10` | 0–1000 (`0` = no cap) |
| `reviews.photo_max_kb` | The maximum size of a review photo in kilobytes. Reaches the storefront in `store.reviews.photo_max_kb` | `4096` | 256–10240, and never above what the server's PHP accepts (a higher value → `422` whose message states the real limit) |
| `reviews.unattached_photo_hours` | A photo uploaded but not attached to a review is deleted after how many hours (the daily `maintenance:prune` command) | `24` | 1–720 |
| `reviews.request_lookback_days` | The reminder is sent only for orders delivered in the last (the store's `request_after_days` + this number) days: turning the reminder on doesn't dig into old orders | `7` | 1–60 |

- The initial values come from env (`REVIEWS_MAX_PER_CUSTOMER_PER_DAY`, `REVIEWS_PHOTO_MAX_KB`, `REVIEWS_UNATTACHED_PHOTO_HOURS`, `REVIEWS_REQUEST_LOOKBACK_DAYS`); any change made here overrides them.
- Two things are **not** on this screen (env only, they need a deploy): the reminder link path `REVIEWS_LINK_PATH` (default `/orders/track/{token}?review=1`) and the WhatsApp template name `WHATSAPP_REVIEW_REQUEST_TEMPLATE`.
- The **`reviews_plus`** feature is set per plan from "Plans and add-ons" below like any feature, and can be given to a single store with an override.

- **Why are the shipped-order periods with the platform and not the merchant?** The platform commission (and the customer's points and the referral reward) wait for "Delivered", so the merchant mustn't be able to switch it off. The `orders:close-shipped` command runs daily at 5 AM (by default: `jobs.close_shipped_at`), and applies the current value to all active stores.
- In the form: `auto_deliver_after_days` **below** `alert_after_days` (both above 0) → `422` on `billing.shipped_orders.auto_deliver_after_days` (since November 20; checked against the saved value of the field not sent). Check it in the form too, and warn when they are equal (the merchant gets no alert before closing).
- The initial values on the server come from env (`BILLING_CLAIMS_HONOURED`, `ORDERS_SHIPPED_ALERT_DAYS`, `ORDERS_SHIPPED_AUTO_DELIVER_DAYS`); any change made here overrides them.

- **The timeline** with the default numbers and suspension enabled: issued → 7 days → `past_due` → 7 days → `restricted` (default plan) → 14 days → winding down (`winding_down`) → 14 days → suspension.
- Changing the periods applies to future invoices; an invoice already issued keeps its due date. But `grace_days` and `after_days` are calculated at run time, so enabling suspension applies to already-overdue stores from the first run.
- **A store suspended (or wound down) automatically** has `suspended_for_billing_at`, and every status change is in `status_history` (section 17.16). If the admin changes `status` by hand (suspend or reopen), the decision becomes manual: payment doesn't reopen it automatically, and reopening it by hand while it still owes money will get it suspended again on the first run unless `auto_suspend_exempt`.

#### The new groups (November 19): every number that was fixed in the code is now here

Same rules: **platform admin only**, at any time, immediately, and every number within its bounds. Starting values come from env (`.env.example`), and any change made here overrides them. Keys are returned and sent **nested**: `accounts.login.max_attempts` means `{ "accounts": { "login": { "max_attempts": 5 } } }`.

**`accounts` — sign-in and sessions** (for merchants, shoppers and platform admins)

| Field | Meaning | Default | Limits |
|---|---|---|---|
| `login.max_attempts` | Failed sign-ins for the same email or number from the same address before the lockout (`429 too_many_attempts`) | `5` | 1–20 |
| `login.lockout_seconds` | Length of the lockout in seconds (show it in minutes) | `900` | 60–86400 |
| `login.max_attempts_per_account` | (New November 20) Failed sign-ins on **the same account from any address** before it is locked (stops guessing spread over many addresses) | `20` | 3–1000 |
| `login.account_lockout_seconds` | Length of that account lockout (show it in minutes) | `900` | 60–86400 |
| `sessions.merchant_days` | How many days the merchant and their team stay signed in (`expires_at` in the `Session`) | `30` | 0–365 (`0` = until they sign out: `expires_at: null`). Since November 20 each token keeps the expiry it got: a change applies to new sign-ins and doesn't cut open sessions |
| `sessions.platform_hours` | A platform admin's session, in hours | `12` | 1–72 |
| `passwords.merchant_reset_minutes` | How many minutes a merchant's "forgot password" link works | `60` | 10–1440 |
| `passwords.shopper_reset_window_minutes` | The shopper must have confirmed their number within the last this-many minutes to change the password | `15` | 5–120 |
| `passwords.email_verification_minutes` | (New November 20) How many minutes the link in the merchant's "verify your email" message works | `60` | 10–10080 |
| `platform_two_factor_required` | (New November 20) Platform administrators must sign in in two steps: one who hasn't set it up reaches only the setup screen, and cannot turn it off (section 16.9). A switch | `true` (env `PLATFORM_TWO_FACTOR_REQUIRED`) | `true` / `false` |
| `two_factor_challenge_minutes` | (New November 20) How many minutes the step between the right password and the code stays open; after it `two_factor_challenge_expired` | `5` | 1–30 |
| `two_factor_challenge_max_attempts` | (New 22 November) Wrong codes one challenge takes before it is closed and the password is asked again (the account's code lockout keeps counting) | `3` | 1–10 |
| `two_factor_recovery_codes` | (New November 20) How many recovery codes come with turning it on (each is used once) | `8` | 4–20 |
| `two_factor_drift_steps` | (New November 20) How many 30-second steps before and after now a code is still accepted (phone clock drift) | `1` | 0–3 |

**`messaging` — verification codes and the shopper's session**

| Field | Meaning | Default | Limits |
|---|---|---|---|
| `otp.length` | Digits in a code | `6` | 4–8 |
| `otp.ttl_seconds` | How many seconds a code is valid | `300` | 60–1800 |
| `otp.resend_after_seconds` | Wait between two codes to the same number | `60` | 0–600 |
| `otp.max_per_hour` | Codes to the same number per hour, in one store | `5` | 1–20 |
| `otp.max_per_phone_platform_per_hour` | (New November 20) Codes to the same number per hour **across all stores together** (one number can't be made to cost more by asking in many stores) → `429 otp_limit_reached` | `10` | 1–100 |
| `otp.max_attempts` | Wrong guesses before the code stops working | `5` | 1–10 |
| `otp.verified_for_days` | How many days a confirmed number stays confirmed on the device | `30` | **1**–365 (since November 20: `0` broke sign-up and password reset) |
| `customer_session_days` | How many days the shopper stays signed in | `90` | 1–365 |
| `mail_timeout_seconds` | (New November 20) Seconds to wait for the mail server before giving up, so a slow server can't hold a request open | `10` | 1–120 |
| `allowance_warning_percent` | (Wave 2) the store owner is emailed once a cycle when its messages reach this share of the plan's allowance (section 17.11) | `80` | 0–100 (`0` = no warning) |
| `daily_alert_threshold` | (Wave 2) when all stores' messages in a day pass this number, the super administrators are emailed, once that day | `2000` | 1–10,000,000 |

**`limits` — the number of calls allowed per minute** (unless the key says otherwise). Write "per minute" next to every number. Storefront limits are counted per store; and since November 20 orders, codes, shopper sign-in and reviews **per device** (`X-Device-Id`, without it the address) and per mobile number, with the address as a wide outer bound (`_per_ip`); the rest per address. Dashboard, sign-in and platform limits per account when signed in, otherwise per address. Past the limit → `429 too_many_requests`.

| Field | What it limits | Default | Limits |
|---|---|---|---|
| `storefront_orders` | Placing an order from the storefront (**per device** since November 20) | `20` | 1–1000 |
| `storefront_orders_per_phone` | (New November 20) Placing an order for the same mobile number | `10` | 1–1000 |
| `storefront_orders_per_ip` | (New November 20) Placing an order from the same address (the outer bound) | `100` | 1–10000 |
| `storefront_orders_per_store` | Placing an order from the storefront **for the whole store** | `300` | 1–100000 |
| `storefront_quotes` | Pricing the cart (`checkout/quote`) | `60` | 1–1000 |
| `storefront_tracking` | The tracking page | `15` | 1–1000 |
| `storefront_lookup` | Looking up by order number and mobile | `5` | 1–100 |
| `storefront_otp` | Requesting a verification code (per device) | `3` | 1–60 |
| `storefront_otp_per_phone` | (New November 20) Requesting a code for the same number | `3` | 1–60 |
| `storefront_otp_per_ip` | (New November 20) Requesting a code from the same address | `15` | 1–1000 |
| `storefront_otp_per_store_per_hour` | Verification codes **for the whole store per hour** | `200` | 1–100000 |
| `storefront_auth` | Shopper sign-up and sign-in, code checks, passwords, redeeming points (per device) | `20` | 1–1000 |
| `storefront_auth_per_phone` | (New November 20) The same, for the same number | `10` | 1–1000 |
| `storefront_auth_per_ip` | (New November 20) The same, from the same address | `100` | 1–10000 |
| `storefront_reviews` | The review routes (per device) | `30` | 1–1000 |
| `storefront_reviews_per_ip` | (New November 20) The review routes from the same address | `150` | 1–10000 |
| `register` | Registering a new store | `10` | 1–1000 |
| `login` | Merchant sign-in | `20` | 1–1000 |
| `forgot_password` | Asking for a password reset link | `5` | 1–100 |
| `reset_password` | Setting a new password with the link | `10` | 1–100 |
| `verify_email` | Opening the email verification link | `10` | 1–100 |
| `change_password` | Changing the merchant's password | `10` | 1–100 |
| `resend_verification` | Resending the verification email | `3` | 1–100 |
| `slug_check` | Checking the domain name's availability | `60` | 1–1000 |
| `plans_catalog` | The public pricing page | `60` | 1–1000 |
| `staff_create` | Adding a staff member | `20` | 1–1000 |
| `media_upload` | Uploading images from the dashboard | `60` | 1–1000 |
| `customer_import` | Importing customers | `10` | 1–100 |
| `exports` | (Wave 2) CSV downloads (per account) | `5` | 1–60 |
| `platform_login` | Platform admin sign-in | `10` | 1–100 |
| `platform_change_password` | Changing a platform admin's password | `10` | 1–100 |
| `platform_admin_create` | Adding a platform admin | `20` | 1–1000 |

**`catalog` — products, images and custom fields**

| Field | Meaning | Default | Limits |
|---|---|---|---|
| `max_product_images` | Images on one product | `12` | 1–50 |
| `images.max_upload_kb` | The largest image uploaded from the dashboard, in kilobytes | `4096` | 256–20480, and never above what the server's PHP accepts (`422` whose message states the real limit) |
| `images.max_dimension` | The longest side of an image, in pixels | `6000` | 500–12000 (a fixed ceiling in the code) |
| `images.max_pixels` | Width × height | `16000000` | 1000000–50000000 (a fixed ceiling in the code), and never above what the server's memory can decode (about 20 million at 256 MB; `422` with the real limit) |
| `custom_fields.max_per_entity` | The technical ceiling on custom fields per type; the plan's limit may be lower | `50` | 1–200 |
| `custom_fields.max_options` | Options in one field | `100` | 2–500 |
| `max_variants` | (New November 20) Variants (sizes, colours…) on one product → `422` on `variants` | `100` | 1–1000 |
| `filters_cache_minutes` | (New November 20) How long the storefront's filter counts are kept; any product, category or field change refreshes them at once | `10` | 0–1440 (`0` = worked out on every request) |

**`data` — imports and retention**

| Field | Meaning | Default | Limits |
|---|---|---|---|
| `import_max_rows` | Rows in a customer import file | `5000` | 100–**10000** (since November 20) |
| `import_max_kb` | (New November 20) The largest customer import file, in kilobytes (only the first sheet is read) | `2048` | 64–10240 |
| `retention.otp_days` | Old verification codes are deleted after how many days | `2` | 1–30 |
| `retention.message_log_days` | The log of sent messages is deleted after how many days | `180` | 30–3650 |

**`orders` — the size of one order** (new November 20; storefront, quote and "New order"). Past the limit → `422` on `items` or `items.N.quantity`.

| Field | Meaning | Default | Limits |
|---|---|---|---|
| `max_lines` | Lines (different products or options) in one order or cart | `100` | 1–500 |
| `max_line_quantity` | Pieces of one product or option on one line | `1000` | 1–100000 |

**`jobs` — when the scheduled jobs run**, in the time zone `jobs.timezone` (since November 20; `UTC` unless changed — **not** the server's local time). The `*_at` keys are `"HH:MM"` text in 24-hour form: show them as a **time picker** (hour and minute) and write the chosen zone next to it; any other form → `422`. The scheduler picks up the new time from its next round.

| Field | The job | Default | Limits |
|---|---|---|---|
| `timezone` | (New November 20) The zone the times below are read in: any time-zone name (`Africa/Cairo`, `UTC`…). Show a **searchable time-zone picker** (e.g. the list from `Intl.supportedValuesOf('timeZone')`); an unknown name → `422` | `"UTC"` | A time-zone name |
| `billing_run_at` | The daily billing run (invoices, overdue, downgrade, suspension) | `"02:00"` | `HH:MM` |
| `expire_points_at` | Points expiry | `"03:00"` | `HH:MM` |
| `prune_at` | The daily clean-up (`maintenance:prune`) | `"04:00"` | `HH:MM` |
| `close_shipped_at` | Closing shipped orders (`orders:close-shipped`) | `"05:00"` | `HH:MM` |
| `review_requests_at` | Review reminders | `"10:00"` | `HH:MM` |
| `expire_pending_every_minutes` | How often (in minutes) unconfirmed orders are looked at (the store's `pending_expires_after_hours`) | `60` | **A choice list only** (select): `5` · `10` · `15` · `20` · `30` · `60` |

**`terms` — the platform's terms for merchants** (wave 2, section 17.9). Raising `version` asks every store owner to accept again before using the dashboard.

| Field | Meaning | Default | Bounds |
|---|---|---|---|
| `version` | The terms version in force (any text: `"1"`, `"2026-11"`) | `"1"` | 1–40 characters |
| `url` | Where the terms are published (shown with every request to accept) | `null` | An `http(s)` link up to 500 characters, or `null` |

- **Things left in the code on purpose (technical, not business decisions):** how long a plan's entitlements are cached (300 seconds), the highest value any limit can take (1,000,000,000), and the hard image ceilings (12000 pixels and 50 million pixels) that the setting can't go past. Image sizes are also capped by the server's PHP (see the `catalog` and `reviews` tables): the screen can't know that limit in advance, so show the `422` message.

### Plans and add-ons

Reading (`GET` for the four below) for anyone with `catalog` **or** any `stores.*` permission (for the store's exceptions and add-ons form). Creating, editing and deleting need `catalog` only.

| Method | Path | Description |
|---|---|---|
| GET | `/platform/entitlements` | The list of keys that can be put in a plan (for building the form): `key, type, label, default, soft` |
| GET · POST | `/platform/admin/plans` | The list (with `stores_count`) · create |
| GET · PATCH · DELETE | `/platform/admin/plans/{id}` | Since November 20 the `PATCH` takes `confirm` and `dry_run` (section 16.12) |
| GET · POST | `/platform/admin/addons` | |
| PATCH · DELETE | `/platform/admin/addons/{id}` | Since 22 November PATCH takes `dry_run` and `confirm`: stores that have the add-on keep their terms (21.7) |
| POST | `/platform/admin/addons/{id}/refresh-holders` | (Since 22 November) `{reason, confirm?, dry_run?}`: move every store that has the add-on to its price and entitlements as they are today; needs `billing` too (21.7) |

Plan fields: `key` (fixed after creation) · `name {ar,en}` · `description` · `price_amount` · `currency` · `interval` (`month`/`year`) · `commission_bps` (0–10000) · `commission_cap_amount` · `overage_per_order_amount` · `order_limit_policy` (new November 19: below) · `message_overage_amount` (wave 2: the price per message above `max_messages_per_month`, 0–100,000,000, and `0` = refused) · `entitlements {key: value}` · `is_public` · `is_active` · `is_default` · `position`.

- **`entitlements` on update:** the keys sent are replaced and the rest stay. (For an add-on the whole thing is replaced.)
- **An add-on only adds:** a feature = `true`, a limit = a number that is added (× the quantity).
- Changing a plan's **capabilities** (features and limits) applies to its stores **immediately** — and since November 20 a change that **reduces** them (a lower limit or a feature turned off) for a plan with stores on it answers `409 confirmation_required` with the impact until you send it again with `confirm: true` (section 16.12). Changing **prices** (subscription, commission, its cap, overage order price, and `order_limit_policy`) applies only to whoever takes the plan afterwards; an existing store stays on its prices until you send it `refresh_terms`.
- **Deleting:** a plan with stores on it → `409 plan_in_use`; an add-on held by a store → `409 addon_in_use`. The alternative: `is_active: false` (those on it keep it, and nobody new can take it).
- There is always exactly one default plan: `409 default_plan_required` if you try to remove it without a replacement.
- `is_public: false` = a plan hidden from the pricing page but which can be given to a particular store (a special offer).

**`order_limit_policy` — when a store's orders in the cycle reach the plan's `max_orders_per_month`** (a required choice on the plan form, 4 options, radios with Arabic names and their meaning under them):

| Value | Name on the form | Meaning |
|---|---|---|
| `allow` | **«يكمّل من غير رسوم»** (Continue, no charge) | Orders carry on as normal and the limit is only a guide: not a penny more, even if the plan has an extra-order price |
| `charge` | **«يكمّل ويدفع عن الزيادة»** (Continue and pay for the extra) | Orders carry on, and each order above the limit is billed at `overage_per_order_amount` on the next invoice |
| `block_storefront` | **«يقفل واجهة المتجر»** (Close the storefront) | The storefront stops taking orders until the next cycle; the merchant can still record orders by hand from the dashboard |
| `block_all` | **«يقفل كل الطلبات»** (Stop all orders) | No new orders at all (neither from the storefront nor the dashboard) until the next cycle or a bigger plan |

- **`charge` needs a price per extra order:** without an `overage_per_order_amount` above zero → `422` on `order_limit_policy`. On the form: if `charge` is chosen make the price field required, and if anything else is chosen make clear the price won't be charged.
- **If not sent on create:** `charge` if there is an extra-order price, otherwise `allow`. The ready-made plans: Free `allow`, Basic and Growth `charge`, Pro `allow` (no limit anyway).
- **Like prices:** the policy is frozen into the store's subscription terms when it takes the plan. Changing it on the plan reaches an existing store when you send it `refresh_terms: true`. For one store at once: `PATCH /platform/stores/{id}` with `order_limit_policy` (the "Stores" section).
- Cancelled and returned orders aren't counted. And the emails to the owner (a warning at `billing.order_limit_warning_percent` and on reaching the limit) go once per cycle.

---

## 10. Changes from the November 18 review (check them if you started building before it)

| Where | What changed | What to do |
|---|---|---|
| Customer forgot password | `reset-password` needs a `verification_token` issued in the last **15 minutes**, otherwise `422 verification_expired` | Always request a new code on the "Forgot password" screen; don't use a previously saved token |
| Home | `recent_orders` comes as `[]` without the `orders` permission, and `loyalty` comes as `null` without `customers` or `loyalty` | Hide both sections when they come like that |
| Orders | `returned` on a paid order makes `payment_status = "refunded"` | Show it as «مردود» (Refunded); the merchant is the one who actually refunds the money |
| New order from the dashboard | `source: "storefront"` is rejected `422` | Don't show it in the sources list |
| Coupons | Changing the type to "percent" needs a value of 1–100 in the same request | Send `type` and `value` together |
| Customer merge | If the other record has credit or points, the `loyalty` permission is needed (`403`) | Show «محتاج صلاحية الولاء» (Loyalty permission required) |
| Team | A staff member can't edit or delete themselves, and can only grant the permissions they have (`403` with `errors.permissions`) | Lock the user's own row, and show only the permissions they have |
| Custom fields | Restoring from the archive may respond `402` or `422` (the limit); since 22 November there is no permanent deletion (`422 custom_field_purge_not_allowed`, section 21.5) | Offer Archive only |
| Custom fields | Changing the rules or options is rejected `422` if the default value is no longer valid | Show the error on the default-value input |
| Store settings | The primary colour, shipping price, cash on delivery, and number verification can't be sent as `null` | Send the value or don't send the key |
| Storefront search | Matches only the name and slug (not the product code) | — |
| Platform panel | Deactivating the trial plan `409`; a deactivated plan can't be the default `422`; reopening a store suspended for billing that still has arrears `409 billing_overdue` unless with `auto_suspend_exempt: true` | Show the message, and suggest the exemption in the reopening case |

**Unchanged in shape:** a guest order with the number of a customer who **has an account** is recorded normally, but it doesn't change the account holder's email, consent or addresses.

---

## 11. Changes from the second review (November 18)

**New:**

| Method | Path | Permission | Description |
|---|---|---|---|
| PATCH | `/auth/me` | Anyone logged in | `{name?, phone?}` — edit their own name and mobile (not the email) — since November 20 also `locale?` (section 18) |
| POST | `/admin/orders/quote` | `orders` | Same body and response as `checkout/quote`: the total and stock problems before saving a "New order" |
| GET | `/health` | Public | For monitoring |
| GET · POST | `/webhooks/whatsapp` | Meta's servers only (signed) | Since 26 November: WhatsApp delivery statuses and button replies. Never call it from a frontend — section 29 |
| GET · POST · PATCH | `/storefront/shipping/regions` · `/admin/shipping/zones` (and its writes) · `/platform/geo/*` | Public · `shipping` · platform `geo` | Since 26 November: shipping zones by region and the platform's regions — section 30 |

**Changed:**

| Where | What changed | What to do |
|---|---|---|
| Editing an order | `PATCH /admin/orders/{id}` accepts `customer_name` and `shipping_address` until the order ships; after that `409 order_not_editable` | A «تصحيح العنوان» (Correct the address) button in the `pending` / `confirmed` / `processing` statuses only |
| "Needs review" | Cleared automatically as soon as the order is confirmed or cancelled | The filter now shows what is really pending |
| Orders permission | Reads products and customer addresses (without editing) | The "New order" form works for an orders staff member |
| "My plan" | `balance_due_amount`, `accrued` and `pay` come as `null` for anyone without `settings` | Hide the money section |
| Team | A staff member can't change a member who has more permissions than them (`403`) | Lock the row |
| Categories | A parent category page shows the products of its children; deleting a category that a custom field is limited to gives `409 category_in_use` with `errors.fields` | Show the fields and ask for them to be moved or archived |
| Low stock | Includes products whose stock is on sizes, up to 10 | — |
| Coupon and referral code | `errors.reason` is a fixed word with `coupon_invalid` and `referral_invalid` (the list is in types.ts) | Translate from `reason` instead of `message` |
| Verification code | Arabic digits (١٢٣) are accepted | Don't convert them yourself |
| Customer order | `notes` and `items[].product_id` in the order response | A link to the product |
| Tracking | The tracking link keeps working while the store is suspended | — |
| Registration | `currency` must be one of the platform's currencies (currently `EGP`) | Don't show a currency choice |
| Upgrade | `409 invoice_unpaid` (with `errors.invoice_id`) if the renewal invoice is still open | «ادفع الفاتورة دي الأول» (Pay this invoice first) + a link |
| Platform panel | `?payment_claimed=1` returns `claimed_invoices[]` for each store; `pay` for an upgrade invoice on an overdue store gives `409 billing_overdue`; changing plan while there is a payment claim gives `409 payment_being_confirmed`; the default plan must be free; `Accept-Language` now works | The list of claims from a single call |
| Cash on delivery turned off | Only blocks storefront orders | Warn the merchant in settings that this stops purchases from the store |

---

## 12. Group A changes (November 18)

Six operational decisions built together. No new endpoints (still 128); what's new is fields, filters, settings and one permission. The details are in their places (section 4: orders, customers, store and settings · section 9: platform settings), and this is the summary.

**Watch out — behaviour changes (check them even if you won't build the new things):**

| Where | What changed | What to do |
|---|---|---|
| Permissions | A ninth permission **`pricing`** in `user.permissions` and in the staff member's `permissions[]` | Add it to the team screen («الأسعار: خصم خاص وسعر توصيل مختلف» (Pricing: special discount and different delivery price)) and to the union in the code. Existing staff **don't** have the permission until it is granted to them |
| "New order" | `manual_discount_amount` > 0 or any `shipping_amount` without `pricing` → `403 forbidden` (create and quote) | Hide both inputs and don't send the two keys at all for anyone without the permission |
| `due_amount` | Is now `total − credit − prepaid` (was `total − credit`) in `AdminOrder` and `PublicOrder` | If you were calculating it in the frontend, remove the calculation and take it from the response |
| `cod_risk` | Calculated over the last N orders only, one refusal is now `medium` by default (was `high`), and `out_of_stock` / `merchant_error` / `expired` don't count against the customer | Don't calculate the flag from `stats`. Customers who were `high` may show as `medium` or `low` |
| `payment_status` | Can be `paid` **before** delivery (the prepayment covered the order), and `refunded` for an order that was **cancelled** with a prepayment on it (not only a returned one) | Don't assume `paid` means `delivered` |
| Pending orders | Unconfirmed storefront orders are cancelled automatically after 48 hours (a setting) | Show the deadline, and `close_reason: expired` |
| Shipped orders | Turn `delivered` automatically after 30 days (a platform setting) | A timeline line with `by: null`; show it as «اتقفل تلقائيًا» (Closed automatically) |
| Platform commission | The base is now `subtotal − discount` (credit used is **no longer** deducted) | Update any text explaining the commission. Example: 250.00 of goods, 100.00 of it credit, at 2% → 5.00 (was 3.00) |
| `PATCH /admin/orders/{id}` | `409 order_not_editable` now covers the prepayment fields too | Same handling as address correction |

**New:**

| Topic | API | What the frontend does |
|---|---|---|
| Deposit / prepayment | `prepaid_amount`, `prepaid_method`, `prepaid_note` in `POST /admin/orders` and `PATCH /admin/orders/{id}`; returned in `AdminOrder`. `PublicOrder` has `prepaid_amount` | A «مدفوع مقدمًا» (Prepaid) section in "New order" and on the order page (until shipping). On tracking: «مدفوع مقدمًا» (Prepaid) and «المطلوب عند الاستلام» (Due on delivery) |
| Amount to refund | `refund_due_amount` on a cancelled/returned order | Alert «مطلوب رد X للعميل» (X must be refunded to the customer) |
| Price by hand | `manual_discount_amount`, `manual_discount_reason`, `shipping_amount` on create and quote; the quote and the order return `manual_discount_amount` | Two inputs in "New order" for holders of `pricing`, with the reason required alongside the discount |
| Closing reason | `reason` in `POST /admin/orders/{id}/status`; `close_reason` on the order; filter `?close_reason=` | A reason-picker dialog with cancellation and return |
| Trusted customer | `trusted` in `PATCH /admin/customers/{id}` and in `Customer` | A switch in the customer profile + a marker next to the badge |
| Orders needing closing | `needs_closing` and `status_changed_at` on the order; filter `?needs_closing=1`; `orders_needing_closing` on the home page | A card on the home page + a filter + a flag on the row |
| Low-stock threshold | `low_stock_at` on the home page | The heading from this number |

**Every default number is now a setting that can be changed at any time:**

| Setting | Default | Limits | Who changes it |
|---|---|---|---|
| `settings.orders.pending_expires_after_hours` | 48 | 1–720, `null` = never | The merchant — `PATCH /admin/store` |
| `settings.risk.window_orders` | 10 | 3–100 | The merchant |
| `settings.risk.high_min_refused` | 2 | 1–20 | The merchant |
| `settings.risk.high_min_refused_percent` | 50 | 1–100 | The merchant |
| `settings.catalog.low_stock_at` | 5 | 0–10000 | The merchant |
| `billing.shipped_orders.alert_after_days` | 14 | 0–365, `0` = no alert | The platform admin — `PATCH /platform/settings` |
| `billing.shipped_orders.auto_deliver_after_days` | 30 | 0–365, `0` = never | The platform admin |
| `billing.claims_honoured` | 2 | 0–10 | The platform admin |

The prepayment, the manual discount and the closing reason have no default numbers, so they have no settings.

**Settings screens needed:** in the store settings, an "Orders" section (the confirmation deadline with a "Never" option), a "Delivery risk" section (the three numbers + a sentence explaining the rule), and a "Low-stock threshold" input. And in the platform panel, three new inputs in the billing settings.

**In `types.ts` and `api-client.ts`:** `CloseReason`, `PrepaidMethod`, `AdminOrderInput`, `AdminQuoteInput`, `OrderAdjustments`, `OrderPrepayment`, `OrderUpdateInput`, `OrderStatusInput`, `CustomerUpdateInput`; and `orders.list` (two filters), `orders.create`, `orders.update` (new), `orders.quote`, `orders.setStatus` (`reason` parameter), `customers.update`.

---

## 13. Product reviews

A customer who received a product reviews it (stars, plus an optional title, text and photos), and published reviews appear on the product page with their average on the product card. The merchant moderates, publishes, rejects, hides and replies from the dashboard. **20 new endpoints** (the total is now 148): 10 for the storefront and 10 for the dashboard.

**The rules in a few lines (read them before any screen):**

- **Who can review:** by default only someone the product was **delivered** to (a `delivered` order containing the product), and within a period from delivery (90 days by default). **One review per customer per product.**
- **Identity in two ways:** a customer logged in to their account (Bearer token) → anything delivered to them. Or a guest with their order's **`tracking_token`** (the same token as the tracking link) → only that order's products. **There is no code (OTP)** for reviews.
- **Lifecycle:** `pending` → `published` or `rejected` · `published` → `hidden` · `rejected` / `hidden` → `published`.
- By default every review waits for the store's approval (`requires_approval`). If the store turns approval off, a review is published immediately **unless** it contains a link, an @handle or a phone number (even in Arabic digits), in which case it waits.
- The merchant **can't edit or delete** the customer's words: they can only publish, reject or hide (with a required written reason) and reply.
- Photos, automatic reminders and the points reward need the **`reviews_plus`** plan feature. Everything else is in all plans.
- HTML is stripped from the title and text on the server. Display them as plain text (not `innerHTML`).

> **If you started building before November 19 (the second round), check:** (1) `reviewable` is now paginated and by default returns only what **hasn't been reviewed yet**: a product that has been reviewed disappears from it, so send `status=all` to show written reviews (13.2, 13.5). (2) The points reward is once per product, even if the customer deletes and writes again (13.6). (3) Saving review settings responds `422` if the review period isn't longer than the reminder day (13.8). (4) A store review's photo must actually exist, otherwise `422` on `photos` (13.7). (5) The signature of `shop.reviews.reviewable` in the client has changed (13.10).

### 13.1 The endpoints

**Storefront** (all with `X-Store`):

| Method | Path | Who | Description |
|---|---|---|---|
| GET | `/storefront/products/{slug}/reviews` | Any visitor | The product's published reviews + `meta.rating`. Filters: `rating` (1–5), `with_photos=1`, `verified=1` · `sort`: `newest` (the default) / `helpful` / `highest` / `lowest` · `page`, `per_page` (default 10, up to 50) |
| GET | `/storefront/reviews/reviewable` | Identity | "What can I review?" → `{ settings, items[] }` + paging `meta`. `status`: `pending` (**the default**: not yet reviewed) / `reviewed` / `all` · `page`, `per_page` (default 20, up to 50). A guest sends `?tracking_token=` |
| POST | `/storefront/reviews/media` | Identity | Upload one photo (`multipart`: `file` + `tracking_token` for a guest) → `201 { id, url }` |
| POST | `/storefront/reviews` | Identity | `{ product_id, rating, title?, body?, media_ids?, tracking_token? }` → `201 OwnReview` |
| PATCH | `/storefront/reviews/{id}` | The review's author | Partial update with the same fields (without `product_id`) → `OwnReview` |
| DELETE | `/storefront/reviews/{id}` | The review's author | Delete. A guest sends `?tracking_token=` in the query |
| POST | `/storefront/reviews/{id}/helpful` | Any visitor | "Helpful" → `{ helpful_count, helpful_by_me: true }` |
| DELETE | `/storefront/reviews/{id}/helpful` | Any visitor | Undo → `{ helpful_count, helpful_by_me: false }` |
| POST | `/storefront/reviews/{id}/report` | Any visitor | `{ reason, note?, tracking_token? }` → always success. Since November 20 a report from a signed-in shopper or with the order's `tracking_token` is **trusted** and counts toward hiding the review automatically; an anonymous one is only recorded. `403 reviews_disabled` when reviews are off (also `helpful`) |
| GET | `/storefront/me/reviews` | Account only | Everything the customer has written in all statuses, newest first, 20 per page (`page` only) |

- "Identity" = the customer's Bearer token **or** `tracking_token`. Without either → `401 review_identity_required`. Since November 20 a `tracking_token` reaches **only the reviews of its own order**, and if the customer has an account → `401 review_sign_in_required` (they sign in: 13.5).
- All routes from `reviewable` through `report` share a limit of **30 calls per minute** per IP address per store (`429 too_many_requests`). (Several customers behind the same router share this limit.) Reads (`…/reviews` and `me/reviews`) aren't counted.
- The product must be listed (`active`); otherwise `404`. A product taken off sale keeps its reviews, and they come back with it.

**Dashboard** (all with the **`reviews`** permission):

| Method | Path | Description |
|---|---|---|
| GET | `/admin/reviews` | The list, newest first. Filters: `status`, `held_reason`, `rating`, `product_id`, `customer_id`, `source` (`customer`/`merchant`), `reported` (1/0), `answered` (1/0), `with_photos=1`, `search` (title, text and author name) · `page`, `per_page` (20, up to 100) |
| POST | `/admin/reviews` | Add a review that reached the store from outside → `201 AdminReview` |
| GET | `/admin/reviews/{id}` | The review + `reports[]` |
| PATCH · DELETE | `/admin/reviews/{id}` | **Only for a review the store entered itself** (`source: merchant`). On a customer review → `409 review_not_yours` |
| POST | `/admin/reviews/{id}/publish` | Publish (from `pending` / `rejected` / `hidden`) |
| POST | `/admin/reviews/{id}/reject` | `{ reason }` — reject a `pending` review |
| POST | `/admin/reviews/{id}/hide` | `{ reason }` — hide a `published` review |
| PUT | `/admin/reviews/{id}/reply` | `{ body }` — the store's reply (one per review; sending again replaces it) |
| DELETE | `/admin/reviews/{id}/reply` | Remove the reply |

Every call on a single review (even `DELETE …/reply`) returns a full `AdminReview` with `reports`: refresh the row from the response. The exception is `DELETE /admin/reviews/{id}`, which returns `data: null`.

### 13.2 The shapes (all in `types.ts`)

```jsonc
// ProductRating — على المنتج وفي meta.rating
{ "average": 4.37, "count": 12, "breakdown": { "1": 0, "2": 1, "3": 1, "4": 1, "5": 9 } }

// PublicReview — اللي الزائر بيشوفه
{
  "id": "…", "rating": 5, "title": "ممتاز", "body": "الخامة حلوة والمقاس مظبوط",
  "author_name": "Ahmed A.",          // الاسم مختصر من السيرفر: الاسم الأول + أول حرف من التاني
  "verified_purchase": true,          // badge "مشتري موثّق"
  "from_store": false,                // true = المتجر هو اللي دخّله: badge "مضاف من المتجر"
  "options": { "Size": "M" },         // اللي اشتراه؛ {} لو مفيش
  "photos": ["https://…/a.jpg"],
  "helpful_count": 3, "helpful_by_me": false,
  "reply": { "body": "شكرًا لثقتك", "at": "2026-11-18T10:00:00+00:00" },   // أو null
  "edited": false,
  "created_at": "2026-11-17T09:00:00+00:00"
}

// OwnReview = PublicReview + مكان التقييم دلوقتي (رد الإنشاء والتعديل، reviewable، me/reviews)
{ "…": "…", "status": "pending", "product_id": "…", "photo_ids": ["…"],
  "can_edit": true, "editable_until": "2026-12-17T09:00:00+00:00", "points_awarded": 0 }

// GET /storefront/reviews/reviewable?status=pending&page=1&per_page=20
// data:
{ "settings": { /* نفس store.reviews */ },
  "items": [ { "product": { "id": "…", "slug": "shirt", "name": "قميص", "image": "https://…" },
               "options": { "Size": "M" }, "review": null /* أو OwnReview */ } ] }
// meta (في الـ envelope جنب data، زي أي قايمة):
{ "current_page": 1, "per_page": 20, "total": 3, "last_page": 1 }
```

**`reviewable` is now paginated and by default returns only what hasn't been reviewed yet (a behaviour change, November 19):**

- `status=pending` (the default if you don't send it): the products the customer **hasn't written about yet**. As soon as they review a product, **it disappears from this list** (even if their review is still `pending` or was rejected). So every `items[].review` here is `null`.
- `status=reviewed`: only those they have written about (any status), with `review` filled in.
- `status=all`: both. **Any screen that used to show the written review from `reviewable` must send `status=all` (or `reviewed`)**, otherwise the written reviews will disappear from it.
- One row per **listed** (`active`) product, most recently delivered first. A product taken off sale doesn't appear. There is no cap (the old cap of 200 items was removed): pagination is the solution.
- `meta`: `{ current_page, per_page, total, last_page }`. A `status` other than the three or a `per_page` outside 1–50 → `422 validation_failed`.
- The store has reviews turned off → `items: []` and `meta.total: 0`.

- The mobile number and customer data **never appear** in any public response.
- `OwnReview` doesn't contain the rejection reason: `moderation_note` is for the team only.
- `AdminReview` (the dashboard) has the real author and everything the store has done: `status`, `held_reason`, `source`, `verified_purchase`, `rating`, `title`, `body`, `author_name`, `options`, `photos[] {id, url, path}`, `product {id, name{ar,en}, slug, image, deleted}`, `customer {id, name, phone, status}` (or `null` for a store review), `order {id, number, status}` (or `null`), `reply {body, at, by}`, `helpful_count`, `reports_count`, `reports_dismissed`, `reports[] {reason, note, trusted, at}` (**only in the single-review response, not in the list**), `moderation_note`, `moderated_by`, `moderated_at`, `points_awarded`, `edited_at`, `published_at`, `created_at`.

### 13.3 Storefront: the reviews block on the product page

Show the block only if `store.reviews.enabled` is `true`. (If off: `product.rating` comes as `null`, and the list comes back empty with `meta.rating: null`.)

| Part | From where | Notes |
|---|---|---|
| The summary (stars + «4.4 من 5» (4.4 out of 5) + «12 تقييم» (12 reviews)) | `product.rating` or `meta.rating` | If `count = 0`, show «لا توجد تقييمات بعد» (No reviews yet) and a «كن أول من يقيّم» (Be the first to review) button if the customer can |
| The bars (5 → 1) | `rating.breakdown` | Bar length = `breakdown[n] / count`. Clicking a bar = filter `rating=n` |
| Filters | `rating`, `with_photos=1`, `verified=1` | chips: «بصور» (With photos), «مشتري موثّق» (Verified buyer), and the number of stars |
| Sort | `sort` | الأحدث (Newest) `newest` · الأكثر إفادة (Most helpful) `helpful` · الأعلى تقييمًا (Highest rated) `highest` · الأقل تقييمًا (Lowest rated) `lowest` |
| Pages | The usual `meta` | 10 per page; «عرض المزيد» (Show more) with `page + 1` |
| Each review | `PublicReview` | Stars, `title`, `body`, `author_name`, the date, `options` («المقاس: M» (Size: M)), the photos (lightbox), «(معدّل)» ((edited)) if `edited` |
| «مشتري موثّق» (Verified buyer) | `verified_purchase: true` | A green badge |
| «مضاف من المتجر» (Added by the store) | `from_store: true` | A neutral badge. It is never verified. The two never come together |
| The store's reply | `reply` | A block under the review: «رد {اسم المتجر}» (Reply from {store name}) + `reply.body` + the date |
| «مفيد (3)» (Helpful (3)) | `helpful_count`, `helpful_by_me` | The button is pressed if `helpful_by_me`. Clicking: `POST …/helpful`, and the second time `DELETE …/helpful`; update the count from the response |
| «تبليغ» (Report) | `POST …/report` | A dialog with the reason (table 13.9) and an optional note (up to 300 characters) |

- `meta.rating` comes back with **every** page and is updated with every change: use it instead of `product.rating` if the page has been open for a while. The numbers are for the whole product, not for the current filter.
- Send the customer token with the list if they're logged in, so that `helpful_by_me` is theirs. A visitor without an account is identified by their IP address only (since November 20; the browser type no longer counts): enough for the "Helpful" button but not an identity (two people on the same network may see the button pressed).
- "Helpful" and "Report" are **once per visitor**, and repeating them doesn't return an error (even two clicks at the same instant count as one vote). A report responds with the same message whether new or repeated: show «شكرًا، المتجر هيراجعه» (Thanks, the store will review it) and disable the button locally.
- On the customer's own review (logged in to their account): `422 review_own`. Hide both buttons if the review is theirs (compare `id` with `me/reviews` or `reviewable`).
- When reports reach the store's threshold (3 by default), the review disappears from the list until the store reviews it. A "Helpful" or "Report" call on a review that is no longer published → `404`: remove it from the list.

### 13.4 The review form

**Build it from `store.reviews`** (`GET /storefront/store`; the same values come back in `reviewable.settings`):

| Key | What you do with it |
|---|---|
| `enabled` | `false` → no form, no block, no stars |
| `verified_only` | `true` (the default) → show «اكتب تقييم» (Write a review) only for products in `reviewable`. `false` → any known customer (logged in to their account, or a guest with a `tracking_token` for any of their orders) can review any listed product, without the verified badge if they didn't buy it. (`reviewable` still returns only what was delivered; show «اكتب تقييم» (Write a review) on all products for a known customer) |
| `requires_approval` | `true` → under the submit button: «تقييمك هيظهر بعد مراجعة المتجر» (Your review will appear after the store reviews it) |
| `max_photos` | `0` → **hide** the photo picker (the store has turned photos off or its plan doesn't include them). Otherwise this is the maximum number |
| `photo_max_kb` | Check `file.size` before uploading (4096 = 4MB by default) |
| `max_body_chars` | `maxlength` for the text + a counter (2000 by default) |
| `edit_days` | `0` → warn before submitting «مش هتقدر تعدّل التقييم بعد إرساله» (You won't be able to edit the review after submitting it). Otherwise: «تقدر تعدّله خلال N يوم» (You can edit it within N days) |
| `reward_points` | Greater than zero → «اكسب N نقطة لما تقييمك يتنشر (مرة واحدة لكل منتج)» (Earn N points when your review is published (once per product)) (13.6) |

**Fields:** `rating` 1–5 (**the only required one**: stars alone are a complete review) · `title` up to 150 characters · `body` up to `max_body_chars` · `media_ids[]`.

**Photos (upload first, then send the ids):**

1. For each photo: `POST /storefront/reviews/media` with `multipart` containing `file` (JPG / PNG / WebP up to `photo_max_kb`), and a guest adds `tracking_token` as a field in the same form → `{ id, url }`. Show the `url` as a thumbnail.
2. Send the review with `media_ids: [id, …]` **in the order you want them displayed**.
3. More than `max_photos`, or an `id` that isn't this customer's or is used in another review → `422 validation_failed` on `media_ids`.
4. A photo uploaded and not sent with a review is deleted automatically after 24 hours (a platform setting). If the form stays open longer than that, ask for it to be uploaded again when a `422` comes back.
5. Uploaded photos waiting for a review have a limit (3 × `max_photos`); after it `429 review_limit_reached`.
6. `403 review_photos_disabled` if `max_photos = 0` (the store has turned photos off, or its plan doesn't include `reviews_plus`) or the store has turned reviews off entirely.

**After submitting** (`201`): read `data.status`:

| `status` | Message |
|---|---|
| `published` | «شكرًا! تقييمك اتنشر» (Thanks! Your review has been published) + if `points_awarded > 0`: «وكسبت N نقطة» (and you earned N points) |
| `pending` | «شكرًا! تقييمك هيظهر بعد ما المتجر يراجعه» (Thanks! Your review will appear after the store reviews it) |

`pending` can come back even if `requires_approval: false` (the text contains a link or a number); so rely on the returned `status`, not on the setting.

### 13.5 The two identity paths

**A) Customer logged in to their account → "My orders" and "My reviews"**

1. `GET /storefront/reviews/reviewable` (with the token) → every product delivered to them within the store's period, one row per product (latest purchase), most recently delivered first, 20 per page. By default only what **hasn't been reviewed yet** (13.2).
2. **A «قيّم مشترياتك» (Review your purchases) screen** (or «تقييمات مستنياك» (Reviews waiting for you)): two tabs:
   - **«مستني تقييمك» (Waiting for your review)** → `reviewable({ status: 'pending' })`. The count on the tab comes from `meta.total`. After the customer submits a review, **remove the row from the list locally** and decrease the count (or reload the current page); if the page becomes empty and there is a page before it, go back to it.
   - **«اتقيّمت» (Reviewed)** → `reviewable({ status: 'reviewed' })`: every row has `review`: «تقييمك ★★★★☆» (Your review ★★★★☆) + its status (13.6) + edit if `can_edit`.
   - Pages: «عرض المزيد» (Show more) with `page + 1` up to `meta.last_page` (or page numbers). `per_page` up to 50.
   - If the "Waiting" tab is empty (`meta.total = 0`): «قيّمت كل مشترياتك، شكرًا!» (You've reviewed all your purchases, thank you!).
   - If you want a single list with both: `status: 'all'` and show «قيّم» (Review) or «تقييمك» (Your review) depending on `review`.
3. In "My orders" on a `delivered` order: next to each product «قيّم المنتج» (Review the product) or «تقييمك ★★★★☆» (Your review ★★★★☆). `reviewable` isn't filtered by order or by product for a logged-in customer, so use the step-2 screen as the source, or rely on the submit response: `409 review_exists` (with a `review_id` you open for editing).
4. On the product page: «اكتب تقييم» (Write a review) for a known customer if the product appears in `reviewable` (`status: 'pending'`). **The list is now paginated**, so don't decide from the first page only: either fetch all the pages at once (`per_page: 50`) and store them for the session, or show the button to the logged-in customer and handle the response (`403 review_purchase_required` → «التقييم متاح لمن استلم المنتج فقط» (Reviews are only for those who received the product), `409 review_exists` → «عدّل تقييمك» (Edit your review)).
5. `GET /storefront/me/reviews` → a «تقييماتي» (My reviews) page with all statuses (13.6).
6. Submitting without `tracking_token`.

**B) Guest → the tracking page**

1. The tracking page (`/orders/track/{token}`) fetches the order with `GET /storefront/orders/track/{token}`. If `status = delivered` and `store.reviews.enabled`: call `GET /storefront/reviews/reviewable?tracking_token={token}&status=all` → **only this order's** products. **Send `status=all`**: without it (the default is `pending`) products already reviewed won't come back, and the section won't show the written review. (A single order is usually less than a page; if `meta.last_page > 1`, continue through the pages.)
2. Show a «قيّم مشترياتك» (Review your purchases) section: for each item, a «قيّم» (Review) button if `review: null`, or its written review.
3. Every write call sends the same token: in the body with `POST /reviews` and `PATCH`, as a form field with the photo upload, and in the query with `DELETE`.
4. **The reminder link:** the email/WhatsApp the customer receives after delivery contains `https://{store domain}/orders/track/{token}?review=1`. The storefront **must** serve this path, and when `review=1` scroll to the section and open the form by itself (for the first product not yet reviewed, or the list of products if there is more than one). If everything has been reviewed (every item in `items` has `review`, or `status=pending` returns `meta.total: 0`), show «شكرًا، قيّمت كل مشترياتك» (Thanks, you've reviewed all your purchases). **If the customer has an account** (since November 20) the link answers `401 review_sign_in_required`: show the sign-in screen with «ادخل حسابك عشان تقيّم مشترياتك» (Sign in to review your purchases), then come back to the same address and continue as path A.
   - This path is different from the `/track/{tracking_token}` suggested in section 6: make both open the same page, or ask the platform operator to change `REVIEWS_LINK_PATH`.
5. Empty `items` means: the order hasn't been delivered yet, or the review period has passed, or the products are no longer listed: hide the section.

- If the customer is logged in to their account **and has** a token, the account is used and the token is ignored.
- An expired account token responds with the usual `401 unauthenticated` (log out). `401 review_identity_required` means there is no identity at all: **don't clear** any token; show «ادخل حسابك أو افتح رابط طلبك» (Log in to your account or open your order link). If your client logs out on any 401, make an exception for this code **and for `401 review_sign_in_required`** (send them to sign in instead).
- Suggestion: store in the browser the `tracking_token` of every order placed from it, so the product page can show «اكتب تقييم» (Write a review) to a guest without them hunting for the link.
- **Since November 20:** one order's token reaches **only that order's reviews** (a review from another order → `404`), and never the reviews of a customer who has an account (`401 review_sign_in_required`): anyone can place an order with someone else's number and get a link.

### 13.6 The customer's own review: statuses, editing and deleting

| `status` | Show the customer | Buttons |
|---|---|---|
| `pending` | «في انتظار مراجعة المتجر» (Awaiting the store's review) — not visible to people yet | Edit (if `can_edit`) · Delete |
| `published` | «منشور» (Published) + a link to the product | Edit (if `can_edit`) · Delete |
| `rejected` | «لم يُنشر» (Not published) — the store didn't approve it. **Without a reason** (the reason isn't sent to the customer) | Edit (if `can_edit`): «عدّله وابعته تاني للمراجعة» (Edit it and send it for review again) · Delete |
| `hidden` | «غير ظاهر حاليًا» (Not currently visible) — the store hid it (or the order was returned and the store chose hiding) | Same as `rejected` |

- **Editing** `PATCH /storefront/reviews/{id}`: available as long as `can_edit: true` (until `editable_until` = date written + `edit_days`; `null` = the store doesn't allow editing). Show «تقدر تعدّل لحد {editable_until}» (You can edit until {editable_until}). After the period → `409 review_not_editable`: refresh and hide the button.
- An edited review is assessed again like a new one: it may go back to `pending`, and it shows «(معدّل)» ((edited)). A review that was `rejected` or `hidden` **always** goes back to `pending` for the store, with `held_reason: resubmitted` (since November 20), whatever the store's other rules. An edit that changes nothing changes nothing. And a review taken down because of reports (`pending` + `held_reason: reported`) **stays** `pending` after editing until the store sees it (editing doesn't bring it back). Read `status` from the response.
- **A blocked customer** can't edit even an old review → `403 review_not_allowed`. Deleting is still allowed for them.
- **Photos when editing:** `media_ids`, if sent, **replaces** the list: send the `photo_ids` that stay + the new ones. Removed ones have their file deleted. If the key isn't sent, the photos stay. `[]` removes all of them.
- **Deleting** `DELETE /storefront/reviews/{id}`: at any time and in any status (even if the store has turned reviews off). Ask for confirmation: «هيتحذف نهائيًا» (It will be deleted permanently) + if `points_awarded > 0`: «وهتتسحب الـ N نقطة. لو كتبت تقييم تاني للمنتج ده، مش هتاخد نقط عليه تاني لو كنت صرفتها» (and the N points will be withdrawn. If you write another review for this product, you won't get points for it again if you had spent them). After that the customer can write a new review if still within the period. (Deleting doesn't restore the daily review limit: the deleted review still counts within the 24 hours.)
- Editing while the store has reviews turned off → `403 reviews_disabled`.
- A review that isn't this customer's → `404 not_found`.
- **Points: once per product, not per review** (November 19). They are granted as soon as the review is published (`points_awarded`) — since November 20 only for a **verified purchase**, and never for a blocked customer — and withdrawn if it is rejected, hidden or deleted. The server remembers that the customer was rewarded for this product **even after the review is deleted** (without keeping their words). Points are granted again (for a new review, or for the same review if it is published again) **only if all the points that were withdrawn actually came back**:
  - Deleted while still holding the points → all withdrawn → if they write again and it is published they get them again (the net is the same number).
  - Spent the points (converted them to credit), then deleted and wrote again → **`points_awarded: 0`**. Same if the store hid it after they spent them and then republished it.
  - Rely on the returned `points_awarded`; don't assume publishing = points. If `reward_points > 0` and `points_awarded = 0` after publishing, show: «اتكافئت على تقييم المنتج ده قبل كده، والمكافأة بتتدّى مرة واحدة لكل منتج.» (You've already been rewarded for reviewing this product, and the reward is given once per product.) And in the form you can write next to «اكسب N نقطة» (Earn N points): «(مرة واحدة لكل منتج)» ((once per product)).
  - A review that went back to `pending` keeps its points. They appear in the points statement as `review_reward` / `review_reversed`.

### 13.7 Dashboard

**The list** — `GET /admin/reviews`:

| Tab | Query | Notes |
|---|---|---|
| **مستني مراجعة (Waiting for review)** (the default if there are any) | `?status=pending` | The badge comes from `dashboard.reviews_pending` (refresh it after every publish/reject). `null` = the staff member has no permission |
| منشور (Published) | `?status=published` | |
| مرفوض (Rejected) | `?status=rejected` | |
| مخفي (Hidden) | `?status=hidden` | |
| عليها بلاغات (Reported) | `?reported=1` | |
| من غير رد (Unanswered) | `?answered=0&status=published` | |

And side filters: stars `rating`, product `product_id`, customer `customer_id` (from the customer profile), source `source`, with photos `with_photos=1`, hold reason `held_reason`, and search `search`.

**The row:** the stars, the title and the start of the text, the product (`product.name` + the image; if `product.deleted` show «منتج محذوف» (Deleted product)), the author (`customer.name` + `customer.phone` and a link to their profile; for a store review `author_name` + a «مضاف من المتجر» (Added by the store) badge), the order number, badges: the status, the hold reason (`held_reason`), «مشتري موثّق» (Verified buyer), «N بلاغ» (N reports) (`reports_count`), «تم الرد» (Replied).

**Actions by status** (wrong status → `409 invalid_review_status` with `errors.status` holding the current status: refresh):

| `status` | Buttons |
|---|---|
| `pending` | **Publish** · **Reject** (with a reason) |
| `published` | **Hide** (with a reason) |
| `rejected` / `hidden` | **Publish** (reverse the decision) |

- **The reason dialog (reject / hide):** `reason` is **required**, 3–300 characters (otherwise `422` on `reason`). Disable the confirm button until 3 characters are typed. Write in the dialog: «السبب بيتحفظ على التقييم وفي سجل العمليات، والعميل مش بيشوفه.» (The reason is saved on the review and in the audit log, and the customer doesn't see it.) It comes back in `moderation_note` with `moderated_by` and `moderated_at`: show them in the details («رفضه أحمد يوم … — السبب: …» (Rejected by Ahmed on … — reason: …)).
- **Publishing** needs no reason, and clears the old `moderation_note`. If the review has reports, publishing means "I've seen the reports and approve it": `reports_dismissed` becomes `true` and future reports are only recorded and **don't hide it again**.
- Publishing gives the customer the reward points if enabled (`points_awarded`), and rejecting/hiding withdraws them. The reward is **once per customer and product**: if the customer already spent the points for this product, republishing comes back with `points_awarded: 0` (not an error; you can show the merchant «العميل اتكافأ على المنتج ده قبل كده» (The customer was already rewarded for this product)).
- `moderated_by: null` with `moderation_note: "The order was returned."` = the system hid it (the order was returned and the setting is `on_return: hide`): show «اتخفى تلقائيًا: الطلب اترجّع» (Hidden automatically: the order was returned).

**Not allowed on a customer review** (`source: customer`): **hide** the edit and delete buttons entirely. `PATCH` / `DELETE` respond `409 review_not_yours`. Show this line instead: «تقييم العميل ما بيتعدّلش ولا بيتحذف: انشره أو ارفضه أو اخفيه.» (A customer review can't be edited or deleted: publish, reject or hide it.)

**The reply:**

- A text editor under the review: `PUT /admin/reviews/{id}/reply` with `{ body }` (1–2000 characters, HTML is stripped). **One** reply per review; saving again replaces it. `DELETE …/reply` removes it.
- The reply is public and appears under the review in the store. Show `reply.by` and `reply.at` in the dashboard.
- The customer receives an **email** with the reply if the review is `published` and they have an email (once per save: warn the merchant not to save over and over).
- Replying is available in any status (it can be written before publishing), and on a store review too.

**Adding a review by hand** — `POST /admin/reviews` (a review that arrived on WhatsApp or Instagram):

| Field | Rules |
|---|---|
| `product_id` | Required (any product that isn't deleted) |
| `rating` | Required 1–5 |
| `author_name` | Required 2–80 characters. Shown **exactly as typed** (not shortened) |
| `title` | Optional up to 150 |
| `body` | Optional up to 5000 |
| `photos[]` | Optional up to 8: **`path`** values returned from `POST /admin/media` (not the `url`). A path not from this store, or the path of a photo from a customer review (`stores/{id}/reviews/…`) → `422` on `photos` ("Unknown photo."). A path that looks right but **the file doesn't exist** (typed by hand, or deleted) → `422` on `photos` ("Photo not found."): show «الصورة مش موجودة، ارفعها تاني» (The photo doesn't exist, upload it again) and remove it from the form. The same rule applies to `PATCH` |

- It is published **immediately** (`status: published`, `source: merchant`), appears in the store with `from_store: true` («مضاف من المتجر» (Added by the store)), **never gets** «مشتري موثّق» (Verified buyer), and has no customer, order or points. It does count in the product's average.
- This is the only kind where `PATCH` (the same fields without `product_id`; `photos`, if sent, replaces the list: send the `photos[].path` that stay + the new ones) and `DELETE` are possible.
- Deleting a store review (or removing a photo from it) only removes the **link** to the photos; the files themselves stay in the store's image library (they may be used on a product). Don't tell the merchant «الصور اتحذفت» (The photos were deleted).
- It can be hidden and republished normally; it isn't rejected (it is never `pending`).
- Warn the merchant in the form: «هيظهر للعملاء إنه مضاف من المتجر.» (Customers will see that it was added by the store.)

**The reports panel** (in the review details, from `GET /admin/reviews/{id}`):

- `reports_count` + a `reports[]` list: the reason (`reason`, table 13.9), the note, the date. **Who reported is not shown.**
- `held_reason: reported` = the review was taken down automatically because the reports reached the threshold: show «اتشال مؤقتًا بسبب N بلاغ — راجعه» (Temporarily removed because of N reports — review it), and two buttons: «رجّعه» (Restore it) (`publish`) or «ارفضه» (Reject it) (`reject` with a reason).
- `reports_dismissed: true` → «راجعت البلاغات قبل كده وأبقيت التقييم.» (You reviewed the reports before and kept the review.)

**Customer and product profiles:** a «تقييمات العميل» (Customer's reviews) link (`?customer_id=`) and «تقييمات المنتج» (Product's reviews) (`?product_id=`), and `rating` on `AdminProduct`.

### 13.8 The review settings screen

`PATCH /admin/store` with `{ "settings": { "reviews": { … } } }` (the **`settings`** permission). All of them are changed **by the merchant**, at any time, and take effect immediately. `GET /admin/store` always returns them with their current value. Send only the keys that changed.

| # | `settings.reviews.` | Meaning | Default | Limits | In the UI | Plan |
|---|---|---|---|---|---|---|
| 1 | `enabled` | Turns all reviews on. Turning it off hides the stars, the list and the form (reviews are kept and come back) | `true` | boolean | Main switch; if off, disable the rest of the screen | All |
| 2 | `require_approval` | Every review waits for the store's approval | `true` | boolean | switch + «لو قفلته: التقييمات بتتنشر فورًا، إلا اللي فيها رابط أو رقم» (If you turn it off: reviews are published immediately, except those containing a link or a number) | All |
| 3 | `verified_only` | Only those who received the product can review | `true` | boolean | switch + a warning when turning off: «أي عميل مسجّل هيقدر يقيّم أي منتج» (Any registered customer will be able to review any product) | All |
| 4 | `window_days` | Days after delivery during which a review is accepted | `90` | 1–3650, or **`null` = always** | A number + a «من غير حد» (No limit) option that sends `null` | All |
| 5 | `edit_days` | Days after writing during which the customer can edit | `30` | 0–3650 (`0` = no editing) | A number | All |
| 6 | `photos_enabled` | Allow photos with the review | `true` | boolean | switch | **`reviews_plus`** (without it, it has no effect) |
| 7 | `max_photos` | Maximum photos per review | `3` | 1–8 | Number/stepper; disable it if 6 is off | **`reviews_plus`** |
| 8 | `max_body_chars` | Maximum text length | `2000` | 100–5000 | A number | All |
| 9 | `request_after_days` | Ask for the review how many days after delivery | `3` | 0–60 (`0` = don't ask) | A number + a «اطلب التقييم تلقائيًا» (Ask for reviews automatically) switch (turning it off sends `0`) | **`reviews_plus`** (without it there are no reminders) |
| 10 | `request_channel` | The reminder channel | `email` | `email` / `whatsapp` | radio. Next to WhatsApp: «رسالة مدفوعة لكل طلب» (A paid message per order). Next to email: «بيوصل بس للعملاء اللي سجّلوا إيميل» (Only reaches customers who registered an email) | `whatsapp` → **`reviews_plus`**, otherwise `402` |
| 11 | `reward_points` | Points for the customer when their review is published | `0` | 0–100000 (`0` = no reward) | A number | Greater than zero → **`reviews_plus`** + **`loyalty_points`**, otherwise `402` |
| 12 | `reports_to_hide` | How many reports take the review down until the store reviews it | `3` | 0–100 (`0` = never taken down automatically) | A number | All |
| 13 | `on_return` | The order was returned after the review | `keep_unverified` | `keep_unverified` / `keep` / `hide` | select (texts below) | All |

`on_return`: `keep_unverified` «يفضل ظاهر من غير علامة مشتري موثّق» (Stays visible without the verified-buyer badge) · `keep` «يفضل زي ما هو» (Stays as it is) · `hide` «يتخفى» (Is hidden). (If the customer has another delivered purchase of the same product, nothing changes under any option.)

- **`null`:** `window_days` is the only one where `null` means something. For the rest `null` → `422`.
- **Since audit wave 1** the review period is `settings.reviews.window` = `{ mode: days | always, days }` (`window_days` is still shown and accepted for one release, `null` → `always`); the too-short check then answers on `settings.reviews.window.days`. Section 22.7.
- **The review period must be longer than the reminder day** (November 19): if `window_days` isn't `null` and `request_after_days` is greater than zero, then `window_days > request_after_days` is required. Otherwise → **`422 validation_failed`** on **`settings.reviews.window_days`** (even if what changed was `request_after_days`), and nothing is saved. The check runs **only** when the request contains `window_days` or `request_after_days`, and **only** if the plan includes `reviews_plus` (without it there are no reminders at all). (Previously such a store would save and never send a reminder, because the reminder would arrive after the review period had ended.)
  - The check is on the values **as they will be after saving** (what was sent on top of what is saved), so changing only one of them can be rejected because of the other's saved value.
  - **Prevent it on the screen before submitting:** both are in the same form, so when `request_after_days > 0` and «من غير حد» (No limit) isn't selected, make the minimum value of `window_days` = `request_after_days + 1`, and show under the field: «لازم مدة التقييم تبقى أطول من {request_after_days} يوم (ميعاد طلب التقييم)» (The review period must be longer than {request_after_days} days (when the review is requested)). And disable the save button until it is fixed.
  - If the `422` comes anyway (for example from an old screen): show under the review period field: **«العميل بيوصله طلب التقييم بعد {request_after_days} يوم من الاستلام، فمدة التقييم لازم تبقى أطول من كده. زوّد مدة التقييم عن {request_after_days} يوم، أو اطلب التقييم بدري.» (The customer receives the review request {request_after_days} days after delivery, so the review period must be longer than that. Make the review period more than {request_after_days} days, or ask for the review earlier.)** (Since November 20 the API's own text comes in the request's language and can be shown as it is; rely on the field name in your logic.)
  - A store whose saved values already conflict (from before the fix) **saves any other setting normally** (shipping, payment or the other review settings): this `422` only appears when the request sends `window_days` or `request_after_days`. So the review settings screen must send the two numbers only when the merchant changes one of them, and at that point ask them to fix both. And if you want to warn the merchant early, compare the two values returned in `GET /admin/store` and show the warning on this screen.
- **The plan (`store.entitlements.reviews_plus`):**
  - `false` → show 6, 7, 9, 10 and 11 **locked** with «رقّي باقتك» (Upgrade your plan) (don't hide them — the section 5.7 rule).
  - The API responds **`402 feature_not_in_plan`** (`errors: { entitlement: "reviews_plus", plan }`) in only two cases: `reward_points` greater than zero, or `request_channel: "whatsapp"`. And `reward_points` greater than zero also needs `loyalty_points` (`402` with `entitlement: "loyalty_points"`). Show the usual upgrade dialog; nothing from this request is saved.
  - `photos_enabled`, `max_photos` and `request_after_days` are saved without a `402` but **have no effect** without the feature (the storefront gets `max_photos: 0` and there are no reminders). That's why you should lock them in the UI.
  - If the plan is downgraded: the settings stay saved and stop working, and come back with the upgrade.
- **The reward needs the points programme running** (`settings.loyalty.points.enabled`): if it is off, `reward_points` is saved but no points are granted (and the storefront gets `reward_points: 0`). Show a «فعّل النقاط الأول» (Turn on points first) notice and a link to the loyalty settings.
- **How the reminder works** (explain it to the merchant on the screen): every day at 10 AM, for every order delivered `request_after_days` days ago, **once per order**, only if there is still a product not reviewed, and the customer isn't blocked. The email channel skips a customer with no email (and they aren't asked again). Orders delivered more than (`request_after_days` + 7 days) ago aren't sent to: turning the reminder on doesn't send to old orders.
- Four numbers are **not** up to the merchant (the platform admin, section 9): the customer's daily review limit (10), photo size (4MB), deleting unused photos (24 hours), and the reminder window (7 days).

**The platform admin panel:** the `reviews` group in `GET/PATCH /platform/settings` (the table is in section 9), and the `reviews_plus` key in the plan form (it comes by itself from `GET /platform/entitlements`).

**Permissions:** there are now **10**. Add `reviews` to the team screen («التقييمات: مراجعة ونشر ورفض ورد» (Reviews: moderate, publish, reject and reply)), and to the union in the code. Without it: all `/admin/reviews*` → `403 forbidden`, and `reviews_pending` → `null`. Hide the section from the sidebar.

### 13.9 Review errors and suggested texts

> **Since November 20 these texts are a reference only:** the API's `message` already comes in the request's language (Arabic in Modern Standard), so show it as it is and branch on `code`. Keep a text of your own only where a screen needs something the message doesn't say (section 18).

| HTTP | `code` | When | `errors` | Show the user |
|---|---|---|---|---|
| 401 | `review_identity_required` | Writing / uploading / editing / deleting / `reviewable` without a customer token or a valid `tracking_token` | — | «عشان تقيّم، ادخل حسابك أو افتح رابط تتبع طلبك» (To review, log in to your account or open your order tracking link) (without logging out) |
| 401 | `review_sign_in_required` | (Since November 20) A `tracking_token` for a customer who has an account (writing, `reviewable`, photos, editing, deleting) | — | «ادخل حسابك عشان تكمّل» (Sign in to your account to continue) + a sign-in button; **don't log out**; after sign-in return to the same page and send the customer token without `tracking_token` |
| 403 | `reviews_disabled` | The store has turned reviews off (writing and editing) | — | «المتجر لا يستقبل تقييمات حاليًا» (The store isn't accepting reviews at the moment) |
| 403 | `review_not_allowed` | The customer is blocked in the store (writing a new review **or editing** an old one; deleting is allowed) | — | «تعذّر إرسال التقييم. برجاء التواصل مع المتجر» (The review couldn't be sent. Please contact the store) (without giving a reason) |
| 403 | `review_purchase_required` | They didn't receive the product, or it isn't in this order, or the period has passed | — | «التقييم متاح لمن استلم المنتج فقط» (Reviews are only for those who received the product) |
| 403 | `review_photos_disabled` | Uploading a photo while `max_photos = 0` (photos off or not in the plan) or reviews are off entirely | — | Hide the photo picker; if it happens: «المتجر لا يقبل صورًا مع التقييمات» (The store doesn't accept photos with reviews) |
| 409 | `review_exists` | The customer has reviewed this product before (it comes before `429 review_limit_reached`: even a customer who has hit the daily limit is directed to their review) | `{ review_id }` | «قيّمت المنتج ده قبل كده» (You've already reviewed this product) + an «عدّل تقييمك» (Edit your review) button that opens `review_id` |
| 409 | `review_not_editable` | The edit period has passed or `edit_days = 0` | — | «انتهت مدة تعديل التقييم» (The review edit period has ended) |
| 422 | `review_own` | "Helpful" or "Report" on your own review (customer logged in to their account) | — | «ما ينفعش تصوّت أو تبلّغ على تقييمك» (You can't vote on or report your own review) |
| 429 | `review_limit_reached` | Passed the daily review limit (10 different products in the last 24 hours; **deleting doesn't restore the limit**, and rewriting the same product on the same day counts once), or too many photos uploaded without a review | — | «كتبت تقييمات كتير النهارده. كمّل بكرة» (You've written a lot of reviews today. Continue tomorrow) / for photos: «ابعت تقييمك الأول وبعدين ارفع صور تانية» (Submit your review first, then upload more photos) |
| 429 | `too_many_requests` | More than 30 calls per minute | — | «استنى شوية وجرّب تاني» (Wait a bit and try again) |
| 422 | `validation_failed` | `rating` outside 1–5, text longer than the limit, a photo not accepted or larger than the limit, `media_ids` more than allowed or unknown, an unknown report `reason` | `{ rating / title / body / file / media_ids / reason: […] }` | The message under the field |
| 404 | `not_found` | A review that doesn't exist or isn't yours; a product that isn't listed; "Helpful"/"Report" on a review that isn't published | — | Refresh the list |
| 409 | `review_not_yours` | (Dashboard) `PATCH` / `DELETE` on a customer review | — | «تقييم العميل ما بيتعدّلش ولا بيتحذف. انشره أو ارفضه أو اخفيه» (A customer review can't be edited or deleted. Publish, reject or hide it) |
| 409 | `invalid_review_status` | (Dashboard) Publish/reject/hide from the wrong status | `{ status }` | «حالة التقييم اتغيّرت» (The review's status has changed) + refresh |
| 422 | `validation_failed` | (Dashboard) `reason` shorter than 3 or longer than 300, an empty reply or one longer than 2000, `author_name` shorter than 2, `photos` not from `/admin/media` or whose file doesn't exist | On the field | Under the field. For `photos`: «الصورة مش موجودة، ارفعها تاني» (The photo doesn't exist, upload it again) |
| 422 | `validation_failed` | (Settings) The review period `window_days` isn't longer than `request_after_days` (both active, one of them sent, and the plan includes `reviews_plus`) | `{ "settings.reviews.window_days": […] }` | Under the review period field: «العميل بيوصله طلب التقييم بعد N يوم من الاستلام، فمدة التقييم لازم تبقى أطول من كده. زوّد مدة التقييم أو اطلب التقييم بدري.» (The customer receives the review request N days after delivery, so the review period must be longer than that. Increase the review period or ask for the review earlier.) (13.8) |
| 422 | `validation_failed` | `reviewable`: `status` isn't `pending`/`reviewed`/`all`, or `per_page` is outside 1–50 | `{ status / per_page: […] }` | A bug in the code: fix the call |
| 402 | `feature_not_in_plan` | (Settings) `reward_points > 0` or `request_channel: whatsapp` without the plan | `{ entitlement, plan }` | A «الميزة دي مش في باقتك» (This feature isn't in your plan) dialog + upgrade |
| 403 | `forbidden` | (Dashboard) Without the `reviews` permission | — | Hide the section |

**Suggested texts:**

| `status` | For the merchant | For the customer (their review) |
|---|---|---|
| `pending` | مستني مراجعة (Waiting for review) | في انتظار مراجعة المتجر (Awaiting the store's review) |
| `published` | منشور (Published) | منشور (Published) |
| `rejected` | مرفوض (Rejected) | لم يُنشر (Not published) |
| `hidden` | مخفي (Hidden) | غير ظاهر حاليًا (Not currently visible) |

| `held_reason` | Text (merchant only) |
|---|---|
| `approval` | مستني موافقتك (Waiting for your approval) |
| `contact_details` | فيه رابط أو رقم تليفون (Contains a link or phone number) |
| `reported` | اتشال مؤقتًا بسبب بلاغات (Temporarily removed because of reports) |
| `resubmitted` | اتعدّل بعد الرفض أو الإخفاء — راجعه (Edited after being rejected or hidden — review it) |

| `reason` (report) | Text |
|---|---|
| `spam` | إعلان أو محتوى مزعج (Advertising or spam) |
| `offensive` | كلام مسيء (Offensive language) |
| `fake` | تقييم مش حقيقي (Fake review) |
| `other` | سبب تاني (Other reason) |

| Other | Text |
|---|---|
| `verified_purchase` | مشتري موثّق (Verified buyer) |
| `from_store` | مضاف من المتجر (Added by the store) |
| `source: customer` / `merchant` | من عميل (From a customer) / مضاف من المتجر (Added by the store) |
| `edited` | (معدّل) ((edited)) |
| `sort` | الأحدث (Newest) · الأكثر إفادة (Most helpful) · الأعلى تقييمًا (Highest rated) · الأقل تقييمًا (Lowest rated) |
| `sort=top_rated` (catalogue) | الأعلى تقييمًا (Highest rated) |

### 13.10 What happens automatically

| Event | Result |
|---|---|
| Any change to a review (publish, hide, edit, delete…) | The product's `rating` is recalculated at that same moment from the published reviews |
| A `delivered` order is turned `returned` | If the customer has no other delivered purchase of the product: according to `on_return` (default: the review stays and loses «مشتري موثّق» (Verified buyer)) |
| Two customers are merged | Reviews move to the surviving record; if both reviewed the same product, the **newest** is kept. The review history (who was rewarded for what, and the daily limit) is merged too: if either of them had already been rewarded for a product, the reward isn't repeated |
| A product taken off sale or deleted | Its reviews are kept and not shown, and come back with it. In the dashboard `product.deleted: true` |
| Every day at 10 AM | `reviews:request` sends the reminders (needs the scheduler running) |
| Every day at 4 AM | `maintenance:prune` deletes uploaded photos not attached to a review |

**In `types.ts` and `api-client.ts`:** `ReviewStatus`, `HeldReason`, `ReportReason`, `ReviewSource`, `ProductRating`, `PublicReview`, `ReviewListMeta`, `OwnReview`, `ReviewableItem`, `Reviewable`, `ReviewInput`, `ReviewUpdateInput`, `ReviewPhotoUpload`, `ReviewVoteResult`, `ReviewReportInput`, `AdminReview`, `AdminReviewInput`, `AdminReviewUpdateInput`, `AdminReviewFilters`, `ReviewSettings`, `StorefrontReviewsConfig`, `ReviewsPlatformSettings`, `PlatformSettings`, `PlatformSettingsInput`; and in the client: `shop.reviews.*` (list, reviewable, uploadPhoto, create, update, delete, markHelpful, unmarkHelpful, report), `shop.me.reviews`, `admin.reviews.*` (list, get, create, update, delete, publish, reject, hide, reply, removeReply), `shop.products` (`sort: 'top_rated'`, `min_rating`), and `platform.settings.update` **has changed signature**: it now takes `{ billing?, reviews?, roles? }` instead of `billing` alone (and `updateBilling(billing)` for the old shape).

**November 19 update (the second round):** `shop.reviews.reviewable` **has changed signature**: it was `reviewable(trackingToken?)` and is now `reviewable({ tracking_token?, status?, page?, per_page? })` and returns `ReviewablePage` (`{ settings, items, meta }`). Any old call with a string must become `reviewable({ tracking_token: token, status: 'all' })` if the screen shows written reviews. New types: `ReviewableStatus`, `ReviewableQuery`, `ReviewablePage`. And in the client: `http.getPaged` (internal) for a response whose `data` is an object accompanied by `meta`.

---

## 14. Roles and permissions

Since November 19 there are **roles** in the store and in the platform panel: a role is a name for a set of permissions («خدمة العملاء» (Customer service) = orders + customers + reviews). A member holds **any number of roles + their own permissions**, and what they can do is **the union of them all**. **16 new endpoints** (the total is now 164): 5 for the merchant dashboard and 11 for the platform panel.

**The rules in a few lines:**

- **Permissions are unchanged:** 10 in the store (**11 since November 20**: `payments`) and **8** in the platform (**12** and **9** since November 20: `themes` and `themes.manage`, section 20), and each permission covers viewing and editing its section (there is no "view only").
- `permissions` on the account (`user.permissions` in the store, `admin.permissions` in the platform) is now the **effective** set: their direct permissions + the permissions of all their roles. **Base hiding and showing on it only**; don't calculate it from `roles`.
- **Nobody grants more than they have** (through a role or directly), edits a role containing more than they have, or changes a member who has more than them → `403 forbidden`.
- **A role change takes effect immediately** for everyone holding it, from their very next call.
- A role someone holds **can't be deleted** (`409 role_in_use` with who holds it).
- **The store owner** is a flag on the account, not a role: they have everything, always. In the platform, the **super admin** (`is_super`) is the same idea.

### 14.1 Merchant dashboard

| Method | Path | Permission | Description |
|---|---|---|---|
| GET | `/admin/permissions` | `staff` | The 12 permissions with their names: `[{ key, label: { ar, en } }]` in the fixed order |
| GET | `/admin/roles` | `staff` | The store's roles sorted by name (no pagination) |
| POST | `/admin/roles` | `staff` | `{ name, description?, permissions[] }` → the role (201) |
| PATCH | `/admin/roles/{id}` | `staff` | Any of these fields; `permissions`, if sent, replaces the list |
| DELETE | `/admin/roles/{id}` | `staff` | `409 role_in_use` if someone holds it |
| POST · PATCH | `/admin/staff` · `/admin/staff/{id}` | `staff` | Now also take `role_ids[]`, and `permissions` is now optional (section 4) |

**Role shape** (`StoreRole`):

```json
{
  "id": "0193…", "name": "خدمة العملاء", "description": null,
  "permissions": ["orders", "customers", "reviews"],
  "preset_key": "customer_service", "staff_count": 2,
  "created_at": "2026-11-19T10:00:00+02:00", "updated_at": "2026-11-19T10:00:00+02:00"
}
```

- `permissions` always comes back in the fixed order and without duplicates, however it was sent.
- `preset_key` = the ready-made role it started from (`null` = the store created it). **Information only**: a ready-made role is edited, renamed and deleted like any role, so don't lock it.
- The ID here is a **UUID** (string), while a staff member's ID is a number.

**Permission names** (these are what `GET /admin/permissions` returns; use the response, not this table):

| `key` | `label.ar` | `label.en` |
|---|---|---|
| `products` | المنتجات والأقسام | Products and categories |
| `orders` | الطلبات | Orders |
| `customers` | العملاء | Customers |
| `coupons` | الكوبونات | Coupons |
| `custom_fields` | الحقول المخصصة | Custom fields |
| `loyalty` | الرصيد والنقاط | Store credit and points |
| `pricing` | تعديل سعر الطلب | Changing an order's price |
| `payments` | تسجيل المبالغ المستلمة والمستردة | Recording money received and refunded |
| `reviews` | التقييمات | Reviews |
| `themes` | التصميم: الثيمات والقوالب والصفحات والوسائط | Design: themes, templates, pages and media |
| `settings` | إعدادات المتجر وسجل العمليات | Store settings and audit log |
| `staff` | الفريق والأدوار | Team and roles |

**Ready-made roles:** every new store starts with five roles named in the store's language (`default_locale`), and stores that already existed got them once with the update. The store changes and deletes them freely, and this list itself is a platform setting (14.2), so it may change for new stores:

| `preset_key` | Name | Permissions |
|---|---|---|
| `order_manager` | مسؤول الطلبات (Order manager) | `orders` · `customers` · `pricing` |
| `customer_service` | خدمة العملاء (Customer service) | `orders` · `customers` · `reviews` |
| `catalog_manager` | مسؤول المنتجات (Catalogue manager) | `products` · `custom_fields` |
| `marketing` | التسويق (Marketing) | `coupons` · `loyalty` · `reviews` · `customers` |
| `store_manager` | مدير المتجر (Store manager) | Everything except `settings` and `staff` (since wave 2 it includes `payments`, added for existing stores too) |

#### The roles screen (Team → Roles)

- **The list:** for each role: the name, the description, the permissions as chips with their Arabic names, and «N عضو» (N members) from `staff_count` (a link to the team list filtered by role in the frontend: the API has no such filter, so filter `GET /admin/staff` yourself by `roles[].id`). A «دور جديد» (New role) button.
- **The create and edit form:**
  - **Name** is required, 2–60 characters, and unique within the store (a duplicate → `422` on `name`). **Description** is optional, up to 200.
  - **Permissions** a checklist from `GET /admin/permissions` (the 12 in order). A role with no permissions at all is allowed (`permissions: []`).
  - **For a staff member (not the store owner):** disable any checkbox that isn't in their `user.permissions`, with «مش معاك الصلاحية دي» (You don't have this permission) next to it. Selecting it anyway → `403 forbidden` with `errors.permissions`.
  - **Editing an existing role:** before saving show «التغيير هيطبّق فورًا على {staff_count} عضو شايلين الدور ده» (The change will apply immediately to {staff_count} members holding this role) if `staff_count > 0`.
- **A role with permissions you don't have** (a staff member, not the owner): disable its edit and delete buttons, and write «الدور ده فيه صلاحيات مش معاك، صاحب المتجر بس يقدر يعدّله» (This role has permissions you don't have; only the store owner can edit it). The API responds `403 forbidden` (`errors.permissions` = the extra ones) on edit and delete, even if the edit is only a rename.
- **Deleting:** confirm «هتحذف الدور {name}؟» (Delete the role {name}?). If it comes back **`409 role_in_use`**: open a dialog:
  > **ما ينفعش تحذف الدور ده دلوقتي.** الأعضاء دول شايلينه: {أسماء `errors.staff`}. اديهم دور تاني (أو شيله منهم) الأول، وبعدين احذفه. (**You can't delete this role right now.** These members hold it: {names from `errors.staff`}. Give them another role (or remove it from them) first, then delete it.)

  And each name is a link to that member's edit form (`errors.staff[].id`). You can prevent it before submitting if `staff_count > 0`, but rely on the response as well.

#### The member form (add and edit)

- **Roles:** a multi-select from `GET /admin/roles` → `role_ids` (UUIDs). Zero or more. A role ID not from this store → `422` on `role_ids.N`.
- **Extra permissions:** a checklist from `GET /admin/permissions` → `permissions` (labelled in the form «صلاحيات إضافية غير الأدوار» (Extra permissions besides roles)).
- **Both are optional:** a member with no roles and no permissions logs in and sees only the home page. (Previously `permissions` had to be sent.)
- **Show the effective permissions under the form as they choose:** «هيقدر يدخل: الطلبات، العملاء، …» (Will have access to: Orders, Customers, …) = the union of the selected roles' permissions + the extra ones, in the `GET /admin/permissions` order. Show a permission that comes from a role as ticked in the checklist with «من دور {اسم}» (From role {name}) next to it (sending it directly as well isn't wrong, just unnecessary). After saving, take `permissions` from the response.
- **On edit:** send `role_ids` and `permissions` only if they changed; each one, if sent, **replaces** its list. (`role_ids: []` removes all their roles.)
- **For a staff member (not the owner):** disable roles that contain a permission they don't have (a role grants everything in it), and extra permissions they don't have.
- **Who can't be edited from here:** the store owner (`403 owner_protected`), the member themselves (`403 forbidden`), and a member whose effective permissions include something you don't have (`403 forbidden` without `errors`, «صاحب المتجر بس يقدر يغيّره» (Only the store owner can change them)). Lock the row for all three.

**The team list:** for each member: the name and email, a **«صاحب المتجر» (Store owner) badge** when `role === "owner"` (no edit or delete), role chips from `roles`, and «+ صلاحيات إضافية» (+ extra permissions) from `direct_permissions` if not empty. A member whose `permissions` is empty: «مالوش صلاحيات (الرئيسية بس)» (No permissions (home page only)).

#### Showing and hiding in the dashboard

- The sidebar and every button go by `user.permissions` (effective) as before; nothing changes in that code except that it now includes roles.
- **A member without `staff`:** hide "Team" and "Roles" entirely (the 5 routes + `/admin/staff` → `403`). You can show them, under "My account", «دورك: {أسماء `user.roles`}» (Your role: {names from `user.roles`}) from `/auth/me` (doesn't need `staff`).
- **A role change reaches the member from their very next call**, but the screen they have open doesn't know by itself. Call `/auth/me` again when the app opens, when the tab regains focus, and **after any `403 forbidden`** (most likely their permissions changed): refresh the sidebar, and show «صلاحياتك اتغيّرت» (Your permissions have changed) if the section they are in has been closed.

#### `403 forbidden` with `errors.permissions`

It comes back when a staff member (not the owner) tries to grant more than they have: creating, editing or deleting a role containing a permission they don't have, or giving a member a role or permission they don't have. `errors.permissions` = only the extra keys.

> **ما تقدرش تدّي صلاحيات مش معاك:** {أسماء `errors.permissions` بالعربي من `GET /admin/permissions`}. شيلها، أو اطلب من صاحب المتجر يعملها. (**You can't grant permissions you don't have:** {the Arabic names of `errors.permissions` from `GET /admin/permissions`}. Remove them, or ask the store owner to do it.)

And nothing from this request is saved.

#### Merchant dashboard errors

| HTTP | `code` | When | `errors` | Show |
|---|---|---|---|---|
| 403 | `forbidden` | Granting more than you have (role or member) | `{ permissions: [...] }` | The text above |
| 403 | `forbidden` | Editing yourself, or a member who has more than you | — | «صاحب المتجر بس يقدر يغيّر العضو ده» (Only the store owner can change this member) / «ما تقدرش تعدّل حسابك من هنا» (You can't edit your own account from here) |
| 403 | `forbidden` | Without the `staff` permission | — | Hide the section |
| 403 | `owner_protected` | Editing or deleting the store owner | — | Lock the row |
| 409 | `role_in_use` | Deleting a role someone holds | `{ staff: [{ id, name }] }` | The dialog above |
| 422 | `validation_failed` | Role name empty / shorter than 2 / longer than 60 / duplicate, description longer than 200, unknown permission, `role_ids` not from the store | On the field | Under the field. For a duplicate name: «فيه دور بالاسم ده» (A role with this name already exists) |
| 402 | `plan_limit_reached` | Adding a member when the plan has reached its limit (as before) | `{ entitlement: "max_staff", … }` | The upgrade dialog |

### 14.2 Platform panel

**Login and `/platform/auth/me`** — the same shape (`PlatformAdmin`):

```json
{
  "id": 3, "name": "سارة", "email": "sara@souqly.com",
  "is_super": false, "status": "active", "locale": "ar",
  "roles": [{ "id": "0193…", "name": "المحاسبة" }],
  "direct_permissions": ["audit"],
  "permissions": ["stores.view", "billing", "audit"],
  "two_factor": { "enabled": true, "status": "active", "confirmed_at": "2026-11-20T09:00:00+02:00", "recovery_codes_left": 8 },
  "last_login_at": "2026-11-19T09:00:00+02:00", "disabled_at": null, "created_at": "2026-11-01T12:00:00+02:00"
}
```

- `permissions` = the effective set (all 9 for a super admin). **Hide every part of the panel based on it.** helper: `const can = (...any) => any.some(p => me.permissions.includes(p))`.
- **An admin with no permissions at all** (not super and has no role): show a single page «حسابك لسه مالوش صلاحيات. كلّم مسؤول عام يديك دور.» (Your account doesn't have any permissions yet. Ask a super admin to give you a role.) with only «تغيير كلمة المرور» (Change password) and «خروج» (Log out).
- A «مسؤول عام» (Super admin) badge when `is_super`.

**The 9 permissions** (with their names from `GET /platform/permissions`):

| `key` | `label.ar` | Opens |
|---|---|---|
| `stores.view` | عرض المتاجر (View stores) | The stores list, store details and usage, its invoices page |
| `stores.manage` | إدارة المتاجر (Manage stores) | `PATCH /platform/stores/{id}`: plan, status (suspend/reopen), trial, `paid_through`, `refresh_terms`, `auto_suspend_exempt`, the order-limit policy and its end. (Since November 20 the plan, trial, `paid_through` and `refresh_terms` need `billing` too). And since wave 2: winding down, ownership transfer, closing the store, and resetting a merchant's two-step |
| `stores.entitlements` | استثناءات المتاجر وإضافاتها (Store exceptions and add-ons) | Adding and removing an exception or add-on for a single store |
| `billing` | الفواتير والتحصيل (Invoices and collection) | Running billing, confirming a payment with its amount, reversing a payment, voiding an invoice, rejecting a transfer claim, and changing what the store pays for (plan, paid time, trial, prices) |
| `catalog` | الباقات والإضافات (Plans and add-ons) | Creating, editing and deleting plans and add-ons |
| `themes.manage` | القوالب ونسخها (Templates and their versions) | Since November 20: the template catalogue, uploading, releasing and withdrawing versions (section 20.7) |
| `settings` | إعدادات المنصة (Platform settings) | `GET/PATCH /platform/settings` (billing, reviews and ready-made roles) |
| `audit` | سجل العمليات (Audit log) | `GET /platform/audit-log` |
| `admins` | المسؤولون والأدوار (Administrators and roles) | `/platform/admins*`, `/platform/roles*`, `/platform/permissions` |

**Screen → permission** (any one of those listed is enough):

| Screen / button | Needs |
|---|---|
| Stores list, store page, its invoices tab (view) | `stores.view` |
| The "Edit store" form (suspend and reopen, exemption from automatic suspension, the order-limit policy) | `stores.manage` |
| The plan, trial, paid-through and current-plan-prices inputs in the same form (since November 20, with a "Reason" input) | `stores.manage` **and** `billing` |
| The "Exceptions and add-ons" tab on the store page (add/remove) | `stores.entitlements` |
| The "Run billing", "Confirm payment", "Reverse payment", "Void" and "Reject claim" buttons | `billing` |
| The "Store health" screen (since November 20) | `stores.view` |
| The plans and add-ons page (view), and the add-ons list and keys list (`/platform/entitlements`) in the store form | `catalog` **or** `stores.view` **or** `stores.manage` **or** `stores.entitlements` |
| Create / edit / delete buttons for a plan or add-on | `catalog` |
| Platform settings (all tabs) | `settings` |
| Audit log | `audit` |
| Admins, roles | `admins` |
| My account, change password, log out | Any admin |

- The `billing`, `stores.manage` and `stores.entitlements` buttons are inside the store page, and the page itself needs `stores.view`; that's why every ready-made role includes `stores.view`.
- A mistake in the check → `403 forbidden` with `errors.requires` (what is needed, any one of them is enough): show «دورك ما بيشملش ده ({أسماء `errors.requires`})» (Your role doesn't include this ({names from `errors.requires`})) and call `/platform/auth/me` again.

**Ready-made roles in the platform** (created once with the update, after which they are normal roles that can be edited and deleted): الدعم الفني (Technical support) (`stores.view`, `audit`) · المحاسبة (Accounting) (`stores.view`, `billing`) · إدارة الباقات (Plan management) (`stores.view`, `catalog`, `stores.entitlements`) · العمليات (Operations) (`stores.view`, `stores.manage`, `stores.entitlements`, `billing`). And all admins who existed before the update **became super admins** (nobody lost access).

#### Endpoints (all need the `admins` permission except changing the password and the store permissions)

| Method | Path | Description |
|---|---|---|
| GET | `/platform/permissions` | The 9: `[{ key, label: { ar, en } }]` |
| GET · POST | `/platform/roles` | Roles (by name, no pagination) · create `{ name, description?, permissions[] }` |
| PATCH · DELETE | `/platform/roles/{id}` | Edit · delete (`409 role_in_use` with `errors.admins`) |
| GET · POST | `/platform/admins` | Admins (super admins first, then by name, no pagination) · create |
| GET · PATCH | `/platform/admins/{id}` | One · edit (including disabling and the password). **There is no delete**: disabling replaces it |
| POST | `/platform/admins/{id}/2fa/reset` | (Since November 20, **super admin only**, not on themselves) `{reason}` (3–500): clears another admin's two-step sign-in (a lost phone) and logs them out of all their devices; recorded in the audit log — section 16.9 |
| POST | `/platform/auth/change-password` | Any admin: `{ current_password, password, password_confirmation }` |
| PATCH | `/platform/auth/me` | (Since November 20) Any admin, no permission needed, also while required two-step sign-in is still being set up: `{ locale }` (`ar` / `en`, required), their own language for emails and for messages when no `Accept-Language` is sent → `PlatformAdmin`, with the message "Your settings are saved."; recorded in the platform audit log (`auth.locale_changed`) — section 18 |
| GET | `/platform/store-permissions` | The **`settings`** permission (not `admins`): the store's 12 permissions with their names `[{ key, label: { ar, en } }]`, for the "Ready-made roles for new stores" screen (below) |

- A platform role (`PlatformRole`) is exactly like a store role but has `admins_count` instead of `staff_count` and no `preset_key`. The role's ID is a UUID, and the admin's is a **number**.

#### The admins screen

- **The list:** the name and email, a «مسؤول عام» (Super admin) badge (`is_super`), a «موقوف» (Disabled) badge (`status: disabled`, with `disabled_at`), role chips, «آخر دخول» (Last login) (`last_login_at`), and since November 20 a two-step badge from `two_factor.status` («مفعّل» (On) / «لسه بيتفعّل» (Being set up) / «مش مفعّل» (Off)) and a «إعادة ضبط الخطوتين» (Reset two-step) button for super admins only, on rows other than their own.
- **Adding an admin** (`POST /platform/admins`): `name` (≤120), `email` (unique → `422`), `password` (**at least 12 characters**), `role_ids[]`, `permissions[]` (extra permissions), and `is_super`. Roles and extras are optional (an admin without them lands on the "You have no permissions" page).
- **Editing** (`PATCH`): `name`, `role_ids`, `permissions` (each list replaces itself), and:
  - **The «مسؤول عام» (Super admin) switch**: show it only if **you** are `is_super`, and not on your own row. A non-super admin sending `is_super: true` → `403 forbidden`.
  - **Disable / enable** (`status: "disabled"` / `"active"`): not on your own row (`403 forbidden`). Before disabling: «هيخرج من كل أجهزته فورًا وما يقدرش يدخل لحد ما تفعّله.» (They will be logged out of all their devices immediately and can't log in until you enable them.) Enabling restores login (with their old password).
  - **New password** (`password` ≥ 12): a dialog of its own, with «هيخرج من كل أجهزته» (They will be logged out of all their devices) next to it. (For your own password use the "Change password" screen.)
  - Show the effective permissions as they choose, like the store member form (14.1).
- **Nobody grants more than they have:** disable roles and permissions that aren't in `me.permissions` (a super admin has everything) → otherwise `403 forbidden` + `errors.permissions`.
- **Lock the row** if: this admin is super and you aren't, or their effective permissions include something you don't have (`403 forbidden` without `errors`).
- **The last active super admin** can't be disabled and can't have "super" removed → `409 last_super_admin`.

#### The platform roles screen

Exactly the same as the store roles screen (14.1), with `admins_count`, `errors.admins` and a checklist from `GET /platform/permissions`. The same rules: don't put in a role what you don't have, and don't edit or delete a role containing what you don't have (`403` + `errors.permissions`).

#### Change password (My account)

Form: the current password, the new one (at least 12, and different from the current one), and its confirmation. `POST /platform/auth/change-password`. Success: «اتغيّرت. خرّجناك من باقي الأجهزة» (Changed. We've logged you out of your other devices) (the current session stays). Wrong current password → **`422 invalid_credentials`** with `errors.current_password`: show it under the input. Mismatched confirmation or too short → `422 validation_failed` on `password`. More than 10 attempts per minute → `429`.

#### The "Ready-made roles for new stores" setting (Platform settings → Roles tab)

`roles.store_presets` in `GET/PATCH /platform/settings` (the `settings` permission):

- A list editor (up to **20**): for each role a `key` (English letters, digits, `-` `_`, up to 40, unique within the list), `name.ar` and `name.en` (both required, 2–60), and `permissions` (from the store's 12, may be empty).
- **Store permission names:** from `GET /platform/store-permissions` (the `settings` permission): exactly the same shape as `GET /admin/permissions` (`key`, `label.ar` and `label.en`), so don't hard-code the names.
- `key` is set on the role as `preset_key`. Generate it from the English name when the role is added, and don't let it change afterwards in the form.
- **Saving sends the whole list**: `PATCH { "roles": { "store_presets": [ … ] } }`, and the new list **replaces the whole old one**. (`[]` = new stores start without roles.)
- Write at the top of the screen: **«الأدوار دي بتتعمل لكل متجر جديد وقت التسجيل، باسم لغة المتجر. المتاجر الموجودة ما بتتأثرش: أدوارها بتاعتها.» (These roles are created for every new store at registration, named in the store's language. Existing stores aren't affected: their roles are their own.)**
- Errors: `422 validation_failed` on `roles.store_presets.N.key` / `.name.ar` / `.name.en` / `.permissions.M`, or on `roles.store_presets` if there are more than 20.

#### Platform panel errors

| HTTP | `code` | When | `errors` | Show |
|---|---|---|---|---|
| 403 | `forbidden` | A route needing a permission you don't have | `{ requires: [...] }` | «دورك ما بيشملش ده.» (Your role doesn't include this.) + refresh `/auth/me` |
| 403 | `forbidden` | Granting more than you have (role or admin) | `{ permissions: [...] }` | «ما تقدرش تدّي صلاحيات مش معاك: {الأسماء}» (You can't grant permissions you don't have: {names}) |
| 403 | `forbidden` | A non-super admin creating or editing a super admin | — | «المسؤول العام بس يقدر يعمل أو يغيّر مسؤول عام» (Only a super admin can create or change a super admin) |
| 403 | `forbidden` | Editing an admin who has more than you | — | «ما تقدرش تعدّل مسؤول معاه صلاحيات مش معاك» (You can't edit an admin who has permissions you don't have) |
| 403 | `forbidden` | Changing "super" or disabling on yourself | — | «ما تقدرش توقف نفسك أو تغيّر صلاحية المسؤول العام بتاعتك» (You can't disable yourself or change your own super admin status) |
| 409 | `last_super_admin` | Disabling, or removing "super" from, the last active super admin | — | «لازم يفضل مسؤول عام واحد شغّال على الأقل. خلّي حد تاني مسؤول عام الأول.» (At least one active super admin must remain. Make someone else a super admin first.) |
| 409 | `role_in_use` | Deleting a role someone holds | `{ admins: [{ id, name }] }` | «الدور ده شايله: {الأسماء}. اديهم دور تاني الأول.» (This role is held by: {names}. Give them another role first.) |
| 403 | `account_disabled` | Logging in with a disabled account (after a correct password), or any call with an old token of an account that was disabled | — | Clear the token and on the login screen: «حسابك موقوف. كلّم مسؤول عام.» (Your account is disabled. Contact a super admin.) |
| 403 | `two_factor_setup_required` | (Since November 20) Any route other than `auth/me` (GET and, since November 20, PATCH), `auth/logout`, `auth/2fa/setup` and `auth/2fa/confirm` from an admin who hasn't set up two-step sign-in while the platform requires it | — | Send them to the «فعّل الدخول بخطوتين» (Turn on two-step sign-in) screen (section 16.9) |
| 409 | `two_factor_required_by_platform` | (Since November 20) An admin turning their own two-step sign-in off while the platform requires it | — | «المنصة طالبة الدخول بخطوتين. لو ضاع موبايلك اطلب من مسؤول عام يعيد ضبطه.» (The platform requires two-step sign-in. If you lost your phone, ask a super admin to reset it.) — and hide the off button in the first place |
| 403 | `forbidden` | (Since November 20) Resetting two-step sign-in without being a super admin, or on yourself | — | «المسؤول العام بس يقدر يعيد ضبط الخطوتين لمسؤول تاني» (Only a super admin can reset another admin's two-step sign-in) |
| 401 / 422 | `invalid_credentials` | Wrong login (401), or wrong current password when changing it (**422**) | Change password: `{ current_password: [...] }` | «الإيميل أو كلمة المرور غلط» (Wrong email or password) / under the current password input |
| 422 | `validation_failed` | Password shorter than 12, duplicate email, role doesn't exist, duplicate role name | On the field | Under the field |

**In `types.ts` and `api-client.ts`:** `PermissionDefinition`, `RoleRef`, `StaffInput` (`role_ids` and `permissions` optional), `StaffUpdateInput`, `StoreRole`, `StoreRoleInput`, `StoreRoleInUseErrors`, `BeyondPermissionsErrors`, `User` (`direct_permissions`, `roles`), `PlatformPermission`, `PlatformAdmin` (expanded), `PlatformAdminInput`, `PlatformAdminUpdateInput`, `PlatformRole`, `PlatformRoleInput`, `PlatformRoleInUseErrors`, `PlatformForbiddenErrors`, `PlatformChangePasswordInput`, `StoreRolePreset`, `RolesPlatformSettings`, and `PlatformSettings` / `PlatformSettingsInput` include `roles`; and the codes `role_in_use`, `last_super_admin`, `account_disabled`. And in the client: `admin.permissions`, `admin.roles.*` (list, create, update, delete), `admin.staff.update` (now takes `StaffUpdateInput`); `platform.auth.changePassword`, `platform.permissions`, `platform.roles.*`, `platform.admins.*` (list, get, create, update, disable, enable, resetPassword), and `platform.settings.updateStorePresets`.

---

## 15. Changes from the third audit (November 19–20) — check them if you started building before it

No new endpoints (still 164). What's new is fields, error codes, settings and behaviour. Most are also written in their places (sections 2, 5, 5.7, 9 and 13); this is the full list.

**Watch out — behaviour changes:**

| Where | What changed | What to do |
|---|---|---|
| Reviews from a tracking link | A `tracking_token` reaches **only the reviews of its own order**. If the order's customer **has an account** (a password), any use of the link for reviews (writing, `reviewable`, photos, editing, deleting) → `401 review_sign_in_required` | **Don't log out** and don't show an error page: show «ادخل حسابك عشان تكمّل» (Sign in to your account to continue) with a sign-in button, return to the same address after sign-in (keep `?review=1`), and call again **with the customer token, without** `tracking_token`. This includes the reminder link: an account holder who opens it must sign in |
| Votes and reports | A guest is one voter per IP address (the browser type no longer counts); a signed-in shopper by their account. Only **trusted** reports (a signed-in shopper, or a guest who sends their order's `tracking_token`) count toward hiding a review automatically, and only those since its last edit. Anonymous reports are still accepted and recorded | Send `tracking_token` with "Report" from the tracking page |
| Reviews turned off | `helpful` and `report` → `403 reviews_disabled` | Hide both buttons when `store.reviews.enabled` is `false` |
| Editing a rejected or hidden review | Goes back to `pending` with the new `held_reason: resubmitted` and waits for the store, whatever its other rules. A review already waiting (approval or reports) keeps waiting; an edit that changes nothing changes nothing | Merchant label: «اتعدّل بعد الرفض أو الإخفاء — راجعه» (Edited after being rejected or hidden — review it); add it to the `held_reason` filter |
| Review points | Only on a real move to `published`, only for a verified purchase, never for a blocked customer | Don't promise «اكسب N نقطة» (Earn N points) when it isn't a verified purchase |
| A blocked customer | Photo upload → `403 review_not_allowed` | Same handling as writing |
| `/storefront/me/orders` | Only orders whose number was **proven** (placed signed in, with a verified code, or entered by the merchant); the same for `/me/orders/{number}` and `reorder` (`404` otherwise). Old storefront orders had no proof recorded, so they no longer show in the account | Nothing to build. The tracking link and the search by number + mobile still find them |
| Details of an existing customer | A storefront order without proof (not signed in, no verified code) no longer changes an existing customer's email, marketing consent or addresses; the order keeps the email typed on it. Review reminders go to the order's own email | On the order page show `customer.email` from the order, not from the customer profile |
| Merged numbers | A number merged into another customer still leads to that customer: checkout, sign-up, sign-in, codes, password reset, tracking by number + mobile, import. "New customer" with such a number → `422` on `phone` | Show the message under the number |
| Automatic delivery | An order closed by the system after the closing period has `delivered_automatically: true` and is **not** marked `paid` unless nothing was left to collect. If it is returned afterwards, `refund_due_amount` is only what was paid in advance | The badge below, and ask the merchant to confirm the money |
| Pending orders | An order with money paid in advance is never cancelled automatically | Don't show the cancellation deadline on it |
| Nothing to collect | An order with `due_amount` 0 when placed (a full discount, or all paid in advance or from credit) is `payment_status: "paid"` at once | — |
| Delivery price by hand | `shipping_amount` on "New order" is ignored (0) when nothing in the order ships | Hide the input when the quote says `requires_shipping: false` |
| Order size | Lines per order and pieces per line are platform settings (`orders.max_lines` 100, `orders.max_line_quantity` 1000) → `422` on `items` / `items.N.quantity` | Show the message; don't hard-code the numbers |
| Categories (storefront) | A category under an inactive parent (at any level) is hidden with its branch; `products_count` covers the category and all its visible sub-categories | Use `products_count` as it comes |
| Rating filter and sort | When reviews are off: `min_rating` is ignored and `sort=top_rated` becomes `newest` | Hide both (as before) |
| Filter counts | May be up to `catalog.filters_cache_minutes` (10) minutes old; any change to a product, a category or a field refreshes them at once | — |
| Product category change | The new category's required custom fields are enforced → `422` on `custom_fields.{key}` | Show the new category's fields as soon as the category changes |
| Custom field limits | `rules.min_length` > `rules.max_length`, `rules.min` > `rules.max` or `rules.min_date` > `rules.max_date` → `422` on the lower one (`rules.min_length`, `rules.min`, `rules.min_date`) | Check it in the form: «الحد الأدنى لازم يكون أقل من أو يساوي الحد الأقصى» (The minimum must not be above the maximum) |
| Variants | At most `catalog.max_variants` (100) per product → `422` on `variants` | — |
| Customer import | File size `data.import_max_kb` (2048 KB), rows `data.import_max_rows` (now at most 10000, refused before loading); only the first sheet is read; an account holder's email is never changed | Show both limits next to the upload |
| Sign-in | Besides the lockout per email and address, **one account** is locked after `accounts.login.max_attempts_per_account` (20) failed attempts from any address, for `account_lockout_seconds` (900) — merchants, shoppers and platform admins. Same `429 too_many_attempts` with `errors.retry_after` | The same countdown |
| Verification codes | At most `messaging.otp.max_per_phone_platform_per_hour` (10) codes per number per hour across all stores → `429 otp_limit_reached` with `errors.retry_after` | A countdown |
| Emails | The sign-up verification, password reset and staff welcome emails are sent after saving and never fail the request; `forgot-password` always answers `200`; only `POST /auth/email/resend` answers `503 email_not_sent` | A retry button on "Resend" |
| Merchant sessions | Each token ends at its own `expires_at`; changing `accounts.sessions.merchant_days` applies to new sign-ins and doesn't cut open sessions | Keep relying on `expires_at` |
| Roles | Editing a role (store or platform) held by someone with **more** permissions than the editor → `403 forbidden` (unless the editor is the owner / a super admin). Ready-made store role names must differ in each language → `422` | Show the message |
| `/me/orders` and admin coupons | `per_page` below 1 → `422` | — |

**New fields and badges:**

| Field | Where | Meaning | UI |
|---|---|---|---|
| `phone_proven` | `AdminOrder` | `true` = the number was shown to belong to whoever placed the order (signed in, a verified code, or entered by the merchant). Old storefront orders are `false` (nothing recorded proof), old merchant orders `true` | When `false`: a grey badge «رقم غير مؤكَّد» (Unconfirmed number), with the tooltip «الطلب ده اتعمل من غير ما صاحبه يثبت إن الرقم بتاعه، فبياناته ما اتحفظتش في ملف العميل ومش ظاهر في حساب العميل» (Placed without proving the number is theirs: its details weren't saved to the customer profile and it isn't in the customer's account). Look at it with `requires_review` before shipping |
| `delivered_automatically` | `AdminOrder` | `true` = marked delivered by the system after the closing period, not by a person: nobody confirmed the money was collected | An amber badge «اتقفل تلقائيًا — اتأكد من التحصيل» (Closed automatically — confirm the money), and in the timeline the entry with `by: null` |
| `use_credit` | `POST /admin/orders` | Pay as much as possible from **the customer's** store credit. Needs the `loyalty` permission (`403 forbidden` without it). The dashboard quote doesn't preview it: the created order returns `credit_amount` and `due_amount` | A «ادفع من رصيد العميل» (Pay from the customer's credit) switch for holders of `loyalty` only, with the balance from the customer profile |
| `held_reason: "resubmitted"` | `AdminReview`, `?held_reason=` | Edited after the store rejected or hid it | The label above |
| `reports[].trusted` | `AdminReview` (single review) | `true` = a signed-in shopper or an order link holder (counts toward hiding); `false` = anonymous (recorded only) | «موثوق» (Trusted) / «مجهول» (Anonymous) next to each report |
| `tracking_token` | `POST /storefront/reviews/{id}/report` | Optional: makes a guest's report trusted | Send it from the tracking page |
| `scheduler` | `GET /health` (public) | `{ last_run_at, failed[] {command, at, exit_code} }`: when a scheduled job last ran, and the jobs whose last run failed. The HTTP status stays `200` | In the platform panel, a «الجدولة» (Scheduler) card: «آخر تشغيل من N دقيقة» (Last run N minutes ago), red when `null` or older than an hour («الجدولة مش شغّالة» (The scheduler isn't running)), and the failed jobs |

**Billing page ("My plan" and the platform's store billing):**

- **Invoice line details** in `meta` (section 5.7): commission capped (`uncapped_amount` → `capped_amount`), returns of earlier invoices (`earlier_returns_amount`) and the carry (`carried_in_amount` / `carried_out_amount`); overage **per plan** with `plan_key`, `from`, `to` when the plan changed during the cycle (it is no longer waived).
- **A zero-total invoice** is issued as the record and is `paid` at once (`payment.method: "credit"`), with no email: show it as «مدفوعة — مفيش مبلغ مستحق» (Paid — nothing due).
- **An unpaid upgrade lapses** when the paid time ends; the current plan's renewal is invoiced from the end of the paid time. A reported transfer (`claim`) holds the renewal back until the platform answers.
- **A late-paid upgrade** gets a shorter first period instead of a charge: show the date from `subscription.paid_through` after payment.
- Missed runs give one invoice per missed cycle; a pending transfer claim pauses the overdue clock instead of resetting it.

**Platform panel — settings screen:** the new keys `billing.renewal_restart_after_days`, `accounts.login.max_attempts_per_account`, `accounts.login.account_lockout_seconds`, `accounts.passwords.email_verification_minutes`, `messaging.otp.max_per_phone_platform_per_hour`, `messaging.mail_timeout_seconds`, `catalog.max_variants`, `catalog.filters_cache_minutes`, `data.import_max_kb`, the new **`orders`** tab (`max_lines`, `max_line_quantity`) and `jobs.timezone` (a time-zone picker). Changed bounds: `messaging.otp.verified_for_days` 1–365, `data.import_max_rows` 100–10000, and the image sizes capped by the server. And the cross-check `auto_deliver_after_days` ≥ `alert_after_days` (`422`). The tables are in section 9.

**In `types.ts` and `api-client.ts`:** `AdminOrder` (`phone_proven`, `delivered_automatically`), `AdminOrderInput` (`use_credit`), `HeldReason` (`resubmitted`), `AdminReviewReport` (`trusted`), `ReviewReportInput` (`tracking_token`), `CommissionLineMeta`, `OverageLineMeta`, `PlanFeeLineMeta`, `AddonLineMeta`, `HealthStatus`, `SchedulerSummary`, `OrdersPlatformSettings`, the new keys in `BillingSettings`, `AccountsPlatformSettings`, `MessagingPlatformSettings`, `CatalogPlatformSettings`, `DataPlatformSettings` and `JobsPlatformSettings` (`timezone`), and the codes `review_sign_in_required`, `order_status_changed`, `email_not_sent`. And in the client: `health()`.

---

## 16. The owner's decisions — wave 1

On November 20 the owner decided to apply every recommendation that was open in section 22.4 of the decision log. The first wave is built: **18 new endpoints** (182 in total), a new store permission (`payments`, so 11), new fields, and new settings. Most of it is also written where it belongs (sections 2, 3, 4, 5.6, 5.7, 6, 9 and 14); here are the full screens and flows. The second wave is **built** too: section 17.

**The rule that came with these decisions:** every field is explicit and **always present** in the response (even when zero or `null`), and every change is recorded (who, when, how, and why). Build the screens on the new fields always being there, and show zero as zero.

### 16.1 What's new in a few lines

| Topic | The API | The screen |
|---|---|---|
| An order's money | `GET/POST /admin/orders/{id}/payments` and `…/payments/{paymentId}/reverse`; the `payments` permission | The "Money" table on the order page (16.2) |
| Overdue refunds | `refunds_overdue` on the home page, and `?refund_status=` and `?refund_overdue=1` | A card + a filter (16.3) |
| Deactivating a team member | `DELETE /admin/staff/{id}` now deactivates, and `POST …/reactivate` | A "Deactivated" badge + a "Bring back" button (16.4) |
| Stock | `stock_adjustment`, or `stock_quantity` + `expected_stock_quantity` | A "+ / −" input and a "Stock changed" dialog (16.5) |
| Returns and the monthly limit | `409 return_window_passed`; and `402 order_limit_reached` on confirming | Messages (16.6) |
| Customer debts | `credit_debt` and `points_debt`; and `debt_change` and `debt_after` on statements | An "Owes" line on the customer page (16.7) |
| Storefront limits | The `X-Device-Id` header | Generate it once and keep it (16.8) |
| Two-step sign-in | `/auth/2fa/*`, `/platform/auth/2fa/*` and `/platform/admins/{id}/2fa/reset` | The setup and code screens (16.9) |
| Paying platform invoices | `pay` with the amount, and `…/payments/{paymentId}/reverse` | The payment dialog and the payments table (16.10) |
| A store's billing from the platform | `reason` and the `billing` permission, `billing_changes`, and `order_limit_policy_ends_at` | A "Reason" input and the billing history (16.11) |
| Reducing a plan | `confirm`, `dry_run` and `409 confirmation_required` | The "Impact" dialog (16.12) |
| Store health | `GET /platform/reports/stores` | A report screen (16.13) |
| Platform settings | `dry_run` and `GET /platform/settings/history` | A preview before saving, and a history (16.14) |

### 16.2 An order's money: received and refunded

Every amount the merchant received for the order or handed back to the customer is now **a line on a record** with the amount, the method, the reference, who recorded it and when. A line is **never edited or deleted**: a mistake is put right by a "reversed" line with a reason. The order's numbers (`prepaid_amount`, `refund_due_amount`, `refunded_amount`, `refund_status`, `payment_status`) follow the record by themselves.

| Method | Path | Permission | Body → answer |
|---|---|---|---|
| GET | `/admin/orders/{id}/payments` | `orders` | → `{ order, payments }` |
| POST | `/admin/orders/{id}/payments` | `orders` **and** `payments` | `{ kind: "received" \| "refunded", amount, method, reference?, note? }` → `201 { payment, order, payments }` |
| POST | `/admin/orders/{id}/payments/{paymentId}/reverse` | `orders` **and** `payments` | `{ reason }` (up to 500 characters) → `201 { payment, order, payments }` |

- `order` = `{ id, number, total_amount, credit_amount, prepaid_amount, due_amount, payment_status, refund_due_amount, refunded_amount, refund_outstanding_amount, refund_status }`: refresh the order summary from it after every record.
- `amount` in the smallest unit and above zero. `method` is required: the same list as `prepaid_method` (`instapay` · `wallet` · `bank_transfer` · `cash` · `card` · `other`). `reference` up to 120 characters, and `note` up to 500.
- **The line (`OrderPayment`):** `{ id, kind, amount, method, reference, note, on_delivery, reverses_id, reason, reversed, reversed_by_payment_id, recorded_by: { id, name }, at }`. `on_delivery: true` = collected at the door when a person marked the order "Delivered". `recorded_by.name` = the team member's name when it was recorded, or `"system"` or `"migrated"` (carried over from the old data).
- **`received`:** only while the order is `pending` / `confirmed` / `processing` (otherwise `409 payment_not_allowed` with `errors.status`), and at most `due_amount` (otherwise `422 payment_exceeds_due` with `errors.due_amount`). It lowers `due_amount`, and when that reaches zero the order is `paid`. Since 22 November also on a `delivered` order while `due_amount` is above zero (the cash after an automatic delivery), and `payment_not_allowed` has `errors.due_amount` too: section 21.2.
- **`refunded`:** at most `refund_outstanding_amount` (otherwise `422 refund_exceeds_due` with `errors.refund_outstanding_amount`); so in practice only on a cancelled or returned order still owing money.
- **Reversing:** a `reversed` line for the same amount points at the original (`reverses_id`) with the reason, and the original becomes `reversed: true`. A line already reversed → `409 payment_already_reversed`. A reversal line, a receipt on a delivered order, or a receipt whose reversal would leave more refunded than received → `409 payment_not_reversible` (in the last case reverse the refund first). Since 22 November a line with method `exchange` too (section 21.2).
- **Order page — the "Money" table:** for each line: the date, the kind (names in 16.15), the amount (`dir="ltr"`), the method, the reference, who recorded it, and the note or reason. A reversed line struck through with «اتعكس» (Reversed) next to it. Under the table: «استلمت مقدمًا X · مطلوب تحصيله Y» (Received in advance X · To collect Y), and on a cancelled or returned order: «مطلوب رده X · اترد Y · باقي Z» (To refund X · Refunded Y · Left Z) with the `refund_status` badge.
- **The buttons (`payments` holders only):** «سجّل فلوس استلمتها» (Record money received) (until shipping, default amount `due_amount`), «سجّل رد للعميل» (Record a refund to the customer) (when `refund_outstanding_amount` > 0, which is the default), and «اعكس» (Reverse) on every line not reversed and not a reversal (a dialog with a required reason: «اكتب ليه بتعكس السطر ده» (Write why you are reversing this line)). Without `payments` the table is read-only.
- **Cash on delivery:** when a **person** marks the order "Delivered", the system records a `received` line with `on_delivery: true` and `method: "cash"` for the amount that was left. Automatic delivery records nothing (nobody confirmed the money was collected).
- **Cancelling or returning:** `refund_due_amount` = everything received and not reversed, and `refund_status` becomes `due`; with refunds it becomes `partly_refunded` then `refunded`.
- **The order form** (`prepaid_*` on create and update) still works, but needs `payments` and writes lines (section 4). The old data was carried over: a `received` line for every old deposit, and an at-the-door line for every order a person marked delivered (`recorded_by.name: "migrated"`).
- **Every new field is always present** on `AdminOrder`: `refunded_amount` (0), `refund_outstanding_amount` (0), `refund_status` (`none`), and `confirmed_at` and `delivered_at` (`null` if it didn't happen). And `timeline[]` now carries `user_id` and `user_name` (the team member's name at the time; `null` = not a team member), and `by` now carries that same name.

### 16.3 Overdue refunds

- Home page: `refunds_overdue` (a count) and `refund_overdue_days` (the setting). A red card when above zero → `GET /admin/orders?refund_overdue=1`.
- "Overdue" = `refund_status` is `due` or `partly_refunded`, and the order was cancelled or returned more than `settings.orders.refund_overdue_days` days ago (default 3, 1–60, the merchant changes it in the order settings).
- Order list filters: `?refund_status=none|due|partly_refunded|refunded` and `?refund_overdue=1`. Add a «مطلوب رده» (To refund) tab (`refund_status=due`) next to "Needs closing".

### 16.4 Deactivating a team member instead of deleting them

- `DELETE /admin/staff/{id}` now **deactivates**: it logs them out of all their devices, removes their roles and permissions, frees their place in the plan's limit, and the account stays (their name stays on everything they did). The answer is the `User` with `status: "disabled"` and `disabled_at`. Repeating it on a deactivated member changes nothing.
- The button is called «إيقاف» (Deactivate), not "Delete", and the confirmation: «هيخرج من كل أجهزته وما يقدرش يدخل. اسمه هيفضل على الطلبات والعمليات اللي عملها. تقدر ترجّعه بعدين.» (They will be logged out everywhere and can't sign in. Their name stays on the orders and actions they did. You can bring them back later.)
- `GET /admin/staff` returns deactivated members too: a grey badge «موقوف من {disabled_at}» (Deactivated since {disabled_at}) and a «رجّعه» (Bring back) button.
- `POST /admin/staff/{id}/reactivate`: comes back `active` **with no roles and no permissions** (like a new member) — open the edit form straight after. If the plan is full → `402 plan_limit_reached` (`entitlement: "max_staff"`).
- A deactivated member signing in with the right password → `403 account_disabled`: «حسابك موقوف. كلّم صاحب المتجر.» (Your account is deactivated. Contact the store owner.) (`user.status` is always present: `active` or `disabled`.)

### 16.5 Changing stock without losing a sale

In `PATCH /admin/products/{id}` (and the same for every existing variant inside `variants[]` with its `id`), **tracked** stock changes in two ways only:

| The way | You send | When | Errors |
|---|---|---|---|
| **Change by a difference** (preferred) | `stock_adjustment` (+5 arrived, −2 damaged; not zero) | Goods arrived, damage, a count difference | `409 stock_insufficient` if it would go below zero (`errors.current_stock_quantity`); on untracked stock → `422` |
| **A new number** | `stock_quantity` + `expected_stock_quantity` (the number the merchant saw when the form opened) | A full count | `409 stock_changed` if the number changed since then (an order came in, or someone else edited), with `errors.current_stock_quantity` |

- `stock_quantity` alone on tracked stock → `422` on `stock_quantity` (unless it is the current number: no change). On **untracked** stock, a number alone starts tracking. Both together (`stock_adjustment` and `stock_quantity`) → `422`. To stop tracking: `stock_quantity: null` with `expected_stock_quantity`.
- A new variant (without an `id`) starts from `stock_quantity` only.
- **On the screen:** a "+ / −" input next to the stock (the default), and a «جرد: اكتب الرقم الصح» (Count: write the right number) option that sends `stock_quantity` and `expected_stock_quantity` = the number that was shown. On `409 stock_changed`: a dialog «المخزون اتغيّر وانت بتعدّل: بقى {current_stock_quantity}. تحب تخليه {الرقم الجديد}؟» (Stock changed while you were editing: it is now {current_stock_quantity}. Set it to {new number}?), and confirming sends again with `expected_stock_quantity` = the current number. On `stock_insufficient`: «المخزون دلوقتي {current_stock_quantity} بس» (Stock is only {current_stock_quantity} now).

### 16.6 The return window and counting orders toward the monthly limit

- **A return after delivery** is allowed up to `billing.return_window_days` days after `delivered_at` (a platform setting, default 30; since wave 2 sent to the dashboard as `store.return_window_days`). After it, `returned` → `409 return_window_passed` with `{ delivered_at, return_window_days, window_closed_at }`: «عدّت مهلة المرتجع ({return_window_days} يوم من التسليم؛ خلصت يوم {window_closed_at})» (The return window has passed ({return_window_days} days from delivery; it closed on {window_closed_at})). Keep the "Returned" button visible and rely on the answer.
- **The monthly limit counts orders confirmed** in the cycle (`confirmed_at`), not orders placed: a pending order never counts, and one cancelled or returned before its cycle is invoiced doesn't count. `order_limit.counting_rule_text` on "My plan" explains the rule.
- Under the `block_storefront` policy (storefront orders) or `block_all` (any order), **confirming** an order once the cycle reaches the limit → `402 order_limit_reached` with `{ limit, used, policy }`: the same «خلّصت طلبات باقتك» (You've used up your plan's orders) dialog (section 5.7). And the warning and limit-reached emails now go out at the moment of confirming.

### 16.7 Customer debts (credit and points)

- When something has to be taken back from a customer (points of an order returned or cancelled, a referral reward taken back, a review reward taken back, a self-referral after a merge) and they already spent it: what can be taken from the balance is taken, and the rest **is recorded as a debt** instead of being lost. Any credit or points added afterwards settle the debt first.
- `Customer.credit_debt` (smallest unit) and `Customer.points_debt` (points): always present, 0 = none. On the customer page next to the balance: «عليه {credit_debt}» (Owes {credit_debt}) / «عليه {points_debt} نقطة» (Owes {points_debt} points) in the warning colour when above zero, with a hint «هيتخصم من أول رصيد أو نقط تتضاف له» (Taken from the first credit or points added to them).
- A statement line: `debt_change` (positive = a debt recorded, negative = settled) and `debt_after`. The two new reasons `debt_recorded` and `debt_settled` (names in 16.15). A `debt_settled` line comes straight after the addition, negative in `amount` / `points`.
- The answer of `POST /admin/customers/{id}/credit` now carries `credit_debt`, and `…/points` carries `points_debt`. And merging two customers moves the debts.

### 16.8 Storefront: `X-Device-Id` and the new limits

- The first time the storefront opens: generate a random id (e.g. `crypto.randomUUID()`, 36 characters) and keep it in `localStorage` (one per device). Send it in `X-Device-Id` with **every** `/storefront/*` call. Don't generate a new one on every visit, and don't build it from the customer's data.
- The shape: 16–128 characters of English letters, digits, `-` and `_`. Any other shape (or none) = the limits are counted on the IP address as before, with no error.
- The limits per minute (platform settings `limits.*`, per store): orders 20 per device, 10 per number and 100 per address; verification codes 3 per device, 3 per number and 15 per address; sign-up, sign-in and code checks 20 per device, 10 per number and 100 per address; reviews 30 per device and 150 per address. The number is read from the body (`customer.phone` on an order, and `phone` for codes and sign-in) however it was written.
- Past a limit → `429 too_many_requests` as before. There are no new error codes here; just many shoppers on one mobile network are no longer locked out together.

### 16.9 Two-step sign-in (merchant dashboard and platform panel)

A 6-digit code from an Authenticator app (TOTP, changing every 30 seconds) after the password, and recovery codes for emergencies. **Optional for the merchant and their team**; **required for platform administrators** while `accounts.platform_two_factor_required` is on (the default). The same paths in both panels: `/auth/2fa/*` for the merchant, and `/platform/auth/2fa/*` for the platform.

| Method | Path | Body | Answer |
|---|---|---|---|
| POST | `…/2fa/setup` | — | `{ secret, otpauth_uri, status: "pending", two_factor }` |
| POST | `…/2fa/confirm` | `{ code }` | `{ recovery_codes: string[], two_factor }` — **shown this once only** |
| POST | `…/2fa/verify` (no token) | `{ challenge, code }` or `{ challenge, recovery_code }` | `Session` / `PlatformSession` |
| POST | `…/2fa/disable` | `{ password, code }` or `{ password, recovery_code }` | `{ two_factor }` |
| POST | `…/2fa/recovery-codes` | `{ password, code }` or `{ password, recovery_code }` | `{ recovery_codes, two_factor }` (the old ones stop working) |

`two_factor` = `{ enabled, status: "disabled" | "pending" | "active", confirmed_at, recovery_codes_left }` — always present in `GET /auth/me` (next to `user` and `store`), in `GET /platform/auth/me`, and for every admin in `/platform/admins`.

**The screens:**

1. **My account → Security:** the state from `two_factor`. "Off": a «فعّل الدخول بخطوتين» (Turn on two-step sign-in) button. "On": the date it was turned on, «باقي {recovery_codes_left} كود استرداد» ({recovery_codes_left} recovery codes left) (a warning at 2 or fewer), and two buttons «أكواد استرداد جديدة» (New recovery codes) and «اقفل الدخول بخطوتين» (Turn off two-step sign-in) (both with a password + code dialog).
2. **Turning it on:** `setup` → show a QR from `otpauth_uri` (draw it in the frontend with any QR library) with `secret` under it for typing by hand, and an input «اكتب الكود اللي ظاهر في التطبيق» (Type the code shown in the app) → `confirm`. A wrong code → `422 invalid_two_factor_code`: «الكود مش صح. اتأكد إن ساعة موبايلك مظبوطة وجرّب أحدث كود» (The code isn't right. Check your phone's clock and try the newest code). Another `setup` before confirming replaces the secret (drop the old QR).
3. **Recovery codes:** after `confirm` (and `recovery-codes`) show the codes (8 by default, shaped `abcde-12345`) once, with "Copy" and "Download" and a warning «مش هتشوفهم تاني. كل كود بيشتغل مرة واحدة» (You won't see them again. Each code works once). Don't let the screen close until a «حفظتهم» (I've saved them) checkbox.
4. **Signing in:** `login` → if `two_factor_required: true` open the screen «اكتب الكود من تطبيق الـ Authenticator» (Type the code from your Authenticator app) (a countdown to `challenge_expires_at`, 5 minutes by default) with a «استخدم كود استرداد» (Use a recovery code) link → `2fa/verify`. Keep the `challenge` in memory only. A wrong code → `401 invalid_two_factor_code` (it counts toward the sign-in lockout, and after many → `429 too_many_attempts`); and `401 two_factor_challenge_expired` → back to the password: «الوقت خلص، ادخل تاني» (Time ran out, sign in again).
5. **Platform — required:** if the sign-in answer carries `two_factor_setup_required: true`, that token reaches only `auth/me`, `auth/logout`, `auth/2fa/setup` and `auth/2fa/confirm` (others → `403 two_factor_setup_required`): take them straight to the setup screen without the sidebar, and after `confirm` carry on into the panel with the same token. And the "Turn off" button doesn't show (`409 two_factor_required_by_platform`).
6. **Super admin — resetting another admin:** on the admins screen a «إعادة ضبط الخطوتين» (Reset two-step) button → a dialog with the reason (required, 3–500) → `POST /platform/admins/{id}/2fa/reset` → the admin after the change (`two_factor.status: "disabled"`). Write in the dialog: «هيخرج من كل أجهزته، ولو المنصة طالبة الخطوتين هيفعّلها تاني أول ما يدخل» (They'll be logged out everywhere, and if the platform requires it they'll set it up again on their next sign-in).

| Code | HTTP | When | Show |
|---|---|---|---|
| `invalid_two_factor_code` | 401 (sign-in) / 422 (confirm, turn off, new codes) | A wrong code, one already used, or a recovery code already used | «الكود مش صح» (The code isn't right) under the input |
| `two_factor_challenge_expired` | 401 | The challenge ran out or was used (since 22 November also: too many wrong codes, a new password, a sign-out everywhere, a disabled account: 21.3) | Back to the password |
| `invalid_credentials` | 422 | Wrong password when turning off or getting new codes (`errors.password`) | Under the input |
| `two_factor_already_enabled` | 409 | `setup` while it is on | Refresh the state |
| `two_factor_not_pending` | 409 | `confirm` without `setup` (or while it is on) | Start the setup again |
| `two_factor_not_enabled` | 409 | New recovery codes while it is off | Refresh the state |
| `two_factor_setup_required` · `two_factor_required_by_platform` | 403 · 409 | (Platform) see number 5 above | — |
| `account_disabled` | 403 | The account was disabled between the two steps | As on sign-in |

### 16.10 Platform panel: paying invoices

- **The "Confirm a payment" dialog** (`billing`): the amount is **required** (default `balance_amount`; and if `claim.amount_stated` show «التاجر قال إنه حوّل {claim.amount}» (The merchant says they sent {claim.amount})), the method, the reference (default: the merchant's reported one), and a note → `POST …/invoices/{invoiceId}/pay`.
- Above `balance_amount` → `422 payment_exceeds_balance` with `errors.balance_amount`. Less → the invoice is `partly_paid` with the rest in `balance_amount`; **only paying in full** settles the invoice, starts an upgrade, restores the plan and reopens a suspended store. A partly paid upgrade invoice is treated like a reported one (it doesn't lapse by itself, and the merchant can't withdraw it).
- **A repeated reference:** if the reference is on another payment (any store, any invoice, not reversed) → `409 duplicate_payment_reference` with `{ reference, used_on: [{ store_id, invoice_id, invoice_number, payment_id }] }`: a dialog «المرجع ده اتسجّل قبل كده على فاتورة {invoice_number}. اتأكد إنه مش نفس التحويل.» (This reference was already recorded on invoice {invoice_number}. Make sure it is not the same transfer.) and a «سجّلها برضه» (Record it anyway) button that sends the same request with `confirm_duplicate: true` (recorded on the payment as `duplicate_reference_confirmed` and `duplicate_of`).
- **The payments table** from `invoice.payments[]`: `{ id, kind: received|reversed, amount, effect_amount, method, reference, note, reversed_payment_id, reason, is_reversed, reversed_by_payment_id, duplicate_reference_confirmed, duplicate_of, recorded_by: { type, id, name }, at }`. And above it «مدفوع {paid_amount} من {total_amount} — الباقي {balance_amount}» ({paid_amount} of {total_amount} paid — {balance_amount} left).
- **Reversing a payment** (`billing`): a «اعكس» (Reverse) button on every `received` payment not reversed → a dialog with the reason (3–500) → `POST …/invoices/{invoiceId}/payments/{paymentId}/reverse`. The invoice goes back to `open` or `partly_paid`, and the store's standing is worked out again (and if its due date has passed, the grace period starts from the reversal). Reversing a paid upgrade **doesn't take the plan back**: the invoice becomes an ordinary debt. A payment already reversed, a reversal line, or (since themes phase D) an invoice with money given back on it → `409 payment_not_reversible`; a voided invoice → `409 invoice_not_open`.
- **Voiding:** an invoice with money on it (`paid_amount` > 0) → `409 invoice_has_payments` with `errors.paid_amount`: «اعكس الدفعات الأول، أو سجّل الباقي» (Reverse the payments first, or record the rest).
- The claims queue (`?payment_claimed=1`): `claimed_invoices[]` now also carries `status`, `paid_amount`, `balance_amount` and `claimed_amount`. And a partial payment closes the merchant's report.

### 16.11 Platform panel: changing what a store pays for

- In `PATCH /platform/stores/{id}`, changing `plan`, `paid_through`, `trial_ends_at` or `refresh_terms: true` needs the **`billing`** permission (without it → `403 forbidden` with `errors.requires: ["billing"]` and `errors.fields`) **and** `reason` (3–300; without it → `422` on `reason`). A value sent as it already is = no change and needs nothing.
- In the form: the "Reason" input appears and becomes required as soon as any of the four inputs changes, and those inputs are locked for whoever lacks `billing` («محتاجة صلاحية الفواتير» (Needs the billing permission)).
- Every change is recorded in `billing_changes[]` in the store details (newest first, up to 200): `{ id, field: plan|terms|paid_through|trial_ends_at, from, to, reason, admin: { id, name }, at }` (`terms`: from `as_taken` to `as_priced_today`). Make a "Billing history" tab with a table.
- **An end date for the order-limit policy:** `order_limit_policy_ends_at` (a future date, otherwise `422`) with `order_limit_policy`, or alone when the store has a policy of its own (without one → `422`). After the date the plan's terms apply again by themselves. `order_limit` in the details and the list: `{ policy, store_override, ends_at, open_ended, store_override_expired, expired_override: { policy, ended_at } | null }`.

### 16.12 Platform panel: a plan change that reduces what stores get

- A `PATCH /platform/admin/plans/{id}` that lowers a limit or turns a feature off for a plan with stores on it (or the trial plan while stores are on trial) → `409 confirmation_required` with `errors.impact`, and nothing is saved. After showing the impact, send the same request with `confirm: true`.
- **A preview without saving:** the same request with `dry_run: true` → `200 { dry_run: true, saved: false, impact }` (even when nothing is reduced). Use it for a «شوف الأثر» (See the impact) button before saving.
- `impact` = `{ plan_key, stores_on_plan, is_trial_plan, stores_on_trial_of_plan, stores_affected, requires_confirmation, changes[] }`, and each `change` = `{ key, type: feature|limit, change: feature_off|limit_lowered, from, to, measure, stores_above_new_limit, stores_using_feature, usage_rule, stores_kept_by_addon_or_override }`.
- **The dialog:** «التعديل ده هيوصل {stores_affected} متجر فورًا» (This change reaches {stores_affected} stores at once), and a table per key: the name (from `/platform/entitlements`), from → to, and «{stores_above_new_limit} متجر فوق الحد الجديد» ({stores_above_new_limit} stores above the new limit) or «{stores_using_feature} متجر بيستخدم الميزة» ({stores_using_feature} stores using the feature) (`usage_rule`: `setting` = turned on in its settings, `records` = has data that depends on it, `has_feature` = every store that has it), and «{stores_kept_by_addon_or_override} متجر محمي بإضافة أو استثناء» ({stores_kept_by_addon_or_override} stores kept by an add-on or exception). Two buttons «إلغاء» (Cancel) and «أكّد التغيير» (Confirm the change) (`confirm: true`).

### 16.13 Platform panel: store health

`GET /platform/reports/stores` (`stores.view`): `from` and `to` (dates, required, and the range up to `store_health.max_range_days`) · `sort` (`orders` by default, `cancelled_rate`, `returned_rate`, `returned_after_delivery_rate`, `shipping_override_rate`, `commission_earned_amount`, `commission_reversed_amount`, `name`) · `direction` (`asc` / `desc`, default `desc`) · `flagged_only` · `page` · `per_page` (up to 100).

- Each row: `store { id, name, slug, status, plan, currency }`, `orders` (placed in the range), `delivered_orders`, `cancelled_orders`, `returned_orders`, `returned_after_delivery_orders`, `shipping_override_orders` (delivery above the store's normal fee), `commission { currency, earned_amount, reversed_amount, net_amount }`, `rates`, `flagged`, `flags[]`, `counts_toward_flags`.
- `rates.{cancelled_rate|returned_rate|returned_after_delivery_rate|shipping_override_rate}` = `{ percent, platform_average_percent, threshold_percent, times_average, flagged }`. The rate is out of the orders placed in the range. It is flagged when it passes the platform average × `store_health.anomaly_factor_percent`% (200 = double), and only when the store has at least `store_health.min_orders` orders (`counts_toward_flags`).
- `meta`: the paging, and `from`, `to`, `sort` and `direction`, and `rate_base: "orders_placed_in_range"`, and `platform { stores, orders, average_percent }`, and `settings { anomaly_factor_percent, min_orders, max_range_days }`.
- **The screen:** a range picker (e.g. the last 30 days), platform-average cards, and a table with the rate columns (a flagged cell in red with «×{times_average} من المتوسط» (×{times_average} the average)), and a «المتعلّم بس» (Flagged only) switch. A store with `counts_toward_flags: false` gets «طلبات قليلة للحكم» (Too few orders to judge) next to it. A range longer than the limit → `422` on `to`.
- **The `store_health` settings group** (the `settings` permission, a new tab): `anomaly_factor_percent` (200, 110–1000), `min_orders` (20, 1–100000), `max_range_days` (366, 7–1830).

### 16.14 Platform panel: settings preview and history

- **Preview:** `PATCH /platform/settings` with the same body + `dry_run: true` → `{ dry_run: true, changes: [{ group, key, old, new }], impact }` and nothing is saved. Show it in a «راجع قبل الحفظ» (Review before saving) dialog, then save with the same body without `dry_run`.
- `impact` always has 4 parts, each with `evaluated` (`true` if the change touched it, otherwise its numbers are zeros): `shipped_orders` (`next_run_at`, and `auto_deliver` and `alert` each `{ old_days, new_days, orders_old, orders_new, stores_old, stores_new }`), `billing_standing` (`next_run_at`, and `restricted` and `suspended` each `{ old, new, stores_newly_affected[], stores_no_longer_affected[] }`), `trial` (`stores_on_trial`, `plan {old,new}`, `days {old,new}`, `stores_affected_now`, `applies_to_new_stores_only`), and `manual_transfer` (`changes[]`).
- **The dialog:** «التشغيل الجاي ({next_run_at}): {orders_new} طلب هيتقفل تلقائيًا بدل {orders_old}» (Next run ({next_run_at}): {orders_new} orders closed automatically instead of {orders_old}), «{restricted.new} متجر هينزل للباقة الافتراضية» ({restricted.new} stores move to the default plan), and the names of the stores newly affected; and if the transfer accounts changed: «كل التجار هيشوفوا الحسابات الجديدة على فواتيرهم» (Every merchant will see the new accounts on their invoices).
- **The history:** `GET /platform/settings/history` (`settings`) — `?group=`, `?key=` (like `shipped_orders.auto_deliver_after_days`), `?admin_id=` and `?per_page=` (up to 100, default 30) → a paged list, newest first: `{ id, group, key, old_value, new_value, admin_id, admin_name, changed_at }` (since then also `reason`, and since 25 November `details`: section 26.3). Make a «سجل التغييرات» (Change history) tab on the settings screen.
- Any change to the `billing` group (including the transfer accounts) emails every active super admin.

### 16.15 The Arabic names

| Value | Name | Background / text |
|---|---|---|
| `refund_status: none` | — (show nothing) | — |
| `refund_status: due` | مطلوب رده (To refund) | `#FBE3D6` / `#8A3A0E` |
| `refund_status: partly_refunded` | اترد جزء (Partly refunded) | `#FDF0D5` / `#7A4A00` |
| `refund_status: refunded` | اترد بالكامل (Refunded in full) | `#DDF2E3` / `#17603A` |
| `kind: received` (an order's money) | مستلم (Received) (and if `on_delivery`: «اتحصّل عند الباب» (Collected at the door)) | — |
| `kind: refunded` | اترد للعميل (Refunded to the customer) | — |
| `kind: reversed` | عكس سطر (Line reversed) (+ the reason) | — |
| `status: active` · `disabled` (team) | شغّال (Active) · موقوف (Deactivated) | `disabled`: `#ECEEED` / `#48524F` |
| `invoice.status: open` · `partly_paid` · `paid` · `void` | مفتوحة (Open) · مدفوع جزء منها (Partly paid) · مدفوعة (Paid) · معدومة (Void) | `partly_paid`: `#FDF0D5` / `#7A4A00` |
| An invoice payment's `kind: received` · `reversed` | دفعة اتأكدت (Payment confirmed) · دفعة اتعكست (Payment reversed) | — |
| `two_factor.status: disabled` · `pending` · `active` | مش مفعّل (Off) · لسه بيتفعّل (Being set up) · مفعّل (On) | `active`: `#DDF2E3` / `#17603A` |
| `reason: debt_recorded` · `debt_settled` (statements) | دين اتسجّل (Debt recorded) · سداد دين (Debt settled) | — |
| `billing_changes.field: plan` · `terms` · `paid_through` · `trial_ends_at` | الباقة (Plan) · أسعار الباقة (Plan prices) · مدفوع لحد (Paid through) · نهاية التجربة (Trial end) | — |
| `cancelled_rate` · `returned_rate` · `returned_after_delivery_rate` · `shipping_override_rate` | نسبة الإلغاء (Cancellation rate) · نسبة المرتجع (Return rate) · المرتجع بعد التسليم (Returned after delivery) · توصيل فوق السعر العادي (Delivery above the normal fee) | Flagged: `#FBDADA` / `#8E1B1B` |
| `change: feature_off` · `limit_lowered` (plan impact) | ميزة هتتقفل (Feature turned off) · حد هيقل (Limit lowered) | — |

### 16.16 In `types.ts` and `api-client.ts`

**New types:** `RefundStatus`, `OrderPaymentKind`, `OrderPayment`, `OrderMoneySummary`, `OrderMoney`, `OrderPaymentRecorded`, `OrderPaymentInput`, `StockChangedErrors`, `ReturnWindowPassedErrors`, `UserStatus`, `TwoFactorStatus`, `TwoFactorSummary`, `TwoFactorChallenge`, `LoginResult`, `AuthMe`, `TwoFactorSetup`, `TwoFactorRecoveryCodes`, `TwoFactorCodeInput`, `PlatformTwoFactorChallenge`, `PlatformLoginResult`, `InvoiceStatus`, `InvoicePayment`, `InvoicePaymentInput`, `DuplicatePaymentReferenceErrors`, `AllowanceUsage`, `StoreBillingChange`, `StoreOrderLimit`, `PlatformStoreUpdateInput`, `PlanImpact`, `PlanImpactChange`, `PlanDryRun`, `ConfirmationRequiredErrors`, `SettingsChange`, `SettingsImpact`, `SettingsImpactStores`, `SettingsDryRun`, `SettingsHistoryEntry`, `SettingsHistoryQuery`, `StoreHealthQuery`, `StoreHealthRateKey`, `StoreHealthRate`, `StoreHealthRow`, `StoreHealthMeta`, `StoreHealthPlatformSettings`. **New fields in:** `Permission` (`payments`), `User`, `Session`, `AdminOrder`, `OrderTimelineEntry`, `Customer`, `LedgerEntryBase`, `CreditReason` and `PointReason`, `CreditAdjusted` and `PointsAdjusted`, `Dashboard`, `StoreSettings.orders`, `ProductInput`, `OrderLimitStatus`, `Invoice`, `ClaimedInvoice`, `CommissionLineMeta`, `OverageLineMeta`, `PlatformStore`, `PlatformStoreDetail`, `PlatformAdmin`, `PlatformSession`, `BillingSettings`, `AccountsPlatformSettings`, `LimitsPlatformSettings`, `PlatformSettings`; and 19 new error codes in `ErrorCode`.

**The client:** `createAuthApi().login` (answers `LoginResult`) and `verifyTwoFactor`; `admin.me` (answers `AuthMe`), `admin.twoFactor.*` (setup, confirm, disable, regenerateRecoveryCodes), `admin.staff.deactivate` and `reactivate`, `admin.orders.payments`, `recordPayment` and `reversePayment`, `admin.products.adjustStock`, `admin.subscription.claimPayment` (`amount`); `platform.auth.login` (answers `PlatformLoginResult`), `verifyTwoFactor` and `twoFactor.*`, `platform.admins.resetTwoFactor`, `platform.stores.update` (`PlatformStoreUpdateInput`), `payInvoice` (now takes `InvoicePaymentInput`) and `reverseInvoicePayment`, `platform.reports.stores`, `platform.plans.update` (`confirm`) and `previewUpdate`, `platform.settings.preview` and `history`; and `createStorefrontApi({ deviceId })` sends `X-Device-Id` (with `getOrCreateDeviceId()` and `newDeviceId()`); and `admin.staff.remove` now deactivates, like `deactivate`.

---

## 17. The owner's decisions — wave 2

The second wave of the November 20 decisions is **fully built** (the ten decisions that were "in progress" in section 8): **26 new endpoints** (the total is now 208), two new store statuses (`winding_down` and `closed`), a new platform settings group (`terms`, making 12), new fields, and 26 new error codes. Most of it is also written in place (sections 2, 3, 4, 5, 5.5, 5.7, 6, 7, 9 and 14); here are the full screens and flows.

**The rules it follows:** every field is explicit and **always present** with a named state (`none` instead of the field being missing); every change is recorded (who by id and name, when, and why); every default number is a setting with bounds; and **customer data is never deleted**: deleting became archiving everywhere (addresses, the merged customer, the "erase my data" request).

### 17.1 What's new, in brief

| Topic | The API | The screen |
|---|---|---|
| Partial returns and exchanges | `POST /admin/orders/{id}/returns` and `…/exchange` | A "return part" dialog and an "exchange" dialog (17.2) |
| Close reasons | `fake_order` · `duplicate` · `exchange`; and the reason is **required** with cancelling and returning | The reason dialog (17.3) |
| Coupons and referrals | `max_uses_per_customer` and `first_order_only`; the referral minimum | The coupon form (17.4) |
| Holiday and time zone | `settings.holiday` and `settings.timezone` | Store settings + a storefront banner (17.5) |
| Above the plan's limits | `GET /admin/billing/over-limit` and `POST …/keep` | A "choose what stays" screen (17.6) |
| The trial by the owner's phone | `POST /admin/store/owner-phone/code` and `…/verify` | A "confirm your number and start the trial" card (17.7) |
| Store statuses | `status`: `winding_down` · `closed`; `409 store_winding_down` · `410 / 403 store_closed` | Banners (17.8) |
| The platform's terms | `GET /platform/terms`, `accept_terms` at sign-up, `POST /admin/store/terms/accept` | The sign-up checkbox and the acceptance screen (17.9) |
| Closing the store at its owner's request | `GET · POST · DELETE /admin/store/close-request` and `…/acknowledge` | A "close my store" screen (17.10) |
| The message budget | `messages` in `GET /admin/billing`, and `messaging_blocked_reason` | The messages gauge (17.11) |
| Exports | `GET /admin/exports/orders` · `customers` · `products` | An "export" button (17.12) |
| Privacy without deletion | `/admin/privacy-requests`, `/admin/customers/{id}/privacy-*` and `consent-history`, and `/storefront/unsubscribe/{token}` | A "privacy" tab and the unsubscribe page (17.13) |
| The merged customer and addresses | `merged*` and `archived*` in `Customer`; `409 customer_merged` | A read-only view (17.14) |
| Prepaid and the return window | `422` on `prepaid_amount`; `store.return_window_days` | (17.15) |
| The platform panel | `POST /platform/stores/{id}/owner` · `…/close` · `…/users/{userId}/2fa/reset`; `status_history`; `message_overage_amount` | (17.16) |

### 17.2 Partial returns and exchanges

Part of a **delivered** order (or all of it) comes back without the whole order becoming "returned". Every return is a **fixed record** (`returns[]` on the order) that is never edited or deleted, and everything is shared out by the value of the pieces that came back.

| Method | Path | Permission | Body → answer |
|---|---|---|---|
| POST | `/admin/orders/{id}/returns` | `orders` | `{ lines: [{ order_item_id, quantity }], reason, restock, note? }` → `201 { return, order }` |
| POST | `/admin/orders/{id}/exchange` | `orders` (and `pricing` if there is a manual discount or a delivery fee) | `{ lines, restock, note?, items, shipping_amount?, manual_discount_amount?, manual_discount_reason?, shipping_address?, notes? }` → `201 { return, difference, order, new_order }` |

- **Conditions:** the order must be `delivered` (otherwise → `409 return_not_allowed` with `errors.status`; an order still with the courier is marked "returned" as a whole from the status button), and within the return window (`409 return_window_passed` as in 16.6). `lines` from 1 up to `orders.max_lines`, and the quantity from 1 up to the line's `returnable_quantity`; a line not in the order or a larger quantity → `422 return_lines_invalid` with `errors.lines[]` = `{ order_item_id, reason: not_in_order | quantity, returnable_quantity? }`.
- **`reason`** is required on a return (any close reason except `expired`; and `exchange` makes the return's kind an exchange). **`restock`** is required (`true` / `false`): pieces go back into stock only on lines that took stock, and `restocked_quantity` on each line says how many actually went back.
- **The order line** (`items[]`) now has `returned_quantity` (how many came back) and `returnable_quantity` (how many can still come back). In the dialog show a counter per line from 0 to `returnable_quantity`, and hide a line with `returnable_quantity: 0`.
- **The order** now has `return_status` (`none` · `partial` · `full`, also a list filter `?return_status=`), `returned_amount` (the net that came back after its share of the discount), `exchange_for_order_id` and `exchanged_by_order_id`, and `returns[]` (in the detail). A partial return leaves the order `delivered` and writes a `timeline` line with `event: "returned_partly"`; the return that brings back **the last piece** turns the order `returned` through the ordinary path (`is_full: true`).
- **The return (`OrderReturn`):** `{ id, order_id, kind: return|exchange, reason, note, restock, is_full, goods_amount, discount_amount, net_amount, refund_amount, credit_amount, credit_returned_amount, points_reclaimed, commission_reversed_amount, exchange: { order_id, applied_amount, difference: { direction, amount }, collect_amount, refund_amount }, lines[]: { order_item_id, quantity, unit_amount, goods_amount, restocked_quantity }, created_by: { id, name }, at }`.
- **Money is shared out proportionally:** `discount_amount` is the pieces' share of the order's discount, and `net_amount` = goods − discount. `refund_amount` is the cash part of `net_amount` in the proportion paid in cash, **and is added to `refund_due_amount`** (so a `delivered` order can carry `refund_status: due`: record the refund from the "money" table, 16.2). `credit_amount` is the store-credit part and goes back to the customer's credit by itself. `points_reclaimed` are points taken back (what was already spent becomes a debt, 16.7). `commission_reversed_amount` is the platform's share given back. And a referral reward is taken back only with a full return.
- **Exchange:** the returned pieces pay for a new order of the replacement goods (`items` shaped like a "new order", and the address from the old order if not sent). Their value is put on the new order (`exchange.applied_amount`) as two lines on the money record with method `exchange` (a refund on the old one and a receipt on the new one, the reference being the other order's number). `difference.direction`: `collect` = the customer pays `amount` on the new order · `refund` = the merchant hands `amount` back on the old order · `none` = equal. The two orders are linked: `exchanged_by_order_id` on the old one and `exchange_for_order_id` on the new one, and the `timeline` has an `exchange_created` / `exchange_placed` line with `related_order_id`.
- **The screen:** on a `delivered` order's page (within the window, 17.15) two buttons: "Return part" and "Exchange". The dialog: the order's lines with a counter each, the reason (required), "put back in stock" (a required switch: the merchant chooses), and a note. For an exchange also: choosing the replacement goods (the same screen as "new order", priced with `POST /admin/orders/quote`). After success: "{net_amount} returned — {refund_amount} to refund", and for an exchange: "the customer pays {amount}" / "refund the customer {amount}" / "no difference" with a link to the new order. Show `returns[]` on the order page as a "returns" table (date, kind, pieces, net, owed back, who).
- **On the storefront:** `PublicOrder` has `return_status`, `items[].returned_quantity` and `timeline[].event`. Show "partly returned" when `return_status: "partial"`.
- An exchange is refused while the store winds down (`409 store_winding_down`, 17.8).

### 17.3 New close reasons, and the reason is now required

- `POST /admin/orders/{id}/status` with `cancelled` or `returned` **without `reason` → `422`** on `reason`: the reason dialog is now required by the API itself.
- New reasons that **do not count against the customer**: `fake_order` (someone used this number: it says nothing about the number's owner), `duplicate` (the same order placed twice), and `exchange` (set by the system with an exchange; not available on the status button → `422`). Names in 17.18.
- The picker in the cancel and return dialog: `customer_changed_mind` · `customer_unreachable` · `refused_at_door` · `out_of_stock` · `merchant_error` · `fake_order` · `duplicate` · `other`. (`expired` and `exchange` are set by the system: show them as text only.)
- **The timeline** now has an `event` on every line: `status_changed` (the status changed) · `returned_partly` · `exchange_created` · `exchange_placed`, with `order_return_id` and `related_order_id` (`null` when they mean nothing). Lines other than `status_changed` have `from` = `to` (the status did not change): show them with the `event`'s text, not "from … to …". Since 22 November also `payment_collected` and `money_corrected` (dashboard only): section 21.2.

### 17.4 Coupons: per customer and first order only, and the referral minimum

- Two new coupon fields (`POST` / `PATCH /admin/coupons`): `max_uses_per_customer` (0–1,000,000; **`0` = no limit**, the default, and the answer also has `max_uses_per_customer_unlimited`) and `first_order_only` (`false` by default).
- The customer is known by their number **and the numbers merged into it**. "First order" = no order that isn't cancelled. Uses are counted on their orders with this coupon, leaving out cancelled ones and ones returned before delivery.
- Refusals: `422 coupon_first_order_only` (`errors.reason: "first_order_only"`) and `422 coupon_used_up_for_customer` (`errors: { reason: "used_up_for_customer", max_uses_per_customer, used }`). On the storefront it comes at **placing the order** (the quote does not recognise a guest by their number, so as not to reveal that the number ordered before), and in the quote too for a signed-in shopper. In the dashboard's "new order" it comes in the quote as soon as the number is typed.
- `starts_at` and `ends_at` are read on the store's clock (`settings.timezone`) when sent without an offset; and `ends_at` as a bare date (`2026-12-31`) lasts until the end of the day.
- **Referrals:** the minimum for the friend's order (`settings.loyalty.referrals.min_order_amount`) now defaults to **twice the friend's discount** (10000 = EGP 100), and stores that never saved it were given twice their discount. The referrer's monthly limit is counted on the store's month. And a merged customer's code is refused (`422 referral_invalid`).

### 17.5 Holiday mode and the store's time zone

**Time zone:** `settings.timezone` (a zone name, default `Africa/Cairo`; an unknown name → `422`). The home page (`today`, `sales_by_day`), the `from` / `to` filters on orders and exports, coupon dates, and the monthly referral limit are **all on the store's day**. Times in answers are still ISO-8601 instants with the offset. `GET /admin/store`, `GET /storefront/store` and `GET /admin/dashboard` return `timezone`: show dates in it (not the user's device time). In settings: a searchable zone list.

**Holiday:** `settings.holiday` = `{ enabled, until, message: { ar, en }, stop_orders, last_ended_at }`, changed by the merchant at any time (permission `settings`).

| Key | Meaning | Default | Bounds |
|---|---|---|---|
| `holiday.enabled` | The holiday is on | `false` | `true` needs `until` |
| `holiday.until` | **The date back** (the store's day, `YYYY-MM-DD`): the holiday ends by itself **at the start of that day** | `null` | After today on the store's day, otherwise `422` |
| `holiday.message.ar` · `.en` | A message to shoppers on the storefront | `null` | Up to 500 characters |
| `holiday.stop_orders` | The storefront takes no new orders at all during the holiday | `false` | — |
| `holiday.last_ended_at` | When the last holiday ended (written by the system only; ignored when sent) | `null` | — |

- During the holiday unconfirmed orders are **not cancelled** by themselves, and when it ends (by hand or on `until`) each of them gets the full period again from the start. A holiday ending by itself is recorded in the audit log (`SYSTEM holiday.ended`).
- `store.holiday` (in `GET /admin/store` and `GET /storefront/store`) = the state **now**: `{ active, until, ends_at, message: { ar, en }, message_text, stop_orders }` (all `null` / `false` when off). `message_text` is in the request's language.
- **Storefront:** if `holiday.active` show a banner with `message_text` (or "the store is on holiday until {until}"); if `stop_orders` disable the "place order" button and write "the store is not taking orders until {until}". The order also → `409 store_on_holiday` with `{ until, ends_at }`. Browsing and the quote work.
- **Dashboard:** a card in settings: a "holiday" switch, the date back (a date picker starting tomorrow), the message in Arabic and English, and a "stop new orders" switch. And a dashboard banner while `store.holiday.active`.

### 17.6 Above the plan's limits: choose what stays

When a store's limits drop (the trial ended, it moved to a smaller plan, or it was moved to the default plan for not paying) and it has more than allowed (products, team members, custom fields), **nothing is deleted**: a grace period starts (`billing.over_limit_grace_days`, 7 days by default, 0–60), then what is above stops: the product gets `plan_status: "paused_over_limit"` (off the storefront, still editable in the dashboard), the member `status: "disabled_over_limit"` (signed out, and signing in → `403 account_disabled` with `errors.status`), and the field `archived_reason: "over_limit"`. If the store did not choose, **the most recently updated stay**. When the limit allows again, everything comes back by itself. The store owner is emailed when the grace period starts and when it is applied.

| Method | Path | Permission | Body → answer |
|---|---|---|---|
| GET | `/admin/billing/over-limit` | `settings` | → `{ grace_days, keys, events[] }` |
| POST | `/admin/billing/over-limit/keep` | `settings` | `{ products?: uuid[], staff?: number[] }` → `{ grace_days, keys }` |

- `keys` always has 5 keys: `products` · `staff` · `custom_fields.product` · `custom_fields.order` · `custom_fields.customer`. Each: `{ entitlement, limit, in_play, active, over, status: none|grace|applied, started_at, deadline_at, applied_at, keep_ids, keep_source: none|merchant|automatic, choosable, stopped_ids }`.
- `events[]` (the last 100, newest first, never deleted): `{ id, key, event: grace_started|applied|restored|choice_made|resolved, limit, in_play, over, stopped_ids, restored_ids, by: { type: system|merchant, id, name }, note, at }`.
- **Choosing** is for products and staff only (`choosable: true`); for custom fields the most recent stay. Send the IDs that **stay active**, at most `limit`. A key not above the limit → `409 not_over_limit` (`errors.key`); more than the limit → `422 too_many_kept` (`errors: { key, limit }`); an ID not of the store or not counted → `422 unknown_items` (`errors: { key, ids }`). If the grace period is over, the choice applies at once.
- **The screen:** a banner across the dashboard while any key has `status: "grace"`: "You have {over} above your plan's limit. Choose what stays before {deadline_at}, or the most recently updated will" + "choose" and "upgrade your plan" buttons. The choosing page: a list with a checkbox per item, a "{chosen} of {limit}" counter, and the stopped ones (`stopped_ids`) with a "stopped — above the plan's limit" badge. Below it the `events` log.
- **Elsewhere:** `AdminProduct.plan_status` (`active` / `paused_over_limit`) and `plan_paused_at`; `User.status` can be `disabled_over_limit`; `CustomField.archived_reason` (`none` / `merchant` / `over_limit`). `usage.max_products` counts the active ones only. And a `disabled_over_limit` member who is deactivated (`DELETE`) becomes `disabled` and does not come back by itself.

### 17.7 The trial: the store owner's phone must be confirmed

One trial per confirmed mobile number. With `billing.trial.requires_verified_phone` (on by default) a new store starts on the default plan with `trial_status: "awaiting_phone"`, and the trial starts once the owner confirms their number with a code. A number that already had a trial on any store → `trial_status: "refused_used_phone"` (no trial).

| Method | Path | Who | Body → answer |
|---|---|---|---|
| POST | `/admin/store/owner-phone/code` | **The store owner only** | `{ phone }` → `{ phone, expires_in, resend_in, code_length }` |
| POST | `/admin/store/owner-phone/verify` | **The store owner only** | `{ phone, code }` → `{ trial_status, trial_requires_verified_phone, trial_days, owner_phone, owner_phone_verified, owner_phone_verified_at, on_trial, trial_ends_at }` |

- `GET /auth/me` and `GET /admin/store` always have: `trial_status` (`none` · `awaiting_phone` · `active` · `ended` · `refused_used_phone`), `trial_requires_verified_phone`, `trial_days`, `owner_phone`, `owner_phone_verified`, `owner_phone_verified_at`.
- The code **is sent by the platform** (`purpose: owner_phone`): not counted against the store's messages, never billed, and needs no verified email. The same limits as shoppers' codes (`otp_too_soon` · `otp_limit_reached` · `message_not_sent`), and a wrong code `422 otp_invalid` / `otp_expired`. A number that isn't real → `422 invalid_phone` (`errors.phone`); the same confirmed number → `409 phone_already_verified`; a team member → `403 owner_only`.
- **The screen:** if `trial_status: "awaiting_phone"` show the owner a fixed card on the home page: "Confirm your mobile number and start a free {trial_days}-day trial" → the number field → the code screen (a countdown from `resend_in`) → after success: "Your trial has started, until {trial_ends_at}". If `refused_used_phone`: "This number already had a trial, so there is no trial for this store. You can subscribe to any plan." For a team member the card is read-only ("only the store owner can confirm").
- The platform's share during the trial is worked out **at the default plan's rate** and invoiced in the first cycle after the trial (the trial is for the features, not for sales without a share).

### 17.8 Store statuses: winding down and closing

`store.status` now has 4 values, and every change is recorded (`status_history` in the platform panel):

| `status` | Storefront (shoppers) | Merchant dashboard |
|---|---|---|
| `active` | Everything works | Everything works |
| `winding_down` | Browsing, tracking and shoppers' accounts work; **a new order** (`POST /storefront/orders`, `checkout/quote` and `me/orders/{number}/reorder`) → `409 store_winding_down`, and `store.accepting_orders: false` | Finishes what is open (orders, money, returns, customers, billing), but **creating** a product, coupon, order or exchange → `409 store_winding_down` |
| `suspended` | `503 store_unavailable` (only tracking works) | `403 store_suspended` (only the billing pages if `errors.reason: "billing"`) |
| `closed` | `410 store_closed` on everything | The owner **reads only** (any `GET`, including exports and the privacy export); any change and any call by the team → `403 store_closed` |

- **New fields in `store`** (always present): `status_reason` (`none` · `billing` · `platform` · `owner_request`), `status_changed_at`, and `wind_down_ends_at` (winding down for invoices: when it will be suspended unless it pays; `null` otherwise). And `suspended_for_billing` is now `true` only while the store is actually `suspended`.
- **Automatic collection (on by default from now on):** overdue → `restricted` → after `auto_suspend.after_days` the store enters `winding_down` for `auto_suspend.wind_down_days` (14, and `0` = suspended at once) → `suspended`. The owner is emailed when the wind-down starts, and the store goes back to `active` by itself as soon as no invoice is overdue.
- **Dashboard banners:**
  - `winding_down` + `status_reason: "billing"`: a fixed red bar "Your store is not taking new orders because of overdue invoices. Pay before {wind_down_ends_at} or the store will be suspended." + a "pay the invoices" button.
  - `winding_down` + `platform`: "The platform stopped new orders on your store. Contact support." and disable the "new product", "new coupon", "new order" and "exchange" buttons.
  - `closed`: a single page for the owner: "Your store closed on {status_changed_at}. All your data is kept: you can view and download it." + the export links, and every button disabled. For the team: "This store has closed" and sign out.
- **On the storefront:** `GET /storefront/store` has `accepting_orders` (`false` while winding down): show a "the store is not taking new orders right now" banner and disable the cart and checkout, keeping browsing, tracking and "my orders". And `410 store_closed` → a "this store has closed" page (not a 404, nor "currently unavailable").

### 17.9 The platform's terms: accepting before use

- `GET /platform/terms` (public, no sign-in) → `{ version, url }`: the terms version in force and its link (`url` can be `null`).
- **Sign-up:** `POST /auth/register` now needs `accept_terms: true` and `terms_version` = the version in force. Without them → `422` on `accept_terms` / `terms_version`; an old version → `422` on `terms_version` ("the terms have changed: read and accept version {version}"). The form: a required checkbox "I have read and accept the platform's terms" with the word "terms" linking to `url` (in a new tab), and send `terms_version` from the `GET /platform/terms` you fetched when the page opened; if `422` on `terms_version` comes back, fetch the terms again and ask for acceptance again.
- **A new version:** when the platform raises `terms.version`, **the store owner** gets `403 terms_acceptance_required` on every `/admin/*` with `errors: { version, url, accepted_version }` until they accept. `/auth/*` (sign-in, `me`, sign-out) is not blocked, and the team is **not** stopped. Since 22 November accepting is open whatever the store's status, a store suspended for not paying reaches its billing pages without accepting first, and a closed store has no pending terms (section 21.5).
- `POST /admin/store/terms/accept` (the store owner only, others → `403 owner_only`) with `{ version }` → `{ terms_version, terms_url, terms_accepted_version, terms_accepted_at, terms_accepted_by: { id, name }, terms_pending, acceptances[] }`. A version that isn't in force → `422 terms_version_mismatch` with `errors.current_version`. Accepting the same version again records nothing new.
- `GET /auth/me` and `GET /admin/store` always have: `terms_version` (in force), `terms_url`, `terms_accepted_version` (`""` = not yet), `terms_accepted_at`, `terms_accepted_by`, and `terms_pending`.
- **The screen:** do the check once in the client: any `403 terms_acceptance_required` (or `terms_pending: true` for the owner in `/auth/me`) → a full screen without the sidebar: "The platform's terms were updated (version {version}). Read them and accept to continue." + the terms link + an "accept" button → `accept` → back to the same page. For a team member when `terms_pending`: a small bar "The store owner needs to accept the platform's new terms".
- Every acceptance is recorded (`acceptances[]`: `{ id, version, url, source: registration|dashboard, by: { id, name }, at }`), and the platform panel sees them in `terms_acceptances`. Stores that existed before: their owner accepts once after the update.

### 17.10 Closing the store at its owner's request

The owner asks, sees what the store still owes, confirms having read it, and the platform does the closing. **Nothing is deleted**.

| Method | Path | Body → answer |
|---|---|---|
| GET | `/admin/store/close-request` | → `{ request, obligations_now }` (`request` = `null` if there is no open request) |
| POST | `/admin/store/close-request` | `{ reason }` (3–500) → `201` the request; with one already open → `409 close_request_open` |
| POST | `/admin/store/close-request/acknowledge` | — → the request (`acknowledged`) |
| DELETE | `/admin/store/close-request` | — → the request (`withdrawn`) |

- All of them **for the store owner only** (`403 owner_only`). No open request to acknowledge or withdraw → `404 no_close_request`.
- **The request:** `{ id, status: awaiting_acknowledgement|acknowledged|confirmed|withdrawn, reason, obligations, requested_by: { id, name }, requested_at, acknowledged, acknowledged_at, acknowledged_obligations, withdrawn_at, confirmed_by: { id, name }, confirm_reason, confirmed_at }`.
- **`obligations`** (every figure always present, zero when none): `store_credit { customers, total_amount }` · `points { customers, total_points }` · `refunds_due { orders, total_amount }` · `open_orders { orders, by_status }` · `unpaid_platform_invoices { invoices, balance_amount }` · `nothing_owed`.
- **The "close my store" screen** (the end of the settings page, in `--danger`): the reason → "request closing" → a list of what you owe: "{customers} customers holding credit of {total_amount}", "{orders} orders owed a refund", "{orders} open orders", "{invoices} platform invoices still unpaid"; or "you owe nothing" if `nothing_owed`. Below it a checkbox "I have read what the store owes and understand customers may claim it" → "confirm" (`acknowledge`) → "your request reached the platform". And a "withdraw the request" button while it is open.
- If something changes after acknowledging (a new order, a refund recorded…) the platform sends the request back to `awaiting_acknowledgement` with the new figures: the owner acknowledges again.
- After closing: 17.8 (the owner reads and downloads only).

### 17.11 The message budget

Every message the store sends to shoppers (verification codes and review requests by WhatsApp) is counted in the billing cycle. The plan gives `max_messages_per_month` (free 0, basic 200, growth 1000, pro 5000; `null` = no ceiling), and a price per extra message `message_overage_amount` (`0` = extras refused).

- **Within the allowance:** sent. **Above it with a price:** sent and billed on a `messages` line on the cycle's invoice. **Above it with price 0, or during a trial:** refused → `402 message_allowance_reached` (a generic message to the shopper: "we can't send the code right now, try later"). A failed message does not count.
- **Shoppers' codes need the store owner's email to be verified:** without it → `403 store_email_unverified` (the same generic message to the shopper).
- `GET /admin/store` (and `/auth/me`): `messaging_blocked_reason` (`none` · `owner_email_unverified` · `message_allowance_reached`) and `messaging_blocked_reason_text` (`{ ar, en }`, ready to show). If not `none` show a warning bar with that text on the home page, and with `owner_email_unverified` a "send the verification email again" button.
- `GET /admin/billing` has a `messages` block (always): `{ messages_used, allowance, remaining, price_per_extra_amount, currency, over_allowance_messages, over_allowance_amount, cycle_start, cycle_end, warning_percent, counting_rule: "sent_in_cycle", counting_rule_text: { ar, en }, blocked_reason, blocked_reason_text }`, with `entitlements.max_messages_per_month` and `usage.max_messages_per_month`.
- **The gauge on "my plan":** "{messages_used} of {allowance} messages" (or "no limit"), in the warning colour from `warning_percent`% and red at the limit. Below it: if `price_per_extra_amount` > 0 "an extra message costs {price}; so far {over_allowance_messages} extra messages = {over_allowance_amount} on your next invoice", and if 0 "your plan allows no extra messages"; and `counting_rule_text` as it is. The owner is emailed once a cycle at the share and at the limit.
- The invoice line `type: "messages"`: `meta` = `{ from, to, messages_counted, messages_above_allowance, allowance, price_per_extra_amount, rule: "sent_in_cycle" }`.

### 17.12 Exports (CSV)

| Method | Path | Permission | Filters |
|---|---|---|---|
| GET | `/admin/exports/orders` | `orders` | The order list's filters (`search`, `status`, `payment_status`, `source`, `customer_id`, `requires_review`, `close_reason`, `refund_status`, `return_status`) + `from` / `to` (the order date); columns include `return_status` and the returned amount |
| GET | `/admin/exports/customers` | `customers` | `search`, `status`, `tag`, `cod_risk`, `marketing_consent`, `archived` (`exclude` the default · `include` · `only`) + `from` / `to` (date added) |
| GET | `/admin/exports/products` | `products` | `search`, `status`, `type`, `category_id`, `fields[...]` + `from` / `to` (date added) |

- The answer is **a file** (`text/csv`, not JSON): UTF-8 with a BOM (Excel opens Arabic correctly), streamed in parts, named like `orders-2026-11-20-153000.csv`. Headers in the request's language (`Accept-Language`), the Arabic in Modern Standard since November 20 («الهاتف», «المبلغ المسترد», «حالة الاسترداد», «رمز المنتج (SKU)»: section 19.4), money in major units (`250.00`) with a currency column, and times in the store's zone. A cell starting with `=` `+` `-` `@` is written as text (safe from formulas).
- **Every download is recorded** in the audit log (who, what, with which filters). The limit `limits.exports` (5 a minute per account) → `429 too_many_requests`. Errors (`422` bad filter, `403`, `429`) come back as ordinary JSON.
- **The screen:** an "export" button above each list sends **the same filters as shown**, and downloads the file with `fetch` (for the `Authorization` header) then `URL.createObjectURL` (the client has `admin.exports.*`, answering `{ blob, filename }`). Archived customers are not in the file unless you choose them.
- A closed store: its owner can still export (17.8).

### 17.13 Privacy without deletion

Customer data is **never deleted** (the owner's decision): an "erase my data" request stops marketing and archives the customer, and everything is kept. **We recommend a legal review** against the Egyptian Personal Data Protection Law (No. 151 of 2020) before relying on this.

| Method | Path | Permission | Body → answer |
|---|---|---|---|
| GET | `/admin/privacy-requests` | `customers` | `?status=open\|handled` · `?type=` · `per_page` → a paged list (open ones first) |
| GET · POST | `/admin/customers/{id}/privacy-requests` | `customers` | POST: `{ type: access\|stop_marketing\|erase_request, note? }` (up to 2000) → `201` the request |
| POST | `/admin/customers/{id}/privacy-requests/{requestId}/handle` | `customers` | `{ note? }` → the request (`handled`); already handled → `409 privacy_request_handled` |
| GET | `/admin/customers/{id}/consent-history` | `customers` | → every consent change, newest first |
| GET | `/admin/customers/{id}/privacy-export` | `customers` | → everything stored about the customer (JSON), recorded in the audit log |
| GET · POST | `/storefront/unsubscribe/{token}` | No sign-in | GET: the state only · POST: stops marketing → `{ marketing_consent, marketing_consent_source, marketing_consent_changed_at }`; a wrong link → `404 unsubscribe_link_invalid` |

- **The request (`PrivacyRequest`):** `{ id, customer_id, type, status: open|handled, outcome: none|access_provided|marketing_stopped|archived, note, recorded_by_user_id, recorded_by_name, recorded_at, handled_by_user_id, handled_by_name, handled_at, handling_note }`. **The effect happens on "handled":** `access` → `access_provided` (download `privacy-export` and send it to the customer); `stop_marketing` → consent turned off (`marketing_stopped`); `erase_request` → consent turned off **and the customer archived** (`archived`, `archive_reason: "erase_request"`). There is no endpoint to bring a customer back from the archive.
- **Marketing consent** in `Customer`: `marketing_consent_source` (`shopper` the customer themselves · `merchant` recorded by the team · `import` · `legacy` before the source was recorded · `none` never changed), and `marketing_consent_changed_at`. Next to the switch write "recorded by the store" when `merchant`, and "from before the source was recorded" when `legacy`. Changing it from the dashboard is recorded as `merchant` with the team member's name.
- **The consent history** (never edited): `{ id, from, to, source, channel, changed_by_user_id, changed_by_name, note, changed_at }`; and `channel`: `shopper` (the default) · `checkout` (consent given at checkout: `source: shopper` and `channel: checkout`) · `sign_up` · `account` · `unsubscribe_link` · `dashboard` · `privacy_request` · `merge` · `import`.
- **The unsubscribe link:** `Customer.unsubscribe_token` (signed, cannot be guessed). The link on the storefront is `{storefront}/unsubscribe/{token}`: a page that does `GET` and shows the state, and a "stop marketing messages" button that does `POST` → "you will not receive marketing messages from this store any more". The page shows no personal data (the link may be forwarded), and `GET` alone never changes anything.
- **Archived customers:** `Customer.archived`, `archived_at` and `archive_reason` (`none` · `erase_request` · `merged`). The list and the export hide them by default (`?archived=exclude`), and the "archived" filter = `?archived=only`. An archived customer's profile opens as normal with a grey bar "archived ({reason}) since {archived_at}".
- **The screen:** a "privacy" tab on the customer profile: the consent history, and privacy requests with a "record a request" button (type + note) and "handled" on open ones (with a confirmation explaining the effect: "the customer will be archived and marketing turned off — nothing will be deleted"), and a "download all their data (JSON)" button. And a "privacy requests" page in the sidebar under customers with a count of open ones.

### 17.14 The merged customer and archived addresses

- **Merging deletes nothing:** after `POST /admin/customers/{id}/merge` the other record stays, **archived** with reason `merged` and read-only: `merged: true`, `merged_into_id`, `merged_at`, `merged_by: { user_id, name }` (all four always present in `Customer`; `false` / `null` when not merged). Opening it with `GET /admin/customers/{id}` **works** (no longer `404`).
- **The screen:** the merged customer's profile: a bar "This record was merged into {name} on {merged_at} by {merged_by.name}" with a link to `merged_into_id`, and every edit button disabled. Any change (details, merging, addresses, credit and points, an order in its name) → `409 customer_merged` with `errors.merged_into_id`: "This record was merged — open the main record".
- The merged record's number leads to the main record everywhere (sign-in, sign-up, codes, checkout, tracking, adding a customer, imports, "new order"). Its credit, points and debts moved with a line on its statement saying where they went (`reason: merged`), and its referral code is refused. The main record's `privacy-export` has `merged_records`.
- **Addresses:** `DELETE /admin/customers/{id}/addresses/{addressId}` and `DELETE /storefront/me/addresses/{addressId}` now **archive** (the answer `"Address removed."` and `data: null`): the address leaves the address book and stays stored with who removed it (`archived_by`: `merchant` · `shopper` · `system`, and the team member's name) and why (`archive_reason`: `removed` · `merged_duplicate`). If it was the default, the next one becomes the default. Orders keep their own copy of the address. An archived address comes back in no list (it shows only in `privacy-export`), and if the same place is typed again it is added as a new address. Call the button "remove", not "delete".

### 17.15 Prepaid above what is due, and the return window in the dashboard

- `prepaid_amount` above `total_amount − credit_amount` in "new order" or the update **is refused** (no longer clipped): `422` on `prepaid_amount` with the limit in the message ("… The most allowed is {max}", in minor units). Show the limit next to the field and do the same check in the form.
- `GET /auth/me` and `GET /admin/store` have `return_window_days` (the platform setting `billing.return_window_days`): show "returns allowed until {delivered_at + return_window_days}" on the delivered order's page, and hide "returned", "return part" and "exchange" after it (the API refuses too).
- The ready-made "store manager" role (`store_manager`) now includes `payments`, and existing stores had it added to their role (if it still has `orders`).

### 17.16 The platform panel: ownership, closing, a merchant's two-step, the log and the message price

| Method | Path | Permission | Body → answer |
|---|---|---|---|
| POST | `/platform/stores/{id}/owner` | `stores.manage` | `{ email, name?, reason }` → the store detail |
| POST | `/platform/stores/{id}/close` | `stores.manage` | `{ reason }` (3–500) → the store detail |
| POST | `/platform/stores/{id}/users/{userId}/2fa/reset` | `stores.manage` | `{ reason }` (3–500) → `{ user_id, two_factor }` |
| GET | `/platform/stores/{id}/capabilities` | `stores.view` | → `PlatformStoreCapabilities` (section 28.2) |
| PATCH | `/platform/stores/{id}/capabilities` | `stores.manage` | `{ capabilities, reason }` (3–300) → `PlatformStoreCapabilitiesUpdated` (section 28.2) |

- **Ownership transfer:** `email` of a member of the store's team **or** a new email (then `name` is required, 2–120, and the new account is sent a "set your password" link). `reason` is required (3–500). The old owner becomes a team member **with no permissions** until the new owner grants some. The owner's confirmed phone is cleared (the new owner confirms theirs, and the old number stays in the audit log). Errors: an email of another store's account → `409 email_taken`; already the owner → `409 already_owner`. Every transfer in `ownership_changes[]`: `{ id, from: { id, name }, to: { id, name, email }, method: existing_staff|new_account, reason, admin: { id, name }, at }`.
- **Closing:** only after the owner asked and acknowledged (17.10). Errors: `409 close_not_requested` · `409 close_not_acknowledged` · `409 close_obligations_changed` (what the store owes changed after acknowledging: the request goes back to the owner, and `errors.obligations` = the new figures) · `409 store_closed` (already closed). The dialog: `obligations` and `close_request.acknowledged_obligations` side by side, a reason field, and a warning "The store will be closed: its storefront will disappear and its owner will only be able to read and download. Nothing will be deleted."
- **Resetting a merchant's two-step sign-in:** for a merchant or team member who lost their phone and recovery codes. Turns two-step off and signs them out of every device, recorded in the store's audit log (`auth.2fa.reset_by_platform` with the reason and the admin's name). A member not in this store → `404`. In the store detail: a "reset two-step" button next to each member, and a dialog with the reason: "They will sign in with the password only until they turn it on again. Verify their identity first."
- **`PATCH /platform/stores/{id}` and the status:** `status` is now `active` · `winding_down` · `suspended` (`closed` → `422`: closing only via `…/close`), and `reason` (3–300) is recorded with the status. And the list's `?status=` filter takes all four.
- **The store in the list and the detail** also has: `status_reason`, `status_changed_at`, `wind_down_ends_at`, `trial_status`, `owner_phone`, `owner_phone_verified_at`, `terms_accepted_version`, `terms_accepted_at`, `terms_accepted_by`, `terms_pending`; and the detail has `status_history[]` (`{ id, from, to, reason_code: billing|platform|owner_request|payment|wind_down_ended, reason, by: { type: system|platform_admin|merchant, id, name }, at }`, newest first up to 200), `over_limit` (the 17.6 shape without `events`), `close_request` (the latest request or `null`), `obligations`, `ownership_changes[]`, and `terms_acceptances[]`. Make tabs: "status history", "ownership", "terms", and "closing".
- **The price per extra message:** the plan field `message_overage_amount` (minor units, 0–100,000,000; `0` = extra messages refused) and the `max_messages_per_month` key in `entitlements`. In the plan form: a "price per message above the limit" field next to "messages per month". The price is read from the plan **in force now** (not fixed in the store's subscription terms).
- **New settings:** `billing.auto_suspend.wind_down_days`, `billing.trial.requires_verified_phone`, `billing.over_limit_grace_days`, `messaging.allowance_warning_percent`, `messaging.daily_alert_threshold`, `limits.exports`, and the **`terms`** group (`version`, `url`) — the tables are in section 9. And `auto_suspend.enabled` is now **`true` by default**, and the settings preview (16.14) now has `billing_standing.winding_down`. Super administrators are emailed once a day when all stores' messages pass `daily_alert_threshold`.

### 17.17 Errors and suggested texts

> **Since November 20 the suggested texts below are a reference only:** the API's `message` already comes in the request's language (Arabic in Modern Standard), so show it as it is and branch on `code` / `errors.reason`. Keep a text of your own only where a screen needs something the message doesn't say (section 18).

| HTTP | `code` | When | `errors` | Suggested text |
|---|---|---|---|---|
| 409 | `return_not_allowed` | A partial return or exchange on an order that isn't `delivered` | `{ status }` | «المرتجع الجزئي للطلبات اللي اتسلّمت بس. الطلب اللي مع المندوب علّمه «مرتجع».» (Partial returns are for delivered orders only. Mark an order still with the courier "returned".) |
| 422 | `return_lines_invalid` | A line not in the order, or more than can come back | `{ lines: [{ order_item_id, reason, returnable_quantity? }] }` | Under the line: «الكمية دي أكبر من اللي ممكن يرجع ({returnable_quantity})» (More than can be returned) |
| 422 | `coupon_first_order_only` | The coupon is for a first order and the customer ordered before | `{ reason }` | «الكوبون ده لأول طلب بس» (This coupon is for a first order only) |
| 422 | `coupon_used_up_for_customer` | The customer used the coupon the allowed number of times | `{ reason, max_uses_per_customer, used }` | «استخدمت الكوبون ده قبل كده ({used} من {max_uses_per_customer})» (You have already used this coupon) |
| 409 | `store_on_holiday` | A storefront order while the holiday stops orders | `{ until, ends_at }` | «المتجر في إجازة ومش بياخد طلبات لحد {until}» (The store is on holiday until {until}) |
| 409 | `store_winding_down` | A new storefront order, or a product / coupon / order / exchange from the dashboard, while the store winds down | — | Storefront: «المتجر مش بياخد طلبات جديدة دلوقتي» · Dashboard: «متجرك مش بياخد طلبات جديدة دلوقتي — شوف الشريط فوق» (Not taking new orders right now) |
| 410 | `store_closed` | Storefront: the store closed | — | A «المتجر ده اتقفل» (This store has closed) page |
| 403 | `store_closed` | Dashboard: a change in a closed store, or any call by the team | — | Owner: «المتجر مقفول: تقدر تقرا وتنزّل بس» · Team: «المتجر ده اتقفل» (Closed: read and download only) |
| 409 | `store_closed` | Platform: closing a closed store | — | Refresh the page |
| 403 | `terms_acceptance_required` | The store owner, with a new terms version | `{ version, url, accepted_version }` | The acceptance screen (17.9) |
| 422 | `terms_version_mismatch` | Accepting a version that isn't in force | `{ version: [...], current_version }` | «الشروط اتحدّثت تاني — اقرا النسخة {current_version}» (The terms changed again) and fetch the terms again |
| 403 | `owner_only` | (Existed before) and also: the terms, the owner's phone, the close request | — | «صاحب المتجر بس يقدر يعمل ده» (Only the store owner can do this) |
| 422 | `invalid_phone` | The owner's number isn't real | `{ phone: [...] }` | Under the field: «رقم الموبايل ده مش صح» (This mobile number isn't valid) |
| 409 | `phone_already_verified` | The same number is already confirmed | — | «الرقم ده متأكد خلاص» (This number is already confirmed) |
| 409 | `close_request_open` | A close request while one is open | — | Open the open request |
| 404 | `no_close_request` | Acknowledge or withdraw with no open request | — | Refresh the screen |
| 409 | `close_not_requested` · `close_not_acknowledged` · `close_obligations_changed` | (Platform) closing before the owner asked, or before they acknowledged, or what the store owes changed | `close_obligations_changed`: `{ obligations }` | "The owner hasn't asked to close" · "The owner hasn't acknowledged" · "The figures changed: the owner must acknowledge again" |
| 409 | `email_taken` · `already_owner` | (Platform) ownership transfer | — | "This email belongs to another store's account" · "This is already the owner" |
| 409 | `not_over_limit` | Choosing for a key that isn't above the limit | `{ key }` | Refresh the screen |
| 422 | `too_many_kept` | You chose more than the plan's limit | `{ key, limit }` | «تقدر تختار {limit} بس» (You can choose {limit} only) |
| 422 | `unknown_items` | An ID not of the store or not counted | `{ key, ids }` | Refresh the list |
| 403 | `account_disabled` | (Also) a member stopped for being above the plan's limit | `{ status: "disabled_over_limit" }` | «حسابك متوقف مؤقتًا عشان باقة المتجر. كلّم صاحب المتجر.» (Your account is paused because of the store's plan) |
| 402 | `message_allowance_reached` | The cycle's messages are used up and extras are refused (or a trial) | — | Shopper: «مش قادرين نبعت الكود دلوقتي، جرّب بعدين» · Dashboard: `messaging_blocked_reason_text` |
| 403 | `store_email_unverified` | A shopper's code while the owner's email isn't verified | — | Shopper: the same generic message · Dashboard: `messaging_blocked_reason_text` |
| 409 | `customer_merged` | Any change to a merged customer | `{ merged_into_id }` | «السجل ده اتدمج — افتح السجل الأساسي» (This record was merged — open the main one) + a link |
| 409 | `privacy_request_handled` | "Handled" on a request already handled | — | Refresh the request |
| 404 | `unsubscribe_link_invalid` | A wrong unsubscribe link | — | «الرابط ده مش صالح» (This link isn't valid) |
| 422 | `validation_failed` | `reason` missing with cancelling or returning; `accept_terms` / `terms_version` at sign-up; `prepaid_amount` above what is due; `settings.holiday.until`; `return_status` filter value | The field | Under the field |

### 17.18 Names and colours

| Value | Name | Background / text |
|---|---|---|
| `return_status: none` · `partial` · `full` | — · اترجع جزء (partly returned) · اترجع كله (fully returned) | `partial`: `#FDF0D5` / `#7A4A00` · `full`: `#FBE3D6` / `#8A3A0E` |
| `kind: return` · `exchange` (the return) | مرتجع (return) · استبدال (exchange) | — |
| `difference.direction: collect` · `refund` · `none` | العميل يدفع (customer pays) · رد للعميل (refund the customer) · مفيش فرق (no difference) | — |
| `close_reason: fake_order` · `duplicate` · `exchange` | طلب وهمي (fake order) · طلب مكرر (duplicate) · استبدال (exchange) | Secondary text (`--muted`) |
| `event: status_changed` · `returned_partly` · `exchange_created` · `exchange_placed` | الحالة اتغيّرت (status changed) · اترجع جزء (partly returned) · اتعمل استبدال (exchanged, order #) · طلب استبدال لطلب # (exchange for order #) | — |
| `event: payment_collected` · `money_corrected` | اتحصّل مبلغ (payment collected) · اتصحّحت الفلوس (money corrected, dashboard only) | — |
| `store.status: active` · `winding_down` · `suspended` · `closed` | شغّال (active) · إيقاف تدريجي (winding down) · موقوف (suspended) · مقفول (closed) | `winding_down`: `#FDF0D5` / `#7A4A00` · `suspended`: `#FBDADA` / `#8E1B1B` · `closed`: `#ECEEED` / `#48524F` |
| `status_reason: none` · `billing` · `platform` · `owner_request` | — · فواتير متأخرة (overdue invoices) · قرار المنصة (platform decision) · بطلب صاحبه (owner's request) | — |
| `reason_code: billing` · `platform` · `owner_request` · `payment` · `wind_down_ended` | فواتير متأخرة · قرار المنصة · بطلب صاحبه · اتدفع (paid) · مدة الإيقاف التدريجي خلصت (wind-down ended) | — |
| `trial_status: none` · `awaiting_phone` · `active` · `ended` · `refused_used_phone` | من غير تجربة (no trial) · مستني تأكيد الرقم (awaiting the phone) · تجربة شغّالة (on trial) · التجربة خلصت (trial ended) · الرقم خد تجربة قبل كده (number already had a trial) | `awaiting_phone`: `#FDF0D5` / `#7A4A00` · `active`: `#DDF2E3` / `#17603A` |
| `plan_status: paused_over_limit` (product) · `status: disabled_over_limit` (member) | متوقف — فوق حد الباقة (stopped — above the plan's limit) | `#ECEEED` / `#48524F` |
| `archived_reason: merchant` · `over_limit` (custom field) | أرشفته إنت (archived by you) · فوق حد الباقة (above the plan's limit) | — |
| over-limit `status: none` · `grace` · `applied` · `keep_source: merchant` · `automatic` | — · في المهلة (in grace) · اتطبّق (applied) · اختيارك (your choice) · تلقائي (automatic, most recently updated) | `grace`: `#FDF0D5` / `#7A4A00` |
| The close request `status: awaiting_acknowledgement` · `acknowledged` · `confirmed` · `withdrawn` | مستني تأكيدك (awaiting you) · مستني المنصة (awaiting the platform) · اتقفل (closed) · اتسحب (withdrawn) | `acknowledged`: `#DCEBFB` / `#0B4A8F` |
| `messaging_blocked_reason: owner_email_unverified` · `message_allowance_reached` | أكّد إيميلك (verify your email) · رسايل الباقة خلصت (plan messages used up) | `#FDF0D5` / `#7A4A00` |
| `marketing_consent_source: shopper` · `merchant` · `import` · `legacy` · `none` | العميل (customer) · سجّلها المتجر (recorded by the store) · استيراد (import) · قبل تسجيل المصدر (before the source was recorded) · — | — |
| `archive_reason: erase_request` · `merged` (customer) | طلب مسح (erase request) · اتدمج (merged) | `#ECEEED` / `#48524F` |
| The privacy request `type: access` · `stop_marketing` · `erase_request` | اطلاع على البيانات (access) · وقف التسويق (stop marketing) · طلب مسح، أرشفة (erase request, archiving) | — |
| The privacy request `status: open` · `handled` · `outcome: access_provided` · `marketing_stopped` · `archived` | مفتوح (open) · اتعمل (handled) · اتسلّمت البيانات (data provided) · التسويق اتوقف (marketing stopped) · اتأرشف (archived) | `open`: `#FDF0D5` / `#7A4A00` |
| The address `archived_by: merchant` · `shopper` · `system` | المتجر (store) · العميل (customer) · السيستم (system) | — |
| Ownership transfer `method: existing_staff` · `new_account` | عضو في الفريق (team member) · حساب جديد (new account) | — |
| The invoice line `type: messages` | رسايل فوق حد الباقة (messages above the plan's limit) | — |

### 17.19 In `types.ts` and `api-client.ts`

**New types:** `TenantStatus`, `StoreStatusReason`, `TrialStatus`, `MessagingBlockedReason`, `HolidaySettings`, `HolidayStatus`, `CustomFieldArchivedReason`, `ProductPlanStatus`, `PlatformTerms`, `TermsAcceptance`, `TermsAccepted`, `TermsAcceptanceRequiredErrors`, `TermsVersionMismatchErrors`, `OwnerPhoneCodeSent`, `OwnerPhoneVerified`, `StoreObligations`, `CloseRequestStatus`, `StoreCloseRequest`, `CloseRequestOverview`, `TimelineEvent`, `OrderPaymentMethod`, `ReturnStatus`, `ReturnKind`, `ExchangeDifference`, `OrderReturnLine`, `OrderReturn`, `ReturnLineInput`, `OrderReturnInput`, `OrderExchangeInput`, `OrderReturnRecorded`, `OrderExchangeRecorded`, `ReturnLinesInvalidErrors`, `MarketingConsentSource`, `CustomerArchiveReason`, `ArchivedFilter`, `CouponInput`, `CouponUsedUpErrors`, `StoreOnHolidayErrors`, `CustomerMergedErrors`, `PrivacyRequestType`, `PrivacyRequestStatus`, `PrivacyRequestOutcome`, `PrivacyRequest`, `PrivacyRequestInput`, `ConsentChannel`, `ConsentChange`, `CustomerPrivacyExport`, `UnsubscribeState`, `OrderExportQuery`, `CustomerExportQuery`, `ProductExportQuery`, `FileDownload`, `MessageAllowance`, `OverLimitKey`, `OverLimitKeyState`, `OverLimitEvent`, `OverLimitOverview`, `OverLimitDetail`, `OverLimitKeepInput`, `OverLimitErrors`, `MessagesLineMeta`, `TermsPlatformSettings`, `StoreStatusChange`, `StoreOwnershipChange`, `OwnershipTransferInput`, `MerchantTwoFactorReset`. **New fields in:** `ErrorCode` (26 codes), `CloseReason`, `CustomField`, `StoreSettings` (`timezone`, `holiday`, and `loyalty.referrals.min_order_amount`), `User` and `UserStatus`, `Store`, `RegisterInput`, `AdminProduct`, `OrderItem`, `OrderTimelineEntry`, `OrderPayment`, `AdminOrder`, `Customer`, `Coupon`, `Dashboard`, `PublicStore`, `PublicOrder`, `OrderStatusInput`, `OrderPrepayment`, `Entitlements`, `Plan` and `Addon`, `Usage`, `Billing`, `InvoiceLineType` and `InvoiceLine`, `BillingSettings` and `BillingSettingsInput`, `MessagingPlatformSettings`, `LimitsPlatformSettings`, `PlatformSettings` and `PlatformSettingsInput`, `SettingsImpact`, `PlatformStore`, `PlatformStoreDetail`, `PlatformStoreUpdateInput`, `PlanInput` and `AddonInput`.

**The client:** `createAuthApi().terms` (and `register` needs `accept_terms` and `terms_version`); `admin.store.acceptTerms`, `admin.store.ownerPhone.sendCode` and `verify`, `admin.store.closeRequest.get`, `create`, `acknowledge` and `withdraw`; `admin.overLimit.get` and `keep`; `admin.exports.orders`, `customers` and `products` (answering `FileDownload`); `admin.privacyRequests`; `admin.orders.returnGoods` and `exchange`, and the `return_status` filter on `admin.orders.list`; `admin.customers.privacy.*` (requests, record, handle, consentHistory, export) and the `archived` filter; `admin.coupons.create` and `update` (`CouponInput`); `storefront.unsubscribe.get` and `confirm`; `platform.stores.transferOwner`, `close` and `resetUserTwoFactor`, and the `status` filter with four values; and in the core `http.download` (a file instead of JSON).

---

## 18. Language: every message in the user's language (November 20)

Since November 20 the API writes every `message` (success and error), every validation message (with the field's name) and every email in **Arabic (Modern Standard) or English**. **The error codes did not change**, so nothing breaks; the texts did, and so did the rule for showing them. The total is now 209 API routes (one new: `PATCH /platform/auth/me`).

### 18.1 Which language the answer is in

The first one that applies wins:

| # | Source | Notes |
|---|---|---|
| 1 | `Accept-Language` | `ar` or `en`; `ar-EG,ar;q=0.9,en;q=0.8` → `ar` (regional tags and the order of preference are understood); a language the API doesn't speak is ignored |
| 2 | The signed-in account's `locale` | `user.locale` (merchant and team) or `admin.locale` (platform panel). Only once signed in; shoppers have no language of their own |
| 3 | The store's `default_locale` | Storefront and dashboard calls |
| 4 | The platform setting `accounts.default_locale` | `ar` to start; a platform admin changes it (group `accounts`, section 9) |

- Every answer, errors included (even a `404` for a path that doesn't exist), carries `Content-Language: ar` or `en`.
- **Send `Accept-Language` with the UI's language on every request.** `api-client.ts` does it by itself: pass `locale` as a function that returns the language on screen (`ar` is sent when none is given). The messages then always match the screen, and the account's saved `locale` only decides its emails, so save it whenever the person switches language (18.2).

### 18.2 The language switch (dashboard and platform panel)

- **Merchant dashboard:** when the person switches language, switch the UI, then call `PATCH /auth/me` with `{ locale }` (`admin.updateProfile({ locale })`) so their emails follow. The current value is `user.locale` in `/auth/me`. The answer has the same shape as `/auth/me` with the message "Your settings are saved."; a change is recorded in the store's audit log (`auth.locale_changed`, with `{ from, to }`).
- **Platform panel:** the same with `PATCH /platform/auth/me` and `{ locale }` (`platform.auth.updateProfile({ locale })`); here `locale` is required, and the call works while required two-step sign-in is still being set up. The current value is `admin.locale` (on every admin in `/platform/admins` too). Recorded in the platform audit log.
- A new merchant account starts in its store's language (`locale` in `RegisterInput`, otherwise the platform setting); a new admin starts in `accounts.default_locale`.
- **The storefront** has no account language: send the language on screen. Emails to shoppers (review requests and replies) go in the **store's** language (`default_locale`), one language per email.
- Every email is now written in one language, the recipient's (they used to carry Arabic and English together). Each super admin gets their own copy of the platform alerts in their own language.

### 18.3 Showing messages

- **Show the server's `message` as it is**, and each field's validation message as it is under the field (`errors["customer.phone"][0]`): full sentences with the field's name, in the request's language.
- **Branch on `code`** (and on `errors.reason`, `errors.status` and the other details), **never on the text**: a text may be reworded at any time, a code does not change.
- The suggested texts in this guide (13.9, 17.17, and the «…» quotes in the tables) are now **a reference**: the Arabic comes from the server, in Modern Standard. Write your own text only where a screen needs more than the message says (a title, a button).
- The framework's own refusals are translated too, with a fixed message per status: a path that doesn't exist (`404`), a method not allowed (`405`), too large (`413`), an expired page (`419`), too many requests (`429`), `503`, and a general sentence for any other; their `code` is as before.
- **Not translated:** what people wrote and what was stored (a product in the language it was written in, a reason the merchant typed, the automatic "Closed automatically" note in an order's timeline: section 4); the `{ ar, en }` objects (`label`, `message_text` and the like) stay as they were: pick by the UI's language.

### 18.4 In `types.ts` and `api-client.ts`

**Types:** `locale: Locale` on `User` and `PlatformAdmin`; new `ProfileUpdateInput` (`{ name?, phone?, locale? }`) and `PlatformProfileUpdateInput` (`{ locale }`). **The client:** `Accept-Language` on every request (`ar` when no `locale` is given, also on `verifyEmail`), `admin.updateProfile(ProfileUpdateInput)` answering `AuthMe`, and the new `platform.auth.updateProfile`.

---

## 19. API documentation: /docs/api, Postman and curl (November 20)

Since November 20 the backend publishes a full description of the API, generated from the code itself: all 236 operations since themes phase A (209 at first), in 29 groups, in English and in Arabic. It sits beside this guide and does not replace it.

### 19.1 In the browser

| Address | What it is |
|---|---|
| `http://localhost:8000/docs/api` | The interactive page (Arabic: `?lang=ar`): every endpoint with its parameters, body, response and errors, and "Try It" |
| `http://localhost:8000/docs/api.json` | The OpenAPI 3.1 document itself (`?lang=ar` too) |

- **"Try It" sends real requests:** paste a token from `POST /auth/login` (dashboard), the platform's sign-in or a shopper's sign-in into the authentication box, and send `X-Store` for the storefront.
- **Access:** open by default only on a local server (`APP_ENV=local`). Anywhere else both addresses answer `404` until the backend sets `API_DOCS_ENABLED=true`: ask the backend if you need it on a shared server.

### 19.2 Postman, curl and other tools

The same document is committed under `docs/api/`, usable without running the server:

| File | Use |
|---|---|
| `souqly.postman_collection.en.json` · `.ar.json` | Postman → Import: one folder per group, every request with its headers and an example body |
| `souqly.postman_environment.json` | The "Souqly (local)" environment: change `base_url`, `store` and `locale` there |
| `curl.en.md` · `curl.ar.md` | A ready curl command for every endpoint, line for line the same in both languages |
| `openapi.en.json` · `openapi.ar.json` | Swagger Editor, Insomnia, Hoppscotch, or a generated client: `npx @openapitools/openapi-generator-cli generate -i docs/api/openapi.en.json -g typescript-fetch -o client` |

- **The collection's variables:** `{{base_url}}`, `{{token}}`, `{{platform_token}}`, `{{customer_token}}`, `{{store}}`, `{{locale}}`, `{{device_id}}`.
- **Sign in once:** "Sign in" (dashboard), "Administrator sign-in" (platform) and "Shopper sign-in" (storefront) save their token in `{{token}}`, `{{platform_token}}` or `{{customer_token}}`, and the other requests use it. Where a shopper's token is optional the `Authorization` header is there but disabled: turn it on when signed in.
- The full instructions: [`docs/api/README.en.md`](../api/README.en.md).

### 19.3 What stays in this guide and in `types.ts`

- **About 50 responses** are built in helper methods the generator does not read, so their `data` is marked "not inferred". For those, `types.ts` (and the hand-written reference `docs/technical/en/03-api-reference.md`) stay the reference for the shape.
- **Error codes thrown deep inside services** (checkout, billing) are not listed per endpoint: they are all in the error-code table in the document's introduction, and in this guide's tables.
- The screens, the flows and the design are only here: the generated document describes requests and responses, not screens.
- **Kept current by the backend:** after changing an endpoint the backend runs `php artisan api-docs:export` and adds any Arabic it asks for; a test fails when the committed files are behind the code. If `/docs/api` and the API disagree, tell the backend.

### 19.4 Names in Modern Standard Arabic

- The `{ ar, en }` names the API returns (store permissions, platform permissions, plan features' `label`, store kinds, the ready-made roles' names, invoice lines' descriptions, `blocked_reason_text`, `rule_text` and `counting_rule_text`) and the CSV headers now come from the backend's language files, the Arabic in Modern Standard. **The shapes did not change.**
- Examples: `payments` is now «تسجيل المبالغ المستلمة والمستردة» and `pricing` «تعديل سعر الطلب»; the Arabic CSV headers «الهاتف», «المبلغ المسترد», «حالة الاسترداد», «رمز المنتج (SKU)». The English did not change.
- What was already saved keeps its words: the lines of invoices already issued, and the names of ready-made roles already created in a store (they are the store's data). Show them as they come.

---

## 20. Themes, phase A: the design library, theme settings and the media library (November 20)

Since November 20 (commit `45c1be4`) a store's storefront design is a **theme** built on a **template** from the platform's catalogue. Phase A brings the catalogue, each store's theme library, theme settings with revisions, the media library and `GET /storefront/theme`; page templates and the visual editor come in phase B, buying paid templates in phase D (built since commit `f095d16`: 20.30), and updating a theme to a newer version in phase E (built since commit `9095523`: 20.42). **27 new endpoints** (the total then was 236; 288 since phase D, 292 since phase E) and **484 tests**. The full plan: [`docs/themes-plan/en/plan.md`](../themes-plan/en/plan.md).

### 20.1 What's new in a few lines

- **Every store already has a published theme:** the free default template `souqly-basic` 1.0.0 (17 sections, 10 page-template types, 5 fonts, 2 presets). Existing stores were moved to it from their branding (the logo, registered in the media library, and the primary colour); new stores get it when they are created (since phase E on 1.1.0, with `logo_source`: 20.46).
- **New store permission `themes`** (design): the library, the theme settings and the media library. It is in the ready-made "store manager" role, and existing store-manager roles that hold `products` got it. **New platform permission `themes.manage`**: the template catalogue. Now 12 permissions in the store and 9 in the platform.
- **New plan limit `max_store_themes`:** themes in the library outside the archive, the published one included (free 2, basic 5, growth 10, pro 20). Archived themes do not count. Above it after a downgrade the published theme always stays, and the others are archived with `archived_reason: over_limit` (`store_themes` in the over-limit screen, section 17.6).
- **Nothing is deleted:** a theme is archived, a version withdrawn, a template retired, an image archived; every change is recorded with who made it.
- **The media upload is backward compatible:** `POST /admin/media` still returns `url` and `path`, and now the whole media item with its `id` too.

### 20.2 The endpoints

| Method | Path | Permission | What it does |
|---|---|---|---|
| GET | `/admin/theme-catalog` | `themes` | Published templates with a released version, paged `{ items, meta }` (since phase C: filters, sorting and paging, section 20.23; since phase D the purchase state, 20.33) |
| GET | `/admin/theme-catalog/{key}` | `themes` | One template: its released versions, its sections, setting groups and presets |
| GET · POST | `/admin/themes` | `themes` | The library (`role`: published, unpublished, archived, all) with `meta: { limit, used }` · add a template `{ theme_key, name? }` |
| GET · PATCH | `/admin/themes/{id}` | `themes` | One theme with `events` and `publications` · rename `{ name }` |
| POST | `/admin/themes/{id}/duplicate` · `/publish` · `/archive` · `/restore` | `themes` | Duplicate (`{ name? }`), publish (`{ note? }`), archive, restore |
| GET · PUT | `/admin/themes/{id}/settings` | `themes` | The settings screen · save the draft `{ settings, note? }` |
| POST | `/admin/themes/{id}/settings/publish` | `themes` | The draft becomes the published values (`{ note? }`) |
| GET · POST | `/admin/media` | `products`, `settings` or `themes` | The media library (`status`, `search`, `page`, `per_page`) · upload (as before, now with an `id`) |
| GET · PATCH | `/admin/media/{id}` | The same | One image with its history · its alt text `{ alt: { ar?, en? } }` |
| POST | `/admin/media/{id}/archive` · `/restore` | The same | Archive · restore |
| GET | `/storefront/theme` | None (`X-Store`) | The published theme: section 20.6 |
| GET · POST | `/platform/themes` | `themes.manage` | Templates (`status`; since phase C also `pricing`, `tag`, `search`, paged `{ items, meta }`: 20.27) · create one (a draft) |
| GET · PATCH | `/platform/themes/{id}` | `themes.manage` | One template with `versions` and `history` · details, price, state, default (with a `reason`) |
| POST | `/platform/themes/{id}/versions` | `themes.manage` | Upload a version `{ manifest, changelog, migrates_from? }` (a draft) |
| GET | `/platform/themes/{id}/versions/{versionId}` | `themes.manage` | One version with its manifest |
| POST | `/platform/themes/{id}/versions/{versionId}/release` · `/withdraw` | `themes.manage` | Release (section 20.7) · withdraw `{ reason }` |

### 20.3 The library screen (Design → Themes)

- `admin.themes.list()`: the published theme first, in a card of its own ("Published"), then the others. Show `meta.used` of `meta.limit` ("2 of 5 themes"); `limit` null = no limit.
- Each card: `name`, the template's name `theme.name`, `version.version`, a "Trial" badge when `license_status` is `trial`, "Unpublished changes" when `settings_has_unpublished_changes`, and `update_available` with "Update available" (since phase E it opens the update screen: 20.44).
- Buttons: Customise (the settings form), Publish, Duplicate, Rename, Archive (not on the published one), and Restore in the "Archived" tab. `archived_reason: over_limit` = archived by a plan downgrade: say so on the card.
- "Add a theme" opens the catalogue (`admin.themeCatalog.list()`, paged `{ items, meta }`: 20.23): a free template is added at once (`addable`); a paid one shows its price, can be added as a trial, and since phase D is bought with "Buy" when `purchasable` is true (20.32 and 20.33).
- `402 theme_library_full` (adding, duplicating or restoring): offer to archive a theme or upgrade the plan (`errors.limit`, `errors.used`).

### 20.4 The settings form (Customise)

- `admin.themes.settings(id)` gives everything: `groups` (one tab per group, its fields in order), `presets`, `draft` (the values to edit), `published`, `has_unpublished_changes`, and `media` (the images, by id).
- **Build every input from the field's `type`:** `text` and `richtext` in both languages (`{ ar, en }`), `number` and `range` (with `min`, `max`, `step`, `unit`), `checkbox`, `select` and `font` (from `options`), `color` (`#RRGGBB`), `image` (the media picker), `product`, `category` and `page` (`{ type, id }`), and `link`. The label from `label` in the UI's language, and `info` as help text.
- **Images are ids, never addresses:** the value is `{ "mediaId": "<id>" }` or `null`. Pick from `admin.media.list()`, or upload with `admin.uploadImage()` and use the returned `id`. Show the image from `media[id].url`; an image with `status: archived` is still listed: show a placeholder.
- **Save** = `admin.themes.saveSettings(id, { settings })` (send the changed fields; the rest keep their draft value): a "saved" revision, and the storefront does not change. **Publish** = `admin.themes.publishSettings(id)`: on the published theme the storefront shows them at once.
- `422 theme_document_invalid` or `theme_reference_invalid`: `errors` by path (`"settings.color_primary"`); show each message under its field.
- A preset only fills the form; nothing is saved until the merchant saves.

### 20.5 Publishing a theme

- `admin.themes.publish(id)` replaces the published theme at once; the old one stays in the library, unpublished. Ask for confirmation ("This changes the design your customers see now").
- **A trial theme cannot be published:** `402 theme_license_required` (a paid template the store holds no active licence for; buy it: 20.32). It can still be edited: show the "Trial" badge and disable Publish; it becomes `licensed` once the licence is active.
- Archiving the published theme: `409 theme_is_published` (publish another one first).
- Every publication is recorded (`publications` on the theme's page, with a `reason`: `merchant`, `migration`, `store_created`, and `license_fallback` since phase D, when the system switches a store whose licence ended to the default template: 20.34).

### 20.6 The storefront: `GET /storefront/theme` and refreshing the cache

- `storefront.theme()` returns the published theme only: `theme.key`, `version`, `settings` (the published values, never a draft), `header` and `footer` (their published documents), `media` and `revision` (since phase E also `logo_source` and `brand`: draw the logo and primary colour from `brand`, 20.46). Render every page with it. `404 theme_not_available` = the store has no published theme (it should not happen): render a plain fallback.
- **Cache** by store and `revision` (the newest published revision number in the answer).
- **Refreshing:** when a theme or its settings are published, the backend posts to the storefront's `POST /api/revalidate` (the platform setting `themes.storefront_revalidate_url`) the body `{ id, event, store_id, tags, payload, sent_at }`: `event` is `theme_published` or `theme_settings_published`, and `tags` are like `store:{id}` and `theme:{id}` (`StorefrontRevalidateBody` in `types.ts`).
- **Check the signature first:** the headers `X-Souqly-Timestamp` (Unix seconds) and `X-Souqly-Signature: sha256=<hex>`, where hex = HMAC-SHA256(secret, `"{timestamp}.{body}"`) with the shared secret `STOREFRONT_REVALIDATE_SECRET` (the same value on both sides). Compute it over the raw body as received, compare in constant time, and refuse an old timestamp (older than 5 minutes, say). Answer `2xx` when done; anything else is retried, up to `themes.revalidate_max_attempts`.
- Without the address or the secret nothing is sent (every notification is recorded as `skipped_not_configured`): until both are set, keep the cache short.

### 20.7 Platform panel: templates and versions (`themes.manage`)

- A template starts as a draft: `key` (fixed for good), `name`, `description`, `pricing_type`, and for a paid one `price_amount` in minor units and `currency` (**one price and currency per template, like plans**), `preview_images` (since phase C platform image ids, answered as `[{ media_id, url, width, height, alt }]`: 20.27) and `tags`.
- A change of price, state or default needs a `reason` (3 characters or more) and is recorded in `history`. States: draft → in review → published → retired (back from in review to draft, and from retired to published); publishing needs a released version. The default template is free and published, and there is always one.
- **Upload a version:** the manifest as JSON (`schemaVersion` 1), checked against the canonical JSON Schema; `422 theme_document_invalid` with the problems by path: show them as a list.
- **Release:** with `themes.storefront_capabilities_url` set, every section is checked against the deployed storefront: `409 theme_version_unsupported_sections` (`errors.sections`) or `502 storefront_capabilities_unavailable`. Without it: `409 theme_compatibility_unchecked` until sent with `confirm_unchecked: true` and a `reason`; show a confirmation with a reason box. The version records `checked` or `unchecked_confirmed`.
- **Withdraw:** with a reason, and only while no store has a theme on it (`409 theme_version_in_use`). A released version never changes.

### 20.8 The store's branding and the theme's logo: the `logo_source` choice

- The store's branding (`PATCH /admin/store`: `branding.logo_url`, `branding.primary_color`) always serves the emails, the invoices and the dashboard. **Since phase E the theme chooses** what the storefront shows with its setting `logo_source`: `store_branding` (the store's branding logo and colour, kept in step: a branding change refreshes the storefront) or `custom` (the theme's own `logo` and `color_primary`, the default; themes from before 1.1.0 stay on it). Editing one never writes into the other.
- In the dashboard: "Used in emails and invoices, and on your storefront when a theme uses Store branding" by the branding; the `logo_source` select by the theme's logo, with a link between the two screens. The storefront draws `brand`, never `settings.logo` (20.46).

### 20.9 Errors

| `code` | HTTP | When | What to do |
|---|---|---|---|
| `theme_license_required` | 402 | Publishing a trial theme | Keep it unpublished; offer "Buy" (20.32) |
| `theme_library_full` | 402 | Adding, duplicating or restoring past `max_store_themes` | Offer to archive a theme or upgrade |
| `theme_is_published` | 409 | Archiving the published theme, or publishing it again | Publish another one first |
| `theme_is_archived` · `theme_not_archived` | 409 | Acting on an archived theme · restoring one that is not | Restore it first · reload |
| `theme_not_available` | 409 · 404 | A template not in the catalogue · no published theme on the storefront | Reload the catalogue · render a fallback |
| `theme_document_invalid` · `theme_reference_invalid` | 422 | Settings that do not fit · an id that is not the store's | Show `errors` under each field |
| `media_state` | 409 | Archiving an archived image, or restoring an active one | Reload it |
| `theme_version_*`, `theme_compatibility_unchecked`, `invalid_theme_status_transition`, `theme_default_required` | 409 | Platform: versions and states | Show the message; `errors` has the details |
| `storefront_capabilities_unavailable` | 502 | Platform release: the storefront did not answer | Retry later |

### 20.10 In `types.ts` and `api-client.ts`

**New types:** `MediaAsset`, `MediaAssetEvent`, `MediaAssetDetail`, `MediaQuery`, `MediaAltInput`, `MediaSource`, `MediaStatus`, `MediaVariantsStatus`, `MediaEventName`, `Bilingual`, `PlatformActor`, `StoreActor`, `ThemePricingType`, `ThemeStatus`, `ThemeVersionStatus`, `ThemeCompatibilityStatus`, `StoreThemeRole`, `ThemeLicenseStatus`, `StoreThemeOrigin`, `StoreThemeArchivedReason`, `ThemeRevisionKind`, `ThemePublicationReason`, `StoreThemeEventName`, `ThemeTemplateType`, `StorefrontNotificationStatus`, `ThemeVersionSummary`, `ThemeCatalogEntry`, `ThemeCatalogDetail`, `ThemeRevisionSummary`, `StoreTheme`, `StoreThemeListMeta`, `StoreThemeEvent`, `StoreThemePublication`, `StoreThemeDetail`, `StoreThemeQuery`, `ThemeFieldType`, `ThemeSettingField`, `ThemeSettingGroup`, `ThemePreset`, `MediaRef`, `ThemeEntityRef`, `ThemeLinkValue`, `ThemeSettingValue`, `ThemeSettingValues`, `ThemeMediaEntry`, `ThemeSettingsScreen`, `ThemeSettingsInput`, `ThemeTemplateDocument`, `StorefrontThemeGroup`, `StorefrontTheme`, `StorefrontRevalidateBody`, `PlatformTheme`, `ThemeVersion`, `ThemeStatusChange`, `PlatformThemeDetail`, `PlatformThemeInput`, `PlatformThemeUpdateInput`, `ThemeVersionInput`, `ThemeReleaseInput`, `ThemesPlatformSettings`. **New fields in:** `MediaUpload` (now the whole `MediaAsset`), `Permission` (`themes`), `PlatformPermission` (`themes.manage`), `Entitlements` and `Usage` (`max_store_themes`), `OverLimitKey` (`store_themes`), `PlatformSettings` and `PlatformSettingsInput` (`themes`, fourteen keys), and 19 new error codes in `ErrorCode`.

**The client:** `admin.themeCatalog.list` and `get`; `admin.themes.list` (with `meta`), `get`, `add`, `duplicate`, `rename`, `publish`, `archive`, `restore`, `settings`, `saveSettings` and `publishSettings`; `admin.media.list`, `get`, `updateAlt`, `archive` and `restore` (and `admin.uploadImage` now returns the `id`); `storefront.theme`; `platform.themes.list`, `get`, `create`, `update` and `versions.upload`, `get`, `release` and `withdraw`; and in the core `http.listWithInfo` (a list whose `meta` is not page numbers).

### 20.11 Phase B in a few lines (commit `eb15d27`)

- **Page templates:** every theme has a template per page type (`index`, `product`, `category`, `page`, `cart`, `search`, `account`, `not_found`, and the `header` and `footer` groups), each with a draft and a published revision. **Alternates** (`product.offer`) exist only for `product`, `category` and `page`, and need the plan feature `alternate_templates` (off on free).
- **Revisions and rollback:** every save, publish and rollback is a numbered revision; beyond `themes.revisions_kept` per target the oldest move to the archive, never deleted, and a published one is never archived.
- **Preview links:** a short-lived token shows a theme's drafts on the real storefront, never cached or indexed.
- **Free-form pages** (about us, the exchange policy): drafts, published, archived; a new plan limit `max_pages` (free 5, basic 20, growth 50, pro 200).
- **`GET /storefront/render`:** one call per storefront page, with the template, its document and everything it points at. And **notifications** for products, prices, stock, categories, templates and pages, which the store and the platform can list and resend.
- **25 new endpoints** (the total is now 261) and **508 tests**. `template_suffix` on products, categories and pages; `image_media_ids` on the dashboard's product.

### 20.12 The endpoints (phase B)

| Method | Path | Permission | What it does |
|---|---|---|---|
| GET · POST | `/admin/themes/{id}/templates` | `themes` | The theme's templates (`status`: active, archived, all) with `meta: { alternate_templates, alternate_types }` · a new alternate `{ template_type, suffix, copy_from_template_id? }` |
| GET · PUT | `/admin/themes/{id}/templates/{templateId}` | `themes` | One template for the editor · save the draft `{ document, note? }` |
| POST | `/admin/themes/{id}/templates/{templateId}/publish` · `/archive` · `/restore` | `themes` | Publish (`{ note? }`) · archive an alternate · restore it |
| GET | `/admin/themes/{id}/revisions` | `themes` | Revisions (`target`, `template_id`, `status`, `kind`, `page`, `per_page`), `meta.revisions_kept` |
| GET · POST | `/admin/themes/{id}/revisions/{revisionId}` · `/restore` | `themes` | One revision with its document · roll back to it (`{ note? }`) |
| POST | `/admin/themes/{id}/preview-token` | `themes` | A preview token (section 20.15) |
| GET · POST | `/admin/pages` | `themes` | Pages (`status`, `search`, `page`, `per_page`) with `meta: { limit, used }` · a new page (a draft) |
| GET · PATCH | `/admin/pages/{id}` | `themes` | One page with `events` · change it |
| POST | `/admin/pages/{id}/publish` · `/unpublish` · `/archive` · `/restore` | `themes` | Publish · back to a draft · archive · restore as a draft |
| GET · POST | `/admin/storefront-notifications` · `/{id}/retry` | `themes` | The store's notifications (`status`, `event`) · resend a failed one |
| GET | `/storefront/render` | None (`X-Store`) | A storefront path, drawn in one answer: section 20.16 |
| GET | `/storefront/pages/{slug}` | None (`X-Store`) | A published page |
| GET · POST | `/platform/stores/{id}/storefront-notifications` · `/{notificationId}/retry` | `themes.manage` | One store's notifications · resend a failed one |

### 20.13 Page templates and alternates (Design → Pages and templates)

- `admin.themes.templates.list(themeId)`: the defaults first, by type, then each type's alternates. Each row: `handle`, "Unpublished changes" when `has_unpublished_changes`, `used_by_count` (how many products, categories or pages chose it), and `status`.
- **The editor** (`templates.get`): `draft` to edit, `published` to compare, `editor.sections` and `editor.blocks` (what may be placed on this type, with their settings), `editor.locked_sections` (present once each: never removed or duplicated), `editor.limits`, and `media` by id. Build the settings inputs exactly as in 20.4.
- **Save** = `templates.save(themeId, templateId, { document })` with the whole document: a "saved" revision, the storefront does not change. **Publish** = `templates.publish(...)`: on the published theme the storefront shows it at once.
- **A new alternate** (`templates.create`): `template_type` product, category or page, and a `suffix` (lower-case letters, digits, `_`, `-`). It is **published at once** as a copy of the default (or of `copy_from_template_id`), so products can point at it straight away. Without the feature: `402 feature_not_in_plan`; hide the button when `meta.alternate_templates` is false, with an upgrade hint.
- **Archive** (alternates only): the answer's `falls_back` lists the products, categories or pages now shown with the default; show it as "These will use the default template". Restore brings it back (the plan must allow alternates).
- **Choosing a template** on a product, category or page form: a "Template" select with `default` and the active alternates of the **published** theme for that type; send `template_suffix`. Anything else: 422 on `template_suffix`.

### 20.14 Revisions and rollback

- `admin.themes.revisions.list(themeId, { target, template_id })`: newest first, each with `number`, `kind` (created, saved, published, restored, migrated), `note`, `by`, `at` and `status`. An "Archived" tab with `status: 'archived'`, and say "the newest `meta.revisions_kept` per target are kept".
- **Preview a revision** with `revisions.get` (its `document` and `media`) before rolling back.
- **Roll back** = `revisions.restore(themeId, revisionId)`: its document becomes the **draft**, as a new "restored" revision; **nothing is published**. After it, show "Restored as a draft: publish to show it" with a Publish button. An archived revision can be restored too.

### 20.15 Preview links

- In the dashboard, "Preview" calls `admin.themes.previewToken(themeId)` (any theme that is not archived, a trial included) and opens `{storefront}/?preview_token={token}` in a new tab. The token lasts `expires_in_minutes` (the setting `themes.preview_token_minutes`).
- **The storefront** reads `preview_token` on the first hit, keeps it in a **preview-only cookie** (HttpOnly, SameSite=Lax, ending at `expires_at`), removes it from the address, and from then on sends it as the **`X-Preview-Token`** header to `/storefront/theme`, `/storefront/render` and `/storefront/pages/{slug}` (`createStorefrontApi({ previewToken })`). Show a "Preview: not published" bar with a "Leave preview" button that clears the cookie.
- **Never cache a preview answer** (`preview: true`; the answer also carries `Cache-Control: no-store` and `X-Robots-Tag: noindex, nofollow`): render it dynamically, outside the shared cache.
- `401 preview_token_invalid` with `errors.reason` (`malformed`, `signature`, `expired`, `other_store`, `unknown`, `theme_archived`): clear the cookie, show "The preview link has expired: open it again from the dashboard", then show the published storefront.
- In a preview, `render(path, template)` can show an alternate by name before anything points at it.

### 20.16 The storefront: `GET /storefront/render`, cache and refresh

- **One call per page:** `shop.render(path)` returns `{ status, data }`. Read `data.type` (index, product, category, page, cart, search, account, not_found), `data.template`, `data.document` (its sections in order), `data.entity` (the product with its live price and stock, the category or the page) and `data.data`. Draw the header and footer from `shop.theme()` (it now has `data` and `cache_tags` too).
- **404:** an unknown path, or a product, category or page that is not on sale, visible or published, answers **HTTP 404 with the same body** (type `not_found` and the `not_found` template). The client returns it as data (`status: 404`): render it and send 404 to the browser.
- **The template:** `template.fallback` true means the default is shown in place of the requested alternate; `fallback_reason` is `not_found` (the theme has no active alternate of that name) or `not_in_plan` (the plan's alternates are off). Render normally; it is for logs and the dashboard, not the shopper.
- **References:** settings point at products, categories, pages and images by id (`{ type, id }`, `{ mediaId }`); look each one up in `data.products`, `data.categories`, `data.pages` and `data.media`. **A reference missing there is not available now** (archived, a draft, hidden, above the plan): render the section's safe fallback, never an error. The product grids and category lists are already resolved in `data.sections[sectionId]` (`products` or `categories`, ids in order).
- **Cache:** key the answer by store, `path`, language (product texts come in the request's language), `theme.settings_revision` and `revision.number`; and tag it with **`cache_tags`** (`store:{id}`, `theme:{id}`, `template:{id}`, `product:{id}`, `category:{id}`, `page:{id}`). Never cache `preview: true`.
- **Refresh:** the signed notification to `POST /api/revalidate` (check the signature first, as in 20.6: `X-Souqly-Timestamp`, and `X-Souqly-Signature: sha256=<hex>` with hex = HMAC-SHA256 of `"{timestamp}.{body}"` with the shared secret) now carries the events `template_published`, `template_archived`, `template_restored`, `page_published`, `page_updated`, `page_unpublished`, `page_archived`, `product_created`, `product_updated`, `product_price_changed`, `product_stock_changed` (orders, cancellations and returns included), `product_archived`, `product_deleted` and `category_changed`. **Clear every cached answer whose `cache_tags` share one of the body's `tags`**; the event name is for logs only. Notifications are sent only after the change is committed, once per request.
- `shop.page(slug)` returns one published page (with `cache_tags`) for a site that wants pages outside render.

### 20.17 Free-form pages (Design → Pages)

- `admin.pages.list()`: tabs All, Drafts, Published, Archived; a search box; "3 of 5 pages" from `meta.used` and `meta.limit` (null = no limit).
- **The form:** `slug` (lower-case letters and digits joined by `-`; the address becomes `/pages/{slug}`), `title` in both languages (at least one), `body` as rich text in both languages, `template_suffix` (`default` or a page alternate), and `seo` (title and description in both languages).
- **The body:** only the tags the theme's rich text allows; anything else is **refused with 422, not cleaned**, so use an editor that produces only those tags. The longest body is `themes.page_body_max_chars` characters per language (50,000 by default).
- **The cycle:** created as a draft · `publish` · `unpublish` (back to a draft) · `archive` (off the storefront and out of the count; the slug stays taken) · `restore` (back as a **draft**). Every change is in `events` on the page's screen, with who.
- `archived_reason: over_limit` = archived by a plan downgrade (the most recently updated stayed); it comes back by itself, with the status it had, when the plan has room. Say so on the row.
- Errors: `422 page_slug_reserved` (the storefront's own paths, `errors.reserved_paths`), `409 page_slug_taken` (`errors.page_id`, maybe archived: offer to open it), `402 plan_limit_reached`.

### 20.18 Storefront notifications (dashboard and platform)

- A "Storefront refresh" screen under Design: `admin.storefrontNotifications.list({ status, event })`, newest first, each with `event`, `tags`, `status` (pending, sent, failed, skipped_not_configured), `attempts`, `response_status`, `last_error` and every resend in `retries`.
- `meta.configured` false: show a banner "The storefront address or secret is not set on the platform: changes appear when the cache expires".
- **Resend:** a button on a `failed` row only (`storefrontNotifications.retry(id)`); otherwise `409 notification_not_failed`. Its attempts start again, and the resend is recorded with who asked.
- **Platform panel** (`themes.manage`): the same list per store in the store's page (`platform.storefrontNotifications.list(storeId)`), with resend, for support when a storefront shows something stale.

### 20.19 Errors (phase B)

| `code` | HTTP | When | What to do |
|---|---|---|---|
| `feature_not_in_plan` | 402 | Creating or restoring an alternate without `alternate_templates` | Offer an upgrade |
| `plan_limit_reached` | 402 | Creating or restoring a page past `max_pages` | Offer to archive a page or upgrade |
| `template_suffix_taken` | 409 | An alternate of that type and name exists (maybe archived) | Offer to restore `errors.template_id` |
| `template_is_default` · `template_is_archived` · `template_not_archived` | 409 | Archiving a default · editing an archived template · restoring an active one | Hide the button · restore it first · reload |
| `preview_token_invalid` | 401 | A bad or expired preview token (`errors.reason`) | Clear the cookie and show the published storefront |
| `page_slug_reserved` · `page_slug_taken` | 422 · 409 | A reserved path · a slug in use | Show it under the slug field |
| `page_is_archived` · `page_not_archived` · `page_state` | 409 | Editing an archived page · restoring an active one · publishing a published one (or unpublishing a draft) | Reload |
| `notification_not_failed` | 409 | Resending a notification that has not failed | Reload the list |
| `validation_failed` on `template_suffix` | 422 | A product, category or page given an alternate the published theme lacks | Offer only the select's options |

### 20.20 In `types.ts` and `api-client.ts` (phase B)

**New types:** `ThemeRevisionStatus`, `StorefrontNotificationEvent`, `ThemeTemplateStatus`, `AlternateTemplateType`, `ThemeTemplateSummary`, `ThemeTemplateListMeta`, `ThemeTemplateDetail`, `ThemeTemplateArchived`, `ThemeTemplateInput`, `ThemeTemplateSaveInput`, `ThemeRevisionQuery`, `ThemeRevision`, `ThemeRevisionListMeta`, `PreviewToken`, `PreviewTokenInvalidReason`, `PageStatus`, `PageArchivedReason`, `PageEventName`, `StorePage`, `PageEvent`, `StorePageDetail`, `StorePageListMeta`, `StorePageQuery`, `StorePageInput`, `StorefrontPage`, `StorefrontRenderType`, `TemplateFallbackReason`, `StorefrontRenderData`, `StorefrontRender`, `StorefrontNotificationRetry`, `StorefrontNotification`, `StorefrontNotificationQuery`, `StorefrontNotificationListMeta`. **New fields in:** `Category`, `StorefrontProduct` and `ProductInput` (`template_suffix`), `AdminProduct` (`template_suffix`, `image_media_ids`), `ThemeRevisionSummary` (`status`, `archived_at`), `StorefrontTheme` (`preview`, `data`, `cache_tags`), `StorefrontRevalidateBody` (every event), `StoreThemeEventName` (seven events), `Entitlements` (`alternate_templates`, `max_pages`), `Usage` (`max_pages`), `OverLimitKey` (`pages`), `ThemesPlatformSettings` (`page_body_max_chars`), and 11 new error codes in `ErrorCode`.

**The client:** `admin.themes.templates.list`, `create`, `get`, `save`, `publish`, `archive` and `restore`; `admin.themes.revisions.list`, `get` and `restore`; `admin.themes.previewToken`; `admin.pages.list`, `get`, `create`, `update`, `publish`, `unpublish`, `archive` and `restore`; `admin.storefrontNotifications.list` and `retry`; `platform.storefrontNotifications.list` and `retry`; `storefront.render` and `page`, and the `previewToken` option of `createStorefrontApi`; `template_suffix` in `admin.categories`; and in the core `http.getWithStatus` (an answer whose 404 still carries data).

### 20.21 Phase C in a few lines (commit `ac67787`)

- **The catalogue grows up:** filters (`pricing`, `tag`, `search`), a sort (`featured`, `newest`, `name`) and pages of 24; every card says the store's own licence state, whether it can be added now and, if not, why; `meta.library` shows the library's use against the plan.
- **Preview before adding:** a catalogue preview token shows a released version's defaults with the store's own products, categories and published pages on the real storefront. Nothing is added to the library.
- **Preview links can be listed and revoked** (themes and catalogue previews alike): a revoked one stops at once, recorded once with who and why.
- **Publishing warns about missing alternates:** when products, categories or pages ask for alternates the theme lacks, publishing is refused until the merchant confirms; what falls back is recorded.
- **Platform panel:** template filters and pages, version counts, how many stores use each template and which ones, the history, and a platform image library for catalogue images (`preview_images` are now image objects, not addresses).
- **A second free template, `souqly-fashion` 1.0.0** (tag `fashion`): a dark and sand palette, Almarai and Tajawal fonts, an editorial hero, lookbooks, and the presets Noir and Blush. **9 new endpoints** (the total is now 270) and **521 tests**.

### 20.22 The endpoints (phase C)

| Method | Path | Permission | What it does |
|---|---|---|---|
| GET | `/admin/theme-catalog` | `themes` | Now filtered, sorted and paged: section 20.23 (the answer is a page with `meta`, no longer a bare list) |
| POST | `/admin/theme-catalog/{key}/preview-token` | `themes` | A catalogue preview token `{ version? }` (section 20.24) |
| GET | `/admin/theme-catalog/{key}/preview-tokens` | `themes` | The store's catalogue preview tokens for the template (`status`, `page`, `per_page`) |
| POST | `/admin/theme-catalog/{key}/preview-tokens/{tokenId}/revoke` | `themes` | Revoke one `{ reason }` |
| GET · POST | `/admin/themes/{id}/preview-tokens` · `/{tokenId}/revoke` | `themes` | The theme's preview tokens · revoke one `{ reason }` |
| POST | `/admin/themes/{id}/publish` | `themes` | As before, plus `{ confirm_fallback? }` (section 20.26) |
| GET | `/platform/themes` | `themes.manage` | Now filtered (`status`, `pricing`, `tag`, `search`) and paged, with counts and history |
| GET | `/platform/themes/{id}/stores` | `themes.manage` | The stores using a template (`usage`: in_library, published, any) |
| GET · POST | `/platform/media` | `themes.manage` | The platform's images (`page`, `per_page`) · upload one (`file`, `alt[ar]`, `alt[en]`) |
| GET | `/platform/media/{id}` | `themes.manage` | One image with its history |

### 20.23 The catalogue screen (Design → Themes → Add a theme)

- `admin.themeCatalog.list({ pricing, tag, search, sort, page, per_page })` returns `{ items, meta }`: **it is paged now** (`themes.catalog_per_page`, 24, per page by default, up to `themes.max_per_page`, 100, since phase D: 20.39), so read `meta.last_page` and add paging or "load more". Show the sort as a select (Featured · Newest · Name; `name` sorts in the request's language).
- **Filters:** Free / Paid chips (`pricing`), the tags as chips (`tag`, e.g. `fashion`), and a search box (`search`, in the name in either language).
- **Each card:** the first of `preview_images` as the cover (`url`, `alt` in the UI's language; keep the space with `width` and `height` when they are not null), `name`, the price or "Free", and a badge from `license_status`: `not_required` nothing, `trial` "Trying", `licensed` "Owned" (since phase D from an active licence), `none` nothing. `in_library_count` > 0: "In your library (2)".
- **The "Add" button** follows `addable`; when false, explain it from `add_blocked_reason`: `library_full` "Your library is full (`meta.library.used` of `meta.library.limit`): archive a theme or upgrade", `not_available` "No longer in the catalogue". For a paid template, "Buy" follows `purchasable` and `purchase_blocked_reason` since phase D (20.33).
- **The details page** (`admin.themeCatalog.get(key)`): the images as a gallery, the released `versions` with their changelog (newest first), the `sections` by `name` (never empty: the manifest's label, else the platform's name for the section type, else the type), the `setting_groups` and the `presets`, with "Preview" (20.24) and "Add".
- Show `meta.library` above the grid ("3 of 5 themes"; `limit` null = no limit).

### 20.24 Preview before adding

- "Preview" on a card or the details page calls `admin.themeCatalog.previewToken(key)` (the latest released version; `{ version: '1.0.0' }` for an older one) and opens `{storefront}/?preview_token={token}` in a new tab, exactly like a theme's preview (20.15): the same cookie, the same `X-Preview-Token` header, the same "never cache" rule.
- **What the storefront shows:** the version's **default** settings, header, footer and page templates, with the store's own products, categories and **published** pages (drafts belong to the store's own themes). The answers carry `preview_kind: 'catalog_version'`, `store_theme_id: null`, and in render `document_source: 'catalog_default'`, `template.id: null` and `revision: null`.
- **Alternates:** the version has none, so a product asking for `product.offer` is shown with the default (`template.fallback: true`, `fallback_reason: 'not_found'`). That is expected in this preview.
- **The preview bar** should name what is previewed: "Previewing the template {theme.name} {version.version}: not added yet", with "Add to library" (back in the dashboard) and "Leave preview".
- `401 preview_token_invalid` with `errors.reason` `version_unavailable` (the version was withdrawn or the template left the catalogue) or `revoked`: clear the cookie and show the published storefront, as in 20.15.

### 20.25 Preview links: list and revoke

- On a theme's page (`admin.themes.previewTokens(themeId)`) and on a catalogue template's page (`admin.themeCatalog.previewTokens(key)`): a "Preview links" list, newest first, with tabs All, Active, Expired, Revoked (`status`). Each row: who issued it (`issued_by.name`), `issued_at`, `expires_at`, and for a catalogue token the version (`theme_version_id`). The token itself is never shown again.
- **Revoke** (active rows only): ask for a reason (3 to 500 characters), then `revokePreviewToken(…, tokenId, reason)`. It stops at once, for everyone who has the link. A revoked row shows `revocation.reason`, `revocation.by.name` and `revocation.at`.
- `409 preview_token_already_revoked`: someone revoked it first; reload the list. A revocation is never undone: issue a new link instead.
- Revoking is the way to end a shared preview link before it expires (before phase C, only archiving the theme ended it).

### 20.26 Publishing with missing alternates

- `admin.themes.publish(id)` may now answer **`409 theme_missing_alternates`** with `errors.missing` (`[{ type, suffix, count }]`, e.g. `category.sale (1)`) and `errors.requires: ['confirm_fallback']`: products, categories or pages ask for alternates the theme has no active template for.
- Show a confirmation listing each one ("3 products use the template `product.offer`, which this theme does not have: they will be shown with the default template"), with "Publish anyway" and "Cancel"; a link to the theme's templates lets the merchant create the alternates first.
- "Publish anyway" = `admin.themes.publish(id, { confirm_fallback: true })`. The publication's note then records what falls back ("Shown with the default template: …", in the publisher's language), and so does the theme's `published` event (`fallback_to_default`).
- Only a merchant's publish checks this; a plan change or a migration never stops on it.

### 20.27 Platform panel: templates, stores using them and images

- **Templates list** (`platform.themes.list({ status, pricing, tag, search, page, per_page })`): paged now (`themes.list_per_page`, 30, by default since phase D). Columns: name and key, state, price, `versions_count` / `released_versions_count`, and the stores: `stores.published` (published on it), `stores.in_library` (in a library) and `stores.ever` (ever, archived included).
- **Stores tab** on a template (`platform.themes.stores(id, { usage })`): in library (the default), published, or any; each row with the store (name, slug, status, plan), `library_count`, `archived_count`, published or not and on which version, `first_added_at` and `last_changed_at`.
- **History tab:** `history` now also records `preview_images` changes (from and to: the image ids in order), each with its reason and who.
- **Images:** a "Platform images" screen (`platform.media.list()`, paged `{ items, meta }`, `upload(file, { ar, en })`, `get(id)` with its history; alt text, archive and restore since phase D: 20.38). Images are cleaned and re-encoded on upload; `source: 'migrated'` marks an address a template used before phase C (its `width` and `height` are null).
- **Catalogue images on a template:** pick platform images and send their **ids** in `preview_images` (up to 12, in display order). An id that is not an active platform image: `422` under `preview_images.{i}`. The answer gives each image back as `{ media_id, url, width, height, alt }`.
- The counts come from a counter table updated with every library change; there is nothing to refresh in the panel.

### 20.28 Errors (phase C)

| `code` | HTTP | When | What to do |
|---|---|---|---|
| `theme_missing_alternates` | 409 | Publishing a theme that lacks alternates in use (`errors.missing`) | Show the list; resend with `confirm_fallback: true` once confirmed |
| `preview_token_already_revoked` | 409 | Revoking a preview link twice | Reload the list |
| `preview_token_invalid` (`revoked`, `version_unavailable`) | 401 | A revoked link · a catalogue version withdrawn or no longer in the catalogue | Clear the cookie and show the published storefront |
| `validation_failed` on `preview_images.{i}` | 422 | Platform: an id that is not an active platform image | Upload it first with `POST /platform/media` |
| `not_found` | 404 | A catalogue preview of a version that is not released, or a template not in the catalogue | Reload the catalogue |

### 20.29 In `types.ts` and `api-client.ts` (phase C)

**New types:** `ThemeCatalogLicenseStatus`, `ThemeCatalogAddBlockedReason`, `ThemeCatalogSort`, `ThemePreviewImage`, `ThemeCatalogQuery`, `ThemeCatalogListMeta`, `ThemeCatalogSection`, `PreviewKind`, `PreviewTokenKind`, `PreviewTokenStatus`, `CatalogPreviewToken`, `CatalogPreviewTokenInput`, `PreviewTokenRecord`, `PreviewTokenQuery`, `PreviewTokenListMeta`, `MissingAlternate`, `StoreThemePublishInput`, `ThemeStoreStats`, `PlatformThemeListItem`, `PlatformThemeQuery`, `ThemeStoreUsageFilter`, `ThemeStoreUsageRow`, `ThemeStoreUsageQuery`, `ThemeStoreUsageListMeta`, `PlatformMediaSource`, `PlatformMediaStatus`, `PlatformMediaAsset`, `PlatformMediaAssetEvent`, `PlatformMediaAssetDetail`. **Changed:** `ThemeCatalogEntry` (`license_status` with `trial` and `licensed`, `add_blocked_reason`, `preview_images` as `ThemePreviewImage[]`), `ThemeCatalogDetail` (`sections` with `name` and `templates`), `StorefrontTheme` (`store_theme_id` nullable, `preview_kind`), `StorefrontRender` (`document_source` with `catalog_default`, `preview_kind`, nullable `store_theme_id` and `template.id`), `PreviewTokenInvalidReason` (`revoked`, `version_unavailable`), `PlatformTheme` (`preview_images`), `PlatformThemeDetail` (`versions_count`, `released_versions_count`, `stores`), `ThemeStatusChange` (`field` `preview_images`), `PlatformThemeInput` (`preview_images` as ids), and 2 new error codes in `ErrorCode`.

**The client:** `admin.themeCatalog.list` (now `{ items, meta }` with a query), `previewToken`, `previewTokens` and `revokePreviewToken`; `admin.themes.previewTokens` and `revokePreviewToken`; `admin.themes.publish(id, { note, confirm_fallback })` (a note as a string still works); `platform.themes.list` (now `{ items, meta }` with a query) and `stores`; `platform.media.upload`, `list` and `get`.

### 20.30 Phase D in a few lines (commit `f095d16`)

- **Paid templates are sold:** the store owner asks to buy, an invoice is issued at once and paid like any other (a transfer, then "I transferred it"; partial payments count). Paid in full, the licence becomes active and the store's trial themes on the template become licensed, so they can be published. The licence is for life, with every update of the template.
- **Unpaid requests end on their own:** the owner can cancel one, and one still unpaid past its due date lapses (its invoice voided, the request cancelled by the system). Neither is a debt: a purchase waiting for payment never makes the store overdue.
- **The platform answers for licences:** a refund within `themes.refund_window_days` (14) of activation, a revocation, a grant, a transfer to another store and cancelling a request, each with a written reason and recorded. A refund is recorded on the invoice; the money itself is returned outside the system.
- **When a licence ends** (refunded, revoked or transferred) its themes become trials at once, and `themes.license_fallback_days` (7) later a store still showing the template is switched to the default template by the system. The owner is emailed at each step, in their language.
- **Platform panel:** licences across stores, one store's licences, a sales and use report per template, a store's preview links with revoking, and the platform images' alt text, archive and restore.
- **Page sizes are settings:** `themes.catalog_per_page` (24), `themes.list_per_page` (30) and `themes.max_per_page` (100). **18 new endpoints** (the total is now 288) and **538 tests**.

### 20.31 The endpoints (phase D)

| Method | Path | Permission | What it does |
|---|---|---|---|
| GET | `/admin/theme-licenses` | `themes` | The store's licences, each with its history (`status`, `theme`, `page`, `per_page`) |
| POST | `/admin/theme-licenses` | The store owner | Buy `{ theme_key }`: answers `{ license, invoice }` (section 20.32) |
| GET | `/admin/theme-licenses/{id}` | `themes` | One licence: `{ license, invoice }` |
| POST | `/admin/theme-licenses/{id}/cancel` | The store owner | Withdraw an unpaid request `{ reason? }` |
| GET | `/platform/theme-licenses` | `themes.manage` | Licences across stores (`status`, `source`, `theme`, `store_id`, `fallback_status`, `page`, `per_page`) |
| GET | `/platform/theme-licenses/{id}` | `themes.manage` | One licence: `{ store, license, invoice }` |
| POST | `/platform/theme-licenses/{id}/refund` · `/revoke` · `/transfer` · `/cancel` | `themes.manage` (refund and revoke also `billing` since phase E: 20.49) | Refund `{ reason, amount? }` · revoke `{ reason }` · transfer `{ to_store_id, reason }` · cancel `{ reason }` (section 20.36) |
| GET · POST | `/platform/stores/{id}/theme-licenses` | `themes.manage` | A store's licences (not paged, `meta.store`) · grant one `{ theme_key, reason }` |
| GET | `/platform/reports/themes` | `themes.manage` | Sales and use per template (`from`, `to`, `theme`, `pricing`): section 20.37 |
| GET · POST | `/platform/stores/{id}/theme-preview-tokens` · `/{tokenId}/revoke` | `themes.manage` | A store's preview links (`kind`, `status`, `page`, `per_page`) · revoke one `{ reason }` |
| PATCH | `/platform/media/{id}` | `themes.manage` | A platform image's alt text `{ alt: { ar?, en? } }` |
| POST | `/platform/media/{id}/archive` · `/restore` | `themes.manage` | Archive · restore `{ reason? }` |
| GET | `/admin/theme-catalog` · `/platform/media` | `themes` · `themes.manage` | As before, plus `license`, `purchasable` and `purchase_blocked_reason` on each card · a `status` filter |

### 20.32 Buying a template (the store owner)

- **Who:** only the store owner buys or cancels (`403 owner_only`): hide "Buy" for staff and show "Ask the store owner". Staff with `themes` see the licences and their invoices.
- **Buy** = `admin.themeLicenses.buy(key)`, after a price summary (the name, `price_amount` in `currency`, "a lifetime licence with every update"). The answer is `{ license, invoice }`: the licence is `pending_payment`, and the invoice (kind `theme_license`, one `theme_license` line, due in `billing.due_days`) carries `pay`. Show the invoice with its payment instructions straight away.
- **Paying** is the store's ordinary invoice flow: a transfer, then "I transferred it" (`admin.subscription.claimPayment(invoice.id, { reference, amount? })`); the platform records the payment, in parts if need be. A partial payment leaves the licence `pending_payment`; **only paid in full activates it** (`activated_at`, an email to the owner). Then every trial theme of the store on the template becomes `licensed`: enable Publish.
- **Before that:** the template can be added as a trial, edited and previewed (a paid template is added as a trial, or as licensed when the store already holds an active licence); publishing a trial stays `402 theme_license_required`.
- **Cancel** (the owner, `pending_payment` only) = `admin.themeLicenses.cancel(id, reason?)`: the licence is `cancelled` and its invoice voided. While a reported transfer is being looked into, or part of it was paid: `409 payment_being_confirmed`; say "The platform is confirming your payment" and hide the button.
- **Lapse:** a request whose invoice is still unpaid (nothing paid, no transfer being looked into) past `due_at` is cancelled by the system at the store's next billing check, its invoice voided ("Not paid in time."). The owner can ask again.
- **Refused:** `409 billing_overdue` (settle the overdue invoices first: link to them), `theme_not_purchasable` (free: add it instead), `theme_not_available`, `license_already_active`, and `license_request_open` (`errors.license_id`, `errors.invoice_id`: open that invoice instead of asking again).

### 20.33 The catalogue card in phase D

- `purchasable` is now true for a published paid template the store can buy; `purchase_blocked_reason` says why not: `free` (no button, "Free"), `not_published` ("No longer in the catalogue"), `already_licensed` ("Owned") and `request_open` ("Waiting for payment", with a link to the invoice `license.invoice_id`).
- `license` is the store's open licence (`{ id, status, invoice_id, activated_at }`, `status` `pending_payment` or `active`) or null; `license_status` is `licensed` whenever it is active, even before the store has a theme on the template.
- **The buttons:** "Buy" (`purchasable`, the owner only), "Try" = add it as a trial (`addable`) and "Preview" (20.24). For a licensed template "Add" adds a licensed theme.

### 20.34 The licence screen (Design → Themes → Licences)

- `admin.themeLicenses.list({ status, theme })`: paged `{ items, meta }`, newest first. Each row: the template (`theme.name`), `source` (purchase, grant, transfer), `status` as a badge (`pending_payment` "Waiting for payment", `active` "Active", `refunded`, `revoked`, `transferred` "Moved to another store", `cancelled`), the price and `refunded_amount`, and the invoice (`invoice.number`, `status`, `balance_amount`, `due_at`, `is_overdue`).
- **History:** `events` oldest first (`requested`, `cancelled`, `activated`, `refunded`, `revoked`, `transferred_out`, `transferred_in`, `granted`, `fallback_scheduled`, `fallback_applied`, `fallback_not_needed`, and since phase E `payment_overdue`: 20.49), each with `amount`, `reason` (since phase E with `reason_code` and `reason_label`), `actor` (merchant, platform_admin or system) and `at`. Show it as a timeline.
- **After it ended** (`refunded`, `revoked`, `transferred`): `end_reason` (since phase E show `end_reason_label`, in the reader's language: 20.49), and a banner from `fallback_status`: `scheduled` "Your store switches to the default template on {fallback_at} if it still shows this template: publish another theme before then"; `applied` "Your store now shows the default template" (`fallback_store_theme_id` is the theme published); `not_needed` nothing. With `themes.license_fallback_days` at 0 the switch happens at once.
- Its themes become `trial` again (each change is a `license_changed` event on the theme). The switch publishes the store's default-template theme (an unpublished one it has, or a new one even above `max_store_themes`, which is recorded) with the publication reason `license_fallback`; the old theme stays in the library with its settings.
- `refundable_until` is for the platform's screen; the merchant's screen may say "To ask for a refund, contact support before {refundable_until}".

### 20.35 Invoices in phase D

- `kind` `theme_license` beside `cycle` and `plan_change`; a `theme_license` line (`meta`: `theme_id`, `theme_key`, `theme_version`, `theme_license_id`); and `theme_key` and `theme_license_id` on the invoice (null on other kinds).
- **`purchase_pending`** is true while the licence waits for this invoice: it is **not a debt** (it never makes the store overdue or suspended), so show "Unpaid purchase: lapses on {due_at}", not "Overdue". It turns false once the licence started.
- **A payment reversed after activation** leaves the licence active; the invoice then becomes an ordinary debt (overdue, then the usual consequences), like an upgrade's.
- **Refunds:** `refunded_amount` on the invoice, and a `payments` entry of kind `refunded` (`effect_amount` 0, method `outside_system`, with its `reason`): the invoice stays `paid` and the money was returned outside the system. Show it as "Refunded {amount} on {at}". Once money was given back, the invoice's payments can no longer be reversed (`409 payment_not_reversible` on the platform).

### 20.36 Platform panel: licences (`themes.manage`)

- **Licences** (`platform.themeLicenses.list({ status, source, theme, store_id, fallback_status, payment_state })`, `payment_state` since phase E: 20.49): paged, newest first, from the platform's copy (no history in the rows). Columns: the store, the template, source, status, price, refunded, `activated_at`, `fallback_status` and `fallback_at`. A "Switches due" view = `fallback_status: 'scheduled'`.
- **One licence** (`get(id)`): `{ store, license, invoice }`, with the full history and the invoice (payments and refunds).
- **Refund** (an active purchase, until `license.refundable_until`): a form with the reason (3 to 500 characters) and the amount (the price paid by default; at most what was paid and not given back). Say "This records that the money was returned: the system sends nothing". Errors: `409 refund_window_passed` (no override: show `errors.refundable_until`), `license_not_refundable` (not active, or a grant or transfer: revoke it instead), `invoice_not_paid` (a payment was reversed) and `422 refund_exceeds_paid` (`errors.refundable_amount`).
- **Revoke** (fraud, a dispute; nothing given back), **transfer** (`to_store_id` picked from the stores list; answers `{ from, to }`; `422 license_transfer_same_store`, `409 license_already_active` or `license_request_open` in the target) and **cancel** a request (`409 invoice_has_payments` once part of it was paid: reverse the payments first). Each asks for a reason; refund, revoke and transfer show the switch date that follows.
- **A store's page:** a "Licences" tab (`forStore(storeId)`: every licence with its history, `meta.store`) with "Grant a licence" (`grant(storeId, { theme_key, reason })`: active at once, nothing charged; `409 license_request_open`: cancel the request first).
- New purchase requests are emailed to every active administrator holding `themes.manage`, each in their language; the payment is then recorded from the store's billing as usual.

### 20.37 Platform panel: the templates report

- `platform.reports.themes({ from, to, theme, pricing })` (dates `YYYY-MM-DD`, inclusive; not paged): one row per template, the default first. `licenses.activated`, `purchased`, `granted` and `transferred_in` count the licences that started in the range; `refunded`, `revoked`, `transferred_out` and `cancelled` those that ended in it; `active_now`, `pending_now` and `stores` (published, in a library, ever) are as of now.
- `revenue`: one line per currency, `sales_amount` (purchases activated in the range) minus `refunded_amount` (licences refunded in the range) = `net_amount`; `meta.totals` adds them up per currency. A payment reversed after activation is not taken off (the invoice is then a debt). Never add up amounts of different currencies.

### 20.38 Platform panel: a store's preview links and the platform images

- **Preview links** on a store's page (`platform.previewTokens.list(storeId, { kind, status })`, paged): the same rows as 20.25; **revoke** asks for a reason and stops the link at once, and the revocation shows `by.type: 'platform_admin'` with the administrator's name. The merchant sees the same revocation in their own list.
- **Platform images:** a `status` filter (active, archived, or both when left out), and the detail's `used_by` (the templates whose catalogue images include it). **Alt text** (`updateAlt(id, { ar, en })`): a language left out keeps its text, and every template showing the image takes the new text. **Archive** (`archive(id, reason?)`): it can no longer be picked for `preview_images`, but templates already showing it keep it (the event's `still_shown_by`: offer to replace it there); **restore** brings it back. `409 media_state` when it already is archived or active. New events: `alt_changed`, `archived`, `restored`.

### 20.39 Page sizes are settings

- Every themes list takes `per_page` up to `themes.max_per_page` (100 by default, 10 to 500); above it `422` on `per_page`. Without it: the catalogue uses `themes.catalog_per_page` (24), every other themes list `themes.list_per_page` (30). Read `meta.per_page` and `meta.last_page` instead of assuming a size.
- **Changed:** the free-form pages, revisions and storefront notifications lists used to default to 20; they now follow `themes.list_per_page` (30).
- In the platform settings form, add the three keys to the `themes` group, and `jobs.theme_license_fallbacks_at` (the daily switch, "04:30" by default) beside the other job times.

### 20.40 Errors (phase D)

| `code` | HTTP | When | What to do |
|---|---|---|---|
| `owner_only` | 403 | Buying or cancelling as staff | Hide the buttons for staff |
| `billing_overdue` | 409 | Buying while invoices are overdue | Link to the overdue invoices |
| `theme_not_purchasable` · `theme_not_available` | 409 | Buying a free template · one not in the catalogue | Offer "Add" · reload the catalogue |
| `license_already_active` · `license_request_open` | 409 | The store already owns it · a request waits for payment (`errors.invoice_id`) | Show "Owned" · open that invoice |
| `license_not_pending` | 409 | Cancelling a request that no longer waits | Reload the licence |
| `payment_being_confirmed` | 409 | The owner cancelling while a transfer is checked or part was paid | Wait for the platform |
| `license_not_active` · `license_not_refundable` | 409 | Platform: revoking or transferring an ended licence · refunding one that is not an active purchase | Reload; revoke a grant or a transfer instead |
| `refund_window_passed` · `invoice_not_paid` | 409 | Platform: after the refund period (`errors.refundable_until`) · the invoice is not paid | No refund: revoke if needed · reload the invoice |
| `refund_exceeds_paid` · `license_transfer_same_store` | 422 | Platform: more than was paid and not given back (`errors.refundable_amount`) · a transfer to the same store | Show it under the field |
| `payment_not_reversible` | 409 | Platform: reversing a payment on an invoice with money given back | Nothing to reverse |
| `invoice_has_payments` | 409 | Platform: cancelling a request that was partly paid | Reverse the payments first |
| `validation_failed` on `per_page` | 422 | A page size above `themes.max_per_page` | Ask for fewer |

### 20.41 In `types.ts` and `api-client.ts` (phase D)

**New types:** `ThemeCatalogPurchaseBlockedReason`, `ThemeCatalogLicense`, `ThemeLicenseState`, `ThemeLicenseSource`, `ThemeLicenseFallbackStatus`, `ThemeLicenseEventName`, `ThemeLicenseEvent`, `ThemeLicense`, `ThemeLicenseDetail`, `ThemeLicenseQuery`, `ThemeLicenseStore`, `PlatformThemeLicenseDetail`, `ThemeLicenseTransferResult`, `PlatformThemeLicenseRow`, `PlatformThemeLicenseQuery`, `StoreThemeLicensesMeta`, `ThemeLicenseGrantInput`, `ThemeLicenseRefundInput`, `ThemeLicenseTransferInput`, `ThemeReportQuery`, `ThemeReportRevenue`, `ThemeReportRow`, `ThemeReportMeta`, `ThemeLicenseLineMeta`, `PlatformPreviewTokenQuery`, `PlatformMediaQuery`, `PlatformMediaAltInput`. **Changed:** `ThemeCatalogEntry` (`license`, `purchasable` as a boolean, `purchase_blocked_reason`), `StoreThemeEventName` (`license_changed`), `PreviewTokenRecord` (`revocation.by.type` with `platform_admin`), `PlatformMediaAssetEvent` (three events), `PlatformMediaAssetDetail` (`used_by`), `Invoice` (`kind` `theme_license`, `theme_key`, `theme_license_id`, `purchase_pending`, `refunded_amount`), `InvoiceLineType` and `InvoiceLine.meta`, `InvoicePayment` (`kind` `refunded`), `JobsPlatformSettings` (`theme_license_fallbacks_at`), `ThemesPlatformSettings` (the three page sizes), the `per_page` notes of the themes queries, and 10 new error codes in `ErrorCode` (with new cases of `owner_only`, `billing_overdue`, `payment_being_confirmed` and `payment_not_reversible`).

**The client:** `admin.themeLicenses.list`, `get`, `buy` and `cancel`; `platform.themeLicenses.list`, `get`, `refund`, `revoke`, `transfer`, `cancel`, `forStore` and `grant`; `platform.reports.themes`; `platform.previewTokens.list` and `revoke`; and `platform.media.updateAlt`, `archive` and `restore`, with a `status` filter on `list`.

### 20.42 Phase E in a few lines (commit `9095523`)

- **Updating a theme to a newer version of its template:** the merchant sees the newer released versions with their changelogs, previews what the update would do (a dry run), then makes it. **An update is a new unpublished theme** (origin `updated`) on the newer version; the theme updated stays in the library exactly as it was until the merchant publishes the new one.
- **Everything is carried:** the settings and every page template, alternates included with their state, the published document and the draft each on their own, through the version's declarative migrations, then fitted to the new version. Whatever cannot be carried is dropped **and listed with its reason** in a migration report, never silently.
- **Licences:** a free template updates freely; a paid one needs the store's active licence (a lifetime licence with every update), and the plan's `max_store_themes` applies (the update is a new theme).
- **Release notifications:** when the platform releases a version, the owner of every store with a theme on an older version that may update is emailed once, in their language.
- **`souqly-basic` 1.1.0:** a new setting `logo_source` (`store_branding` or `custom`, default `custom`) and header section version 2 with `transparent`; existing themes keep their own logo and colour (migration from 1.0.0). The storefront answer gains `logo_source` and `brand`, and a branding change tells the storefront to refresh.
- **Licence gaps closed:** a partly paid request past its due date waits for the platform (`payment_state` `overdue_partly_paid`, one reminder to the owner) and can be refunded and cancelled; refund and revoke need the `billing` permission too; why a licence ended comes as a code with its text in the reader's language. **4 new endpoints** (the total is now 292) and **555 tests**.

### 20.43 The endpoints (phase E)

| Method | Path | Permission | What it does |
|---|---|---|---|
| GET | `/admin/themes/{id}/updates` | `themes` | The newer released versions, where an update goes, and what blocks it (section 20.44) |
| POST | `/admin/themes/{id}/update` | `themes` | Update `{ version?, name?, dry_run? }`: a new unpublished theme and the report, or the report alone (20.44, 20.45) |
| GET | `/admin/themes/{id}/update-reports/{reportId}` | `themes` | One update's migration report (from the theme updated or the one it made) |
| POST | `/platform/theme-licenses/{id}/refund-and-cancel` | `themes.manage` and `billing` | Give back what was paid on a request and cancel it `{ reason }` (20.49) |
| GET | `/storefront/theme` | None (`X-Store`) | As before, plus `logo_source` and `brand` (20.46) |
| GET | `/platform/theme-licenses` | `themes.manage` | As before, plus a `payment_state` filter and `payment_state`, `invoice_due_at`, `payment_overdue_at`, `end_reason_code` and `end_reason_label` on each row |
| POST | `/platform/theme-licenses/{id}/refund` · `/revoke` | `themes.manage` and `billing` | As before; without `billing`: `403 forbidden` with `errors.requires` |
| POST | `/platform/themes/{id}/versions` · `/{versionId}/release` | `themes.manage` | As before; the manifest's `migrations` and `migrates_from` are checked (20.47) |

### 20.44 The update screen (Design → Themes → Update)

- On a library card with `update_available`, show "Update available" with a button that opens the update screen: `admin.themes.updates(id)`.
- **The screen:** `current_version` and `latest_version` ("1.0.0 → 1.1.0"), then each of `versions` (newest first) with its `changelog` in the UI's language, `released_at`, and its `chain` ("1.0.0 → 1.1.0 → 1.2.0") or "Cannot be reached from your version" when `chain` is null (`blocked_reason: no_migration_path`).
- **`update_blocked_reason`** drives the button: `none` enabled; `no_newer_version` "You are on the latest version"; `no_migration_path` "This version cannot be reached from yours"; `license_required` "Buy the template to update it: every update is then free" with "Buy" (20.32); `library_full` "Your library is full (`library.used` of `library.limit`): archive a theme or upgrade".
- **Preview first:** "What will change" = `admin.themes.update(id, { version, dry_run: true })`: the report alone (`report.id` null), nothing made; the licence and library are not checked here, so still read `update_blocked_reason` from the answer. Show the report as in 20.45.
- **Update** = `admin.themes.update(id, { version, name? })` (version left out: `latest_version`). The answer (201, `store_theme_updated`) has `store_theme`, the new **unpublished** theme named "{name} ({version})" by default, and `report`. Say "Added to your library as an unpublished theme: review it, then publish it", with buttons to its settings, its templates, Preview (20.15) and Publish.
- **The old theme is untouched:** it stays published (or wherever it was) until the merchant publishes the new one; its history gets an `update_created` event (`changes.update_store_theme_id`, `changes.update_report_id`). The new theme's `added` event has `origin` `updated` and `parent_store_theme_id` is the theme updated.
- `reports` lists the updates already made from this theme: each opens with `admin.themes.updateReport(id, reportId)`.

### 20.45 The migration report

- `report`: `from_version`, `to_version`, `chain`, `totals` (`carried`, `renamed`, `defaulted`, `removed`, `dropped`, `added_sections`) and `targets`, one per document: the settings (`target: 'settings'`) and each page template (`template_type`, `suffix`, `template_status`), each with `document` `published` and `draft` apart.
- **Show a summary first** ("42 kept, 2 renamed, 1 given a default, 0 dropped"), then per document, grouping the published and draft entries of one template together. A template whose draft equals its published document can be shown once.
- `renamed` (`kind`: setting, value, section_type, section_version, section_setting, block_type, with `from` and `to`), `defaulted` (`why`: step, new_field, replaced_invalid, locked, unlocked; with the `value`), `removed` (`reason: removed_by_version`: the version removed it on purpose), `added_sections` (`position` start, end or `after:<id>`; `reason` step or `locked_required`).
- **`dropped` deserves the most attention:** each with `path` and `reason`: `unknown_field`, `invalid_value`, `unknown_section`, `section_not_allowed`, `section_version_unsupported`, `limit_sections`, `limit_max_per_page`, `limit_blocks`, `duplicate_id`, `block_not_allowed`, `locked_duplicate`, `locked_id_taken`, and `details` (the old `value`, `type`, `max` …). Translate each reason into a sentence in the dashboard ("The section 'Instagram feed' no longer exists in 1.1.0 and was not carried"), and show the old value so the merchant can redo it by hand.
- A dry run's report has `id: null` and no `by` or `at`; a real one is kept for good (append-only) and opens again from either theme.

### 20.46 The storefront: `logo_source` and `brand`

- **The store's branding and the theme's logo are no longer two unrelated things:** since `souqly-basic` 1.1.0 a theme has the setting `logo_source`: `store_branding` (the storefront shows the store's branding logo and primary colour, from `PATCH /admin/store`) or `custom` (the theme's own `logo` and `color_primary`, the default; existing themes were kept on it).
- `storefront.theme()` (and a catalogue preview) now returns `logo_source` and `brand`: `brand.logo` `{ source, media_id, url }`, `brand.color_primary` `{ source, value }` and `brand.logo_source_setting` (false on a version without the setting, such as 1.0.0: always `custom`).
- **Draw the logo and the primary colour from `brand`, not from `settings.logo` or `settings.color_primary`:** `settings` stays the theme's own values (the settings form edits them). `brand.logo.url` null = no logo: show the store's name. A store whose branding has no valid colour keeps the theme's colour (`color_primary.source` `custom`).
- **Refreshing:** a change of the store's `branding.logo_url` or `branding.primary_color` sends the notification `store_branding_changed` (tags `store:{id}`, payload `{ branding: { logo_url, primary_color } }`): clear the store's cached answers, as for every other event.
- **In the settings form:** `logo_source` is an ordinary `select` field; when it is `store_branding`, grey out the `logo` field with "Uses your store's logo and colour (Settings → Branding)" and a link there.

### 20.47 Platform panel: version migrations (`themes.manage`)

- **A version's manifest may now carry `migrations`:** `[{ from, steps }]`, one per earlier version (`schemaVersion` stays 1). Steps are declarative, never code: `rename_setting`, `set_default`, `remove_setting`, `map_value` for the settings; `rename_section_type`, `upgrade_section`, `add_section_to_template` (`position` start, end or `after:<id>`) and `remove_section_type` for the templates. An empty `steps` = compatible as it is.
- **Upload:** every step is checked against the manifest it comes from and this one; `422 theme_document_invalid` with the problems by path (`migrations.0.steps.1.from` …): show them as a list. At most `themes.max_migration_steps` steps per migration (200).
- **`migrates_from`:** the earlier versions stores may update from; each needs a chain of migrations to this one (the shortest, of at most `themes.max_migration_chain` versions, 10). Left out = every earlier version a chain reaches. The version's page shows it.
- **Release:** the chain is checked again, through **released** versions only (an unreleased version in the way: `422 theme_document_invalid` on `migrations.{i}.from` or `migrates_from.{i}`). After the release the owners are told (20.48).
- In the platform settings form, add `max_migration_steps` (10–1000) and `max_migration_chain` (1–50) to the `themes` group.

### 20.48 Release notifications

- Releasing a version queues an email, in the owner's language, to every store with a theme outside the archive on an older version of the template that **may update**: a free template, or a paid one with an active licence, and an active store. The others are recorded as skipped (`skipped_no_license`, `skipped_store_inactive`) and not told.
- **Once per store and version:** a release is never announced twice to a store. There is no screen for these records in this phase; the email links to the theme library.

### 20.49 Licences: overdue partly paid requests, refund-and-cancel, reason codes

- **`payment_state`** on every licence: `none`, `awaiting` (not due yet), `overdue_unpaid` (past due, nothing paid: it lapses at the store's next billing run, as before) and `overdue_partly_paid` (past due with part of it paid: **it never lapses by itself**; `payment_overdue_at` is set, a `payment_overdue` event is recorded and the owner gets one reminder email).
- **The merchant's licence screen:** for `overdue_partly_paid` show "Past due: {paid} received, {balance} left. Pay the rest to activate the licence, or contact us" (the invoice's `paid_amount` and `balance_amount`).
- **Platform panel:** a "Waiting for a decision" view = `platform.themeLicenses.list({ payment_state: 'overdue_partly_paid' })`. Two ways out: record the rest of the payment from the store's billing (the licence activates), or **"Refund and cancel"** = `refundAndCancel(id, reason)`: what was paid is recorded as given back (outside the system), the invoice written off and the request cancelled (`end_reason_code` `paid_refunded_cancelled`, `refunded_amount`). Nothing paid: `409 invoice_nothing_paid` (use Cancel).
- **Permissions:** refund, revoke and refund-and-cancel need `billing` as well as `themes.manage`; without it `403 forbidden` with `errors.requires`. Hide the three buttons for administrators without `billing`.
- **Reason codes:** `end_reason_code` (lapsed_unpaid, cancelled_by_owner, cancelled_by_platform, invoice_voided, paid_refunded_cancelled, refunded, revoked, transferred) with **`end_reason_label` in the reader's language: show the label**; `end_reason` keeps the text written at the time (for history). Each event has `reason_code` and `reason_label` the same way.

### 20.50 Errors (phase E)

| `code` | HTTP | When | What to do |
|---|---|---|---|
| `theme_license_required` | 402 | Updating a paid template's theme without an active licence (`errors.reason: license_required`) | Offer "Buy" (20.32) |
| `theme_library_full` | 402 | Updating with a full library (the update is a new theme) | Offer to archive a theme or upgrade |
| `theme_no_newer_version` | 409 | No newer released version, or the version asked for is not released or not newer (`errors.current`, `errors.version`) | Reload the update screen |
| `theme_migration_missing` | 409 | No chain of migrations from the theme's version (`errors.from`, `errors.to`) | Show "cannot be reached from your version" |
| `theme_is_archived` | 409 | Updating an archived theme | Restore it first |
| `theme_document_invalid` | 422 | Platform: a manifest's migrations or `migrates_from` do not fit (by path) | Show `errors` as a list |
| `invoice_nothing_paid` · `invoice_not_purchase` | 409 | Platform refund-and-cancel: nothing was paid · not a waiting purchase | Use Cancel · reload the licence |
| `forbidden` (`errors.requires`) | 403 | Platform refund, revoke or refund-and-cancel without `billing` | Hide the buttons |

### 20.51 In `types.ts` and `api-client.ts` (phase E)

**New types:** `ThemeUpdateBlockedReason`, `ThemeUpdateLicense`, `ThemeUpdateVersion`, `ThemeUpdateTotals`, `ThemeUpdateReportSummary`, `ThemeUpdates`, `ThemeUpdateInput`, `ThemeMigrationRenameKind`, `ThemeMigrationDefaultReason`, `ThemeMigrationDropReason`, `ThemeMigrationTarget`, `ThemeUpdateReport`, `ThemeUpdatePreviewReport`, `ThemeUpdateResult`, `ThemeLogoSource`, `StorefrontBrand`, `ThemeLicensePaymentState`, `ThemeLicenseEndReasonCode`. **Changed:** `StoreThemeEventName` (`update_created`), `StoreTheme.update_available` (its note), `StorefrontTheme` (`logo_source`, `brand`), `StorefrontNotificationEvent` (`store_branding_changed`), `ThemeLicenseEventName` (`payment_overdue`), `ThemeLicenseEvent` (`reason_code`, `reason_label`), `ThemeLicense` (`end_reason_code`, `end_reason_label`, `payment_state`, `payment_overdue_at`), `PlatformThemeLicenseRow` (the same with `invoice_due_at`), `PlatformThemeLicenseQuery` (`payment_state`), `ThemeVersionInput` (`migrates_from` note), `ThemesPlatformSettings` (`max_migration_steps`, `max_migration_chain`), and 4 new error codes in `ErrorCode` (with new cases of `theme_license_required`, `theme_library_full` and `theme_is_archived`).

**The client:** `admin.themes.updates`, `update` and `updateReport`; `platform.themeLicenses.refundAndCancel` (and the `billing` note on `refund` and `revoke`).

---

## 21. Audit wave 0: money, two-step sign-in, rich text, store status and billing records (22 November)

The owner approved the full audit and its fix plan on 22 November 2026, with the 30 decisions as recommended (decision log section 32). Wave 0, commit `1674e6c`, fixes every critical and high finding. **2 new endpoints** (the total is now 294) and **594 tests**. Check this section if you started building before it.

### 21.1 What's new in a few lines

- **Exchanges:** the store-credit part of an exchange stays store credit: it is the new order's `credit_amount` (given back as credit if the new order is cancelled or returned, and it earns no points); only the cash part is a `received` line (method `exchange`) on the new order. Exchange lines can no longer be reversed.
- **Cash after an automatic delivery:** a delivered order with `due_amount` above zero now takes `kind: received`. New field `collected_amount`.
- **`payment_status` from the money record:** one rule for every status.
- **Two-step sign-in:** wrong codes are counted per account on their own; a challenge closes after 3 wrong codes (a setting); a new password, a sign-out everywhere or a disabled account closes open challenges.
- **Rich text:** checked by a real HTML5 tokenizer, refused and never cleaned, with new messages that give the line and column.
- **Custom fields:** never deleted for good. **Terms:** never block paying, nor a closed store's reading.
- **Platform panel:** a closed store stays closed unless a super administrator reopens it, and every status change has a reason; overrides and add-ons are never overwritten or deleted; add-ons, overrides on billed limits, the order-limit policy and the exemption from automatic suspension need `billing` and a reason; an add-on's price and entitlements are frozen per store.

### 21.2 An order's money: exchanges, cash collected, payment status

- **New field `collected_amount`** on `AdminOrder`, `PublicOrder` and the money summary (`order` in `GET /admin/orders/{id}/payments`): money received at or after delivery (the cash at the door when a person marked the order delivered, or recorded later). **`due_amount` = `total_amount − credit_amount − prepaid_amount − collected_amount`** (never below zero). Above zero, show a line «اتحصّل عند التسليم: X» (Collected on delivery: X).
- **Recording the cash after an automatic delivery:** `POST /admin/orders/{id}/payments` with `kind: received` is allowed while the order is `pending` / `confirmed` / `processing` (in advance, as before) **or `delivered` with `due_amount` above zero**. On a delivered order the line has `on_delivery: true` and the timeline gets a `payment_collected` entry (`from` = `to`, with the note and who). At most `due_amount` (`422 payment_exceeds_due`).
- **The button:** on a delivered order with `due_amount` above zero (typically `delivered_automatically: true`), show «سجّل التحصيل» (Record the cash collected), default amount `due_amount`. Once it is recorded the order becomes `paid`.
- **`409 payment_not_allowed`** now has `errors: { status, due_amount }`: a shipped, cancelled or returned order, or a delivered one with nothing left to collect.
- **`payment_status`** is worked out from the order's money fields alone, the same way for every status: a cancelled or returned order is `refunded` when anything was paid for it (received and not reversed, or store credit) and `unpaid` when nothing ever was; any other order is `paid` when `due_amount` is 0, otherwise `unpaid`. Whether the money was actually handed back is `refund_status`. So an automatically delivered cash-on-delivery order stays `unpaid` until its cash is recorded.
- **Exchanges:** `exchange` on an `OrderReturn` gains `credit_applied_amount` (the store-credit part, now the new order's `credit_amount`) and `cash_applied_amount` (the `received` line with method `exchange` on the new order); `applied_amount` is their sum. The customer's credit statement shows the credit part given back on the old order and spent on the new one (two entries, the balance unchanged). Cancelling or returning the new order gives the credit part back as credit, not cash.
- **Exchange lines cannot be reversed:** `POST …/payments/{paymentId}/reverse` on a line whose `method` is `exchange` → `409 payment_not_reversible` with `errors.reference`. Hide «اعكس» (Reverse) on those lines.
- **Prepaid on an exchange order:** the part that came from the old order (method `exchange`) counts in `prepaid_amount` and cannot be changed from the form: a lower `prepaid_amount` → `422` on `prepaid_amount` ("… The least allowed is {min}"). Show that minimum next to the field.
- **Old exchanges repaired:** the platform runs a one-off repair on exchanges made before the fix; each order it corrects gets a `money_corrected` timeline entry whose note says what changed. It is shown in the dashboard only (never on the customer's order page): show it with its note.

### 21.3 Two-step sign-in (merchant dashboard and platform panel)

- **Wrong codes are counted per account, apart from wrong passwords, and only a right code clears them:** typing the right password again no longer starts the count again. Past the limits (the same `accounts.login.*` numbers), `POST …/login` for an account with two-step on and `…/2fa/verify` answer `429 too_many_attempts` with `errors.retry_after` (seconds): show the countdown and disable the button.
- **One challenge takes at most `accounts.two_factor_challenge_max_attempts` wrong codes** (3 by default, 1–10, a platform setting): after the last one it is closed, and the next try answers `401 two_factor_challenge_expired`. Show «الكود غلط» (Wrong code) on each failure and go back to the password when the challenge is closed.
- **A challenge is also closed** by a change or reset of the password, a sign-out everywhere and a disabled account: `401 two_factor_challenge_expired`. Always handle it by going back to the password step.
- In the platform settings form add `two_factor_challenge_max_attempts` to the `accounts` group, beside `two_factor_challenge_minutes`.

### 21.4 Rich text and links (theme settings and pages)

- Rich text (page bodies and `richtext` theme settings) is checked by a real HTML5 tokenizer against the same allowlist. **A value is accepted exactly as sent or refused; it is never cleaned.** Refused: a tag or attribute outside the allowlist, an `href` that fails the link rule (judged after its character references are decoded), comments and doctypes, **a `<` that opens no tag** (write `&lt;`), an element left open, a closing tag that does not match, and `/>` on an element that is not void (only `br` is).
- **New messages**, on the field's path (`422 theme_document_invalid` for theme documents, `validation_failed` on `body` for a page): a bare `<` (line and column), HTML that is not well-formed (line and column), a tag opened and never closed, a closing tag that does not match. Show them under the field; the line and column help find the spot in the editor.
- **The link rule:** `https://`, `http://`, `/` (but not `//` or `/\`), `mailto:` or `tel:`, and **no backslash anywhere**. In the editor, send a `<` typed as text as `&lt;` and close every tag.
- **The storefront must still sanitise rich text when it renders it:** the backend check is the first layer, not the only one. Values saved before 22 November may hold what is now refused (the platform has a read-only scan that lists them); saving them again asks for a fix.

### 21.5 Custom fields and the platform's terms

- **A custom field is never deleted for good:** `DELETE /admin/custom-fields/{id}?force=1` → `422 custom_field_purge_not_allowed`, nothing changed. Remove any "Delete for good" button: keep Archive and Restore only.
- **Accepting the terms is never blocked:** `POST /admin/store/terms/accept` works whatever the store's status (still the owner only).
- **A store suspended for not paying** reaches its billing pages (`/admin/billing*`) without accepting new terms first: paying is never blocked. Its other pages still ask for the acceptance.
- **A closed store has no pending terms** (`terms_pending: false`): its owner keeps reading and exporting. If it is reopened, the terms are pending again until accepted.

### 21.6 Platform panel: store status and reopening

- **Every status change needs `reason`** (3–300 characters): `PATCH /platform/stores/{id}` with a `status` that changes and no reason → `422` on `reason`. Make the reason required in the status dialog.
- **Closed stays closed:** a `PATCH` that changes the status of a closed store → `409 store_closed`. Hide the status select on a closed store.
- **Reopening:** `POST /platform/stores/{id}/reopen { reason }` (3–300), for **super administrators only** (`403 forbidden` otherwise; the route also needs `stores.manage`), and only for a closed store (`409 store_not_closed`). The answer is the store detail. The store becomes `active` and the change lands in `status_history`.
- **What reopening records:** the close request that closed it becomes `reopened`, with `reopened_by { id, name }`, `reopen_reason` and `reopened_at`; billing starts again from that day (a fixed fee whose paid time ran out is invoiced from the reopening, and the time spent closed carries no add-on charges).
- **The button:** «افتح المتجر تاني» (Reopen the store), for super administrators on a closed store, with a reason dialog and a note that billing starts again today.

### 21.7 Platform panel: overrides, add-ons and billing decisions

- **Nothing is overwritten or deleted.** `overrides` in the store detail lists every row ever given (by key, newest first), with `state` (`active` · `expired` · `ended`), `starts_at`, `created_by { id, name }`, `ended_at`, `ended_by`, `end_reason`. Setting a key again ends the row in force ("Replaced: …") and adds a new one.
- `addons` lists every add-on the store has had, with `state` (`active` · `expired` · `ended`), `terms`, `reason`, `given_by`, `given_at`, `ended_at`, `ended_by` and `end_reason`. Show the ended rows greyed under the active ones, with who and why.
- **Removing needs a reason:** `DELETE …/overrides/{overrideId}?reason=…` and `DELETE …/addons/{tenantAddonId}?reason=…` (3–300; `422` without). It ends now and the row is kept. Already ended → `409 entitlement_ended`.
- **Billing decisions** need the `billing` permission (`403 forbidden` with `errors: { requires: ['billing'], fields }`) and a reason, and each lands in `billing_changes`: giving an add-on (`addon_given`, or `addon_gift` with `billable: false`) and removing one (`addon_removed`); an override on `max_orders_per_month` or `max_messages_per_month` (`override_set`, `override_removed`); `order_limit_policy`, `order_limit_policy_ends_at` and `auto_suspend_exempt` in `PATCH /platform/stores/{id}`. `POST …/addons` now requires `reason`. Hide these controls for administrators without `billing`.
- **`billing_changes[].field`** can now be `plan`, `terms`, `paid_through`, `trial_ends_at`, `order_limit_policy`, `order_limit_policy_ends_at`, `auto_suspend_exempt`, `addon_given`, `addon_gift`, `addon_removed`, `addon_terms_refreshed`, `override_set` or `override_removed`. For add-ons and overrides `from` and `to` are a short description ("extra_seats x1 5000 EGP/month", "max_orders_per_month=100"); for the exemption "true" or "false".
- **An add-on's terms are frozen per store:** its price, currency, interval and entitlements are kept on the store's copy when it is given (`terms`, also on the add-ons of the merchant's `GET /admin/billing`). Repricing the add-on or changing what it gives reaches new grants only. Show the store's own price from `terms`, not `addon.price_amount`.
- **Changing an add-on:** `PATCH /platform/admin/addons/{id}` takes `dry_run: true` (→ `{ dry_run, saved: false, impact }`, nothing saved) and, when it takes something out of what the add-on gives while stores hold it, answers `409 confirmation_required` with `errors.impact` until it is sent with `confirm: true` (the same flow as plans, 16.12).
- **The impact:** `addon_key`, `stores_holding`, `holders_keep_their_terms` (always `true`), `price` (`from`, `to`, `currency_from`, `currency_to`, `interval_from`, `interval_to`), `changes[]` (each `key`, `type`, `change`, `from`, `to`, `stores_losing_it`, `stores_above_new_limit`, `stores_using_feature`) and `requires_confirmation`.
- **Moving the holders to the add-on as it is today:** `POST /platform/admin/addons/{id}/refresh-holders { reason, confirm?, dry_run? }` (needs `billing` too): `dry_run` gives the impact; if it takes something from any store, `409 confirmation_required` until `confirm: true`. The answer: `{ stores_refreshed, addons_refreshed, impact }`, and each store's change is in its `billing_changes` (`addon_terms_refreshed`).
- **Invoices:** a commission line's `meta` gains `cap_segments` (one per plan the store was on in the cycle: `plan_key`, `until`, `uncapped_amount`, `capped_amount`, `cap_amount`, null = no cap) and `commission_bps_list` (every rate the entries were earned at; `commission_bps` is the lowest). An add-on line's `meta` gains `price_amount`, `currency` and `interval` (the frozen terms). No add-on or message line is issued for a cycle inside the trial or spent out of service.
- **`confirmation_required`** keeps its code for plans and add-ons; only its message says which one it is.

### 21.8 Errors and suggested texts

| `code` | HTTP | When | What to do |
|---|---|---|---|
| `payment_not_reversible` | 409 | Reversing a line with method `exchange` (`errors.reference`) | Hide Reverse on those lines |
| `payment_not_allowed` | 409 | Receiving on a shipped, cancelled or returned order, or a delivered one with nothing left (`errors: { status, due_amount }`) | Hide the button |
| `validation_failed` on `prepaid_amount` | 422 | Prepaid below the part that came from the exchanged order (the message gives the least) | Show the minimum |
| `too_many_attempts` | 429 | Too many wrong two-step codes for the account (`errors.retry_after`) | A countdown, then try again |
| `two_factor_challenge_expired` | 401 | The challenge ran out, took too many wrong codes, or was closed by a new password, a sign-out everywhere or a disabled account | Back to the password |
| `theme_document_invalid` · `validation_failed` | 422 | Rich text or a link refused (`theme_richtext_lt`, `theme_richtext_malformed`, `theme_richtext_unclosed`, `theme_richtext_close`, `theme_link_url`) | Under the field, with the line and column |
| `custom_field_purge_not_allowed` | 422 | `DELETE …?force=1` on a custom field | Archive instead |
| `store_closed` | 409 | Platform: changing the status of a closed store | Offer Reopen (super administrators) |
| `store_not_closed` | 409 | Platform: reopening a store that is not closed | Refresh the page |
| `forbidden` | 403 | Platform: reopening without being a super administrator; a billing decision without `billing` (`errors: { requires, fields }`) | Hide the controls |
| `entitlement_ended` | 409 | Platform: removing an override or an add-on already ended | Refresh the store |
| `confirmation_required` | 409 | Platform: an add-on change or a refresh of its holders that takes something away (`errors.impact`) | The impact dialog, then `confirm: true` |
| `validation_failed` on `reason` | 422 | Platform: a status change, a removal or a billing decision without a reason (3–300) | Under the field |

### 21.9 In `types.ts` and `api-client.ts`

**New types:** `OwnedAddonTerms`, `EntitlementRowState`, `StoreBillingChangeField`, `CommissionCapSegment`, `AddonImpactChange`, `AddonImpact`, `AddonDryRun`, `AddonUpdateInput`, `AddonRefreshHoldersInput`, `AddonHoldersRefreshed`, `PaymentNotAllowedErrors`. **Changed:** `AdminOrder`, `PublicOrder` and `OrderMoneySummary` (`collected_amount`, and the `due_amount` note), `TimelineEvent` (`payment_collected`, `money_corrected`), `OrderPayment.on_delivery` (its note), `OrderReturn.exchange` (`credit_applied_amount`, `cash_applied_amount`), `OrderPaymentInput` (its note), `CloseRequestStatus` and `StoreCloseRequest` (`reopened`, `reopened_by`, `reopen_reason`, `reopened_at`), `EntitlementOverride` (`state`, `starts_at`, `created_by`, `ended_at`, `ended_by`, `end_reason`), `OwnedAddon` (`terms`, `state`, `reason`, `given_by`, `given_at`, `ended_*`), `StoreBillingChange.field`, `PlatformStoreUpdateInput` (its notes), `CommissionLineMeta` (`cap_segments`, `commission_bps_list`), `AddonLineMeta` (the frozen terms), `ConfirmationRequiredErrors` (an add-on's impact), `AccountsPlatformSettings` (`two_factor_challenge_max_attempts`), and in `ErrorCode` 3 new codes (`custom_field_purge_not_allowed`, `store_not_closed`, `entitlement_ended`) with new cases of `payment_not_allowed`, `payment_not_reversible`, `store_closed`, `too_many_attempts`, `two_factor_challenge_expired`, `forbidden` and `confirmation_required`.

**The client:** `platform.stores.reopen`, `platform.stores.removeOverride` and `removeAddon` with a required `reason`, `addAddon` with `reason`; `platform.addons.update` with `confirm`, `platform.addons.dryRun` and `platform.addons.refreshHolders`; and `admin.customFields.deletePermanently` is removed (archive only).

---

## 22. Audit wave 1: repeated writes, named states, reasons in your language and bounded settings (22 November)

Wave 1 of the audit, commit `cba8e98`, lays the foundation the later waves build on. **No new endpoints** (the total stays 294); **660 tests** on SQLite and 680 on PostgreSQL. Most changes add fields, but **three values changed in place** (22.2): read that part first if you started building before it.

### 22.1 What's new in a few lines

- **`Idempotency-Key` on the dashboard's money and status writes:** sent twice, the action is done once and the second call gets the first answer back (22.3).
- **New errors:** `409 conflict` when two requests race to create the same thing, `404 not_found` (never 500) for a malformed id in the URL, `422 out_of_range` for a number too large to store, and `409 theme_version_exists` also when two uploads race (22.4).
- **Named states, never null:** `close_reason`, `prepaid_method`, `held_reason` now say `none` / `not_recorded`; and many new state fields: `claim_status`, `payable`, `pending_change_status`, `renewal_status`, `stock_tracking`, `price_source`, coupon `status`, `reply_status`, `points.expiry_status` and more.
- **Reasons in the reader's language:** every stored reason is a code with a label: `void_reason_text` on invoices, `note_text` on the order timeline, `reason_text` on store status history, `reason_label` on credit and points lines, `status_label` on referrals, coupons and platform administrators.
- **Store settings that meant "null = off" are now a mode with a number** (`free_shipping`, `pending_expiry`, `reviews.window`, `points.expiry`); the old keys still work for one release (22.7).
- **Platform panel:** every number is a bounded setting with its bounds in `meta.bounds`; a new `pagination` group and new keys in five groups (22.10). Some page sizes changed (22.11).
- **Emails:** Arabic emails are now right to left, and account security emails are sent (22.12).
- **Private answers are never cached:** every answer to a call with a token, the dashboard, `/auth/*`, the platform panel (except the plans, blueprints, terms and slug check) and the shopper's private storefront calls carry `Cache-Control: no-store`. Do not cache them in a service worker either.

### 22.2 Breaking: values that changed from null

> **Three fields that were `null` now carry a named value.** Code that tests `=== null` (or `!value`) for them will take the wrong branch:
>
> | Field | Was | Now | Where |
> |---|---|---|---|
> | `close_reason` | `null` (not ended, or no reason) | `none` (the order has not ended) · `not_recorded` (cancelled or returned before reasons were asked for; counts against the customer as before) | `AdminOrder`, and the new `close_reason` on each timeline entry |
> | `prepaid_method` | `null` (nothing received in advance) | `none` | `AdminOrder` |
> | `held_reason` | `null` (not waiting) | `none` | `AdminReview` |
>
> - `none` and `not_recorded` can never be chosen: sent as the `reason` of a status change → `422`. Keep them out of the reason picker (`ChoosableCloseReason` in `types.ts`); show them as "—" / «مش متسجّل» (not recorded).
> - `prepaid_method: "none"` is accepted as input and means the same as `null`, so the value read can be sent back as it is.
> - The filters `close_reason` and `held_reason` accept the new values too.
> - **Still `null` on purpose** ("no bound"): a coupon's `starts_at`, `ends_at` and `min_subtotal_amount`.
> - **Also always present now:** `customer.status` and `customer.cod_risk` on every order (lists too), and an invoice's `pay` (`null` when it cannot be paid; it used to be left out).

### 22.3 `Idempotency-Key` on the dashboard's money and status writes

- **Routes:** `POST /admin/orders/{id}/status`, `POST /admin/orders/{id}/returns`, `POST /admin/orders/{id}/exchange`, `POST /admin/orders/{id}/payments`, `POST /admin/orders/{id}/payments/{paymentId}/reverse` and `POST /admin/products`. (`POST /admin/orders` and the storefront checkout keep their own key, which already worked by order: section 6.)
- **The header is optional:** without it nothing changes. With it:
  - the first **successful** answer is kept; the same key on the same route within `data.retention.idempotency_hours` (24 by default) gets **the same answer byte for byte**, with the header **`Idempotent-Replayed: true`**, and the action **does not run again** (no second payment, no second status change). The replay is in the first request's language.
  - **the same key with a different request** (another order, another body) → `409 idempotency_key_conflict`.
  - **the same key while the first request is still running** → `409 idempotency_key_in_progress`: wait a moment and try again with the same key (or reload).
  - **an answer that was not a success** (`422`, `409`, `402` …) is not kept: fix the problem and send again with the same key.
  - **a malformed key** → `422 validation_failed` on `Idempotency-Key`. A key is 8–100 characters of letters, digits, `_`, `-`, `:` or `.`; a UUID fits.
- **How to use it:** make **one key per user action** (a click on "Record payment", "Ship", "Return"), and reuse **the same key on every retry** of that action: after a timeout, a lost connection, or a double click. A new click is a new action and gets a new key. In `api-client.ts`: `withIdempotencyKey((key) => admin.orders.recordPayment(id, input, key))` makes the key and retries with it (network error, `idempotency_key_in_progress`, 502/503/504).
- **The replay looks like a success:** handle it the same way (refresh the order). If you want to know, `createAdminApi({ onIdempotentReplay })` is called on every replay; you can show a small «اتسجّل قبل كده» (Already recorded) note.
- Keep the button disabled while the request runs anyway: the key protects against the duplicate, the disabled button against confusion.

### 22.4 New errors: conflicts, malformed ids, numbers out of range

- **`409 conflict`:** two requests were both told something was free (a slug, a unique row) and the second one lost. The server's message: "Another request created or changed this a moment ago. Reload and try again." Reload the screen; never show it as a server error.
- **Where a race now answers `422` on the field instead:** sign-up with an email someone took a moment earlier → `422` on `email`; a slug you sent → `422` on `slug` (a slug the server picks is picked again); adding a team member and adding a platform administrator → `422` on `email`. A product or category slug the server makes gets the next free suffix.
- **Plan limits under a lock:** two parallel creates at the limit minus one (products, custom fields, team members, pages, themes): one succeeds, the other gets `402` as usual. A restore or reactivation counts the same way.
- **`404 not_found` for a malformed id:** an id that cannot be one ("abc" where a UUID is expected) is "not found", never a 500. The route param `requestId` only matches a UUID.
- **`422 out_of_range`:** a number larger than its column holds. Show the message; nothing was saved. New field bounds that prevent most of them: `settings.shipping.flat_rate_amount` and `free_shipping.over_amount` at most 100,000,000,000.
- **`409 theme_version_exists`** (platform): also when two uploads of the same version number race.
- **Saving the store's settings from two tabs:** `PATCH /admin/store` now merges into the row as it is at save time, so two saves of different sections both stand, and a holiday the system ends meanwhile is not switched back on.

### 22.5 Orders: the timeline, the close reason, the prepayment and the customer

- **Timeline entries** gain:
  - `close_reason`: why the order ended, on the entry that ended it; `none` on every other entry.
  - `note_code`: `none` (a person's words, or no note) · `expired_unconfirmed` · `closed_after_shipping` · `exchanged_to` · `exchange_for`, with `note_params` (`{ hours }`, `{ days }`, `{ number }`; `{}` for none).
  - `note_text`: **the note to show**, in the request's language: the system's note from its code (followed by any words a person added), or the person's words. `''` = no note.
  - `note` is kept one release: now the same text as `note_text` in the request's language (`null` when empty).
- **System notes in both languages:** «لم يُؤكَّد خلال {hours} ساعة.» (Not confirmed within {hours} hours.), «أُغلق تلقائيًا: مرّ {days} يومًا على الشحن دون تحديث.» (Closed automatically: {days} days after shipping with no update.), «استُبدل: الطلب الجديد رقم {number}» (Exchanged: new order #{number}), «استبدال للطلب رقم {number}» (Exchange for order #{number}). On `exchanged_to` / `exchange_for` make `#{number}` a link to the other order (`related_order_id`).
- `close_reason`, `prepaid_method`: see 22.2. `customer.status` and `customer.cod_risk` are now always present on every order, in lists too.
- **Still in English (a later wave):** the wallet note "Exchange: applied from order #…" and the notes of the one-off exchange repair (`money_corrected`).

### 22.6 Billing: invoices, subscription and `money_visible`

- **Invoices** (`/admin/billing/invoices*` and the platform panel):
  - `void_reason_code`: `none` · `lapsed_unpaid` · `period_ended_unpaid` · `plan_change_withdrawn` · `licence_request_cancelled` · `paid_refunded_cancelled` · `written_off`; `void_reason_note`: the words the person who wrote it off typed (`''` for the system's reasons); `void_reason_text`: **the reason to show**, in the request's language, then those words (`''` when not written off). `void_reason` is kept one release with the same text as `void_reason_text`.
  - `claim_status`: `none` · `reported` (waiting for the platform) · `rejected` (not found: the invoice is unpaid again; `claim_rejection` has the reason) · `answered` (a payment was confirmed, or it was settled or voided while it waited). Build the "I transferred" badge from it; `claim` / `claim_rejection` keep the details.
  - `payable`: it can be paid now (open or partly paid). `pay` is **always present**, `null` when `payable` is false. Show the "how to pay" box only when `payable`.
- **`subscription`** (in `GET /admin/billing` and the platform panel) gains:
  - `pending_change_status`: `none` · `upgrade_awaiting_payment` · `upgrade_payment_reported` · `downgrade_scheduled`. Use it instead of combining `pending_plan_key` and `pending_invoice_id`.
  - `renewal_status`: `normal` · `held_for_upgrade` (with `renewal_held_since`): the renewal waits because the merchant reported paying an upgrade.
  - `lapsed_plan_status`: `none` · `remembered` (with `lapsed_plan { plan_key, terms, pending_plan_key }`): the store was moved to the default plan for not paying, and its plan comes back if what it pays still covers time ahead.
  - `order_limit_override_status`: `none` (the plan's terms apply) · `active` · `ended`, with `order_limit_policy` and `order_limit_policy_ends_at`.
  - and `fee_invoice_id`, `fee_anchor`, `cycle_anchor`, `plan_changed_at`, `plan_history[]` (`{ until, plan_key, terms, allowance, entitlements }`, oldest first), `commission_carry_amount` (0 or less) and `past_due_paused_at` (the overdue clock stopped while a payment report waits).
- **`GET /admin/billing` → `money_visible`:** `false` for team members without the `settings` permission; then `balance_due_amount`, `accrued` and `pay` are `null`: **hidden, not zero**. Branch on `money_visible` and show «المبالغ بتظهر لصاحب الصلاحية بس» (Amounts are shown to those with the permission) instead of 0.
- **CSV exports:** amounts use each currency's own decimals (KWD `25.000`, EGP `250.00`), and yes/no is in the request's language.

### 22.7 Store settings: a mode instead of "null means off"

| New key (object) | Modes | The number | Old key (kept one release) | Default |
|---|---|---|---|---|
| `settings.orders.pending_expiry` | `after_hours` · `never` | `hours` 1–720 | `pending_expires_after_hours` (null = never) | `{ mode: "after_hours", hours: 48 }` |
| `settings.shipping.free_shipping` | `over_amount` · `none` | `over_amount` 0–100,000,000,000 | `free_over_amount` (null = none) | `{ mode: "none", over_amount: 0 }` |
| `settings.reviews.window` | `days` · `always` | `days` 1–3650 | `window_days` (null = always) | `{ mode: "days", days: 90 }` |
| `settings.loyalty.points.expiry` | `after_inactivity` · `never` | `months` 1–120 | `expire_after_months` (null = never) | `{ mode: "after_inactivity", months: 12 }` |

- **Reading:** `GET /admin/store` (and `shipping` in `GET /storefront/store`) has both: the new objects, and the old keys worked out from them. Move to the new keys now; the old ones go after one release.
- **Writing:** send the new object (`{ mode }` alone, `{ hours }` alone, or both). The old keys are still accepted (`null` = the off mode); if both are sent the new one wins. The number is kept when the mode is off, so switching back on restores it.
- **The form:** a radio or switch for the mode, and the number field enabled only in the "on" mode («بعد X ساعة» / «أبدًا» (After X hours / Never), «فوق مبلغ X» / «مفيش» (Over X / None), «X يوم بعد التسليم» / «دايمًا» (X days after delivery / Always), «بعد X شهر من غير نشاط» / «أبدًا» (After X months without activity / Never)).
- **A review window shorter than `request_after_days`** → `422` on `settings.reviews.window.days` (on `settings.reviews.window_days` if you sent the old key).
- **New checks:** `contact.phone` and `contact.whatsapp` must be real phone numbers (read in the store's country when typed without a country code), otherwise `422`.

### 22.8 Products and coupons

- **Products:** `stock_tracking`: `tracked` · `not_tracked` (`stock_quantity` null: always available) · `per_variant` (the product has variants). Each variant has `stock_tracking` (`tracked` · `not_tracked`) and `price_source` (`own` · `product`: `price_amount` null means the product's price); and in the dashboard `effective_price_amount`: the price it actually sells at. On the storefront the product and its variants have `stock_tracking`, and the variants `price_source` (their `price_amount` is already the effective price). Show «المخزون مش متتبّع» (Stock not tracked) / «حسب المقاس» (Per variant) from these instead of reading null.
- **Coupons:** `max_uses_unlimited` (`true` = no overall limit; `max_uses` is then `null`, kept one release), and `status`: `inactive` (switched off) · `scheduled` · `expired` · `used_up` · `active`, worked out by the same checks as at checkout, with `status_label` in the request's language. Build the coupon badge from `status`.

### 22.9 Labels: store status, loyalty, reviews and platform administrators

- **Store status history** (`status_history[]` in the platform panel): `reason_label` (the code's name: «فواتير غير مدفوعة» (Unpaid invoices), «قرار المنصة» (Platform decision) …) and `reason_text` (**the reason to show**: the system's own reason from its code, or the person's words, in the request's language). `reason` (as written at the time, the system's in English) is kept one release. `reason_code` can also be `reopened` (since 22 November).
- **Loyalty:** each credit and points line (dashboard and storefront) has `reason_label`; each referral has `status_label`. `GET /storefront/me/loyalty` → `points.expiry_status`: `disabled` (points are off) · `never` (this store's points never lapse) · `no_balance` (nothing to lapse) · `scheduled` (they lapse at `expires_at`, which is set only then). Show «نقطك بتنتهي يوم …» (Your points expire on …) only for `scheduled`.
- **Reviews (dashboard):** `held_reason` is `none` when the review is not waiting (22.2), and `reply_status`: `none` · `replied` (then `reply` holds the answer).
- **Platform administrators:** `status` (`active` · `disabled`, now stored) with `status_label`; `permissions` and `direct_permissions` are always arrays (`[]`).

### 22.10 Platform panel: `meta.bounds` and the new settings

- **`GET` and `PATCH /platform/settings` return `meta.bounds`:** for each group and key (the key as a dotted path inside its group, e.g. `accounts` → `login.max_attempts`) `{ type, min, max }` (`int`, `string`, `text`, `list`) or `{ type, options }` (`choice`, `locale`), or just `{ type }` (`bool`, `time`, `timezone`, `url`, `plan`). **Build the form's min, max and options from it** instead of hard-coding them (`settings.getWithBounds()` in `api-client.ts`).
- **New checks:** a default may not be above its maximum (`422` on the default: "… cannot be above … (X now)."), for the page sizes, the themes page sizes, the product grid and the revalidation backoff; and automatic suspension on with grace days, the days after them and the wind-down days all 0 → `422` (a store would be suspended the moment an invoice is overdue).
- **A saved change restarts the queue workers** (not on a dry run), so emails and jobs use the new values at once.
- **The new `pagination` group:** `default_per_page` 20 (1–100), `max_per_page` 100 (10–500), `audit_per_page` 30, `media_per_page` 30, `storefront_products_per_page` 24, `storefront_per_page` 10, `storefront_max_per_page` 60 (10–200), `detail_history_limit` 200 (10–1000), `dashboard_low_stock_limit` 10 and `dashboard_recent_orders_limit` 5 (1–50). The themes lists keep their own sizes (`themes.catalog_per_page` …).
- **New keys in other groups:**

| Group | Key | Default · bounds |
|---|---|---|
| `accounts` | `login.failed_audit_per_hour` (refused sign-ins written to the account's log per hour) | 10 · 1–100 |
| `accounts` | `passwords.merchant_min_length` · `platform_min_length` · `shopper_min_length` | 8 · 8–64 · 12 · 12–64 · 8 · 8–64 |
| `accounts` | `passwords.reset_throttle_seconds` (between two reset emails to one merchant) | 60 · 0–3600 |
| `data` | `retention.idempotency_hours` (22.3) | 24 · 1–720 |
| `jobs` | `daily_overlap_minutes` · `frequent_overlap_minutes` | 120 · 30–1440 · 50 · 5–1440 |
| `themes` | `revalidate_backoff_base_seconds` · `revalidate_backoff_max_seconds` | 10 · 1–600 · 900 · 10–86400 |
| `themes` | `grid_default_limit` · `grid_max_limit` (a product grid) | 8 · 1–200 · 48 · 4–200 |
| `themes` | `text_max_chars` · `richtext_max_chars` · `link_max_chars` | 1000 · 100–10000 · 20000 · 1000–200000 · 2000 · 200–8000 |
| `billing` | `max_fee_intervals` (fee intervals one run invoices) · `plan_history_kept` · `cache_seconds` | 36 · 1–120 · 50 · 10–500 · 300 · 0–3600 |

- **Password forms:** the minimum length is now a setting; take the number from the `422` message rather than hard-coding 8 or 12.
- **The audit logs** (store and platform) now show refused sign-ins on existing accounts as `auth.login_failed` (`details.reason`: `wrong_password` · `locked_out`; `capped: true` on the last one written that hour). The platform log also has `platform.admin_created_cli`.
- **The settings-changed email** names each setting and its key, with yes/no in the reader's language.

### 22.11 Page sizes that changed

| List | Before | Now |
|---|---|---|
| The shopper's statements (`/storefront/me/wallet`, `/me/points`) | default 20 · max 50 | default 10 · max 60 (out of range is brought within, not refused) |
| "My reviews" (`/storefront/me/reviews`) | always 20 | default 10 · `per_page` up to 60 |
| "What can I review" (`/storefront/reviews/reviewable`) | default 20 · max 50 | default 10 · max 60 |
| A product's reviews, account orders | max 50 | max 60 (default 10 as before) |
| Ownership and terms histories on detail screens (and the merchant's terms acceptances) | 50 rows | 200 rows |
| Invoices on the platform's store billing screen, over-limit events | 100 rows | 200 rows |

All of them now follow the `pagination` settings, so read `meta.per_page` instead of assuming a number.

### 22.12 Emails (for awareness)

- **Arabic emails are right to left** (the layout sets `lang` and `dir` from the language).
- **Account security emails** are sent after the change is saved, in the reader's language: password changed (dashboard and platform), password reset (dashboard), two-step sign-in turned on or off, recovery codes regenerated, two-step reset (by the platform, or by a super administrator), a password set by an administrator, and losing or gaining a store's ownership. Changes made by the platform are signed "the platform's team" (the administrator is not named). Nothing to build; expect them in support questions.
- All notifications (and the verification and reset emails) are now queued: they arrive a moment after the action.

### 22.13 Deprecated fields (kept for one release)

| Field | Use instead |
|---|---|
| `Invoice.void_reason` | `void_reason_text` (and `void_reason_code`) |
| `OrderTimelineEntry.note` | `note_text` (and `note_code`, `note_params`) |
| `StoreStatusChange.reason` | `reason_text` (and `reason_label`) |
| `Coupon.max_uses: null` as "no limit" | `max_uses_unlimited` |
| `settings.orders.pending_expires_after_hours`, `settings.shipping.free_over_amount`, `settings.reviews.window_days`, `settings.loyalty.points.expire_after_months` (read and write) | `pending_expiry`, `free_shipping`, `window`, `points.expiry` (22.7) |

### 22.14 Errors and suggested texts

| `code` | HTTP | When | What to do |
|---|---|---|---|
| `idempotency_key_conflict` | 409 | The same `Idempotency-Key` on the same route with a different request | A bug: a key reused for a new action. Make a new key per click |
| `idempotency_key_in_progress` | 409 | The first request with this key is still running | «الطلب لسه بيتنفّذ، استنى ثانية» (Still being processed, wait a moment), then retry with the same key or reload |
| `validation_failed` on `Idempotency-Key` | 422 | A malformed key (8–100 of letters, digits, `_ - : .`) | Send a UUID |
| `conflict` | 409 | Another request created or changed the same thing a moment earlier | «حد تاني لسه عامل ده حالًا. حدّث الصفحة وجرّب تاني» (Reload and try again) |
| `not_found` | 404 | Also a malformed id in the URL | A 404 page |
| `out_of_range` | 422 | A number too large to store | «في رقم أكبر من المسموح» (A number is too large) |
| `validation_failed` on `email` / `slug` | 422 | Sign-up, adding a team member or a platform administrator, with an email (or a slug you sent) taken a moment earlier | Under the field |
| `theme_version_exists` | 409 | Platform: that version number is already uploaded (also when two uploads race) | Ask for another number |
| `validation_failed` on a setting | 422 | Platform: a default above its maximum, or suspension with no warning at all | Under the field |
| `validation_failed` on `settings.contact.phone` / `whatsapp` / `reason` | 422 | Not a real number; `none` / `not_recorded` sent as a close reason | Under the field |

### 22.15 In `types.ts` and `api-client.ts`

**New types:** `PrepaidMethodState`, `ChoosableCloseReason`, `OrderNoteCode`, `FreeShippingSetting`, `PendingExpirySetting`, `ReviewWindowSetting`, `PointsExpirySetting`, `ProductStockTracking`, `VariantStockTracking`, `VariantPriceSource`, `CouponStatus`, `PointsExpiryStatus`, `ReviewReplyStatus`, `PlatformAdminStatus`, `InvoiceVoidReason`, `InvoiceClaimStatus`, `PendingChangeStatus`, `RenewalStatus`, `LapsedPlanStatus`, `OrderLimitOverrideStatus`, `SubscriptionPlanHistoryEntry`, `PaginationPlatformSettings`, `SettingBound`, `PlatformSettingsBounds`, `PlatformSettingsWithBounds`. **Changed:** `ErrorCode` (3 new codes: `out_of_range`, `idempotency_key_conflict`, `idempotency_key_in_progress`; new cases of `conflict`, `not_found`, `theme_version_exists`), `CloseReason` (`none`, `not_recorded`), `HeldReason` (`none`), `AdminOrder` (`prepaid_method`, `close_reason`, `customer.status` and `cod_risk` required), `OrderTimelineEntry` (`close_reason`, `note_code`, `note_params`, `note_text`), `OrderPrepayment` and `OrderStatusInput`, `StoreSettings` (the four mode objects, the old keys `@deprecated`), `ReviewSettings` (`window`), `AdminProduct` and `AdminVariant`, `StorefrontProduct` and `StorefrontVariant`, `Coupon`, `StoreStatusChange` (`reason_label`, `reason_text`, `reopened`), `CreditEntry` and `PointEntry` (`reason_label`), `Referral` (`status_label`), `LoyaltySummary` (`points.expiry_status`), `AdminReview` (`reply_status`), `PlatformAdmin` (`status_label`), `Billing` (`money_visible`), `Subscription`, `Invoice` (`void_reason_*`, `claim_status`, `payable`, `pay` always present), `AccountsPlatformSettings`, `DataPlatformSettings`, `JobsPlatformSettings`, `ThemesPlatformSettings`, `BillingSettings` and `BillingSettingsInput`, `PlatformSettings` and `PlatformSettingsInput` (`pagination`), and the history limits in `PlatformStoreDetail`, `PlatformStoreBilling`, `OverLimitDetail` and the terms acceptances.

**The client:** `withIdempotencyKey(run, { key?, attempts?, delayMs? })` (one key per action, retried with the same key) and `IDEMPOTENT_REPLAYED_HEADER`; an optional `idempotencyKey` last argument on `admin.orders.setStatus`, `returnGoods`, `exchange`, `recordPayment`, `reversePayment` and `admin.products.create`; `createAdminApi({ onIdempotentReplay })`; `platform.settings.getWithBounds()`; `per_page` on `storefront.me.reviews`; `setStatus`'s `reason` is now `ChoosableCloseReason`; and in the core `http.getWithMeta`.

---

## 23. Interface design: 69 ready screens (23 November)

The full visual design is in [`docs/design/`](../design/README.en.md): open `docs/design/index.html` in a browser. It has 31 merchant dashboard screens, 12 storefront screens, 10 for sign-in, sign-up and pricing, and 16 for the platform console. All of them are in both languages and in light and dark, and every screen ends with a box listing the API that feeds it and the special cases drawn.

- **The shared design system:** in `docs/design/assets/souqly.css`. It holds the colours, fonts, spacing and components, and uses logical properties, so it works in both directions unchanged.
- **Attributes CSS cannot switch:** `placeholder`, `aria-label` and `title` follow the language through `data-l10n` in `souqly.js`.
- **The store colour:** it comes from the theme setting `brand.color_primary` into `--shop-accent`.
- **Parts marked "proposal":** they are not in the API yet. The list is in `docs/design/README.en.md`.

---

## 24. Audit wave 2: nothing deleted, every change recorded (23 November)

Wave 2 of the audit, commit `53d5c9f`. **13 new endpoints** (the total is now 307). The rule behind it: **nothing is deleted any more**: DELETE archives, a restore brings it back, and every change lands in an append-only history with who, when and why. **Read 24.2 first** if you started building before it: some answers changed in place.

### 24.1 What's new in a few lines

- **DELETE archives:** products, categories, coupons, reviews, plans and add-ons are archived (or retired), never deleted; products and categories get `restore` and `history` (24.4).
- **Histories everywhere, one shape:** product, category, custom field and customer history, stock movements, order corrections, review and referral history, close-request steps, plan and add-on changes: all `ChangeRecord` (`id, event, from, to, by { type, id, name }, reason, details, at`), every field always present.
- **A stock ledger:** `GET /admin/products/{id}/stock-movements`: every change of stock with its cause; the deltas add up to the stock now (24.4).
- **Custom fields check the rows already stored:** a stricter rule, "required" or a restore answers `409 rules_violated_by_existing` with the counts until you confirm (24.5).
- **Returns:** `restock` is required when marking returned, and the pieces can be put back later, once (24.6).
- **Customers:** unarchive an erased customer, a full history, and an edited address gets a new id (24.7).
- **Platform:** a store can be closed by the platform's own decision, billing runs answer every invoice, the plan impact is worked out in a queued job, and plans and add-ons have a change history (24.9).
- **Storage quota:** a new plan limit `max_media_storage_mb` (24.4).
- **Storefront:** narrower cache tags (D-11) and a choice of countries for verification codes (24.11).

### 24.2 Breaking: what changed in place

> | What | Before | Now |
> |---|---|---|
> | `DELETE /admin/products/{id}` | deleted (soft) | **archived** (`status: "archived"`, `archived_at`, `archived_by`, `archived_note`); answers `200` with the product and `product_archived`. Lists leave archived products out unless `status=archived` or `include_archived=1` |
> | `DELETE /admin/categories/{id}` | deleted | **archived** (`status: "archived"`), answers with the category; hidden from shoppers with its whole branch; lists leave it out unless `include_archived=1`; it cannot be chosen as `category_id` / `parent_id` (422 `fields.category_archived`) |
> | `DELETE /admin/coupons/{id}` | deleted | **archived** (`archive_status`, `status: "archived"`), answers with the coupon; the code stays reserved (422 `fields.coupon_code_archived` on a new coupon); `PATCH` → `409 coupon_archived` |
> | `DELETE /admin/reviews/{id}` (store's own) and the shopper's delete | deleted | **archived** (`archive_status`, `archive.reason`): out of every list and rating, photos kept |
> | `DELETE /platform/admin/plans/{id}` and `/addons/{id}` | deleted | **retired** (`is_active` and `is_public` false), answers with the plan / add-on; `plan_in_use` now also while a subscription points at it (`subscriptions_referencing`) |
> | `PATCH` an address (label or place) | edited in place | the old one is **archived** and the answer is a **new address with a new id**: replace the id you hold. `is_default` alone still edits in place |
> | `POST /admin/orders/{id}/status` with `status: "returned"` | `restock` optional | **`restock` required** (422 without): ask «ترجّع القطع للمخزون؟» (Put the pieces back in stock?) |
> | `POST /admin/orders/{id}/returns` with `reason: "exchange"` | accepted | **422**: use `/exchange` |
> | `variants` on a product PATCH | left-out variants deleted | left-out variants **archived** (D-29); a variant without `id` matches by its options (an archived one comes back); a foreign `id` → 422 on `variants.N.id` |
> | Ledger lines (`CreditEntry`, `PointEntry`) `note` | the stored text | **in the reader's language**, from `note_code` + `note_params` (system notes), or the person's words |
> | `OrderPayment.reason` | the stored text | in the reader's language (`reason_code`: `none` · `data_repair`) |
> | `ReferralStatus` | `pending` · `rewarded` · `void` | also **`cancelled`** and **`superseded`** (never deleted) |
> | `CouponStatus` | five values | also **`archived`** (checked first) |
> | `TimelineEvent` / `OrderNoteCode` | — | also `restocked`, `restock_skipped` / `restocked_later`, `restock_skipped`, `repair_*` |
> | `runBilling` answer | `{ invoice, billing_status }` | `{ invoices[], invoices_count, invoice, billing_status, store_status, forced }` (`invoice` kept one release) |
> | `AdminReview.product.deleted` | the product was deleted | **deprecated**: use `product_status` / `product_archived` |
>
> - Code that switches over these unions with no `default` branch will miss the new values: add them.
> - The earlier null → named values (`prepaid_method: "none"` …) and `pay` always present stay as in 22.2.

### 24.3 New endpoints

| Method and path | Permission | What |
|---|---|---|
| `POST /admin/products/{id}/restore` | `products` | Back as a **draft**; takes a place in the plan again (402). `reason` optional. Takes `Idempotency-Key` |
| `GET /admin/products/{id}/history` | `products.view` | `created` · `status_changed` · `archived` · `restored` · `variant_archived` · `variant_restored`, newest first, paged |
| `GET /admin/products/{id}/stock-movements` | `products.view` | Stock movements, newest first, paged; `?variant_id=` for one variant |
| `POST /admin/categories/{id}/restore` | `products` | Shown again (if its parents are active) |
| `GET /admin/categories/{id}/history` | `products` | `created` · `moved` · `archived` · `restored` |
| `GET /admin/custom-fields/{id}/history` | `custom_fields` | `created` · `updated` · `archived` · `restored` (by `system` for the plan's limit) |
| `POST /admin/orders/{id}/returns/{returnId}/restock` | `orders` | Put a return's pieces back in stock later, once. Takes `Idempotency-Key`. Answers `{ return, order }` |
| `POST /admin/customers/{id}/unarchive` | `customers` | Bring back a customer archived for an erase request; `reason` required |
| `GET /admin/customers/{id}/history` | `customers` | Every change of the record, with `event_label` |
| `GET /platform/admin/plans/{id}/changes` | `catalog` or `stores.*` | Every field changed, with who and why |
| `GET /platform/admin/addons/{id}/changes` | `catalog` or `stores.*` | The same for an add-on |
| `GET /platform/admin/plans/{id}/impact-runs/{runId}` | `catalog` | Where the working-out of a plan change's impact stands |
| `POST /platform/stores/{id}/billing/run` (changed) and `/close` (changed) | `billing` / `stores.manage` | `force` + `reason` for a suspended store; `basis: "platform"` to close without the owner's request |

### 24.4 Products, variants, stock, categories and the storage quota

- **Archive and restore (D-24):** an archived product leaves the storefront and the plan's count; `restore` brings it back as a draft (publish it again with `PATCH status: "active"`). Restoring one that is not archived changes nothing. The archive screen is `list({ status: 'archived' })`.
- **History labels** (the API sends no `event_label` here yet; label locally): `created` «اتعمل» (Created) · `status_changed` «الحالة اتغيّرت» (Status changed) · `archived` «اتأرشف» (Archived) · `restored` «رجع» (Restored) · `variant_archived` «اختيار اتأرشف» (Variant archived) · `variant_restored` «اختيار رجع» (Variant back) · `moved` «اتنقل» (Moved).
- **Stock movements:** `event`: `opening_balance` «المخزون أول ما السجل بدأ» (Stock when the ledger started) · `count` «جرد» (Stock counted) · `manual_adjustment` «تعديل من المتجر» (Adjusted by the store) · `order_placed` «طلب أخده» (Taken by an order) · `order_cancelled` «رجع من طلب ملغي» (Back from a cancelled order) · `order_returned` «رجع من مرتجع» (Back from a return); with `delta`, `quantity_before` / `quantity_after` (null = not tracked), `order_id`, `reason`.
- **Why the stock changed:** send `stock_reason` (text) with a stock change on PATCH; it shows on the movement. On create, `stock_adjustment` / `expected_stock_quantity` → 422 `fields.new_product_stock` (send `stock_quantity` only).
- **New checks:** `compare_at_amount` must be above the price (`fields.compare_at_above_price`); two variants with the same options (`fields.variant_options_duplicate`); stock, prices and positions bounded (`fields.stock_out_of_range` when an adjustment would leave the range). The stock can never go below 0.
- **Variants (D-29):** never deleted; a cancelled or returned order still puts pieces back on an archived variant; if a variant is really gone the timeline says `restock_skipped`.
- **Categories:** `status` (`active` · `archived`), `archived_at`, `archived_by`, `archived_note`. An archived category behaves like a switched-off one for shoppers (its branch is hidden).
- **Storage quota (D-26):** entitlement `max_media_storage_mb` (seeded: free 500, basic 5000, growth 20000, pro 100000); `GET /admin/billing` → `usage.max_media_storage_mb` (megabytes used, archived uploads included). Past it an upload → `402 plan_limit_reached` with `errors { entitlement, limit, used, used_bytes, upload_bytes, plan }`: «مساحة الصور خلصت في باقتك» (Your plan's image storage is full). Nothing is deleted or paused.
- **Safer image addresses:** a URL with `..`, a backslash or `%2e %2f %5c` → 422 `fields.safe_url_path`; an address on our own storage must be under this store's folder (`fields.safe_url_own_storage`).
- **Reviews of archived products:** `AdminReview.product.product_status` and `product_archived`.
- **Newer (audit wave 3, section 25):** product history, stock movements and category history now send `event_label`: show it instead of local labels.

### 24.5 Custom fields: the rows already stored

- **Required fields on PATCH:** a required field sent as `null`, `''` or `[]` → 422 (leaving it out is fine).
- **Stricter rules, "required", or more categories for a required field** while stored rows would break them → `409 rules_violated_by_existing` with `errors.violations`: `rules` (rows whose value breaks the rules) and `required_missing` (rows in the field's categories with no value). **A key is present only when its count is above 0.** Send the same PATCH again with `confirm_existing_violations: true` to save anyway.
- **Restore (owner-approved rule):** restoring checks every stored value against the field as it is now: its rules, and **for a REQUIRED field the rows with no value** (`required_missing`, beside `rules`). Until `confirm_existing_violations: true` is sent it answers `409 rules_violated_by_existing`; a confirmed restore keeps the counts on its history (`details.confirmed_existing_violations`).
- **`errors.missing_filter`:** for product fields, the product list that finds the rows with no value: `/api/v1/admin/products?missing_field={key}` (null for customer fields). Offer «اعرض المنتجات الناقصة» (Show the products missing it) as a link to the products screen with that filter.
- **New filter `GET /admin/products?missing_field={key}`:** the products the field applies to (its categories, archived products included) that hold no value for it; an unknown key → 422 on `missing_field`.
- Suggested dialog: «في {rules} منتج قيمته مخالفة للقواعد، و{required_missing} من غير قيمة. تكمّل برضه؟» ({rules} items break the rules and {required_missing} have no value. Continue anyway?)
- **Archive / restore** take an optional `reason`; the field shows `archived_by` and `archived_note`. History: `GET /admin/custom-fields/{id}/history`.
- **Newer (audit wave 3, section 25):** `errors.violations` now always holds both `rules` and `required_missing` (0 when none).

### 24.6 Orders, returns and money

- **Marking returned:** `restock` is required with `status: "returned"` (`markReturned()` in the client). Orders returned before this have `can_restock: true` on their return.
- **Late restock:** `POST /admin/orders/{id}/returns/{returnId}/restock`, once, only lines that took stock; the return gets `restocked_later { at, by }` and `can_restock: false`, the timeline an entry `restocked` with note «القطع المرتجعة رجعت للمخزون: {pieces}» (Returned pieces put back in stock: {pieces}). Show the button only while `can_restock`.
- **`corrections[]` on the order** (detail): changes of `customer_name`, `shipping_address` or `notes` after the order was placed, oldest first; `from` / `to` hold only the fields changed. Show them under the timeline.
- **Ledger notes in your language:** `note_code`: `exchange_applied` · `returned_goods` · `repair_exchange` · `settles_debt` · `used_before_taken_back`, with `note_params`; `note` is the text to show.
- **Payments:** `reason_code` (`none` · `data_repair`) and `reason` in the reader's language.
- **A whole exchange** moves the referral to the new order (history event `moved`, reason `order_exchanged`).
- **Commission and the health report** read the normal delivery fee kept on the order when it was placed (not shown in the order or quote answers).

### 24.7 Customers and addresses

- **Erase request (D-30):** the customer is archived, marketing goes off and `marketing_consent_lock: "erase_request"`; the team turning marketing on → `409 marketing_consent_locked`. Only the shopper's own consent clears it. The customer comes back by itself on an order they prove (`unarchived_by_order`) or a sign-in (`unarchived_by_sign_in`); marketing stays off.
- **Unarchive:** `POST /admin/customers/{id}/unarchive` with `reason`; not archived for erasure → `409 customer_not_archived` (`errors.archive_reason`); merged → `409 customer_merged`.
- **History:** `GET /admin/customers/{id}/history`: `status_changed` · `trust_changed` · `archived` · `unarchived` · `unarchived_by_order` · `unarchived_by_sign_in` · `merged` · `details_changed` · `marketing_consent_locked`, each with `event_label`.
- **New fields:** `marketing_consent_lock`, `previous_archive_reason` (why it was archived before a merge).
- **Merging** a record that holds credit or points needs the `loyalty` permission (403 `forbidden`, the message says why).
- **Addresses:** an edit of the label or the place answers a new id (24.2).

### 24.8 Coupons, reviews and loyalty

- **Coupons:** `?archived=exclude|only|include`; `archive_status`, `archived_at`, `archived_by`; `PATCH { is_active }` works without the coupons feature (other fields 402). At checkout an archived code is "not found".
- **Reviews:** `?archived=exclude|only|include`; `archive_status` and `archive { reason, reason_label, at, by }` (`withdrawn_by_customer` · `merged_duplicate` · `discarded_by_store`); `history[]` in the detail; `moderated_by` and `reply.by` keep the name at the time.
- **Guest review links** write, upload and report only once the order is delivered or the phone is proven → otherwise `403 review_order_unproven`.
- **A returned purchase** takes its review's reward back (also under `keep_unverified` and `hide`).
- **New store setting `settings.reviews.reports_count_from`:** `delivered_customers` (default) · `verified_customers`.
- **Referrals:** never deleted; `cancelled` and `superseded` count neither in `invited_count` nor the monthly limit; each referral has `history[]` (oldest first) with `event_label` and `reason_label`. `PATCH /admin/store` refuses `referrals.min_order_amount` below twice the friend's discount (422 `fields.referral_minimum_too_low`).

### 24.9 Platform: stores, billing, plans and add-ons

- **Closing (D-04):** `POST /platform/stores/{id}/close { reason, basis }`: `owner_request` (default) as before; `platform` closes it without a request, in any status but closed. Before closing, what is not invoiced yet goes on a last invoice. The owner can ask to close in every status except closed; one open request per store (`409 close_request_open`); withdrawing takes an optional reason (`withdraw_reason`); `events[]` lists every step.
- **What the store owes** gains `uninvoiced_platform_charges { commission_amount, order_overage_amount, message_overage_amount, fee_due_amount, total_amount, currency }`, counted in `nothing_owed`.
- **Billing run:** closed → `409 store_not_operating` (`can_force: false`); suspended → the same with `can_force: true`: offer «فوتر برضه» (Bill anyway) asking for a reason, then send `force: true, reason`.
- **Status:** `PATCH /platform/stores/{id}` is all-or-nothing; paying no longer reopens a store the platform holds.
- **Ownership transfer:** super administrators only (`403 forbidden`); one owner per store (`409 ownership_transfer_conflict`). A new account made owner gets a "set your password" email and can sign in from `access_starts_at` (`403 account_not_yet_active`, `errors.starts_at`). Resetting the owner's two-step sign-in needs a super administrator.
- **Plans and add-ons:** a reason (3+) is required when a price, the currency, the interval, the commission or a policy changes (422 on `reason`); every field changed is in `changes`. DELETE retires. The impact of a lower limit is worked out in a queue: `impact.status` `queued` · `running` · `completed` · `failed`, `counts_ready`, `run { id, stores_total, stores_done … }`; poll `impact-runs/{runId}` until `completed` before showing the counts.
- **Invoices:** `voided_by { type, id, name }` (`none` · `platform_admin` · `merchant` · `system` · `unrecorded`), `settled_by_name`, `claims[]` (every report and its outcome; `escalated` past `billing.claim_max_pause_days`). A refund only on a template licence invoice (`409 refund_not_allowed`).
- **Storefront addresses (`themes.storefront_*_url`):** https and public addresses only; only a super administrator changes them, with a top-level `reason` (3–300); the settings history now has `reason`.
- **Themes:** withdrawing the last released version → `409 theme_version_last_released`; a version stores update through → `409 theme_version_in_chain` (`errors.update_paths`).
- **`GET /health` on production** answers `503 misconfigured` with `errors.problems` while the install is misconfigured.

### 24.10 Store health report (D-25)

- Read from daily figures worked out at `jobs.store_health_at`; days are in `jobs.timezone` (`meta.timezone`); the last `store_health.settle_days` days are recomputed, older ones are final (`meta.settled_through`).
- **New filters:** `base=placed|closed`, `status` (comma separated), `plan`, `currency`, `search`. The comparison is always against the other operating stores (`in_comparison`).
- **New rates:** `returned_goods_rate` (same currency only), `expired_rate` and `exchanged_rate` (shown, never flagged: `flaggable: false`); each rate has `median_percent`.
- **New row fields:** `open_orders`, `closed_orders`, `exchange_created_orders`, `expired_orders`, `exchanged_orders`, `partial_return_orders`, `goods_amount`, `returned_goods_amount`, `in_comparison`, `computed_at`; `meta`: `timezone`, `rate_base`, `filters`, `computed_at`, `settled_through`, `commission_sort` (by currency, then amount), `platform.median_percent`, `settings.settle_days`.

### 24.11 Storefront: cache tags (D-11) and verification codes

- **Revalidation tags are narrower:** `store:{id}` only for whole-store events (theme, theme settings, header or footer published, branding). A product sends `product:{id}`, `grid:store` and `grid:category:{id}` for its category and every one above it; a category change sends `categories:top` and its grids; a move sends the previous category or parent too. `GET /storefront/render` lists the tags each page depends on: tag your cache with them and purge only what you receive.
- **Verification codes:** the store chooses where codes go (`settings.otp.destinations`: `store_country` · `listed` with `allowed_countries`); another country → `422 otp_destination_not_allowed` («مش بنبعت أكواد لأرقام البلد ده» (We do not send codes to this country)). Two requests for one number at once → `429 otp_too_soon`.

### 24.12 New settings

| Where | Key | Default · bounds |
|---|---|---|
| Store | `settings.otp.destinations` · `allowed_countries` · `alert_per_hour` | `store_country` · `[]` (≤ 20 ISO) · 50 (5–100000) |
| Store | `settings.reviews.reports_count_from` | `delivered_customers` · `verified_customers` |
| Platform `accounts` | `passwords.new_owner_invite_minutes` · `ownership.new_owner_delay_hours` | 4320 (60–20160) · 24 (0–168) |
| Platform `orders` | `holiday.max_days` (a store's holiday: `until` required, after today, at most this far; 422 `fields.holiday_too_long`) | 90 (1–365) |
| Platform `data` | `retention.password_reset_days` · `failed_jobs_days` · `preview_token_days` | 2 (1–30) · 30 (1–365) · 90 (7–3650) |
| Platform `jobs` | `store_health_at` · `over_limit_sync_every_minutes` | "01:30" · 60 (15 / 20 / 30 / 60) |
| Platform `store_health` | `settle_days` | 60 (7–365) |
| Platform `billing` | `claim_max_pause_days` (D-22) | 14 (1–90) |
| Platform `messaging` | `sending_timeout_minutes` | 60 (5–1440) |

### 24.13 `Idempotency-Key` on the new routes

- **Added:** `POST /admin/products/{id}/restore` and `POST /admin/orders/{id}/returns/{returnId}/restock`. Same rules as 22.3: one key per click, the same key on every retry (`withIdempotencyKey`).
- The other new writes are safe to repeat by design (restoring something active, archiving something archived, an unarchive: nothing changes or a `409` says so).

### 24.14 Errors and suggested texts

| `code` | HTTP | When | Suggested text |
|---|---|---|---|
| `rules_violated_by_existing` | 409 | Custom field change or restore over stored rows | The dialog in 24.5, with a link from `missing_filter` |
| `coupon_archived` | 409 | Editing an archived coupon | «الكوبون ده متأرشف. اعمل كوبون جديد بكود تاني» (This coupon is archived. Create a new one) |
| `customer_not_archived` | 409 | Unarchive on a customer not archived for erasure | «العميل ده مش متأرشف» (This customer is not archived) |
| `marketing_consent_locked` | 409 | Turning marketing on after an erase request | «العميل طلب مسح بياناته؛ هو بس اللي يقدر يرجّع الرسايل» (Only the customer can switch it back on) |
| `return_already_restocked` | 409 | Late restock done already | «القطع رجعت للمخزون قبل كده» (Already back in stock) |
| `return_nothing_to_restock` | 409 | Nothing left to put back | «مفيش حاجة ترجع للمخزون» (Nothing to put back) |
| `review_order_unproven` | 403 | Guest review link before delivery or phone proof | «تقدر تقيّم بعد ما الطلب يوصلك» (You can review once the order is delivered) |
| `otp_destination_not_allowed` | 422 | A code to a country not allowed | See 24.11 |
| `account_not_yet_active` | 403 | New owner signing in too early | «تقدر تدخل من {starts_at}» (You can sign in from {starts_at}) |
| `ownership_transfer_conflict` | 409 | Two transfers at once | «حصل نقل ملكية في نفس اللحظة. حدّث الصفحة» (Reload) |
| `store_not_operating` | 409 | Billing run on a closed or suspended store | `can_force` decides whether to offer «فوتر برضه» |
| `refund_not_allowed` | 409 | Refund on an invoice that is not a licence | The server's message |
| `theme_version_last_released` / `theme_version_in_chain` | 409 | Withdrawing a version still needed | The server's message; list `errors.update_paths` |
| `plan_limit_reached` (storage) | 402 | Upload past `max_media_storage_mb` | See 24.4 |
| `forbidden` (new cases) | 403 | Merge needing `loyalty`; ownership transfer or owner 2FA reset by a non-super administrator; over-limit choice without `staff`; storefront addresses by a non-super administrator | The server's message |
| `misconfigured` | 503 | `GET /health` on a misconfigured production install | Monitoring only |
| `validation_failed` | 422 | `restock` missing; `reason: exchange` on returns; `missing_field` unknown; `fields.category_archived`, `coupon_code_archived`, `holiday_too_long`, `referral_minimum_too_low`, `safe_url_*`, `compare_at_above_price`, `variant_options_duplicate`, `new_product_stock`, `stock_out_of_range` | Under the field |

### 24.15 In `types.ts` and `api-client.ts`

**New types:** `ChangeActor`, `ChangeRecord`, `ProductHistoryEntry`, `StockMovement`, `StockMovementEvent`, `CategoryStatus`, `CategoryHistoryEntry`, `CustomFieldHistoryEntry`, `RulesViolatedErrors`, `CustomFieldRestoreInput`, `ProductListQuery`, `CustomerChangeEvent`, `CustomerHistoryEntry`, `MarketingConsentLock`, `OrderPaymentReasonCode`, `OrderReturnRestocked`, `LedgerNoteCode`, `ReviewArchiveReason`, `StorageQuotaErrors`, `InvoiceClaimRecord`, `CatalogChangeRecord`, `PlanImpactRunStatus`, `PlanImpactRunInfo`, `PlanImpactRun`, `BillingRunInput`, `BillingRunResult`, `StoreCloseInput`, `StoreOtpSettings`, `ProductionProblem`, `StorefrontCacheTag`. **Changed:** `ErrorCode` (15 new codes), `AdminProduct`, `ProductInput` (`stock_reason`), `Category`, `CustomField`, `OrderNoteCode`, `TimelineEvent`, `OrderPayment`, `OrderReturn`, `OrderReturnInput`, `AdminOrder` (`corrections`), `CustomerAddress`, `Customer`, `Coupon`, `CouponStatus`, `ReferralStatus`, `Referral` (`history`), credit and points lines (`note_code`, `note_params`), `AdminReview` and `AdminReviewFilters`, `Invoice`, `StoreObligations`, `StoreCloseRequest`, `Entitlements` and `Usage` (`max_media_storage_mb`), `PlanImpact`, `StoreHealthRateKey`, `StoreHealthQuery`, `StoreHealthRate`, `StoreHealthRow`, `StoreHealthMeta`, `StoreSettings` (`otp`), `ReviewSettings`, the platform settings groups and `PlatformSettingsInput` (`reason`), `SettingsHistoryEntry` (`reason`).

**The client:** `admin.products.restore`, `history`, `stockMovements`, `delete(id, reason)` (returns the product), `list(ProductListQuery)`, `adjustStock(id, n, reason)`; `admin.categories.restore`, `history`, `list(includeArchived)`, `delete(id, reason)`; `admin.customFields.history`, `restore(id, { reason, confirm_existing_violations })`, `archive(id, reason)`, `update(…, confirmExistingViolations)`; `admin.orders.markReturned`, `restockReturn`, `setStatus(…, restock)`; `admin.customers.unarchive`, `history`; `admin.coupons.list({ archived })`, `delete` (returns the coupon); `platform.stores.close(id, reason, basis)`, `runBilling(id, { force, reason })`; `platform.plans.changes`, `impactRun`, `delete(id, reason)`; `platform.addons.changes`, `delete(id, reason)`.

---

## 25. Audit wave 3: one shape for the logs, the team's own notes and the scheduled jobs (24 November)

Wave 3 of the audit, commit `66dbbb7`. **3 new endpoints** (the total is now 309, see `docs/api/openapi.en.json`). It closes the remaining low findings: shapes made explicit, a conflict reported instead of a silent change, and the platform sees its scheduled jobs. **Read 25.1 first** if you started building before it: some answers changed in place.

### 25.1 Breaking: what changed in place

> | What | Before | Now |
> |---|---|---|
> | An order's `notes` | one `notes` that everyone saw and the team could edit | **`customer_notes`** (what the shopper wrote: shown to them on tracking and in their account) and **`internal_notes`** (the team's own note, dashboard only). Send `customer_notes` instead of `notes` at checkout and on a dashboard order or exchange (`internal_notes` too on the dashboard; ignored from shoppers). `PATCH /admin/orders/{id}` edits **only `internal_notes`** (in any status, recorded in `corrections`); `notes` is no longer read. `PublicOrder` has `customer_notes` only, `AdminOrder` both, and the orders CSV the columns `customer_notes` and `internal_notes`. Stored notes moved: an uncorrected note → `customer_notes`; a note the team corrected → the original in `customer_notes`, the team's text in `internal_notes` |
> | Storefront variant `sku` | sent | **removed** (the merchant's own code; the dashboard's `AdminVariant.sku` stays) |
> | The two audit logs | store: `user`; platform: `admin_id`, `admin_name`, `created_at`; `details` could be null or cut at 4000 bytes | both `{ id, action, subject_id, actor { type, id, name }, details, ip, at }`: `actor.type` `merchant` · `platform_admin` · `system`, `actor.id` a string or null; `details` always an object (`{}` when nothing was sent), kept whole, secrets removed at any depth. The old fields stay **one release** |
> | `GET /storefront/theme` → `brand.logo` | `{ source, media_id, url }`, `url` even for an archived image | gains **`status`** `none` · `active` · `archived` · `missing`; **`url` is null unless `active`**: show no logo then |
> | `GET /health` | `{ status, time, scheduler }` for anyone | `{ status, time, scheduler, problems }`, every field always there: without `X-Health-Token` `scheduler` and `problems` read `"hidden"`; with it the scheduler's runs and `problems: []`. Misconfigured: 503 `misconfigured` with `errors.problems` `"hidden"` or the list. Limited per address (`limits.health`) |
> | A product or category `slug` the merchant sends | taken → renamed silently (`-2`) | kept exactly, or **`409 product_slug_taken` / `category_slug_taken`** with `errors { product_id or category_id, status }` (archived rows keep their slug). Only a slug made from the name gets `-2`, `-3` |
> | `PATCH /platform/settings` on `billing` or `terms` | `reason` optional | **`reason` (3–300) required** when a value really changes (422 `fields.settings_reason_required`); unchanged values, other groups and `dry_run` need none |
> | `PATCH /platform/admins/{id}` with `password` | any administrator with `admins` | **super administrators only** (403 `forbidden`), with `password_reason` (3–500) |
> | `errors.violations` of `409 rules_violated_by_existing` | a key only when above 0 | **both `rules` and `required_missing` always** (0 when none) |
>
> - Code that reads `notes`, `variant.sku`, `user` / `admin_name` or `brand.logo.url` alone must move now; in `types.ts` the old fields are gone or `@deprecated`.
> - Product, category and stock histories now send `event_label` (24.4 said to label them locally): show it.

### 25.2 New endpoints

| Method and path | Permission | What |
|---|---|---|
| `GET /admin/store/settings-history?key=&per_page=` | `settings` | Every store setting changed by `PATCH /admin/store`, newest first, paged: `{ id, key, event: "changed", from, to, by { type, id, name }, reason, details, at }`; `key` is a dotted path (`settings.timezone`), matched exactly |
| `GET /platform/system/jobs` | `system.view` | Every scheduled job: `key`, `description`, `schedule { cron, timezone, every_minutes, daily_at }`, `last_started_at`, `last_finished_at`, `last_status` (`never_ran` · `running` · `succeeded` · `failed`), `status_label`, `last_error` ('' unless failed), `duration_ms`, `next_due_at`, `due_at`, `overdue`. Not paged |
| `GET /platform/system/jobs/{key}/runs?per_page=` | `system.view` | One job's runs, newest first, paged: `run_id`, `status`, `status_label`, `started_at`, `finished_at`, `duration_ms`, `exit_code`, `error`; unknown key → 404. URL-encode the key (it holds `:` and spaces) |
| `GET /platform/audit-log` (changed) | `audit` | New filters `action` (contains, as typed: `%` and `_` are plain characters), `from`, `to` (dates, inclusive) |

### 25.3 New fields

- **`StorefrontProduct.rating_status`:** `enabled` · `disabled`; `rating` is null while disabled. Branch on `rating_status`.
- **Per-variant `compare_at_amount`** (storefront): the product's was-price only when it is above that variant's price, else null. Show the struck-through price for the chosen variant.
- **`normal_shipping_amount` and `normal_shipping_source`** on the quote (storefront and dashboard; always `checkout`) and on `AdminOrder` (`checkout` · `backfilled_from_settings` · `none`): the store's usual fee, beside a fee agreed by hand in `shipping_amount`.
- **The dashboard quote with `use_credit`** needs `loyalty` (403 `forbidden`); `credit_amount` and `credit_balance` are then those of the customer found by `customer.phone`, the same as placing takes.
- **`password_change_required`** in the platform sign-in answer (also in the two-step challenge, before the code, so the panel can say it early), and `PlatformAdmin.password_status` (`chosen` · `must_change`): after a super administrator sets a password the token reaches only `auth/me`, `auth/logout` and `auth/change-password` until it is changed (403 `password_change_required`). Open the change-password screen at once.
- **A store's first status row** is `created` (`from: "none"` → `active`, «أُنشئ المتجر.» / "The store was created."); existing stores got one too. It is the last row of `status_history` (newest first).
- **`event_label`** on product history, stock movements and category history.
- **The platform permission `system.view`** (10 permissions now), in the support and operations presets of new installs.
- **Not in the API:** `review_request_outcome` (why a review request was or was not sent) is internal; there is nothing to show.

### 25.4 What a store may do in some states

- **Suspended for not paying (D-20):** it reads every billing page, `POST /admin/billing/invoices/{id}/claim` (report a transfer) and `POST` / `DELETE /admin/billing/plan-change`. `POST billing/over-limit/keep` → `409 over_limit_keep_waits` (it waits for reactivation); every other write → `403 store_suspended`. Hide the other actions and keep the pay page open.
- **Winding down:** creating products and coupons stays blocked; editing and activating existing ones is allowed. Buying a template licence → `409 store_winding_down` (`errors.store_status`).
- **Suspended or closed:** buying a licence → `409 store_not_active`. On the platform a licence is granted or transferred only to an active store (`409 store_not_active`, `errors { store_id, store_status }`).
- **Closed (platform):** `POST /platform/stores/{id}/addons` and `/overrides` → `409 store_closed` (removing still works). Reopen it first.
- **Exchange orders (D-15):** the new order of an exchange (`exchange_for_order_id`) is never refused by the order-limit policy and never counted in `max_orders_per_month` or its overage. Do not warn about the limit on the exchange form.

### 25.5 Forms and checks

- **Coupon dates:** a date without a time ends at the end of that day, so a one-day coupon has the same date in both fields. The pair in force is checked (what you send over what is stored); an end at or before the start → 422 `fields.coupon_ends_before_start` on the field sent. An open end is allowed.
- **Phone numbers** accept Persian digits (۰–۹) as well as Arabic-Indic and Latin ones: do not strip them in the form.
- **The default address:** exactly one while any exists. `is_default: false` on the current default → 422 `fields.address_default_required`: offer "make another address the default" instead of a switch that turns it off.
- **Product edits from two tabs:** a PATCH merges onto the product as it is when locked; send `expected_updated_at` (the `updated_at` you loaded) to be told instead (`409 product_changed`, `errors.updated_at`). Sales and stock changes move `updated_at` too.
- **Locked theme sections:** a locked section cannot be disabled (422 `fields.theme_locked_disabled` on `sections.N.disabled`); draw its switch disabled with the reason. An oversized template or settings document answers only the size error.
- **Storefront filters:** the values of one custom-field key are de-duplicated and capped at `catalog.custom_fields.max_options` (422 `fields.too_many_filter_values` on `fields.{key}`).
- **Licence screens:** the full invoice (`license.invoice`, and `invoice` in the detail) only for the owner or `settings`; others get `{ id, number, status }` (`InvoiceRef`): show the number and status and hide the amounts.
- **Search:** the template search (catalogue and platform) and the audit-log `action` filter treat `%` and `_` as plain characters.
- **Orders export:** `GET /admin/exports/orders` also takes `needs_closing` and `refund_overdue`, like the list.

### 25.6 New settings

| Where | Key | Default · bounds |
|---|---|---|
| Platform `limits` | `health` (GET /health per address per minute) | 60 (1–10000) |
| Platform `catalog` | `media_register_tries` · `media_register_backoff_seconds` | 3 (1–10) · 60 (1–3600) |
| Platform `data` | `retention.job_runs_days` | 90 (7–3650) |
| Platform `jobs` | `overdue_grace_minutes` · `watch_every_minutes` | 30 (1–1440) · 5 (5 / 10 / 15 / 30 / 60) |

### 25.7 Errors and suggested texts

| `code` | HTTP | When | Suggested text |
|---|---|---|---|
| `product_slug_taken` | 409 | A product slug sent is taken (maybe archived) | «الرابط ده مستخدم لمنتج تاني. اختار رابط غيره» (This address is used by another product. Choose another) |
| `category_slug_taken` | 409 | The same for a category | «الرابط ده مستخدم لقسم تاني. اختار رابط غيره» (This address is used by another category. Choose another) |
| `product_changed` | 409 | `expected_updated_at` is older than the product | «حد عدّل المنتج بعد ما فتحته. حمّله تاني وكرّر تعديلك» (Someone changed it since you opened it. Reload and repeat your change) |
| `over_limit_keep_waits` | 409 | Choosing what stays active while suspended for not paying | «الاختيار ده هيتاح لما المتجر يرجع نشط» (You can choose once the store is active again) |
| `forbidden` (`admin_set_password`) | 403 | Setting another administrator's password without being super | «المشرف العام بس هو اللي يحط كلمة سر لمشرف تاني» (Only a super administrator sets another administrator's password) |
| `forbidden` (`credit_needs_loyalty`) | 403 | Dashboard quote or order with `use_credit` without `loyalty` | «الدفع من رصيد العميل محتاج صلاحية الولاء» (Paying from the customer's credit needs the loyalty permission) |
| `password_change_required` | 403 | Any platform call but me, logout and change-password after a password was set for you | «غيّر كلمة السر اللي اتحطت لك الأول» (Change the password that was set for you first) |
| `store_closed` (`entitlements`) | 409 | An add-on or override on a closed store | «المتجر مقفول: افتحه الأول» (The store is closed: reopen it first) |
| `store_not_active` | 409 | A licence bought, granted or moved for a store that is not active | «المتجر مش نشط دلوقتي، فمينفعش ترخيص قالب» (The store is not active, so no template licence now) |
| `store_winding_down` (`theme_license`) | 409 | Buying a licence while winding down | «المتجر بيقفل: مينفعش تشتري قالب دلوقتي» (The store is winding down: no template purchase now) |
| `validation_failed` | 422 | `fields.coupon_ends_before_start`, `address_default_required`, `settings_reason_required`, `theme_locked_disabled`, `too_many_filter_values`, `domain_under_platform`; `password_reason` missing; `expected_updated_at` on create | Under the field (the server's message) |

### 25.8 In `types.ts` and `api-client.ts`

**New types:** `AuditActor`, `PlatformAuditQuery`, `SlugTakenErrors`, `ProductChangedErrors`, `NormalShippingSource`, `StorefrontLogoStatus`, `RatingStatus`, `ScheduledJobStatus`, `ScheduledJobRunStatus`, `ScheduledJob`, `ScheduledJobRun`, `StoreSettingsChangeEntry`, `StoreSettingsHistoryQuery`, `PlatformAdminPasswordStatus`, `InvoiceRef`. **Changed:** `ErrorCode` (6 new codes), `AuditLogEntry`, `PlatformAuditEntry`, `AdminOrder` (`customer_notes`, `internal_notes`, `normal_shipping_*`), `PublicOrder`, `PlaceOrderInput`, `OrderExchangeInput`, `OrderUpdateInput`, `AdminQuoteInput`, `Quote`, `StorefrontVariant` (no `sku`, `compare_at_amount`), `StorefrontProduct` (`rating_status`), `StorefrontBrand` (`logo.status`), `HealthStatus`, `ProductInput` (`expected_updated_at`), `ProductHistoryEntry`, `StockMovement` and `CategoryHistoryEntry` (`event_label`), `RulesViolatedErrors`, `CustomerAddress`, `CouponInput`, `ThemeLicense` and `ThemeLicenseDetail` (`InvoiceRef`), `PlatformPermission` (`system.view`), `PlatformAdmin` (`password_status`), `PlatformAdminUpdateInput` (`password_reason`), `PlatformSession` and `PlatformTwoFactorChallenge` (`password_change_required`), `StoreStatusChange` (`created`), `OrderExportQuery`, and the settings groups `LimitsPlatformSettings`, `CatalogPlatformSettings`, `DataPlatformSettings`, `JobsPlatformSettings`.

**The client:** `admin.store.settingsHistory`; `admin.orders.updateNotes(id, internalNotes)` (sends `internal_notes`) and `quote(…, { customerPhone, useCredit })`; `platform.system.jobs`, `jobRuns(key)`; `platform.auditLog(PlatformAuditQuery)`; `platform.admins.resetPassword(id, password, reason)`; `platform.settings.updateBilling(billing, reason)`.

---

## 26. Deployment phase 0: kept import files, signed file links and the platform allow-list (25 November)

Phase 0 of the deployment plan (`docs/deployment-plan/`), built on 25 November 2026. **2 new endpoints** (the total is now 311, see `docs/api/openapi.en.json`). Most of the phase is on the server (the container image, object storage, the long queue, JSON logs); what the frontend sees is below. Nothing changed in place: every existing field keeps its shape.

### 26.1 What's new in a few lines

- **A real customer import keeps the spreadsheet** on a private disk, as it was sent (never deleted, never edited: customer data is never anonymised, owner decision 15). The import's answer gains `file`, and the dashboard can list the kept files and get a new link to one.
- **Private files open through signed links** that expire after `security.signed_url_minutes` (15 by default).
- **The platform console can be limited to listed addresses** (`security.platform_allowed_cidrs`), a platform setting only a super administrator changes.
- **Image addresses look the same:** every `url` / `image` field is still a full address. Rows now keep the path and the server adds the media address when it answers, so the host may change (a CDN) without anything to do on your side. Never store or compare the host part.
- **The settings history** gains `details` on every row.

### 26.2 New endpoints

| Method and path | Permission | What |
|---|---|---|
| `GET /admin/customers/import-files?per_page=` | `customers` | The spreadsheets real imports kept, newest first, paged: `CustomerImportFile` `{ id, original_name, size_bytes, rows_total, rows_imported, rows_skipped, status, uploaded_by_user_id, uploaded_by_name, uploaded_at }`. `status` is `kept` (the only state); `uploaded_by_user_id` null = the system. No delete |
| `POST /admin/customers/import-files/{id}/link` | `customers` | No body. A new signed link `{ id, url, expires_at }` (`PrivateFileLink`), for when the import's own link has expired. Each call is in the store's audit log. Another store's file → 404 |

### 26.3 New fields

- **`CustomerImportReport.file`** (`POST /admin/customers/import`): `{ id, status, url, expires_at }`. `status`: `kept` (with a signed `url` working until `expires_at`) · `dry_run` (a preview: nothing kept) · `storage_failed` (the disk refused it; the import itself stands, so do not retry the import). `id`, `url` and `expires_at` are null unless `kept`. A kept file is also an audit-log entry `customers.import_file_kept`.
- **`SettingsHistoryEntry.details`** (`GET /platform/settings/history`): `{ source: "api" | "cli", … }`; for `security.platform_allowed_cidrs` saved from the console also `confirm_own_ip_excluded`, `saved_from_ip`, `saved_from_ip_in_list`; from the server (`admin_name` `system/cli`) `command`, `os_user`, `host`. Rows from before read `{}`. Show "from the server" when `source` is `cli`.

### 26.4 Signed links to private files

- **The address:** `GET /files/{path}?expires=…&signature=…`, outside `/api`, with no token and no `X-Store`: the signature is the key. Open it in a new tab or as a download link (`<a href={url}>`); do not fetch it with the API client or add headers.
- **It works until `expires_at`** (`security.signed_url_minutes`, 15, 1–120). Do not keep the link: get a new one with `POST /admin/customers/import-files/{id}/link` when the merchant clicks "download".
- **Refusals** (the API's envelope, in the request's language, `Cache-Control: no-store`): 403 `forbidden` with the message of `forbidden.signed_url_expired` (an old link: offer "get a new link") or `forbidden.signed_url_invalid` (a changed or cut link); 404 `not_found` when the file is not there.

### 26.5 Platform console: the address allow-list

- **The setting:** `security.platform_allowed_cidrs`, IPv4 / IPv6 addresses or CIDR ranges (`203.0.113.0/24`, `2001:db8::/32`), 0–50 entries, `[]` = anywhere. `meta.bounds` gives it `type: "cidr_list"`. Sent, it replaces the list whole.
- **Who changes it:** a super administrator only (403 `forbidden`, `forbidden.platform_allow_list_super_only`), with a `reason` of 3–300 characters (422 `fields.platform_allow_list_reason` on `reason`). Each entry is checked (422 `fields.cidr`).
- **Not locking yourself out:** a list that leaves out the address you are saving from answers 422 on `security.platform_allowed_cidrs` (`fields.platform_allow_list_excludes_you`, the message names your address). Show it with a confirmation; on yes, send the same body with `confirm_own_ip_excluded: true`.
- **A refused console:** every platform call (sign-in included) from an address outside the list answers 403 `forbidden` with the message of `forbidden.platform_ip_not_allowed` (with `errors.ip`); while the server cannot read the platform settings, 403 `forbidden.platform_settings_unreadable`. Show a full-page message with the server's text, not a sign-in error; retry the second later. The sign-up page's public reads (`plans`, `blueprints`, `terms`, `slug-availability`) are never refused. A team locked out is let in again from the server (`php artisan souqly:platform-allow-list`), which shows in the history as `system/cli`.

### 26.6 New settings

| Where | Key | Default · bounds |
|---|---|---|
| Platform `security` (a new group) | `platform_allowed_cidrs` | `[]` (0–50 entries; super administrator with a reason) |
| Platform `security` | `signed_url_minutes` | 15 (1–120) |
| Platform `security` | `allow_list_refusal_log_seconds` (server log only) | 60 (1–3600) |

### 26.7 Errors and suggested texts

| `code` | HTTP | When | Suggested text |
|---|---|---|---|
| `forbidden` (`signed_url_expired`) | 403 | A private file link past `expires_at` | «اللينك ده خلص. اطلب لينك جديد» (This link has expired. Ask for a new one) |
| `forbidden` (`signed_url_invalid`) | 403 | A changed or cut link | «اللينك ده مش صحيح» (This link is not valid) |
| `forbidden` (`platform_ip_not_allowed`) | 403 | The platform console from an address outside the list | The server's message, on a full page (it names the address) |
| `forbidden` (`platform_settings_unreadable`) | 403 | The server could not read the platform settings | «لوحة المنصة مقفولة دلوقتي. جرّب كمان شوية» (The console is closed for now. Try again shortly) |
| `forbidden` (`platform_allow_list_super_only`) | 403 | Changing the allow-list without being super | «المشرف العام بس هو اللي يغيّر العناوين المسموحة» (Only a super administrator changes the allowed addresses) |
| `validation_failed` | 422 | `fields.platform_allow_list_reason`, `platform_allow_list_excludes_you`, `cidr` | Under the field (the server's message); for `excludes_you` a confirmation |

### 26.8 In `types.ts` and `api-client.ts`

**New types:** `CustomerImportFile`, `PrivateFileLink`, `SecurityPlatformSettings`, `SettingsChangeDetails`. **Changed:** `CustomerImportReport` (`file`), `SettingsHistoryEntry` (`details`), `PlatformSettings` and `PlatformSettingsInput` (`security`, `confirm_own_ip_excluded`), `SettingBound` (`cidr_list`), `ProductionProblem` (`db_role_bypasses_rls`, `media_url_missing`). `ErrorCode` is unchanged (the new messages are under `forbidden`).

**The client:** `admin.customers.importFiles.list(query)` and `admin.customers.importFiles.link(id)`; the allow-list goes through `platform.settings.update({ security: { platform_allowed_cidrs }, reason, confirm_own_ip_excluded })`.

---

## 27. Stored JSON: key order and the NUL character (25 November)

The database now keeps every JSON value of the API (translated names, settings, custom field values, theme documents, permissions, change records) in PostgreSQL's `jsonb` type (owner decision of 25 November 2026, decision log section 39). No endpoint, field or type changed; two things are visible from the frontend.

### 27.1 Keys inside an object may come back in another order

- An object is returned with the same keys and values you sent, but **not always in the same order**: `jsonb` orders an object's keys, shorter keys first, then by their bytes. `{ "en": "Shirt", "ar": "قميص" }` comes back as `{ "ar": "قميص", "en": "Shirt" }`; `{ "colour": "red", "size": "L" }` as `{ "size": "L", "colour": "red" }`.
- **Read keys by name**, never by position (`Object.keys(x)[0]`, `Object.values(x)[0]`, destructuring by order).
- **Compare by content:** a "changed?" check of a form against what came back must compare key by key (or after sorting the keys), never `JSON.stringify(a) === JSON.stringify(b)`.
- **Show lists in an order you choose:** custom field values, a variant's options or a settings group drawn from an object must be ordered by the definition's `position` or another field you control, not by the object's key order.
- **Arrays are not affected:** a list (`images`, `items`, a theme's sections) keeps the order it was saved in.
- A key repeated in one object you send keeps only its last value (it was never meaningful; do not send one).

### 27.2 The NUL character is refused with a 422

- Any text holding the NUL character (code 0; `\u0000` in JSON, `%00` in a URL) is refused before the request does anything: **`422 validation_failed`**, with `errors` naming each field by its path (`name.en`, `custom_fields.colour`, `items.0.note`) and the message `fields.nul_character` under it; `message` is `validation_failed.nul_character`, in the request's language. Before, such a request could fail with `500 server_error`.
- It is looked for in the query string, the JSON body and form fields, at every level, in keys and values. A NUL at the very start or end of a value is removed with the surrounding spaces and passes. The contents of uploaded files are not looked at (an image is binary data); a file's name is.
- A NUL in the URL's own path (a product slug, for example) names nothing: `404 not_found`.
- **What to do:** it comes from text pasted from another program. Remove control characters (`/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g`) before sending, and show the server's message under the field if it still arrives.

### 27.3 In `types.ts` and `api-client.ts`

Nothing new: `validation_failed` was already in `ErrorCode`, and its comment now names the NUL refusal.

---

## 28. Phase 1a: store capabilities and changing the business type (26 November)

Business types plan F-1 (`docs/verticals-plan/`), built on 26 November 2026. A store's business type (blueprint) is now a set of **capabilities** the server enforces, each on or off per store. **6 new endpoints** (with section 29 the total is now 319, see `docs/api/openapi.en.json`). Turning a capability off deletes nothing and hides nothing from exports or the activity log; switching it back on shows everything again.

### 28.1 What's new in a few lines

- **Every store has a list of capabilities** (`CapabilityKey`, 23 keys: `variants`, `coupons`, `offers`, `shipping_zones`, …). A new store starts with its blueprint's preset; a store that existed before got its blueprint's preset plus anything it already used (a variant → `variants`, a coupon → `coupons`, with `source` `migration`).
- **Two are enforced today:** `variants` and `coupons`. The others are `state_only` (`enforcement`): their feature is not built yet, so the state is kept and shown but gates nothing until it is.
- **A capability and the plan are two questions:** the capability says "this business uses it", the plan's entitlement says "this plan pays for it". A feature works only when both say yes; `blocked_by` and the error say which one said no.
- **The team switches capabilities** (the `settings` permission) with a reason, at most `blueprints.capability_toggle_per_day` (20) switches in the last 24 hours.
- **Only the owner changes the business type**, with a preview first, a reason, and at most once every `blueprints.change_cooldown_days` (7) days.
- **The platform** sees and switches a store's capabilities; its switches are not counted in the store's 24-hour limit.

### 28.2 New endpoints

| Method and path | Permission | What |
|---|---|---|
| `GET /admin/store/capabilities` | Any team member | `StoreCapabilities`: `blueprint`, `capabilities[]` (`StoreCapabilityEntry`: `key`, `label`, `state`, `source`, `in_blueprint`, `enforcement`, `entitlement`, `entitlement_state`, `requires`, `blocked_by`, `missing_requirements`, `changed_by`, `changed_at`, `reason`), `toggles { used, limit }` and `blueprint_change { cooldown_days, last_changed_at, available_at, state: clear \| waiting }` |
| `PATCH /admin/store/capabilities` | `settings` | `{ capabilities: { variants: "off", … }, reason }` (3–300) → `StoreCapabilitiesUpdated` (`changes[]` plus the overview), message `capabilities_updated`. A key already in that state is not in `changes` |
| `GET /admin/store/capabilities/history?kind=&capability=&per_page=` | Any team member | Newest first, paged: `kind=capability` (the default) → `CapabilityHistoryEntry` (event `initial` · `switched_on` · `switched_off`, with `source`); `kind=blueprint` → `BlueprintHistoryEntry` |
| `POST /admin/store/blueprint` | The store owner only (403 `forbidden`, `forbidden.blueprint_owner_only`) | `{ blueprint, reason, keep_in_use?, dry_run? }` → `BlueprintChangePreview` (`dry_run: true`, message `blueprint_change_preview`, nothing saved) or `BlueprintChangeApplied` (message `blueprint_changed`) |
| `GET /platform/stores/{id}/capabilities` | `stores.view` | `PlatformStoreCapabilities`: `blueprint`, `capabilities[]` |
| `PATCH /platform/stores/{id}/capabilities` | `stores.manage` | The same body → `PlatformStoreCapabilitiesUpdated`; recorded with `source` `platform`, not counted in the store's toggles |

### 28.3 Changing the business type: preview, then apply

- **Always preview first:** send `dry_run: true` and show the plan (`BlueprintChangePlan`): `capabilities_on`, `capabilities_off`, `kept_on` (left on although the new type lacks them: in use, or needed by one that stays on), `paused_from_view` (data kept but out of the dashboard's view while its capability is off, with how many records), `starter_fields_to_add` and `starter_fields_skipped` (`exists` or `plan_limit`), `default_product_type { from, to }` and `cooldown`.
- **`keep_in_use`** (default `true`) keeps on a capability the new type lacks while the store has its data. Show it as a checkbox, checked.
- **Then apply** with the same body and `dry_run: false`; the answer has the same plan plus `blueprint_change_id`, `starter_fields_added` and the new `overview`.
- **Nothing is deleted:** say so on the screen ("your products, options and coupons stay; what is switched off is only out of view until you switch it back on"). Starter custom fields are added only where the plan has room.
- **The waiting period:** while `blueprint_change.state` is `waiting`, disable the button and show `available_at`.

### 28.4 Changed fields and behaviour

- **`GET /storefront/store`** has `capabilities` (`{ key: "on" | "off" }`): show only what is on; a field of a capability that is off does not apply.
- **`GET /platform/blueprints`:** each business type adds `capabilities`, its preset; show it on the sign-up screen as "what you start with".
- **Coupons off:** on the storefront a code answers `422 coupon_invalid` with `errors.reason` `unavailable` (as on a plan without coupons): hide the coupon box. In the dashboard the coupon screens and a code in a quote or an order answer `409 capability_off`.
- **Options (variants) off:** a new product with variants, or new variants or options on a product, answer `409 capability_off`. The variants a product already has keep selling on the storefront, and their price, stock and SKU stay editable: keep showing them.
- **`capability_off`** carries `errors { capability, state, blocked_by: 'capability' | 'requirement', requires? }`; a refusal by the plan is still `402 feature_not_in_plan`.

### 28.5 New settings

| Where | Key | Default · bounds |
|---|---|---|
| Platform `blueprints` (a new group) | `change_cooldown_days` | 7 (0–90; 0 = no wait) |
| Platform `blueprints` | `capability_toggle_per_day` | 20 (1–200, in a rolling 24 hours) |

### 28.6 Errors and suggested texts

| `code` | HTTP | When | Suggested text |
|---|---|---|---|
| `capability_off` | 409 | A dashboard action on a capability that is off | «الخاصية دي مقفولة في متجرك. بياناتها محفوظة، وتقدر تفتحها من الإعدادات» (This feature is off in your store. Its data is kept; switch it on in settings) |
| `capability_requires` | 409 | Switching on a capability without one it needs (`errors.requires`) | «لازم تفتح {requires} معاها» (Switch {requires} on with it) |
| `capability_required_by` | 409 | Switching off one that another capability still on needs (`errors.required_by`) | «اقفل {required_by} الأول» (Switch {required_by} off first) |
| `capability_toggle_limit_reached` | 429 | More switches than allowed in 24 hours (`errors { limit, used, asked }`) | «غيّرت خصائص كتير النهارده. جرّب بعدين» (You changed many features today. Try later) |
| `blueprint_unchanged` | 409 | The store already has this business type | «ده نوع نشاطك الحالي» (This is already your business type) |
| `blueprint_change_cooldown` | 409 | Changed less than `cooldown_days` ago (`errors.available_at`) | «تقدر تغيّر نوع النشاط تاني من {available_at}» (You can change the business type again from {available_at}) |
| `forbidden` (`blueprint_owner_only`) | 403 | A team member tried to change the business type | «صاحب المتجر بس هو اللي يغيّر نوع النشاط» (Only the store owner changes the business type) |
| `feature_not_in_plan` | 402 | Switching on a capability the plan does not include | «الخاصية دي مش في باقتك» (This feature isn't in your plan), with an upgrade link |

### 28.7 In `types.ts` and `api-client.ts`

**New types:** `CapabilityKey`, `CapabilityState`, `CapabilitySource`, `StoreCapabilityEntry`, `CapabilityToggles`, `BlueprintCooldown`, `StoreCapabilities`, `CapabilityChange`, `CapabilitiesUpdateInput`, `StoreCapabilitiesUpdated`, `PlatformStoreCapabilities`, `PlatformStoreCapabilitiesUpdated`, `CapabilityHistoryQuery`, `CapabilityHistoryEntry`, `BlueprintHistoryEntry`, `BlueprintChangeInput`, `BlueprintChangePlan`, `BlueprintChangePreview`, `BlueprintChangeApplied`, `BlueprintsPlatformSettings`. **Changed:** `Blueprint` and `PublicStore` (`capabilities`), `PlatformSettings` (`blueprints`). **`ErrorCode`** adds `capability_off`, `capability_requires`, `capability_required_by`, `capability_toggle_limit_reached`, `blueprint_unchanged`, `blueprint_change_cooldown`.

**The client:** `admin.store.capabilities()`, `admin.store.updateCapabilities(input)`, `admin.store.capabilityHistory(query)`, `admin.store.changeBlueprint(input)`; `platform.stores.capabilities(id)` and `platform.stores.updateCapabilities(id, input)`.

---

## 29. Phase 1a: the WhatsApp messaging engine (26 November)

Feature F-2 of the business types plan (`docs/verticals-plan/`), built on 26 November 2026. **2 new endpoints**, both for Meta's servers only (the total is now 319). Most of the engine is on the server: a registry of WhatsApp Cloud API templates, delivery statuses and button replies read from Meta's signed webhook, an automatic answer to free text, a daily cap per store, and a separate allowance for marketing messages. What the frontend sees is below. Nothing changed in place.

### 29.1 What's new in a few lines

- **Templates:** every message a store sends goes through a named template at Meta (verification code, review request, order confirmation and its reminder, order update, abandoned checkout), each in a category: authentication, utility or marketing. Its name at Meta is a platform setting. Today the verification code and the review request are sent; the others are ready for the features that will send them.
- **Delivery statuses and button replies** come back from Meta through `POST /webhooks/whatsapp`, signed; a reply counts only from the number the message went to. The server keeps them; no dashboard endpoint shows them yet.
- **Free text** a shopper writes back gets one automatic answer in Arabic and English, at most once a day per number (a platform setting).
- **A daily cap per store:** at most `messaging.per_store_daily_cap` (1000) messages a day, whatever the allowance, to protect the shared number; verification codes are never counted or refused by it.
- **Marketing messages** (the abandoned checkout reminder) are counted apart, against a new plan limit `max_marketing_messages_per_month` (seeded: Free 0, Basic 0, Growth 200, Pro 1000; 0 on any other plan), and refused above it: there is no price for extra marketing messages.

### 29.2 New endpoints

| Method and path | Who | What |
|---|---|---|
| `GET /webhooks/whatsapp` | Meta's servers only | The verify-token handshake when the webhook is set up (`403 webhook_verify_token_invalid`) |
| `POST /webhooks/whatsapp` | Meta's servers only | Statuses and replies, with a valid `X-Hub-Signature-256` (`401 webhook_signature_invalid`); answers `200 { statuses, replies, auto_replies, refused, ignored, failed }`. Limited by `limits.messaging_webhook` (600 a minute per address) |

Never call either from a frontend: they take no token and no `X-Store`, and every refused call is recorded on the platform.

### 29.3 New fields

- **`GET /admin/billing`:** `entitlements` and `usage` add `max_marketing_messages_per_month` (`null` = no ceiling); `messages` adds `marketing_messages_used` and `marketing_allowance`. Show marketing messages as a second line under the message allowance ("Marketing messages: 40 of 200 this cycle").
- **Plans on the platform panel:** `max_marketing_messages_per_month` is a limit like the others and is edited the same way.
- **The platform settings** (`GET /platform/settings`): `messaging` adds `webhook_signed_ref_hours`, `per_store_daily_cap`, `free_text_auto_reply` and `templates.{purpose}.name`; `limits` adds `messaging_webhook`. `meta.bounds` gives each template name `type: "name"` (`{ min, max }`; lower-case letters, digits and `_`).

### 29.4 New settings

| Where | Key | Default · bounds |
|---|---|---|
| Platform `messaging` | `webhook_signed_ref_hours` | 168 (24–720) |
| Platform `messaging` | `per_store_daily_cap` | 1000 (10–100000) |
| Platform `messaging` | `free_text_auto_reply` | `true` |
| Platform `messaging` | `templates.{otp, review_request, order_confirmation, order_confirmation_reminder, order_update, abandoned_checkout}.name` | The purpose's own name (1–512 of `a-z`, `0-9`, `_`) |
| Platform `limits` | `messaging_webhook` | 600 (60–100000) |
| Plan limit | `max_marketing_messages_per_month` | Free 0, Basic 0, Growth 200, Pro 1000 |

### 29.5 Errors and suggested texts

| `code` | HTTP | When | Suggested text |
|---|---|---|---|
| `message_daily_cap_reached` | 429 | The store has sent today's messages (never for a verification code) | «متجرك بعت رسايله المسموحة النهارده. جرّب بكرة» (Your store has sent today's messages. Try tomorrow) |
| `message_allowance_reached` | 402 | As before, and now also a marketing message past `max_marketing_messages_per_month` | As before (section 17); the billing counters tell which allowance is used up |
| `webhook_signature_invalid` · `webhook_verify_token_invalid` | 401 · 403 | Server to server only | Nothing to show |

### 29.6 In `types.ts` and `api-client.ts`

**Changed:** `Entitlements` and `Usage` (`max_marketing_messages_per_month`), `MessageAllowance` (`marketing_messages_used`, `marketing_allowance`), `MessagingPlatformSettings` (`webhook_signed_ref_hours`, `per_store_daily_cap`, `free_text_auto_reply`, `templates`), `LimitsPlatformSettings` (`messaging_webhook`), `SettingBound` (`name`). **`ErrorCode`** adds `message_daily_cap_reached`, `webhook_signature_invalid`, `webhook_verify_token_invalid`. **The client:** nothing new (the webhook is not for the frontend); settings and billing go through the existing calls.

---

## 30. Phase 1a: shipping zones by region (26 November)

Feature F-4 of the business types plan (`docs/verticals-plan/`), built on 26 November 2026. **13 new endpoints** (the total is now 332): 5 for the store's zones, 1 for the storefront's region list, 7 for the platform's regions and couriers' codes. Every store stays in `flat` mode, so a frontend that sends no region keeps working exactly as before; zones mode is the merchant's choice.

### 30.1 What's new in a few lines

- **Regions are platform data** for every country, by ISO 3166-2 code (`EG-C` Cairo, `EG-GZ` Giza …): Egypt's 27 governorates are seeded, Saudi Arabia's 13 regions come with `php artisan geo:seed SA`. A store only sees and sends its own country's active regions.
- **A zone** (`ShippingZone`) is a set of region codes with `fee_amount`, `free_shipping` {`mode` `none` · `over_amount`}, `cod` (`allowed` · `not_allowed`) and `eta` {`mode` `days` · `minutes`, `min`, `max`}. One region in one active zone; at most `limits.max_shipping_zones` (30) active zones. Archived and restored with a reason, never deleted.
- **The mode** is a store setting: `settings.shipping.mode` `flat` (default) · `zones` (needs the `shipping_zones` capability, `409 capability_off` otherwise), and `settings.shipping.unlisted_region` `flat_rate` (default) · `refuse` for a region in no zone.
- **Permissions:** store `shipping` (given to the ready-made order manager and store manager); platform `geo`.

### 30.2 The checkout region field

- Send `shipping_address.region` (a code from `GET /storefront/shipping/regions`) with **both** the quote and the order. In zones mode a storefront order without it is `422` (field `shipping_address.region`), and a quote without it answers `shipping.basis: "region_required"` with the fee left out of `total_amount`: show «اختار محافظتك عشان تشوف الشحن» (Choose your region to see shipping), never a total without shipping.
- Build the picker from `GET /storefront/shipping/regions` and show it only when `mode` is `zones`: each `ShippingRegionOption` has `name_text`, `fee_amount`, `free_shipping`, `eta` and `cod`; `served: "not_served"` → show it disabled. In `flat` mode the field is optional and the fee is the same everywhere (a region sent is still kept on the order).
- The quote's `shipping` (`QuoteShipping`) says where the fee came from (`basis`), the `zone`, `cod` and `eta`: show «التوصيل خلال 2–4 أيام» (Delivery in 2–4 days) from `eta` (`mode: "none"` → nothing), and when `cod` is `not_allowed` don't offer cash on delivery (the order would be `422 payment_method_unavailable_in_zone`).
- A saved address carries `region` (`'unknown'` for those saved before regions): preselect it only when it is a real code, otherwise ask.
- **Dashboard "New order"** (`POST /admin/orders/quote` and `POST /admin/orders`): the same `shipping_address.region`; without one the fee is the flat one (`basis: "team_flat_rate"`), an agreed `shipping_amount` (with `pricing`) is never refused, and cash on delivery is never refused for the team.

### 30.3 New endpoints

| Method and path | Who | What |
|---|---|---|
| `GET /admin/shipping/zones` | `shipping` + capability | `ShippingZoneList`: `mode`, `unlisted_region`, `zones`, the country's `regions` with the `zone_id` holding each, `limit { used, max }`; `?status=active·archived·all` |
| `POST /admin/shipping/zones` · `PATCH /admin/shipping/zones/{id}` | `shipping` + capability | `ShippingZoneInput` (`PATCH`: any field, optional `reason`) → `ShippingZone` |
| `POST /admin/shipping/zones/{id}/archive` · `/restore` | `shipping` + capability | `{ reason }` (3–300) |
| `GET /storefront/shipping/regions` | Public (the store) | `ShippingRegions`: `country`, `mode`, `regions` with each one's fee, free shipping, `eta`, `cod`, `served` |
| `GET` · `POST /platform/geo/regions` · `PATCH /platform/geo/regions/{code}` · `POST .../{code}/archive` · `/restore` | Platform `geo` | The regions of every country, paged; `?code=` adds that region's `history`; `seedable_countries` lists the countries with a data file |
| `GET` · `POST /platform/geo/courier-codes` | Platform `geo` | Couriers' codes per region (`suggested` first); `POST` confirms or rejects one with a reason |

### 30.4 New fields

- **Orders** (`AdminOrder`, `PublicOrder`): `shipping_address.region` (`'unknown'` before regions) and `region_name`; `shipping_fee_basis` (`flat` · `zone` · `unlisted_flat_rate` · `team_flat_rate` · `not_applicable` · `not_recorded`); `shipping_zone` {`id`, `name`, `name_text`} as it was. `AdminOrder` adds `shipping_zone_check` (`matches` · `differs` · `not_applicable`): on `differs` show «العنوان المتصحّح برّه منطقة الطلب؛ سعر الشحن ما اتغيّرش» (The corrected address is outside this order's zone; the fee was not changed).
- **Addresses** (`CustomerAddress`, in both address books): `region`.
- **Store settings:** `settings.shipping.mode`, `settings.shipping.unlisted_region`. **Platform settings:** `limits.max_shipping_zones` (30, 1–100).

### 30.5 Errors and suggested texts

| `code` | HTTP | When | Suggested text |
|---|---|---|---|
| `shipping_region_invalid` | 422 | An unknown region, another country's, or an archived one (`errors.reason`) | «اختار محافظة من القايمة» (Choose a region from the list) |
| `shipping_region_not_served` | 422 | Zones mode, a region in no zone, `unlisted_region: refuse` | «المتجر مش بيوصّل للمحافظة دي لسه» (The store doesn't deliver to this region yet) |
| `payment_method_unavailable_in_zone` | 422 | Cash on delivery in a zone that takes none (storefront only) | «الدفع عند الاستلام مش متاح في محافظتك» (Cash on delivery isn't available in your region) |
| `shipping_region_taken` | 409 | A region of another active zone (`errors.regions`, `errors.zone_id`) | «المحافظة دي في منطقة تانية» (This region is in another zone), with a link to it |
| `shipping_zones_limit_reached` | 409 | `limits.max_shipping_zones` active zones already (`errors.limit`) | «وصلت لأقصى عدد مناطق؛ أرشف منطقة الأول» (Zone limit reached; archive one first) |
| `shipping_zone_state` · `shipping_zone_eta_invalid` | 409 · 422 | Archiving an archived zone or restoring an active one · `eta.min` above `eta.max` | Reload · «أقل مدة لازم تبقى أصغر من أكبر مدة» (The shortest time must be below the longest) |
| `geo_region_exists` · `geo_region_state` · `geo_region_code_invalid` · `geo_region_not_found` | 409 · 409 · 422 · 422 | Platform panel only | Show the message |

### 30.6 In `types.ts` and `api-client.ts`

**New types:** `ShippingFeeBasis`, `ShippingZoneRef`, `ShippingEta`, `QuoteShipping`, `ShippingRegions`, `ShippingRegionOption`, `ShippingZone`, `ShippingZoneList`, `ShippingZoneInput`, `GeoRegion`, `GeoRegionChange`, `GeoRegionList`, `CourierRegionCode`. **Changed:** `StoreSettings.shipping` (`mode`, `unlisted_region`), `Address` (`region`, `region_name`), `CustomerAddress` (`region`), `Quote` (`shipping`), `AdminOrder` (`shipping_fee_basis`, `shipping_zone`, `shipping_zone_check`), `PublicOrder` (`shipping_fee_basis`, `shipping_zone`). **`ErrorCode`** adds the eleven codes above. **The client:** `storefront.shippingRegions()`, `storefront.quote(items, { region })`, `admin.shipping.{zones, createZone, updateZone, archiveZone, restoreZone}`, `admin.orders.quote(items, { region })`, `platform.geo.{regions, createRegion, updateRegion, archiveRegion, restoreRegion, courierCodes, decideCourierCode}`.

---

## 8. What isn't in the API yet

Don't build on it for now:

- **In reviews:** importing or exporting reviews · reviewing the whole order or the store itself (products only) · video with reviews · telling the customer why their review was rejected (the reason is for the team only) · the merchant editing or deleting the customer's words (intentional) · more than one reply per review, or the customer replying to the reply · sorting the dashboard list by anything other than newest · removing a single photo from a customer review · an OTP code for a guest before reviewing (the order link is the key; since November 20 it reaches only its own order's reviews, and an account holder signs in) · requesting a review again for an order that was already asked (an order whose customer has no email is marked as asked) · filtering `reviewable` by a single product or a single order for a customer logged in to their account (the list is paginated only; see 13.5). And the WhatsApp reminder and all review emails **haven't been tested against a real service** yet

- Online payment (currently cash on delivery only). Recording a deposit exists (section 4, Orders → "Prepaid"; summary in section 12) but it is **recording only**: the merchant receives the money outside the platform, and there is no way to require the customer to prepay from the storefront
- Editing an order's items, discount or delivery price after it is created. (Recording that money owed as a refund has actually been refunded **was built** on November 20: section 16.2.) (Partial returns and exchanges **were built** in wave 2: section 17.2.)
- **Known limits in wave 2:** checkout consent is recorded with channel `checkout`, but nothing sends marketing messages with the unsubscribe link yet (the link is ready in `unsubscribe_token`); bringing a customer back from the archive **was built** in audit wave 2 (section 24.7); and `data.retention.message_log_days` has a minimum of 30 while a cycle can be 31 days (included messages pruned on day 31 drop out of the count; billed ones are protected). And everything about privacy needs a legal review (Law 151 of 2020)
- Actually sending the code over WhatsApp (the driver is written but hasn't been tested against the real API), and sending SMS
- Logging in with a code without a password, and a customer deleting their own account
- **In roles:** a "view only" permission (each permission still covers viewing and editing its section: 13 in the store and 11 in the platform) · moving everyone holding a role to another role in one click (deleting requires changing them one by one) · deleting a platform admin account (disabling only) · inviting an admin by email · a role change interrupting a call already in progress (it applies from the member's next call)
- Inviting a staff member by email (the store owner sets their password for now). (Ready-made roles **have been built**: section 14). And deleting a staff member for good: deliberately not there, deactivation replaces it (section 16.4)
- Enforcing email verification before use
- Showing a custom field conditionally on another field's value
- Carriers, and several shipping methods in one zone (express, pickup). (Shipping zones by region **were built** on 26 November: section 30)
- WhatsApp notifications, a custom domain from the dashboard, detailed reports
- **WhatsApp to shoppers (since 26 November, section 29):** the engine is on the server (templates, delivery statuses, button replies, the automatic answer), but nothing sends an order confirmation, an order update or an abandoned-checkout reminder yet, and no dashboard endpoint shows a message's delivery status or the replies
- Customer tiers, topping up credit with money, and notifying the customer about points about to expire
- Paying platform invoices online (currently a manual transfer confirmed by the platform admin), buying add-ons from the merchant dashboard (only the admin adds them), and the electronic tax invoice
- Translating values stored in the database (payment notes, saved invoice lines): they keep the language they were written in (section 18)
- **In themes (section 20):** the visual editor itself (its API is built since phase B: 20.13) · the catalogue, preview-before-adding and platform screens themselves (their API is built since phase C: 20.23 to 20.27) · the purchase, licence and report screens themselves (their API is built since phase D: 20.32 to 20.38), paying for a template online (a manual transfer, like every invoice) and the system returning a refund's money (it records it only) · the update and migration-report screens themselves (their API is built since phase E: 20.44 and 20.45), a list of release notifications, and an update that publishes by itself (the merchant always publishes the new theme) · image sizes (`variants` stay `[]`) · category images in the media library (products have `image_media_ids` since phase B, but both keep their addresses) · resolved content for sections other than `productGrid` and `categoryList` (the rest read their references from `data`) · a theme following the store's branding for anything beyond the logo and the primary colour (`logo_source`, 20.8 and 20.46)
