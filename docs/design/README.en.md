# Souqly interface design

**Version 1.0, 23 November 2026.**

This folder holds the full visual design for every backend feature: 69 static HTML screens. They open from disk with no server and no network, except for the fonts, which load from Google Fonts. The frontend is built from this reference.

## How to open it

Open `index.html` in a browser. It lists every screen, split into four groups. The button in the corner of every page does three things:
- switches between Arabic (right to left) and English (left to right);
- changes the theme between auto, light and dark;
- takes you back to the index.

The browser remembers your choice.

| Group | Folder | Screens |
|---|---|---|
| Merchant dashboard | `merchant/` | 31 |
| Storefront | `storefront/` | 12 |
| Sign-in, sign-up and pricing | `auth/` | 10 |
| Platform console | `platform/` | 16 |

## Design system

- **`assets/souqly.css`** holds everything shared:
  - **Colours:** the Souqly shades, the promo and points colour, and the status colours (ok, info, warning, error, muted, violet) in light and dark.
  - **Fonts:** IBM Plex Sans Arabic for text, Inter for numbers with fixed-width digits, and IBM Plex Mono for code.
  - **Sizes:** spacing on an 8px base, and corner radii of 8, 12, 18 and 24.
  - **Components:** sidebar, top bar, cards, figure cards, buttons, status badges, form fields, switches, tabs, tables, alerts, empty state, loading, timeline, progress bar, dialogs, product card and sign-in pages.
  - **Direction:** everything uses logical properties (start/end instead of left/right), so it works in both directions unchanged.
- **`assets/souqly.js`** switches language and theme. It also switches the attributes CSS can't (`placeholder`, `aria-label`, `title`) through `data-l10n`.
- **Each group adds a small layer of its own** in its pages' `<style>`:
  - **Storefront:** the store colour `--shop-accent`, which comes from the theme setting `brand.color_primary`.
  - **Platform console:** a violet-to-teal identity.

## Screen rules

- Every text is in both languages: `<span lang="ar">…</span><span lang="en">…</span>`. The Arabic wording comes from `lang/ar/labels.php` where a label exists there.
- States appear with the same names as in the API: order, payment, invoice, coupon, review, stock and others. A state with no value shows as `none`, not as empty.
- Every screen ends with an **API** box:
  - the endpoints that feed it;
  - notable headers, such as `Idempotency-Key` on money and status actions;
  - the special cases drawn.
- **The special cases drawn:**
  - **Screen data:** empty, loading, error, and validation errors (422).
  - **Limits and conflicts:** plan limit (402) and conflict (409).
  - **Permissions:** money hidden from anyone without the money permission.
  - **Store status:** a store on holiday, winding down or suspended.
- Every screen is set for desktop and mobile. The dashboards are desktop first, the storefront mobile first.

## Proposals the API does not support yet

Some parts are marked **proposal** in their API box. They will come in the coming fix waves, or be deferred:

- **Merchant dashboard:**
  - detailed reports;
  - the list of devices signed in to the account;
  - search-visibility (SEO) fields on products;
  - notification preferences;
  - store-wide returns list and points statement;
  - store-wide list of preview links.
- **Platform console:**
  - one call for the overview page summary;
  - a list of invoices across all stores;
  - an idempotency key on money actions.
- **A new screen to design (the API exists, no screen yet):**
  - **Platform console → System → Jobs:** the scheduled jobs (`GET /platform/system/jobs`, permission `system.view`) with their state, last error, next run and the "overdue" flag, and one job's runs (`GET /platform/system/jobs/{key}/runs`).
  - **Merchant dashboard → Settings → History:** what changed in the store's settings (`GET /admin/store/settings-history`).

**Made real by audit wave 2 (23 November), no longer proposals:** the media storage quota (plan limit `max_media_storage_mb`, usage in `GET /admin/billing`, 402 `plan_limit_reached` past it). The store-wide list of privacy requests already existed (`GET /admin/privacy-requests`). Wave 2 also gives the merchant screens real data for: product, category, custom-field and customer histories, the stock movements of a product, restoring archived products and categories, putting a return's pieces back in stock later, and bringing an erased customer back (frontend guide, section 24).

**Made real by audit wave 3 (24 November), no longer proposals:** filtering the platform's audit log by action and date (`action`, `from`, `to` on `GET /platform/audit-log`; both logs now share one entry shape). Wave 3 also adds the API for the two new screens listed above (frontend guide, section 25).

## Version history

- **1.0 (23 November 2026):** first version. 69 screens, the shared design system and the index.
