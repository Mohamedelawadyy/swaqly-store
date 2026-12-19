# An unused coupon survives an order — short design

**Approved:** 19 Dec 2026.

## Intent

While a store's coupons are off, a code the shopper saved earlier stays in the browser, unseen and unsent, so it comes
back when coupons are switched on again (`savedCoupon` in `checkout-view.tsx`). But placing an order cleared it every
time, so an order placed while coupons were off lost a code it never used.

## What gets built

- `placed()` in `src/platform-ui/checkout/checkout-view.tsx` clears the saved coupon only when `shop.coupons` is true
  (the code went with the order). Everything else it clears stays as it is.

## Approaches

- **Chosen: clear only a code that was used.** Matches what the page already promises while coupons are off.
- Always clear, and fix the comment: the shopper loses a code they never used.

## Tests

- `checkout-view.test.tsx`: coupons off, a saved code, the order placed → the code is still saved.
- The existing "coupons on: the order clears the code" behaviour stays green.
