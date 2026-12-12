# Review of the frontend implementation plan (version 3.0) against the current backend

## 0. About this document

| Item | Value |
|---|---|
| Document reviewed | "Souqly — Frontend implementation plan and store architecture", version 3.0, 20 November 2026 |
| Backend state at review time | Repository at commit `b818383`: technical documentation release 22, business document 1.12, 209 endpoints, 460 tests passing on SQLite and PostgreSQL |
| Audience | Both partners: the project owner (backend and decisions) and the frontend developer |
| Purpose | Assess the plan, check it against what the backend actually provides, and give specific, actionable recommendations |
| Note, 21 November 2026 | Sections 4 and 7 say pages, themes, templates, licences, the media library, preview and cache refresh do not exist in the backend. They are now built: the themes plan (`docs/themes-plan/`), phases A to E, commits `45c1be4`, `eb15d27`, `ac67787`, `f095d16` and `9095523` (292 operations, 555 tests). The review itself is kept as written on 20 November |
| Note, 22 November 2026 | Audit wave 1 (commit `cba8e98`) changed what the frontends must do; sections 6.2, 6.3, 6.4 and 6.10 are updated for it: `Idempotency-Key` on the merchant's money and status actions and on creating a product, the 409 conflict and idempotency errors, named states instead of null, `meta.bounds` for settings forms, page sizes as settings, and `no-store` on private responses |

**Version history:** 1.0 — 20 November 2026 — first review. 1.1 — 21 November 2026 — a note in section 0: the backend for sections 4 and 7 is now built (the themes plan, phases A to E). 1.2 — 22 November 2026 — audit wave 1 (commit `cba8e98`): `Idempotency-Key` on the merchant's money and status actions and on creating a product, handling the 409 conflict and idempotency errors, named states instead of null, `meta.bounds` for settings forms, page sizes as settings, and no client caching of private responses (sections 0, 6.2, 6.3, 6.4 and 6.10). 1.3 — 23 November 2026 — audit wave 2 (commit `53d5c9f`): archive and restore flows in place of deleting, history screens, the new 409 codes, `Idempotency-Key` on the new idempotent routes, the storefront's cache tags, the store health report's filters, and confirming saved records that break a custom field's rules, with the missing-value filter (sections 6.2, 6.4, 6.5 and 6.10). 1.4 — 23 November 2026 — audit wave 3: a merchant's slug is kept or refused with 409 `product_slug_taken` or `category_slug_taken`, a product edit can send `expected_updated_at` to warn of a concurrent edit (409 `product_changed`), and platform administrators may be required to change their password (sections 6.2 and 6.3); order notes split into `customer_notes` and `internal_notes`, a store settings history screen, a scheduled jobs screen for platform administrators, and a reason on billing and terms settings (section 6.10); the public health check hides its scheduler and problem fields without `X-Health-Token` (section 6.11).

## 1. Executive summary

**Overall verdict:** the plan is architecturally sound and fits the project; we rate it 8 out of 10. The technology choices are right, separating the storefront from the dashboards is correct, and treating pages as versioned data documents is the right way to serve thousands of stores from one application.

**Top five recommendations:**

1. **Build the merchant and platform dashboards before the visual builder and templates.** Our first segment is social-media sellers on cash on delivery; their first need is managing orders, money and returns, all of which the backend already provides and which only wait for screens.
2. **Rely on the API documentation that already exists** (OpenAPI, the Postman collection, the types file and the API client) instead of writing types by hand, and generate the `api-types` package from it.
3. **Agree the pages-and-themes contract before building anything on it**, because the backend has none of it today, and it is a large piece of backend work that needs its own plan.
4. **Close the operational gaps in the plan:** the cart, the shopper session in Next.js, hosting and custom domains, cache refresh when a price or stock changes, and both languages in the same page.
5. **Apply the project's standing rules to pages and templates:** every number a changeable setting, every state named, every publish or rollback recorded, and no permanent deletion.

## 2. The plan as we understood it

- **Three applications in one repository:** the merchant dashboard and the platform dashboard in React, Vite and TypeScript, and the storefront in Next.js (App Router) rendered on the server.
- **One storefront application for every store:** it finds the store from the domain, fetches the published page and renders it on the server.
- **The page document:** versioned JSON describing sections and their properties, holding references to commerce data rather than copies of it.
- **A component registry:** maps each section type to a known component and safely refuses any unsupported type.
- **A visual builder:** Puck Core after a short trial, behind an adapter that keeps the storefront independent of the library, with a custom builder as the fallback.
- **Free and paid templates:** each store gets its own copy of a template, with licences and upgradable versions.
- **The publishing cycle:** draft, then protected preview, then publishing a fixed revision, then refreshing the cache.
- **SEO and performance:** metadata per page, a sitemap per domain, and Core Web Vitals targets measured after launch.
- **Delivery order:** foundation, then storefront, then document and renderer, then builder, then templates, then completing the two dashboards.

