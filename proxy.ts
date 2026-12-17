import { NextResponse, type NextRequest } from 'next/server'
import { DEVICE_COOKIE, forwardedCookieHeader, REF_COOKIE, REF_DAYS, resolveIncoming } from '@/lib/request'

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
  const url = request.nextUrl.clone()
  url.pathname = resolved.rewriteTo
  // A new device cookie goes on the forwarded request too, so the page (the cart's quote) has it on the first visit.
  const headers = new Headers(request.headers)
  if (resolved.setCookies.length) headers.set('cookie', forwardedCookieHeader(request.headers.get('cookie'), resolved.setCookies))
  const response = NextResponse.rewrite(url, { request: { headers } })
  for (const [name, value] of resolved.setCookies) {
    if (name === DEVICE_COOKIE) {
      response.cookies.set(name, value, { httpOnly: true, sameSite: 'lax', secure: true, path: '/', maxAge: 60 * 60 * 24 * 365 })
    } else if (name === REF_COOKIE) {
      // Not httpOnly: checkout clears it in the browser once used or refused.
      response.cookies.set(name, value, { sameSite: 'lax', secure: true, path: '/', maxAge: 60 * 60 * 24 * REF_DAYS })
    }
  }
  return response
}

export const config = {
  // Everything except Next's own files, the API routes and the theme assets.
  matcher: ['/((?!_next/|api/|themes/|favicon.ico|icon.svg|robots.txt|sitemap.xml).*)'],
}
