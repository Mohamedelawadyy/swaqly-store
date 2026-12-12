import { NextResponse, type NextRequest } from 'next/server'
import { DEVICE_COOKIE, resolveIncoming } from './lib/request'

/** Host → store and path → language, as an internal rewrite to /{locale}/{store}{path}. */
export function proxy(request: NextRequest) {
  let resolved
  try {
    resolved = resolveIncoming(
      {
        host: request.headers.get('host') ?? '',
        pathname: request.nextUrl.pathname,
        cookies: new Map(request.cookies.getAll().map((c) => [c.name, c.value])),
      },
      { DEV_STORE: process.env.DEV_STORE },
    )
  } catch {
    return new NextResponse('Not found', { status: 404 })
  }
  const url = request.nextUrl.clone()
  url.pathname = resolved.rewriteTo
  const response = NextResponse.rewrite(url)
  for (const [name, value] of resolved.setCookies) {
    if (name === DEVICE_COOKIE) {
      response.cookies.set(name, value, { httpOnly: true, sameSite: 'lax', secure: true, path: '/', maxAge: 60 * 60 * 24 * 365 })
    }
  }
  return response
}

export const config = {
  // Everything except Next's own files, the API routes and the theme assets.
  matcher: ['/((?!_next/|api/|themes/|favicon.ico|icon.svg|robots.txt|sitemap.xml).*)'],
}