## 3. Strengths

| Point | Why it matters |
|---|---|
| Storefront (server-rendered) separate from the dashboards (single-page applications) | The storefront needs indexing and speed, the dashboards do not, so each gets the right tool |
| One storefront application for all stores | Matches the backend exactly: the backend finds the store from its subdomain or verified custom domain |
| Page documents keep references, not prices | Agrees with our rule: the server is the source of truth for prices, stock and orders |
| A version number on every section and on the document | Lets sections evolve without breaking thousands of published pages |
| No code or styling from merchants | Closes the door on cross-store script injection |
| An adapter around Puck and a fallback if it fails | Avoids lock-in to one library |
| The builder is never loaded on shopper pages | Protects storefront speed |
| Reserved paths that cannot be used as page slugs | Prevents merchant pages from clashing with system pages |
| Measurable performance targets, admitting the framework alone is not enough | Realistic thinking |

## 4. The plan checked against the current backend

| What the plan assumes | State in the backend | What is needed |
|---|---|---|
| Finding the store from the domain | **Exists**: subdomain, verified custom domain, and the `X-Store` header for the central host | Nothing; hosting only (section 6.6) |
| Products, categories, filters and reviews | **Exists**: the complete storefront endpoints | Nothing |
| The cart | **Not a service**: the backend prices a basket with `POST /storefront/checkout/quote`, then creates the order | A cart in the browser (section 6.5) |
| Shopper accounts, orders and loyalty | **Exists**: sign-up, sign-in, verification codes, addresses, orders, points and wallet | Nothing |
| Pages and their revisions | **Does not exist** | New backend work (section 7) |
| Themes, templates and licences | **Does not exist**; a store has only a logo and a primary colour today | New backend work |
| A media library with ids | **Partial**: an image upload endpoint exists, but product images are stored as URLs | A per-store media library with ids and sizes |
| Collections | **Do not exist**; only categories exist | A decision: use categories, or build manual and smart collections |
| Protected preview, publishing and cache refresh | **Does not exist** | New backend work with a notification to the storefront on publish |
| A documented API contract | **Exists and complete**: OpenAPI in Arabic and English, Postman, curl examples, a types file and an API client, and a test that keeps it in step with the code | Use it directly (section 6.2) |
| Messages in the user's language | **Exists**: every message in Modern Standard Arabic or English, following `Accept-Language` | Send the interface language with every request |
| Permissions | **Exists**: roles and effective permissions returned by `/auth/me` | Build the interface from the permissions |

## 5. Observations and risks

Ordered by severity:

1. **(High) The order of the phases.** The dashboards are phase six, after the builder and templates. A merchant cannot run a store without order management, nor can the platform run without store and billing management. The builder adds value; it is not a precondition for operating.
2. **(High) Backend work is not accounted for.** Pages, revisions, themes, templates, licences, media, publishing and preview do not exist. The plan rightly calls them "proposed requirements", but its schedule does not reflect that phases 3 to 5 depend on them.
3. **(Medium) An outdated reference.** The plan cites business document 1.1; the current one is 1.12, with two waves of owner decisions and the language feature. It also says it will not generate an API client until OpenAPI is verified; that documentation now exists and is tested.
4. **(Medium) Operational gaps:** the cart, storing the shopper's token, the required headers, hosting with domains and certificates, and refreshing the cache when a price or stock changes.
5. **(Medium) Language in the page document.** The plan gives each page one language, while the backend stores commerce text as one field holding Arabic and English. One pattern for both avoids duplicate pages.
6. **(Low) No time estimates or team size.** Progress is hard to track and delays hard to spot early.
7. **(Low) The paid-template policy is undecided.** The plan admits it; it needs a business decision before phase five.

## 6. Detailed recommendations

### 6.1 Proposed order of phases

