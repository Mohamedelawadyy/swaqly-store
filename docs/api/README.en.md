# API documentation (OpenAPI · Postman · curl)

The Arabic version: [README.md](README.md), line for line the same.

Everything in this folder is generated from the code itself, so it always describes the API as it is. Do not edit the generated files by hand.

## What is here

| File | What it is |
|---|---|
| `openapi.en.json` · `openapi.ar.json` | The OpenAPI 3.1 document, in English and in Arabic (paths, field names and error codes stay as they are) |
| `souqly.postman_collection.en.json` · `.ar.json` | Postman collections (v2.1): one folder per group, every request with its headers and an example body |
| `souqly.postman_environment.json` | A Postman environment for the local server |
| `curl.en.md` · `curl.ar.md` | A ready curl command for every endpoint, line for line the same in both languages |
| `translations.ar.php` | The Arabic of the text that comes from the code (summaries, descriptions, groups, fields). The only file here edited by hand |

## Opening the documentation in the browser

1. Start the server: `php artisan serve`.
2. Open `http://localhost:8000/docs/api` (Arabic: `http://localhost:8000/docs/api?lang=ar`).
3. The JSON document: `http://localhost:8000/docs/api.json` (or `?lang=ar`).
4. "Try It" sends real requests: paste a token from `POST /auth/login` (or the platform's or a shopper's) into the authentication box.

Access is a setting: `API_DOCS_ENABLED` in `.env` (`config/scramble.php`, `docs_enabled`). It is on by default only when `APP_ENV=local`; anywhere else the pages answer `404` until it is set to `true`. The document holds no secrets, but it maps every endpoint, so production keeps it closed unless decided otherwise.

## Importing into Postman

1. Postman → Import → choose `souqly.postman_collection.en.json` (or `.ar.json`) and `souqly.postman_environment.json`.
2. Choose the "Souqly (local)" environment; change `base_url`, `store` and `locale` there if needed.
3. Send a sign-in request: "Sign in" (dashboard), "Administrator sign-in" (platform) or "Shopper sign-in" (storefront). Its script keeps the token in `{{token}}`, `{{platform_token}}` or `{{customer_token}}`, and the other requests use it.
4. Requests where a shopper's token is optional carry a disabled `Authorization` header: turn it on when signed in.

The collection's variables: `{{base_url}}`, `{{token}}`, `{{platform_token}}`, `{{customer_token}}`, `{{store}}`, `{{locale}}`, `{{device_id}}`.

## Headers and errors worth knowing

- **`Idempotency-Key`** (optional, 8 to 100 letters, digits, `_`, `-`, `:` or `.`; otherwise 422): on creating an order (`POST /admin/orders` and storefront checkout, each with its existing order-based replay) and on `POST /admin/orders/{id}/status`, `/returns`, `/exchange`, `/payments`, `/payments/{paymentId}/reverse`, `/returns/{returnId}/restock`, `POST /admin/products` and `POST /admin/products/{id}/restore`. On these eight merchant routes the first successful answer is kept for `data.retention.idempotency_hours` (24 to start); the same key on the same route gets that answer again with the header `Idempotent-Replayed: true`, without running the action. The same key with a different request: 409 `idempotency_key_conflict`; while the first is still running: 409 `idempotency_key_in_progress`. An answer that was not a success is not kept. Without the header nothing changes.
- **409 `conflict`:** two requests collided on a unique value; reload and try again. Uploading a theme version that another request has just uploaded: 409 `theme_version_exists`.
- **`DELETE` archives, it does not delete:** on products, categories, coupons, reviews and custom fields the answer is 200 and the record is archived (who, when, reason), and a `restore` route (or `unarchive` for customers) brings it back; on platform plans and add-ons `DELETE` retires. Lists leave archived records out unless asked (`?archived=exclude|only|include`, or `include_archived=1`).
- **New 409 codes:** `coupon_archived`, `customer_not_archived`, `customer_merged`, `marketing_consent_locked`, `close_request_open`, `ownership_transfer_conflict`, `return_already_restocked`, `return_nothing_to_restock`, `rules_violated_by_existing` (send again with `confirm_existing_violations: true` to save anyway), `store_not_operating.closed` and `store_not_operating.suspended` (billing run; `force: true` with a reason for a suspended store), `plan_in_use`, `addon_in_use`, `refund_not_allowed`, `theme_version_last_released`, `theme_version_in_chain`, `product_slug_taken` (`errors.product_id`, `status`) and `category_slug_taken` (`errors.category_id`, `status`) for a slug the merchant sent that is already used (archived records keep theirs; only a slug the server makes gets `-2`, `-3`), and `product_changed` (with the current `updated_at`) when `PATCH /admin/products/{id}` sends an `expected_updated_at` that no longer matches.
- **402 `plan_limit_reached`** also answers an upload above the plan's media storage (`max_media_storage_mb`), with `errors.limit`, `used`, `used_bytes` and `upload_bytes`.
- **`GET /api/v1/health`** is public and answers `{status, time, scheduler: "hidden", problems: "hidden"}`. With the header **`X-Health-Token`** equal to `HEALTH_TOKEN` (`tenancy.health_token`), `scheduler` is `{last_run_at, failed[{command, at, exit_code}]}` and `problems` a list. It answers 503 `misconfigured` when `APP_ENV=production` and the production settings are incomplete, with `errors.problems` `"hidden"` or, with the token, the list (`php artisan souqly:check-production` lists the same problems). Its request limit is the setting `limits.health` (60 a minute).
- **403 `password_change_required`:** a platform administrator whose password was set by a super administrator signs in with `password_change_required` and, until changing it, may call only `auth/me`, `auth/logout` and `auth/change-password`.
- **Reason on billing and terms settings:** `PATCH /platform/settings` needs `reason` (3 to 300 characters) when a billing or terms setting really changes; otherwise 422 `fields.settings_reason_required`. Other groups, unchanged values and dry runs need none.
- **404 `not_found`** also answers a malformed id in the URL, and **422 `out_of_range`** a number too large to store.
- **`Cache-Control: no-store`** on every request with a bearer token, on `admin/*` and `auth/*`, on the platform paths except plans, blueprints, terms and slug availability, and on the storefront's `me`, `auth`, `orders/*`, `unsubscribe/*` and `reviews/reviewable`; refusals (401, 404) carry the security headers too. Do not cache these answers.
- **`meta.bounds`** in `GET` and `PATCH /platform/settings`: `{type, min, max}` or `{options}` for each key.

