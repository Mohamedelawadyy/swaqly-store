import 'server-only'
import sanitizeHtml from 'sanitize-html'
import type { StorefrontRenderData } from '../../contract'
import type { Locale } from '../i18n'
import { linkHref } from '../links'

/** Not an allowed tag: a link renamed to it loses the tag and keeps its text. */
const UNWRAP = 'nsm-unwrap'
const NO_DATA = { products: {}, categories: {}, pages: {}, media: {}, sections: {} } as unknown as StorefrontRenderData

/**
 * The merchant's rich text (a product description), safe to put in the page as HTML. Server only: the backend checks
* it too, but older values may hold what it refuses now. Unknown tags go and their text stays; links follow the same
 * rules as theme links (https, or a path inside the store, localized).
 */
export function sanitizeRichText(html: string, locale: Locale): string {
  return sanitizeHtml(html, {
    allowedTags: ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 'ul', 'ol', 'li', 'h2', 'h3', 'h4', 'blockquote', 'a'],
    allowedAttributes: { a: ['href', 'rel', 'target'] },
    allowedSchemes: ['https', 'http'],
    allowProtocolRelative: false,
    disallowedTagsMode: 'discard',
    transformTags: {
      // Editors write one <div> per line: dropping the tag would run the lines together.
      div: 'p',
      a: (_tag, attribs): sanitizeHtml.Tag => {
        const href = linkHref({ type: 'url', url: attribs.href ?? '' }, NO_DATA, locale)
        if (href === null) return { tagName: UNWRAP, attribs: {} }
        if (href.startsWith('/')) return { tagName: 'a', attribs: { href } }
        return { tagName: 'a', attribs: { href, rel: 'nofollow noopener', target: '_blank' } }
      },
    },
  })
}
