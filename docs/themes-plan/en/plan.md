# Implementation plan for themes, templates and licences

## 0. About this document

| Item | Value |
|---|---|
| Status | **Approved and fully built in the backend** (approved 20 November 2026, phases A to E built by 21 November 2026); the frontend screens are the partner's |
| Scope | The backend (Laravel) and the frontends (merchant dashboard, platform dashboard and storefront) |
| Basis | The backend at commit `ab9e69a`, the "Review of the frontend implementation plan" 1.0, and frontend plan 3.0 |
| Business model | Close to Shopify: a theme library per store, one published theme, fixed versions, a lifetime licence |
| Progress | Phase A is done (20 November 2026, commit `45c1be4`): the catalogue and versions, the library, theme settings, the media library, the default template and `/storefront/theme`. Phase B is done (20 November 2026, commit `eb15d27`): page templates and alternates, revisions and rollback, preview tokens, free-form pages, `/storefront/render`, `/storefront/pages/{slug}` and the refresh notifications with their list and resend. Phase C is done in the backend (20 November 2026, commit `ac67787`): the catalogue's filters, sorting and details with the store's licence state and whether a template can be added, previewing a released version with the store's own content before adding it, listing and revoking preview tokens, the platform's template list with version counts, the stores using each template and its history, the platform's image library for catalogue images, refusing a publish that would lose alternates unless confirmed, and the second free template `souqly-fashion`. Phase D is done in the backend (21 November 2026, commit `f095d16`): licences and their append-only events with the platform's copy, buying by the store owner through an immediate `theme_license` invoice paid through the existing path (partial payments included) and lapsing unpaid, activation when paid in full turning trials into licensed themes, refund within the refund period recorded on the invoice, revocation, grant, transfer and cancellation, the scheduled switch to the default template with `themes:apply-license-fallbacks`, the notifications, the platform's licence lists and `GET /platform/reports/themes`, and with them the page sizes as settings, the platform's list and revocation of a store's preview tokens, and the alt text, archiving and restoring of platform images. Phase E is done in the backend (21 November 2026, commit `9095523`): declarative migration steps in the manifest checked on upload and on release, the migration engine carrying the settings and every page template (published and draft apart) with a migration report, `GET /admin/themes/{id}/updates`, `POST /admin/themes/{id}/update` with a dry run and the report endpoint, release notifications to the stores that may update, `souqly-basic` 1.1.0 with `logo_source`, and the licence gaps found after phase D (overdue partly paid requests, refund-and-cancel, the billing permission, end reason codes). All five phases are done: the plan is complete in the backend. What differs from this plan is in sections 27 to 31 of the decision log |

**Version history:** 1.0 — 20 November 2026 — first draft for review. 1.1 — 20 November 2026 — approval: "apply your recommendations"; the assumptions became decisions, the questions in section 24 were answered, and section 19 was corrected. 1.2 — 21 November 2026 — phase E built (commit `9095523`): every phase, A to E, is built and the plan is complete in the backend; the frontend screens remain, built by the partner. 1.3 — 22 November 2026 — audit wave 1 (commit `cba8e98`): adding, duplicating and updating a store theme and every licence change are serialised per store, and the `max_store_themes` limit is counted under the store lock (sections 7.2 and 7.3); a copy recomputes its licence state instead of inheriting it; a version-upload race answers 409 `theme_version_exists` (section 8.5); new bounded settings for retry waits, product grids and text lengths (sections 6.3, 8.4 and 16). 1.4 — 23 November 2026 — audit wave 2 (commit `53d5c9f`): releasing and withdrawing a version are serialised per template and re-checked, and a withdrawal is refused when it would leave a published or default template with no released version (`theme_version_last_released`) or break a store's update path (`theme_version_in_chain`) (sections 7.1 and 8.5); a change between free and paid carries every store's themes over, with the new `grandfathered` state (decision D-16; sections 5.2, 7.2 and 7.3); narrow cache tags, with `store:{id}` only on whole-store events (decision D-11; section 8.4); the storefront addresses follow the outbound-address rule and are changed only by a super administrator with a reason (sections 8.4, 14 and 16); release notifications go out in jobs of 200 stores (section 18); documents refer only to uploaded or migrated media, never external images (sections 5.2 and 14); expired preview tokens are pruned after a setting (section 16). 1.5 — 23 November 2026 — audit wave 3: a locked section cannot be disabled, and the document size is checked first (section 6.3); duplicating keeps each alternate's `archived_at`, and a new alternate starts from the source's published document and draft (sections 7.2 and 7.4); revisions are numbered under the theme lock, and saving, publishing, archiving and restoring lock the theme then the template and re-check (section 7.4); a migration drops references that are no longer valid (section 7.5); template search treats `%` and `_` literally (section 8.2); `brand.logo` is `{status, url}` (section 8.3); a notification record that fails to write is retried from the queue and then logged (section 8.4); only the owner or the settings permission sees a licence's full invoice, the refund event records the refunded amount, a grant or transfer refuses a store that is not active, and a purchase is refused while the store is winding down, suspended or closed (sections 7.3 and 8.5).

## 1. Goal and scope