## Swagger UI, Insomnia and other tools

- Swagger Editor (editor.swagger.io): File → Import file → `openapi.en.json`.
- Insomnia, Hoppscotch, Stoplight and code generators read `openapi.en.json` (or `openapi.ar.json`) directly.
- To generate a client: `npx @openapitools/openapi-generator-cli generate -i docs/api/openapi.en.json -g typescript-fetch -o client` (a tool outside the project).

## Regenerating

```bash
php artisan api-docs:export          # writes every file in this folder
php artisan api-docs:export --check  # only checks; writes nothing
```

The command fails, writing nothing, while an Arabic translation is missing or out of date. The entries to fill in are then written, ready to paste, to `storage/app/private/api-docs-missing.ar.php`; fill in the Arabic and move them into `translations.ar.php`.

## Keeping it in step with the code

- **A new endpoint:** give its controller method a PHPDoc whose first line is a short summary ("Create a coupon."); the paragraph after it becomes the description. The validation rules (`$request->validate()` or a Form Request) become the parameters and the body by themselves; a comment above a rule becomes its description.
- **Validation in a helper method or service:** Scramble does not follow it. Describe the fields on the controller method with `#[BodyParameter(...)]` or `#[QueryParameter(...)]` (as on the coupons and addresses).
- **A new path prefix:** add it to a group in `app/Support/ApiDocs/ApiTags.php`, otherwise the tests fail.
- **Then:** `php artisan api-docs:export`, fill in the Arabic it asks for, and run it again.
- `tests/Feature/ApiDocsTest.php` fails when a route is not documented, when the committed files are behind the code, when an Arabic translation is missing, stale or no longer used, or when the docs pages open while the setting is off.

## How it is built

- [dedoc/scramble](https://scramble.dedoc.co) reads the routes, the validation, the resources and the thrown `ApiException`s (`config/scramble.php`).
- `app/Support/ApiDocs/Scramble/` adds what Scramble does not read by itself: resolved resources, paginated lists, `ApiException` error codes, each endpoint's group, token, permission, plan feature and request limit.
- `app/Support/ApiDocs/ApiDocs.php` finishes the document: the response envelope, one error response per status listing its codes, the common headers (`Accept-Language`, `X-Store`, `X-Device-Id`, `Idempotency-Key`), the introduction and the table of every error code (from `lang/{ar,en}/errors.php`), and the Arabic.
- `PostmanCollection.php` and `CurlGuide.php` make the other files from the finished document, in PHP, with nothing to install.

## Where inference is weak

- Answers built in private helper methods (`present()`, `detail()` …) are documented as the envelope with `data` described as not inferred: see the matching type in `docs/frontend/types.ts` and the hand-written reference `docs/technical/en/03-api-reference.md`.
- Error codes thrown deep inside services (checkout, billing) are not listed per endpoint; they are all in the error-code table in the introduction.
- `PATCH /admin/custom-fields/{id}`: its rules depend on the field's type, so its body is described by attributes.