| Phase | Deliverable | Relative size |
|---|---|---|
| 1. Foundation | Repository, strict TypeScript, design tokens, types generated from OpenAPI, the API client, tests and continuous integration | Small |
| 2. Core storefront | Home, product, category, cart, checkout, order tracking and shopper account, with one well-designed fixed template | Medium |
| 3. Core merchant dashboard | Sign-in and two-step sign-in, orders with the money record and returns, products and stock, customers, team and permissions, settings, billing | Large |
| 4. Core platform dashboard | Stores and their states, plans, invoices and payments, settings and their history, administrators and roles, the store health report | Medium |
| 5. Document and renderer | Section registry, page document, dynamic routes, SEO, first templates | Medium |
| 6. Builder | A Puck trial with acceptance criteria, then the builder, preview, publishing and revisions | Large |
| 7. Templates | The catalogue, the store's own copy, and licences under the agreed policy | Medium |

The backend builds pages and themes in parallel with phases 3 and 4, so they are ready by phase 5.

### 6.2 The data contract

- **One source for the contract:** `docs/api/openapi.en.json`, generated from the code and tested to include every endpoint.
- **Type generation:** the `api-types` package is generated from that file (for example with `openapi-typescript`) on every build, never written by hand.
- **What the documentation cannot infer:** about fifty responses whose data shape is not inferred automatically; `docs/frontend/types.ts` is their reference until the documentation improves.
- **Contract tests:** mock data in frontend tests is generated from the same file, so any mismatch fails the build.
- **Errors:** show `message` as it is, since it arrives in the user's language, and base decisions only on `code` and `errors.reason`, never on the text.
- **Conflicts and ids:** 409 `conflict` means two saves collided on a unique value (two requests at the same moment); reload the data and let the user try again. 409 `theme_version_exists` is the same for uploading a theme version. A malformed id in the URL answers 404 `not_found`, like a missing one, and a number too large for the database answers 422 `out_of_range`. A plan limit reached by a parallel request answers 402 as usual.
- **Archive, not delete:** `DELETE` on a product, category, coupon or review archives it (the answer is 200 with a message such as `product_archived` or `coupon_archived`), and the record can be brought back: `POST /admin/products/{id}/restore` (back as a draft, 402 when the plan has no room), `POST /admin/categories/{id}/restore`, `POST /admin/media/{id}/archive` and `/restore`, the custom fields' archive and restore, and `POST /admin/customers/{id}/unarchive` (with a reason). Lists leave archived records out unless asked (`?archived=exclude|only|include` for coupons and reviews, `include_archived=1` or `status=archived` for products, `include_archived=1` for categories). Product variants are archived, not removed, and an archived category cannot be chosen (422 `fields.category_archived`). On the platform side, `DELETE` on a plan or add-on retires it. The interface says "archive" and "restore", never "delete".
- **New 409 codes** to handle by `code`: `coupon_archived`, `customer_not_archived`, `customer_merged`, `marketing_consent_locked`, `close_request_open`, `ownership_transfer_conflict`, `return_already_restocked`, `return_nothing_to_restock`, `rules_violated_by_existing` (section 6.10), `store_not_operating.closed` and `store_not_operating.suspended`, `plan_in_use`, `addon_in_use`, `refund_not_allowed`, `theme_version_last_released`, `theme_version_in_chain`, `product_slug_taken` (with `product_id` and `status`), `category_slug_taken` (with `category_id` and `status`) and `product_changed`. Each comes with its message in the user's language; show it and reload the record.
- **Slugs:** a slug the merchant types is kept as it is or refused with 409 `product_slug_taken` or `category_slug_taken` (an archived record keeps its slug, so the answer's `status` may be `archived`); show the error on the slug field and let the merchant choose another. Only a slug the server makes from the name gets `-2`, `-3`.
- **Concurrent edits:** the product form sends the `updated_at` it loaded as `expected_updated_at` on `PATCH /admin/products/{id}`. If someone else changed the product since (sales and stock changes count too; compared to the second), the answer is 409 `product_changed` with the current `updated_at`: warn the user, reload the product and let them apply their edit again. Without the field the save goes ahead as before.
- **Named states instead of null:** a field is always present with a named value. `close_reason`, `prepaid_method` and a review's `held_reason` now read `none` (and an old closed order's `close_reason` may read `not_recorded`) where they used to be null; neither value can be sent. New state fields such as `stock_tracking`, `price_source`, a coupon's `status`, an invoice's `claim_status`, a subscription's `pending_change_status` and `renewal_status`, and an administrator's `status` come with a label in the request language. The interface switches on these values and never treats null as a state; only a coupon's `starts_at`, `ends_at` and `min_subtotal_amount` still use null for "no bound". Store settings that could be switched off by null are now a mode plus a number (for example `orders.pending_expiry` `{mode: after_hours|never, hours}`), and forms should send that shape.

