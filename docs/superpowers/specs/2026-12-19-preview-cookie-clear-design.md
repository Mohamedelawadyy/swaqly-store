# A broken preview link ends the preview — short design

**Approved:** 19 Dec 2026.

## Intent

A merchant previewing a draft has `sq_preview` set. Opening another preview link whose token is malformed
(`?preview_token=nope`) shows the published store on that visit, but the old cookie stays, so the next page brings the
old draft back. The store should stay as that visit showed it: no preview.

## What gets built

- `Resolved` gains `clearCookies: string[]`. `resolveIncoming` puts `sq_preview` in it when the browser sent that
  cookie and either the link's token is not usable or the cookie's own value is not a token.
- The proxy clears each one on its answer (the 303 or the rewrite) with the attributes it was set with: `httpOnly`,
  `sameSite: 'lax'`, `secure`, `path: '/'`, `maxAge: 0`.
- No cookie sent: nothing to clear, no extra header.

## Approaches

- **Chosen: a broken link clears the cookie.** A new link means "this is my preview now"; a broken one means none.
- Keeping the old preview on a broken link: the merchant opened a new link and would silently see an old draft.

## Tests

- `request.test.ts`: broken link with the cookie → `clearCookies` is `['sq_preview']`; broken cookie value → same;
  broken link without the cookie, a good link, the cookie alone, no preview → `[]`.
- `proxy.test.ts`: a broken link with the cookie answers 303 with a `Set-Cookie` for `sq_preview` with `Max-Age=0`.
