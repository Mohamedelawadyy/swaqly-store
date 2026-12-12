import type { Locale } from '../i18n/locale'

/** Who is asking: the store (slug or host), the shopper's language and device, and a preview token if any. */
export interface RequestContext {
  apiUrl: string
  store: string
  locale: Locale
  deviceId?: string
  previewToken?: string
}