**Goal:** a merchant picks the design of their store from a catalogue of free and paid templates, tries it with their own content, customises it in a visual editor without writing code, publishes it at once without a code deployment, and updates it to newer versions without losing their edits; every step recorded.

**In scope:**

- The template catalogue, its versions, and releasing them from the platform dashboard.
- A theme library per store: add, try, duplicate, rename, publish, archive, update.
- Theme settings, page templates of every type, alternate templates, sections and blocks.
- The visual editor with preview, drafts, revisions and rollback.
- Free-form pages (about us, exchange policy...).
- A media library with ids.
- Buying paid templates, their licences, refunds and revocation through the existing billing system.
- Server-side storefront rendering with caching and on-demand refresh.

**Out of scope (later phases):**

- Templates designed by outside partners and sold for a share to the platform.
- Merchants editing theme code or adding CSS or JavaScript (forbidden by architectural decision).
- Smart collections, unless decision 2.4 is approved.

## 2. Assumptions and open decisions

The following assumptions were approved as decisions (20 November 2026), each still changeable by a later decision:

| # | Decision | Assumption used in this plan | Alternative |
|---|---|---|---|
| 2.1 | How a paid template is sold | One-time purchase, a lifetime licence for the store, free updates of the same template | A monthly subscription |
| 2.2 | Refunds | Allowed within a period (setting, 14 days) by platform decision | Not allowed |
| 2.3 | Licence transfer | Store-bound; moved only by the platform with a written reason | Moves between the same owner's stores |
| 2.4 | Collections | Phase one uses the existing categories; manual and smart collections are a separate phase | Build them now |
| 2.5 | Language of page text | One field with both languages `{"ar": "...", "en": "..."}` as for products | One page per language |
| 2.6 | Paid templates in plans | Available on every plan; library size and alternate templates depend on the plan | Paid templates only on higher plans |
| 2.7 | Who buys | The store owner only, since it is a payment | Anyone with the design permission |

## 3. Concepts

| Concept | Definition |
|---|---|
| Template | A design the platform publishes in the catalogue, free or paid, with a fixed key such as `aurora` |
| Template version | A fixed snapshot of the template with a number (1.0.0) that never changes once released |
| Version manifest | A JSON file describing the version: the settings schema, allowed sections, default page templates and presets |
| Store library | All of a store's themes: one published, the rest unpublished or archived |
| Store theme | The store's own copy of a given version, holding setting values and page templates |
| Page template | The arrangement of sections and blocks for a page type: home, product, category, free page, cart, search, account, 404 |
| Alternate template | A second template for the same type with a suffix, such as `product.offer`, chosen for a given product, category or page |
| Section | A complete display unit with settings, such as a banner or a product grid |
| Block | An element inside a section, such as a heading, image or button, added and ordered within the section's limits |
| Section group | Sections shared by every page: the header and the footer |
| Revision | A saved snapshot of the theme settings or of a page template, append-only |
| Licence | A store's right to use and publish a paid template |
| Trial | A paid theme in the store's library that can be edited and previewed but not published before purchase |

## 4. Overall architecture

```
Platform dashboard ── releases a version (JSON manifest) ──► Backend: catalogue and versions
                                                            │
Merchant dashboard ── adds, edits, publishes ─────────────► Backend: library, templates, revisions, licences
                                                            │  signed notification on publish or change
                                                            ▼
Storefront (Next.js) ◄── reads the published theme, the page document and its batched data ── renders on the server
```

**Where everything lives:**

- **Section and block code** in the frontend repository (`sections` package), shared by every template.
- **Each template's manifest** in a `themes/<key>` package of the frontend repository, exported as JSON and uploaded to the backend on release.
- **The merchant's values** (settings, page templates, revisions) in the backend only.
- **The storefront** is one application holding the code of every section, rendering any theme from its data.

**Version compatibility with the storefront code:** the storefront exposes an internal endpoint listing the sections and versions it supports, and its address is a platform setting. When a template version is released, the backend checks that every section in the manifest is supported by the deployed storefront; otherwise the release is refused with `theme_version_unsupported_sections`. While the address is not set (before the storefront exists), a version is released only with an explicit confirmation and a written reason, and it is recorded as released unchecked.

## 5. Data model (backend)

Every field always present with an explicit value, every state named, every change in an append-only record, and no permanent deletion.

### 5.1 Platform tables (no store isolation)

**`themes`** — the catalogue:

| Field | Description |
|---|---|
| `id`, `key` | Id and a fixed unique key |
| `name`, `description` | In both languages |
| `pricing_type` | `free` or `paid` |
| `price_amount`, `currency` | 0 for free |
| `status` | `draft`, `in_review`, `published` or `retired` |
| `is_default` | The default free template, exactly one on the platform |
| `preview_images` | Catalogue images (platform media ids) |
| `tags` | Categories such as fashion, electronics |
| `latest_version_id` | The latest released version |

**`theme_versions`**:

| Field | Description |
|---|---|
| `theme_id`, `version` | A number such as 1.0.0, unique per template |
| `schema_version` | The manifest format version |
| `manifest` | The full manifest (JSONB) |
| `changelog` | In both languages |
| `status` | `draft`, `released` or `withdrawn` |
| `migrates_from` | The versions that have a migration to this one |
| `released_at`, `released_by_admin_id`, `released_by_name` | Who released it and when |

