/** The site's own address (the store's domain) from the request's headers, for absolute links. Local hosts speak http. */
export function originOf(h: Headers): string {
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? ''
  const local = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)
  const proto = h.get('x-forwarded-proto') ?? (local ? 'http' : 'https')
  return `${proto}://${host}`
}
