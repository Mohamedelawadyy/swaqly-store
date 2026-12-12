# Souqly storefront design

**Version 1.1, 12 December 2026.**

This folder holds the visual design of the storefront: 12 static HTML screens. They open from disk with no server and no network, except for the fonts, which load from Google Fonts. The storefront is built from this reference, and the Naseem theme follows its look.

## How to open it

Open `index.html` in a browser. It lists every screen. The button in the corner of every page does three things:
- switches between Arabic (right to left) and English (left to right);
- changes the theme between auto, light and dark;
- takes you back to the index.

The browser remembers your choice.

| Screen | File |
|---|---|
| Home | `storefront/home.html` |
| Catalogue | `storefront/catalog.html` |
| Product | `storefront/product.html` |
| Cart | `storefront/cart.html` |
| Checkout | `storefront/checkout.html` |
| Order confirmed | `storefront/order-confirmed.html` |
| Track order | `storefront/track.html` |
| My account | `storefront/account.html` |
| Write a review | `storefront/review.html` |
| Free-form page (About us) | `storefront/page.html` |
| Store states (closed, holiday, suspended) | `storefront/store-closed.html` |
| Unsubscribe | `storefront/unsubscribe.html` |

## Design system

- **`assets/souqly.css`** holds everything shared:
  - **Colours:** the Souqly shades, the promo and points colour, and the status colours (ok, info, warning, error, muted) in light and dark.
  - **Fonts:** IBM Plex Sans Arabic for text, and Inter for numbers with fixed-width digits.
  - **Sizes:** spacing on an 8px base, and corner radii of 8, 12, 18 and 24.
  - **Components:** cards, buttons, status badges, form fields, switches, tabs, alerts, empty state, loading, timeline, dialogs and the product card.
  - **Direction:** everything uses logical properties (start/end instead of left/right), so it works in both directions unchanged.
- **`assets/souqly.js`** switches language and theme. It also switches the attributes CSS can't (`placeholder`, `aria-label`, `title`) through `data-l10n`.
- **The store colour:** every storefront page uses `--shop-accent`, which comes from the theme setting `brand.color_primary`.

## Screen rules

- Every text is in both languages: `<span lang="ar">…</span><span lang="en">…</span>`.
- States appear with the same names as in the API: order, payment, review, stock and others. A state with no value shows as `none`, not as empty.
- Every screen ends with an **API** box:
  - the endpoints that feed it;
  - notable headers, such as `Idempotency-Key` when placing an order;
  - the special cases drawn.
- **The special cases drawn:**
  - **Screen data:** empty, loading, error, and validation errors (422).
  - **Store status:** a store on holiday, winding down or suspended.
- Every screen is mobile first, then desktop.

## Version history

- **1.1 (12 December 2026):** the folder now holds the storefront only, in the storefront repo. The merchant dashboard, platform console and sign-in designs live in the dashboard repo.
- **1.0 (23 November 2026):** first version. 69 screens for the whole platform, the shared design system and the index.