**`theme_status_changes`** (append-only): a template's or version's state change: from, to, reason, administrator and when.

### 5.2 Store tables (under store isolation)

**`theme_licenses`**:

| Field | Description |
|---|---|
| `theme_id` | The template |
| `source` | `free`, `purchase` or `grant` |
| `status` | `pending_payment`, `active`, `refunded` or `revoked` |
| `invoice_id` | The purchase invoice, or none for free and granted |
| `price_amount`, `currency` | What was actually paid, 0 for free |
| `activated_at`, `ended_at` | When the licence started and ended |
| `fallback_at` | When the store switches to the default template after revocation, or none |

**`theme_license_events`** (append-only): `requested`, `activated`, `refunded`, `revoked`, `transferred` and `granted`, with amount, reason, who did it (merchant or administrator, by id and name) and when.

**`store_themes`** — the library:

| Field | Description |
|---|---|
| `theme_id`, `theme_version_id` | The template and the version this copy was built on |
| `name` | A name the merchant gives |
| `role` | `published`, `unpublished` or `archived` |
| `license_status` | `not_required`, `trial`, `licensed` or `grandfathered` (kept from when the template was free; section 7.3) |
| `origin` | `added`, `duplicated`, `updated` or `migrated` |
| `parent_store_theme_id` | The source when duplicated or updated |
| `settings_data` | The theme's setting values (JSONB) |
| `settings_revision_id` | The published revision of the settings |
| `published_at`, `archived_at` | Dates |

A partial unique index: one published theme per store.

**`store_theme_templates`**:

| Field | Description |
|---|---|
| `store_theme_id` | The theme |
| `template_type` | `index`, `product`, `category`, `page`, `cart`, `search`, `account`, `not_found`, `header` or `footer` |
| `suffix` | `default` or the alternate template's name |
| `draft_document` | The current draft (JSONB) |
| `published_revision_id` | The published revision |
| `status` | `active` or `archived` |

**`store_theme_revisions`** (append-only): `target` (`settings` or a page template), the full document, `kind` (`saved`, `published`, `restored` or `migrated`), a note, who did it by id and name, and when. Rolling back creates a new `restored` revision and never changes the old one.

**`store_theme_publications`** (append-only): which theme was published, what was published before it, who, when, and the reason (`merchant`, `license_fallback` or `migration`).

**`media_assets`**:

