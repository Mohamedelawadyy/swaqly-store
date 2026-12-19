# «سوقلي» in the footer, and no coupon box when coupons are off — short design

**Approved:** 19 Dec 2026.

## Intent

Two things `GET /storefront/store` already says and the storefront ignores (frontend guide §28 and the line on
`branding.powered_by`):

1. A store whose plan keeps the platform's mark shows it in the footer.
2. A store with the `coupons` capability off shows no coupon box: the guide says "show only what is on", and a code
   would only come back as `422 coupon_invalid` (reason `unavailable`).

## What gets built

- **Footer (Naseem `footer.v1`):** when `store.branding.powered_by` is `true`, a small line under the copyright:
  ar «سوقلي» (the user's wording: the name alone), en "Powered by Souqly". No link (the guide gives no address).
  `false` or missing: nothing.
- **Coupons:** `coupons = store.capabilities?.coupons !== 'off'` (missing capabilities, an older backend: on).
  - Cart page → `CartView` gets `coupons: boolean`; checkout's `shopOf` adds `coupons` to `CheckoutShop`.
  - Off: the coupon form is not drawn, and a code saved in the browser is neither shown nor sent with the quote or the
    order. It is not deleted, so it works again if the merchant turns coupons back on.

## Approaches

1. **Hide the box and drop the saved code from requests (picked).** What the guide asks.
2. Keep the box and show the backend's `coupon_invalid`. Rejected: the guide says to hide it, and the shopper would see
   an error for a code they did not type now.

## Constraints

- Budgets unchanged (a prop and a line of text).
- Client code imports nothing from the `@/core` barrel.