### 6.3 Authentication and sessions

- **The dashboards:** the backend uses Bearer tokens. Keep the token in memory with limited fallback storage, and enforce a strict content security policy that blocks any third-party script. The token's lifetime is a platform setting. Two-step sign-in is mandatory for platform administrators; its setup, challenge and recovery-code screens must be supported. When a super administrator sets another administrator's password, that administrator's sign-in answers with `password_change_required`; until the password is changed only `auth/me`, `auth/logout` and `auth/change-password` work (anything else answers 403 `password_change_required`), so the platform dashboard opens straight on the change-password screen.
- **The storefront:** the shopper's token lives in a secure cookie (`HttpOnly`, `Secure`, `SameSite=Lax`) managed by the Next.js server, and the backend is called from the server, not the browser, so the token never reaches page JavaScript.
- **Allowed origins:** both dashboards' domains must be added to the backend's `DASHBOARD_ORIGINS` setting.
- **No caching of private responses:** the backend sends `Cache-Control: no-store` on every request with a bearer token, on everything under `admin/` and `auth/`, on the platform paths except plans, blueprints, terms and slug availability, and on the shopper's private storefront paths (`me`, `auth`, `orders`, `unsubscribe`, `reviews/reviewable`), refusals included. The frontends must not keep these answers in any cache of their own (a service worker, the Next.js data cache, a query cache persisted to disk); in-memory state for the open screen only.

### 6.4 Required headers

| Header | When | Note |
|---|---|---|
| `Accept-Language` | Every request | The current interface language (`ar` or `en`); it sets the language of every message |
| `Authorization: Bearer` | Protected endpoints | The merchant's, administrator's or shopper's token |
| `X-Store` | Storefront calls through the central host | The store's short name |
| `X-Device-Id` | Every storefront request | An id created once and kept in a cookie; request limits are counted by it |
| `Idempotency-Key` | Creating an order (storefront checkout and `POST /admin/orders`) | Prevents a duplicate order when a request is retried |
| `Idempotency-Key` | The merchant's money and status actions: `POST /admin/orders/{id}/status`, `/returns`, `/exchange`, `/payments`, `/payments/{paymentId}/reverse`, and creating a product `POST /admin/products` | Prevents doing the action twice on a double click or a retry after a lost answer |
| `Idempotency-Key` | Restocking a return later `POST /admin/orders/{id}/returns/{returnId}/restock`, and restoring a product `POST /admin/products/{id}/restore` | The same as the row above |

**How to use `Idempotency-Key` on the merchant's actions:** create one new key (a UUID; 8 to 100 letters, digits, `_`, `-`, `:` or `.`, otherwise 422) when the user presses the button, and send the same key on every retry of that one action; a new action gets a new key. A repeat within the retention period (`data.retention.idempotency_hours`, 24 hours to start) gets the first answer again with the header `Idempotent-Replayed: true`, and the action does not run again; treat it as a success. 409 `idempotency_key_conflict`: the key was used for a different request, a frontend bug, so make a new key. 409 `idempotency_key_in_progress`: the first request is still running; wait a moment, then reload to see the result. An answer that was not a success is not kept, so after a validation error the same key can be sent again once the input is fixed. Without the header the backend behaves as before.

### 6.5 The storefront: rendering, cache and cart

- **The cart lives in the browser** (cookie or local storage), and the total is recomputed by the server through `checkout/quote` on every significant change and before payment.
- **The cache key:** domain, language, path and the published page's revision number.
- **Price and stock** on the product page and product grids are fetched with a very short cache or none, while the page's static content is cached for long.
- **On-demand cache refresh:** the backend sends a signed notification to the storefront when a page is published, a theme changes or a product is edited, and only the affected pages are rebuilt. This notification is now built (the themes plan, section 8.4), with narrow tags: `store:{id}` clears the whole store and comes only on whole-store events (a theme, theme settings, header or footer published, or the branding changed); a product change sends `product:{id}`, `grid:store` and `grid:category:{id}` for its category and every category above it; a category change sends `categories:top` and the grids of the category and those above it. Tag each cached page with the tags `GET /storefront/render` returns for it, and clear only by the tags received. The backend calls the storefront's refresh and capabilities addresses only over `https` to public addresses, without following redirects.
- **Batched data:** a backend endpoint returns everything a page references in one request, instead of one request per section.

### 6.6 Hosting and domains

