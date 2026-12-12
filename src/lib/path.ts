/** The catch-all route's segments as a storefront path; null when one holds a malformed escape such as a lone `%`. */
export function decodeSegments(segments: string[] | undefined): string | null {
  try {
    return '/' + (segments ?? []).map(decodeURIComponent).join('/')
  } catch {
    return null
  }
}
