import { NextResponse } from 'next/server'
import { PREVIEW_COOKIE } from '@/lib/request'

/**
 * Leaves a preview (frontend guide 20.15): drops the preview cookie and goes back to the page the form was on, which the
 * browser names in Referer (the layout drawing the bar does not know the path). Only a path on this same site is
 * followed; anything else goes home. ?quiet=1 answers 204, for the page that drops an expired token by itself.
 */
export function POST(request: Request): Response {
  const quiet = new URL(request.url).searchParams.get('quiet') === '1'
  const response = quiet
    ? new NextResponse(null, { status: 204 })
    : new NextResponse(null, { status: 303, headers: { Location: back(request) } })
  response.cookies.set(PREVIEW_COOKIE, '', { httpOnly: true, sameSite: 'lax', secure: true, path: '/', maxAge: 0 })
  return response
}

function back(request: Request): string {
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host')
  const referer = request.headers.get('referer')
  if (!host || !referer) return '/'
  let from: URL
  try {
    from = new URL(referer)
  } catch {
    return '/'
  }
  if (from.host !== host || from.pathname.startsWith('//')) return '/'
  return from.pathname + from.search
}