- **What is needed:** a subdomain per store, and merchants' custom domains with automatic certificates.
- **The options:**
  - Self-hosting Next.js behind Caddy with on-demand certificates; Caddy asks the backend whether a domain is verified for a store before issuing any certificate. Low cost and suited to the Egyptian market.
  - Cloudflare for SaaS to manage custom domains, certificates and edge caching.
  - A managed Next.js hosting platform; easiest to run, most expensive as the platform grows.
- **Our recommendation:** start with self-hosting behind Caddy, or Cloudflare; this decision belongs in phase one, not the last phase.

### 6.7 Designing the page document

- **Text in both languages in the same field** (`{"ar": "...", "en": "..."}`), as for products, with `hreflang` links derived from it.
- **One schema for sections** in the `theme-schema` package using Zod, exported as JSON Schema that the backend also validates against on save and publish.
- **An allowlist of section types** with nothing else accepted, and one list of reserved paths shared by the storefront and the backend.
- **Media by id** from the store's library, not free URLs.
- **Limits are settings, not fixed numbers:** pages per plan, the maximum sections per page, and how many revisions are kept.

### 6.8 The builder and the Puck trial

Puck is licensed under MIT. Acceptance criteria for the trial (with a time limit set in advance):

| Criterion | Passing means |
|---|---|
| Arabic and right-to-left | The interface and drag-and-drop work correctly in RTL |
| Preview | Mobile and desktop views using the same components the storefront renders |
| Save and open | Lossless conversion between the Puck document and the Souqly document |
| Live data | A product grid bound to real data from the backend |
| Undo and redo | Work without errors |
| Size | The builder's size is acceptable and it never enters storefront bundles |

If two criteria or more fail, a custom builder is built on the same document.

### 6.9 Templates and licences

- **Licensing through the existing billing system:** a paid template is a plan add-on or a one-time invoice line.
- **The store's own copy** is created on selection, and upgrading to a newer version keeps the merchant's edits and shows the differences before applying.
- **The builder itself** could be a feature of higher plans; that is a business decision.

### 6.10 The dashboards: what the backend already provides