| Field | Description |
|---|---|
| `kind` | `image` |
| `path`, `url` | Where the file is |
| `width`, `height`, `bytes`, `mime` | Its properties |
| `alt` | In both languages |
| `variants` | The generated sizes |
| `status` | `active` or `archived` |
| `uploaded_by_user_id`, `uploaded_by_name` | Who uploaded it |
| `source` | `upload` (uploaded to the store), `migrated` (an existing file already in the store's own folder) or `external` (an address outside it, with no stored file). Theme and page documents accept only `upload` and `migrated`: an external image cannot be used in a theme or a page |

**`pages`** — free-form pages:

| Field | Description |
|---|---|
| `slug` | Unique in the store, and not a reserved path |
| `title`, `body` | In both languages; rich text with an allowlist of tags |
| `template_suffix` | `default` or an alternate template |
| `seo` | Title and description in both languages |
| `status` | `draft`, `published` or `archived` |
| `published_at` | The date |

With an append-only record of its changes.

**Added columns:** `products.template_suffix` and `categories.template_suffix` with the value `default`, and `products.image_media_ids` next to the current URLs during the transition.

### 5.3 Reserved paths

`products`, `categories`, `cart`, `checkout`, `account`, `orders`, `search`, `pages`, `api`, `preview` and `unsubscribe`, and any path starting with an underscore. The list is a platform setting shared with the storefront.

## 6. JSON documents

### 6.1 The version manifest

```json
{
  "schemaVersion": 1,
  "theme": "aurora",
  "version": "1.2.0",
  "settings": [
    { "group": "colors", "label": { "ar": "الألوان", "en": "Colours" },
      "fields": [
        { "id": "color_primary", "type": "color", "default": "#0F766E",
          "label": { "ar": "اللون الأساسي", "en": "Primary colour" } },
        { "id": "font_heading", "type": "font", "default": "ibm-plex-sans-arabic",
          "label": { "ar": "خط العناوين", "en": "Heading font" } }
      ] }
  ],
  "sections": [
    { "type": "hero", "version": 2, "maxPerPage": 3, "templates": ["index", "page", "category"],
      "blocks": { "allowed": ["heading", "text", "button"], "max": 6 } },
    { "type": "productGrid", "version": 1, "templates": ["index", "page", "category"] }
  ],
  "templates": {
    "index": { "sections": [ { "id": "hero-1", "type": "hero", "settings": {}, "blocks": [] } ] },
    "product": { "sections": [ { "id": "main", "type": "productMain", "locked": true } ] }
  },
  "presets": [
    { "id": "dark", "label": { "ar": "داكن", "en": "Dark" }, "settings": { "color_primary": "#111827" } }
  ]
}
```

Allowed field types: `text`, `richtext`, `number`, `range`, `checkbox`, `select`, `color`, `font`, `image`, `product`, `category`, `page` and `link`. A text field holds both languages.

### 6.2 The page-template document

```json
{
  "schemaVersion": 1,
  "sections": [
    { "id": "hero-1", "type": "hero", "version": 2, "disabled": false,
      "settings": { "image": { "mediaId": "m_9f2" }, "height": "large" },
      "blocks": [
        { "id": "b1", "type": "heading", "settings": { "text": { "ar": "عروض الصيف", "en": "Summer sale" } } },
        { "id": "b2", "type": "button", "settings": { "label": { "ar": "تسوق الآن", "en": "Shop now" },
          "link": { "type": "category", "id": "c_29" } } }
      ] },
    { "id": "grid-1", "type": "productGrid", "version": 1,
      "settings": { "source": { "type": "category", "id": "c_29" }, "limit": 8 } }
  ]
}
```

### 6.3 Validation rules

- The backend validates on every save and publish with a JSON Schema exported from the `theme-schema` package, and the frontends validate with the same schema through Zod.
- No section, block or field outside the version manifest is accepted.
- References (product, category, page, media) must belong to the same store; an archived reference renders a safe fallback.
- Limits (number of sections and blocks, document size) are platform settings. The document size is checked first, for page templates and theme settings alike: a document over the limit gets only the size error.
- Field lengths, when the manifest gives a field no maximum of its own, are platform settings too: a text field up to `themes.text_max_chars` (1000), a rich-text field up to `themes.richtext_max_chars` (20000), and a link up to `themes.link_max_chars` (2000) characters. A product grid with no number in its settings shows `themes.grid_default_limit` (8) products and never more than `themes.grid_max_limit` (48).
- Locked sections (`locked`), such as the main product content, cannot be removed, duplicated or disabled: disabling one is refused with 422 `fields.theme_locked_disabled` at `sections.N.disabled`, and an update to a new version turns a disabled locked section back on, listed in the migration report as given its default, with the reason that it is locked.

## 7. States and business rules

### 7.1 Template and version

- Template: `draft`, then `in_review`, then `published`, and it can be `retired`. A retired template leaves the catalogue and keeps working for stores that have it.
- Version: `draft`, then `released`, and it can be `withdrawn` before stores start updating to it. A released version is never edited.
- Releasing and withdrawing run under a lock on the template and re-check the version's state inside it, so two of them never cross. A withdrawal is refused with 409 when a store has a theme on the version (`theme_version_in_use`), when it is the last released version of a published or default template (`theme_version_last_released`: merchants could add nothing, new stores would get no theme and the licence fallback would stop), or when stores on an older version reach a newer one only through it (`theme_version_in_chain`, with the broken paths in `errors.update_paths`).

### 7.2 The library

- **Adding** creates an unpublished theme from the latest version, with the manifest's default settings and templates, with `not_required` for free, `trial` for a paid template without a licence, and `licensed` for a store holding one.
- **The maximum** number of non-archived themes: a plan limit (`max_store_themes`). It is counted under the store lock, in the same transaction as the new theme: of two parallel requests for the last free place, one succeeds and the other is refused with 402.
- **One change at a time per store:** adding, duplicating and updating a theme run under the store lock, so two parallel requests never see a stale library or licence state.
- **Publishing:** a `trial` theme cannot be published (`theme_license_required`); a `grandfathered` one can. Publishing unpublishes the previous theme, is recorded in the publication record, and sends a cache-refresh notification.
- **Archiving:** the published theme cannot be archived (`theme_is_published`). Archiving can be undone.
- **Duplicating** creates a full unpublished copy that records its source. The copy's licence state is recomputed from the store's licences at that moment, under the lock, and is not inherited from the source: a copy of a theme whose licence has since ended is `trial`, not `licensed`. The same applies to the copy made by an update (section 7.5). A copy keeps each alternate template's `archived_at`, so an archived alternate stays archived.

### 7.3 The licence

- **Purchase:** the store owner asks to buy; a `pending_payment` licence is created with an immediate invoice holding a `theme_license` line. It is paid through the existing payment path (a manual transfer the merchant reports and the platform records, or any method added later). A purchase is refused while the store is winding down (409 `store_winding_down.theme_license`) or suspended or closed (409 `store_not_active.theme_license`). The licence answers show the full invoice only to the store owner or a member with the settings permission; anyone else sees only `{id, number, status}`.
- **Activation:** when the invoice is paid in full the licence becomes `active`, and the template's themes in the library move from `trial` to `licensed`.
- **Refund:** from the platform dashboard within the refund period (setting), with a written reason. The licence becomes `refunded`, and `fallback_at` is set after a grace period (setting). The refund event records `refunded_amount` as `{from: previous, to: previous + amount}`.
- **Revocation:** for fraud or dispute, with a written reason and the same effect.
- **The switch when the grace period ends:** if the published theme is from a template that lost its licence, the default free template is published automatically (reason `license_fallback`), and the old theme stays in the library as `trial`.
- **Grant:** the platform grants a free licence to a store with a written reason.
- **Transfer:** by the platform only, with a written reason, recorded as `transferred` events in both stores.
- **Active stores only:** a grant or a transfer to a store that is not active is refused with 409 `store_not_active` (with `store_id` and `store_status`).
- **Serialised per store:** every licence change (request, activation, refund, revocation, grant, transfer, cancellation) runs under the store's lock, the same lock as adding, duplicating and updating themes, so a licence change and a new copy never race.
- **A change between free and paid** (decision D-16): when the platform changes a template's `pricing_type`, a queued job carries it to every store that has had a theme on the template, store by store, each in its own transaction under the store lock; one store's failure is logged and the others go ahead, and running it again changes nothing already changed. Each change is a `license_changed` event with the reason `pricing_changed`; licences themselves stay as they are. Paid to free: `trial`, `licensed` and `grandfathered` themes become `not_required`. Free to paid: `not_required` themes become `grandfathered`, so no store loses a theme it has: it may still be published, but a copy of it is `trial` and an update to a newer version needs a licence.

### 7.4 Revisions and publishing within a theme

- Each page template has one working draft, and saving adds a `saved` revision.
- **Publishing** creates a `published` revision and makes it the one shown.
- **Rolling back** to an old revision creates a draft from it and a `restored` revision, which is then published the usual way.
- **A new alternate template:** its published document is the source's published one and its draft the source's draft, both validated (422 `theme_document_invalid` or `theme_reference_invalid`).
- **Numbering and locking:** revision numbers are given under a lock on the theme row; saving, publishing, archiving and restoring lock the theme, then the template, and re-check inside the lock; saving settings merges with the locked draft, and publishing reads the draft inside the lock, so two editors never silently overwrite each other or publish a stale draft.
- The number of revisions kept per target is a setting; older ones are moved to an archive, and published ones are never removed.

### 7.5 Updating to a new version

1. When a version is released, the stores that have the template are notified.
2. The merchant presses "Add the new version", which creates a new unpublished theme (`origin = updated`).
3. Settings and page templates are migrated by steps defined for each version: renaming a field, a default for a new field, converting a section to its newer version. A reference that is no longer valid is dropped, with the reason `reference_invalid` in the report, and its field gets its default, marked `replaced_invalid`.
4. A migration report is shown: what was carried over, what was added with its default, and what is no longer supported.
5. The merchant reviews and publishes, and the old theme stays in the library.

## 8. API

### 8.1 Platform dashboard (new permission `themes.manage`)

| Method and path | Purpose |
|---|---|
| `GET /platform/themes` | The catalogue in every state |
| `POST /platform/themes` | Create a template |
| `PATCH /platform/themes/{id}` | Edit details, price and state, with a reason for every price or state change |
| `POST /platform/themes/{id}/versions` | Upload a new version manifest as a draft |
| `POST /platform/themes/{id}/versions/{versionId}/release` | Release after the compatibility check |
| `POST /platform/themes/{id}/versions/{versionId}/withdraw` | Withdraw, with a reason; refused by the rules in section 7.1 |
| `GET /platform/stores/{id}/theme-licenses` | A store's licences |
| `POST /platform/stores/{id}/theme-licenses` | A grant, with a reason |
| `POST /platform/theme-licenses/{id}/refund` | A refund, with a reason |
| `POST /platform/theme-licenses/{id}/revoke` | A revocation, with a reason |
| `POST /platform/theme-licenses/{id}/transfer` | A transfer to another store, with a reason |
| `GET /platform/reports/themes` | Sales and use per template |

### 8.2 Merchant dashboard (new store permission `themes`; buying is for the store owner only)

| Method and path | Purpose |
|---|---|
| `GET /admin/theme-catalog` | Published templates with the store's licence state for each |
| `GET /admin/theme-catalog/{key}` | Details, versions and changelog |
| `GET /admin/themes` | The library |
| `POST /admin/themes` | Add a template to the library |
| `POST /admin/themes/{id}/duplicate` | Duplicate |
| `PATCH /admin/themes/{id}` | Rename |
| `POST /admin/themes/{id}/publish` | Publish |
| `POST /admin/themes/{id}/archive` and `/restore` | Archive and restore |
| `POST /admin/themes/{id}/update` | Create a copy on the latest version with a migration report |
| `GET` and `PUT /admin/themes/{id}/settings` | Theme settings (draft) |
| `GET /admin/themes/{id}/templates` | Page templates and alternates |
| `POST /admin/themes/{id}/templates` | Create an alternate template |
| `GET` and `PUT /admin/themes/{id}/templates/{templateId}` | Read and save the draft |
| `POST /admin/themes/{id}/templates/{templateId}/publish` | Publish the template |
| `GET /admin/themes/{id}/revisions` | Revisions, filtered by target |
| `POST /admin/themes/{id}/revisions/{revisionId}/restore` | Roll back to a revision |
| `POST /admin/themes/{id}/preview-token` | A short-lived preview token |
| `POST /admin/theme-licenses` | Ask to buy (store owner), returns the invoice |
| `GET /admin/theme-licenses` | The store's licences and their events |
| `GET`, `POST`, `PATCH /admin/pages`, and `POST /admin/pages/{id}/publish` and `/archive` | Free-form pages |
| `GET`, `POST`, `PATCH /admin/media`, and `POST /admin/media/{id}/archive` | The media library |

Searching templates, in the catalogue and in the platform's list, treats `%` and `_` as themselves, not as wildcards.

### 8.3 Storefront

| Method and path | Purpose |
|---|---|
| `GET /storefront/theme` | The published theme: template key, version, settings, header and footer, and revision number |
| `GET /storefront/render?path=...` | Resolves the path to a page type and template, and returns the published template document with all referenced data batched in one response |
| `GET /storefront/pages/{slug}` | A published free-form page |

With a valid preview token, the first two return the draft instead of the published version, with an `X-Robots-Tag: noindex` header.

In `/storefront/theme`, `brand.logo` is `{status, url}`: `status` is `none`, `active`, `archived` or `missing`, and `url` is `null` unless the status is `active`.

### 8.4 Cache-refresh notification

When a theme, template or page is published, or a product, category, price or stock changes, the backend sends from the job queue a signed request (HMAC with a shared secret) to `POST /api/revalidate` on the storefront, with tags such as `store:{id}`, `theme:{id}` and `product:{id}`. Failures are retried, and every notification is recorded. The wait before each retry is `themes.revalidate_backoff_base_seconds` (10) × 3^(attempt − 1) seconds, never above `themes.revalidate_backoff_max_seconds` (900). If writing a notification's record fails, the record is retried from the queue (`RecordStorefrontNotification`, up to `themes.revalidate_max_attempts` attempts) and then logged as an error (`storefront_notification_not_recorded`).

**Narrow tags** (decision D-11): `store:{id}`, which clears the whole store, is sent only on whole-store events: a theme published, theme settings published, a header or footer template published, and the branding changed. A product change sends `product:{id}`, `grid:store` (the store's newest-products grids) and `grid:category:{id}` for the product's category and every category above it, since a category's grid shows its whole branch. A category change sends `categories:top` (the category lists) and the grids of the category and every category above it. A move also sends the tag of the previous category or parent. `GET /storefront/render` returns the same tags for what it shows (`grid:store` for a grid with no source, `grid:category:{id}` for a category's grid, `categories:top` for a category list), with one query per grid source.

**The storefront addresses** (`themes.storefront_revalidate_url` and `themes.storefront_capabilities_url`) are outbound addresses: `https` only, no user name or password in the address, and after DNS resolution public addresses only (IPv4 inside IPv6 included; cloud metadata addresses refused). The sender checks the address again before each call and does not follow redirects: a refused address leaves the notification `failed` with `last_error` `refused_address:<problem>`, and the capabilities check answers 502 `storefront_capabilities_unavailable` with `errors.refused`. Only a super administrator changes either address (403 `forbidden.outbound_url_super_only`), with a reason of 3 to 300 characters stored in the platform settings' history.

### 8.5 New error codes

`theme_license_required`, `theme_is_published`, `theme_library_full`, `theme_not_available`, `theme_version_unsupported_sections`, `theme_document_invalid`, `theme_reference_invalid`, `template_suffix_taken`, `page_slug_reserved`, `page_slug_taken`, `license_already_active`, `license_not_refundable`, `refund_window_passed`, `preview_token_invalid`, and `theme_version_exists` (409: two uploads of the same version number at once; the second is refused and the first stands), `theme_version_last_released` and `theme_version_in_chain` (409: a withdrawal refused, section 7.1), `store_not_active` and `store_winding_down.theme_license` (409: a licence change refused by the store's status, section 7.3), `fields.theme_locked_disabled` (422: a locked section disabled, section 6.3), and `storefront_capabilities_unavailable` (502: the storefront's list of supported sections could not be read); all in Arabic and English in the translation files.

## 9. Billing

- **A new line type** on invoices: `theme_license`, described in both languages from the translation files.
- **An immediate invoice** created on request, the way upgrade invoices are, and paid through the existing path including partial payments and payment records.
- **Activation** only when paid in full.
- **A refund** is recorded as a reversing entry on the invoice with amount, reason and who did it; no money moves automatically.
- **No commission** on template purchases.

## 10. The storefront (Next.js)

- **Resolution:** host → store → `GET /storefront/theme` (long cache tagged with the theme) → `GET /storefront/render` for the path (cache tagged with the page and its references).
- **Section registry:** each section type and version maps to a server component; an unsupported type or version is skipped safely and logged as a monitored error.
- **Settings** become CSS variables on the root, so changing colours or fonts needs no build.
- **Price and stock** are fetched with a very short cache, and template content with a long cache cleared by the notification.
- **Preview:** the preview token is stored in a preview-only cookie and shows the draft with no cache, with `noindex`.
- **Talking to the editor:** in preview inside the editor's frame, the storefront receives messages from the merchant dashboard (`postMessage` from a trusted origin only) to re-render at once, and sends back any section clicked so it opens in the editor.
- **Language and direction:** text from the two-language field following the visitor's language, direction from the language, and `hreflang` links between the two languages.
- **SEO:** titles and descriptions from the page or the settings, a sitemap per domain, and structured data for products.

## 11. Merchant dashboard

| Screen | Content |
|---|---|
| Design → Library | The published theme on top, then the unpublished ones with their state (trial, licensed, free), and buttons: customise, preview, publish, duplicate, rename, archive, update available |
| Design → Catalogue | Template cards with images, price and category, a free or paid filter, and a details page with the changelog and "Try" and "Buy" buttons |
| Preview before adding | The store with the merchant's own products, on mobile and desktop |
| Purchase | A price summary, then the invoice and payment instructions, then the licence state |
| The editor | Three parts: the tree of sections and blocks with drag and drop and hiding, a live preview in a frame, and the settings form of the selected element; a template switcher (home, product...); a language switcher for text; save, publish and revisions buttons |
| Theme settings | The groups from the manifest (colours, fonts, logo...) with presets |
| Alternate templates | Create an alternate template and choose it from the product, category or free page |
| Free-form pages | List, edit, publish and archive |
| Media | Upload, alt text in both languages, search, archive |
| Revisions | A list by date, author and kind, with preview and rollback |
| Updates | Available versions, their changelog and the migration report |

**The editor:** Puck behind an adapter between its document and the Souqly document, after the trial passes the criteria in the review document; otherwise a custom editor on the same document. The editor never enters storefront bundles.

## 12. Platform dashboard

| Screen | Content |
|---|---|
| Templates | A list by state, create and edit, price, catalogue images |
| Versions | Upload the manifest, the validation and compatibility result, release, withdraw, changelog |
| Licences | Search by store or template, and grant, refund, revoke and transfer, each with a reason |
| Reports | Sales, refunds and number of stores per template and version |
| Store details | A tab for themes, licences and the publication record |

## 13. Shared frontend packages

| Package | Content |
|---|---|
| `theme-schema` | The manifest and template-document schemas in Zod, a JSON Schema export for the backend, and the migration steps between versions |
| `sections` | Section and block components for rendering, and their settings definitions for the editor |
| `themes/<key>` | Each template's manifest, images and presets |
| `api-types` | Generated from the OpenAPI file |
| `ui-admin` | Components for both dashboards |

A command in the frontend repository builds a template's manifest and uploads it to the platform, and another checks that every section in the manifest exists in `sections`.

## 14. Security

- No code or CSS from merchants; rich text with an allowlist of tags enforced in the backend.
- Preview tokens are signed, short-lived (setting), bound to the store and theme, and `noindex`.
- The cache-refresh notification is signed, and any unsigned request to the refresh path is refused.
- Messages between the editor and the preview are accepted only from the merchant dashboard's origin.
- Every reference in a document is checked to belong to the store, and a media reference must be an uploaded or migrated file (`source` `upload` or `migrated`): external images are refused.
- The addresses the server itself calls (the storefront addresses) follow the outbound-address rule in section 8.4 and are changed only by a super administrator with a reason.
- Purchases and refunds record who did them and why.

## 15. Performance and caching

- The cache key: domain, language, path and the published revision number.
- Batched data in `render` avoids one request per section.
- Images in generated sizes, with fixed dimensions and lazy loading below the fold.
- A JavaScript budget per storefront route, checked in continuous integration.
- Targets: LCP up to 2.5 seconds, INP up to 200 milliseconds, and CLS up to 0.1 at the 75th percentile.

## 16. New settings

| Setting | Start | Bounds | Who changes it |
|---|---|---|---|
| `themes.refund_window_days` | 14 | 0 to 90 | Platform |
| `themes.license_fallback_days` | 7 | 0 to 60 | Platform |
| `themes.revisions_kept` | 50 | 10 to 500 | Platform |
| `themes.max_sections_per_template` | 25 | 5 to 100 | Platform |
| `themes.max_blocks_per_section` | 50 | 5 to 200 | Platform |
| `themes.max_document_kb` | 256 | 32 to 2048 | Platform |
| `themes.preview_token_minutes` | 60 | 5 to 1440 | Platform |
| `themes.revalidate_backoff_base_seconds` | 10 | 1 to 600 | Platform |
| `themes.revalidate_backoff_max_seconds` | 900 | 10 to 86400 | Platform |
| `themes.grid_default_limit` | 8 | 1 to 200, not above the maximum | Platform |
| `themes.grid_max_limit` | 48 | 4 to 200 | Platform |
| `themes.text_max_chars` | 1000 | 100 to 10000 | Platform |
| `themes.richtext_max_chars` | 20000 | 1000 to 200000 | Platform |
| `themes.link_max_chars` | 2000 | 200 to 8000 | Platform |
| `themes.reserved_paths` | The list in 5.3 | A list | Platform |
| `themes.storefront_revalidate_url` | From the environment, or none | An outbound address (section 8.4) | Super administrator, with a reason |
| `themes.storefront_capabilities_url` | From the environment, or none | An outbound address (section 8.4) | Super administrator, with a reason |
| `data.retention.preview_token_days` | 90 | 7 to 3650 | Platform (`maintenance:prune` removes preview tokens expired longer than this) |
| `media.max_upload_kb` | The current image setting | | Platform |

## 17. Permissions and plans

- **A new store permission** `themes` (design and templates): the library, editor, free pages and media. Buying is for the store owner only.
- **A new platform permission** `themes.manage`.
- **New plan entitlements:**
  - `max_store_themes`: non-archived themes in the library.
  - `alternate_templates`: the alternate-templates feature.
  - `max_pages`: number of free-form pages.
- **On a plan downgrade:** the existing "above the plan's limits" system applies with its grace period.

## 18. Notifications

- To the merchant:
  - Licence activated.
  - A new version available. A release first plans the stores to tell, then queues one job for every 200 stores, each short and retried on its own.
  - A refund or revocation with the switch date.
  - The switch to the default template.
- To the platform: a new purchase request.
- All in the recipient's language.

## 19. Migrating existing stores

- The default free template and its first version are created.
- For every existing store: a published theme from it (`origin = migrated`), with settings taken from the current logo and primary colour, licence state `not_required` (a free template needs no licence record), and a publication record with reason `migration`.
- Existing product images are registered in the media library gradually by a queued job, keeping the URLs until the transition is complete.

## 20. Testing

- **Backend:**
  - Every allowed and forbidden state change.
  - One published theme.
  - Trials cannot be published.
  - The purchase cycle with partial payment, activation, refund and switch.
  - Migration between versions.
  - Validation of documents, references and limits.
  - Store isolation.
  - Signed notifications and preview tokens.
  - Complete translations and API documentation.
  - On SQLite and PostgreSQL.
- **Frontends:**
  - Component tests for every section with edge-case settings.
  - A round-trip test of the editor conversion without loss.
  - Migration tests in `theme-schema`.
  - Visual snapshots of the sections in Arabic and English.
- **End to end** (Playwright against a seeded backend):
  1. Add a free template, customise, publish, then see it on the domain.
  2. Try a paid template, fail to publish, then buy, pay and publish.
  3. Refund, then the switch.
  4. Update to a new version.

## 21. Documentation

Every change goes into every documentation set in Arabic and English: the technical documentation, the business document, the frontend guide, the merchant guide, the decision log, the summary and the generated API documentation; with version numbers raised and PDFs rebuilt.

## 22. Delivery phases

| Phase | Backend | Frontends | Acceptance | Size |
|---|---|---|---|---|
| A. Foundation | Catalogue, versions, library, settings, publish, archive and duplicate, the media library, migrating stores to the default template, and `/storefront/theme` | The first `theme-schema` and `sections` packages, the default template, theme rendering in the storefront, the library screen and a theme-settings form | A merchant changes their colours and logo and publishes, and the change shows at once without a deployment | Medium |
| B. Templates and editor | Page templates and alternates, revisions and rollback, preview tokens, `/storefront/render`, the notification, and free-form pages | The Puck trial, then the three-part editor, live preview and free-form pages | A merchant builds a home page and a free page with sections and blocks, previews, publishes, and rolls back to an earlier revision | Large |
| C. Catalogue | The platform dashboard for templates, versions, release and the compatibility check | Catalogue, details and preview-with-merchant-content screens, and the platform screens | The platform releases a second free template, and a merchant adds, tries and publishes it | Medium |
| D. Paid and licences | Licences and their events, the immediate invoice, activation, refund, revocation, grant, transfer, the switch and the report | Trial, the buy button, the invoice and licence state, and the platform licence screens | The full purchase cycle from trial to publish, and refund through to the automatic switch | Medium |
| E. Versions | Migration steps, update, the migration report and the notification | The updates screen and the migration report | Updating an edited theme to a new version without losing the merchant's edits | Medium |

**Dependencies:** B depends on A; D on C; E on B and C. C can run in parallel with B.

## 23. Risks

| Risk | Mitigation |
|---|---|
| The editor is complex and late | Phase A delivers value on its own with a settings form, and the Puck trial is time-boxed with acceptance criteria |
| Breaking existing pages when a section evolves | A version per section, support for previous versions, and tested migration steps |
| Releasing a version the deployed storefront does not support | An automatic compatibility check before release |
| A stale cache showing a wrong price | Price and stock on a short cache, the notification on every change, and the final total from the server when ordering |
| Payment and refund disputes | A written policy, and an append-only record of every event and its reason |
| Page documents growing too large | Changeable limits on size and counts |

## 24. Questions for the review

1. Do we adopt the assumptions in section 2 as they are? **Yes, approved as they are.**
2. Is the order of phases (A to E) right, and do we start phase A in parallel with the core merchant dashboard? **Yes; the backend builds the phases in order, and the frontends build on them in the same order.**
3. Which templates come first in the catalogue, and which business types do they target? **A general free template `souqly-basic` that suits every business, then a free fashion template in phase C, then paid ones.**
4. Are template prices fixed in Egyptian pounds, or in the platform's currency for each market? **The same way as plan prices: one price and one currency per template.**
5. Are paid templates shown in the merchant dashboard to stores whose plan does not allow them, with an upgrade prompt? **Paid templates are available on every plan (decision 2.6), so they are shown to everyone.**
