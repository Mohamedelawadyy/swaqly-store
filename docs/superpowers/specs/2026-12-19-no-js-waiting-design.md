# No "loading" next to the no-JS note — short design

**Approved:** 19 Dec 2026.

## Intent

Since store pages render without JavaScript (9e2e43f), the browser-only platform pages show two things to a visitor
with JavaScript off: the `<noscript>` note ("needs JavaScript") and the island's server-drawn waiting state
("بنجهّز سلتك…", or the order page's skeleton), which never goes away. Only the note should show.

## What gets built

- The waiting state each island draws first carries `data-plt-waiting`: cart, checkout, account, order page, unsubscribe.
- One server component, `NoScriptNote` (`src/platform-ui/no-script-note.tsx`), replaces the six repeated `<noscript>`
  blocks (cart, checkout, account, orders, orders/track, unsubscribe pages). It renders
  `<noscript><style>[data-plt-waiting]{display:none}</style><p className="plt-cart__loading">{text}</p></noscript>`.
  The style applies only with scripting off, so nothing changes for anyone with JavaScript.

## Approaches

- **Chosen: a CSS rule inside `<noscript>`.** No JavaScript, one component, the waiting state untouched for everyone else.
- Not drawing the waiting state on the server: visitors with JavaScript would see a blank area until the island mounts.
- Anything in JavaScript: useless exactly when JavaScript is off.

## Tests

- Each of the five views: its server-rendered HTML (`renderToString`) carries `data-plt-waiting`.
- `NoScriptNote`: renders the style and the text inside `<noscript>`.
- The no-JS e2e: the cart HTML has the hiding style inside its `<noscript>`.