- **The merchant dashboard:**
  - Orders with the record of money received and refunded, partial returns and exchanges, and cancellation reasons. Notes are two fields: `customer_notes` (the shopper's, read-only in the dashboard) and `internal_notes` (the team's, edited with `PATCH /admin/orders/{id}` and recorded in the order's corrections); the storefront sends and shows only `customer_notes`, and `notes` is gone.
  - Products, stock and stock changes, customers and merging without deletion, privacy requests, and CSV exports.
  - Coupons and loyalty, the team and roles, and two-step sign-in.
  - Holidays and the time zone, billing and items above the plan's limits, and the closing request.
  - A store settings history screen: `GET /admin/store/settings-history?key=&per_page=` (settings permission), one row per changed key (`settings.timezone` for example) with `from`, `to`, `by` and `at`.
- **The platform dashboard:**
  - Stores with their states and history, ownership transfer and closing.
  - Plans and the impact of changing them, invoices and partial payments.
  - Settings with preview and history, administrators and roles, and the store health report. Saving a billing or terms setting that really changes needs a reason of 3 to 300 characters (422 `fields.settings_reason_required` otherwise); other groups, unchanged values and dry runs need none.
  - A scheduled jobs screen (permission `system.view`): `GET /platform/system/jobs` lists each job with its schedule, last run and status (`never_ran`, `running`, `succeeded`, `failed`, with `status_label`), `last_error`, `next_due_at` and `overdue`; `GET /platform/system/jobs/{key}/runs` lists its runs, newest first.
- **General rules:**
  - The interface is built from the effective permissions returned by `/auth/me`.
  - Amounts are in minor units and formatted for display.
  - Dates are in the store's time zone.
  - Tables use server-side pagination. Page sizes are platform settings (the `pagination` group, for example 20 by default and at most 100 in the dashboards), and themes keep their own; do not hard-code a page size or a maximum, read the paging data in each answer.
  - The platform settings screen builds its inputs and checks from `meta.bounds` in `GET` and `PATCH /platform/settings` (`{type, min, max}` or `{options}` for each key), and shows 422 `fields.setting_not_above` (a default above its maximum) and `fields.suspension_without_warning` on the field.
  - File downloads handle the response as a file.
  - **History screens:** every record that changes now keeps an append-only history with who, when and why, and each deserves a history tab: `GET /admin/products/{id}/history` and `/stock-movements` (with `?variant_id`), `GET /admin/categories/{id}/history`, `GET /admin/custom-fields/{id}/history`, `GET /admin/customers/{id}/history`, each referral's `history[]` in `GET /admin/referrals`, a review's `history[]`, an invoice's `claims[]`, and on the platform `GET /platform/admin/plans/{id}/changes` and `addons/{id}/changes`. Show the label that comes with each event; never rebuild it from the code.
  - **Restoring or tightening a custom field:** making a field required, tightening its rules, changing the categories it is required in, or restoring it may answer 409 `rules_violated_by_existing` with `errors.violations` (`rules`, `required_missing`). Show the counts and offer "save anyway", which sends the same request with `confirm_existing_violations: true`. Link the count of missing values to the product list filtered by `missing_field={key}`, which lists the products the field applies to that hold no value for it. A required field sent empty on a product update answers 422; leaving it out is allowed.
  - **The store health report** (`GET /platform/reports/stores`): filters `base` (`placed` or `closed`), `status`, `plan`, `currency` and `search`. Days are in the platform's job time zone (`meta.timezone`); each store is compared with the average of the other operating stores and with `median_percent`; only rates with `flaggable` true are marked; `exchanged_rate` is never flagged. Show `computed_at` and `meta.settled_through`, since the last `meta.settings.settle_days` days may still change.

### 6.11 Quality

- **Testing:** Vitest and Testing Library for components, and Playwright for complete flows against a real backend seeded with sample data (the backend has seed data and a ready walkthrough script).
- **A performance budget** for JavaScript size per storefront route, checked in continuous integration.
- **Accessibility** at WCAG AA level.
- **Direction:** logical CSS properties (start and end) instead of left and right.
- **Fonts:** one Arabic font with limited weights, subset.
- **Monitoring:** Sentry and Web Vitals from real users. The public `GET /api/v1/health` answers only `status` and `time`, with `scheduler` and `problems` set to `"hidden"`; an uptime monitor that needs them sends `X-Health-Token`, which is never put in a browser bundle.

### 6.12 Security

- No HTML, JavaScript or CSS from merchants, and rich text cleaned with an allowlist.
- Preview through a short-lived signed link with `noindex`; drafts are never public.
- Media links only from the platform's storage.
- Store isolation in cache keys and in every call.
- No secret in any browser bundle.

## 7. Backend work needed to support the plan

To be built after a detailed plan approved by the project owner, applying the standing rules:

| Part | Content | Size |
|---|---|---|
| Pages and revisions | Page and revision tables, named states (draft, published, archived), publishing and rollback with a record of who, when and why, and archiving instead of deletion | Large |
| The theme | Design tokens, header and footer, with a history of changes | Medium |
| Templates and licences | Catalogue, versions, the store's own copy, and licensing through billing | Large |
| Media library | Ids, sizes and ownership per store, with product images linked to it | Medium |
| Collections | Manual and smart, if building them is approved | Medium |
| Preview and publishing | Signed preview links, and a signed notification to the storefront to refresh its cache | Medium |
| Batched page data | An endpoint returning everything a page references in one request | Small |
| Settings | Limits on pages, sections and revisions per plan | Small |
| Documentation and tests | Updating every documentation set and the API documentation | Medium |

## 8. Decisions needed

| Decision | Owner | Options |
|---|---|---|
| Order of phases | Both partners | The plan's original order or the order proposed in 6.1 |
| Collections | Project owner | Categories only, or build collections |
| Hosting | Both partners | Self-hosting behind Caddy, Cloudflare, or a managed platform |
| Paid-template policy | Project owner | Price, one-time or subscription, switching, refunds |
| The builder in plans | Project owner | Available to all, or to higher plans |
| Language of page text | Both partners | One field with both languages (recommended) or one page per language |

## 9. Proposed next steps

1. A short meeting to agree the order of phases and the decisions in section 8.
2. The frontend developer starts phase one straight away on the existing API documentation.
3. The Puck trial runs with a fixed time limit and the criteria in section 6.8, in parallel with phases 2 and 3.
4. The detailed backend plan for section 7 is written and approved before building.
5. This document and the frontend plan are updated after the meeting.

## 10. References in the repository

- API documentation: `docs/api/` (OpenAPI in Arabic and English, Postman, curl examples) and the interactive page `/docs/api`.
- The frontend developer guide: `docs/frontend/README.md` with `types.ts` and `api-client.ts`.
- Technical documentation: `docs/technical/`, the business document: `docs/business/`, the decision log: `docs/decisions.md`.
