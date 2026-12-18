# Quick «أضف للسلة» on product cards — short design

**Approved:** 18 Dec 2026.

## Intent

The shopper adds a product to the cart straight from its card (home page grid, categories, search, "show more"),
without opening the product page. One fewer step to the cart.

## What gets built

- **Which cards:** only products that can go in the cart as they are: no variants (`variants: []`), `in_stock`,
  `purchasable: true`, `purchase_block: 'none'`, and `input_fields` empty. A card missing any of the live fields gets no
  button (an older backend: same as today). Everything else keeps today's card, which opens the product page. On the
  demo store, that is 3 of the 6 products.
- **Look:** as the design (`docs/design/storefront/catalog.html`, `.quick`): a 40px «+» on the image's bottom end
  corner, surface background, soft shadow, radius 12px. Accessible name «أضف {name} للسلة» / "Add {name} to cart". It
  sits above the card's covering link, so pressing it does not open the page.
- **After pressing:** one unit is added (merged with the same line if it is there). The icon becomes ✓ for 2 seconds,
  and a polite live region says «اتضافت للسلة» / "Added to cart". The header count updates on its own (cart event). If
  the browser will not save: the region says «مقدرناش نحفظ السلة في المتصفح» / "Couldn't save the cart in this browser".
- **Without JavaScript:** the button is not drawn (it renders nothing on the server and while hydrating).
- **Size:** a small island of its own; labels come from the server as props. Theme page budgets must stay within +1 KB.

## Approaches

1. **Button only on simple products (picked).** Small, honest: «+» always means "added".
2. Button on every card, opening the product page for variant products. Rejected: «+» that navigates is a surprise.
3. A size picker popover on the card. Rejected for now: much more code and bundle for a first version.

## Left to the builder

File names, the exact ✓ icon, and test structure.
