import { NextResponse, type NextRequest } from 'next/server'
import {
  DEVICE_COOKIE,
  forwardedCookieHeader,
  PREVIEW_COOKIE,
  PREVIEW_HEADER,
  REF_COOKIE,
  REF_DAYS,
  resolveIncoming,
  STORE_COOKIE,
  STORE_DAYS,
  type Resolved,
} from '@/lib/request'

/** Host → store and path → language, as an internal rewrite to /{locale}/{store}{path}. */
export function proxy(request: NextRequest) {
  let resolved
  try {
    resolved = resolveIncoming(
      {
        host: request.headers.get('host') ?? '',
        pathname: request.nextUrl.pathname,
        search: request.nextUrl.search,
        cookies: new Map(request.cookies.getAll().map((c) => [c.name, c.value])),
      },
      { DEV_STORE: process.env.DEV_STORE },
    )
  } catch {
    return new NextResponse('Not found', { status: 404 })
  }
  // A preview link: keep the token in a cookie and take it out of the address (frontend guide 20.15).
  if (resolved.redirectTo !== null)
    return answer(
      withCookies(NextResponse.redirect(new URL(resolved.redirectTo, request.url), 303), resolved),
      resolved,
    )
  const url = request.nextUrl.clone()
  url.pathname = resolved.rewriteTo
  // A new device cookie goes on the forwarded request too, so the page (the cart's quote) has it on the first visit.
  const headers = new Headers(request.headers)
  if (resolved.setCookies.length)
    headers.set('cookie', forwardedCookieHeader(request.headers.get('cookie'), resolved.setCookies))
  // Only the proxy names a preview: a header the browser sent itself is dropped.
  headers.delete(PREVIEW_HEADER)
  if (resolved.preview) headers.set(PREVIEW_HEADER, resolved.preview)
  const response = withCookies(NextResponse.rewrite(url, { request: { headers } }), resolved)
  if (resolved.preview) {
    // Drafts: never in a shared cache, never in search results.
    response.headers.set('Cache-Control', 'private, no-store')
    response.headers.set('X-Robots-Tag', 'noindex, nofollow')
  }
  return answer(response, resolved)
}

/** Vercel's own addresses: every answer keeps the copy out of search engines. */
function answer(response: NextResponse, resolved: Resolved): NextResponse {
  if (!resolved.indexable) response.headers.set('X-Robots-Tag', 'noindex, nofollow')
  return response
}

function withCookies(response: NextResponse, resolved: Resolved): NextResponse {
  for (const [name, value] of resolved.setCookies) {
    if (name === DEVICE_COOKIE) {
      response.cookies.set(name, value, {
        httpOnly: true,
        sameSite: 'lax',
        secure: true,
        path: '/',
        maxAge: 60 * 60 * 24 * 365,
      })
    } else if (name === REF_COOKIE) {
      // Not httpOnly: checkout clears it in the browser once used or refused.
      response.cookies.set(name, value, { sameSite: 'lax', secure: true, path: '/', maxAge: 60 * 60 * 24 * REF_DAYS })
    } else if (name === STORE_COOKIE) {
      response.cookies.set(name, value, {
        httpOnly: true,
        sameSite: 'lax',
        secure: true,
        path: '/',
        maxAge: 60 * 60 * 24 * STORE_DAYS,
      })
    } else if (name === PREVIEW_COOKIE) {
      // The storefront cannot read the token's expiry: a day at most; the backend says when it is dead.
      response.cookies.set(name, value, {
        httpOnly: true,
        sameSite: 'lax',
        secure: true,
        path: '/',
        maxAge: 60 * 60 * 24,
      })
    }
  }
  for (const name of resolved.clearCookies) {
    // The same attributes it was set with, or the browser keeps it.
    response.cookies.set(name, '', { httpOnly: true, sameSite: 'lax', secure: true, path: '/', maxAge: 0 })
  }
  return response
}

export const config = {
  // Everything except Next's own files, the API routes and the theme assets.
  matcher: ['/((?!_next/|api/|themes/|favicon.ico|icon.svg|robots.txt|sitemap.xml).*)'],
}
