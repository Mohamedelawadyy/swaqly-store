# Four small product-page fixes — short design

**Approved:** 19 Dec 2026.

## Intent

Leftovers from the product page review (13 Dec), still in the code on 19 Dec:
1. «اتضاف للسلة ✓» shows when the line is already at 99 and nothing was added (the page's button and the cards' quick add).
2. «اتنسخ الرابط» never goes away.
3. The «الوصف» heading shows over nothing when an HTML description is empty once sanitized (e.g. only a `<script>`).
4. Clearing the site's storage from another tab leaves the header's cart count as it was.

## What gets built

1. `addToCart` (`src/core/modules/cart/cart.store.ts`) reports how many it really added: its ok result gains
   `added: number` (0 when the line was already at `MAX_LINE_QUANTITY`; a partial add counts what fit). The other
   writers' results are unchanged. When `added === 0`:
   - the page's `AddToCart` shows an error-tone message `full` instead of «added»;
   - the cards' `QuickAdd` announces `full` (status `full`, no check mark).
   Copy (`src/themes/naseem/copy.ts`, `full`): ar «عندك أقصى كمية من المنتج ده في السلة (99)», en «Your cart already
   has the most of this you can add (99)».
2. `ShareButton` clears «اتنسخ الرابط» after 3 seconds, like the add button's message.
3. The description is prepared once in `product-main.v1.tsx` (sanitized HTML, or the paragraphs); the section and its
   heading show only when that is not empty. An HTML description counts as empty when the sanitized markup has no text
   (tags and whitespace only) and no image.
4. `subscribeCart` also reads the cart on a `storage` event with `key === null` (the whole storage cleared).

## Approaches

- **Chosen: `added` from `addToCart`.** The one place that knows what changed; both buttons read it.
- Compare the cart before and after in each button: the same logic twice, and racy with another tab.

## Tests

- `cart.store` tests: `added` is the quantity for a new line, what fit for a partial add (97 + 5 → 2), 0 at 99.
- `AddToCart` and `QuickAdd` tests: a line at 99, then add → the `full` text, not «added».
- `ShareButton` test (fake timers): the copied text is gone after 3 s.
- `product-main` test: `description_format: 'html'` with `<script>x</script>` → no «الوصف» heading; a real one still shows.
- `subscribeCart` test: a `storage` event with `key: null` calls back with the (now empty) cart.
