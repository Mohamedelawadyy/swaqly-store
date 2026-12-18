import type { Locale } from '@/core/shared/i18n'

/** The preview bar's words ({name}: the template's name, {version}: its version). Frontend guide 20.15, 20.24. */
export interface PreviewCopy {
  region: string
  draft: string
  catalog: string
  invalid: string
  failed: string
  leave: string
}

const ar: PreviewCopy = {
  region: 'المعاينة',
  draft: 'معاينة: مش منشور',
  catalog: 'بتعاين قالب {name} {version}: لسه ماتضافش',
  invalid: 'رابط المعاينة خلص: افتحه تاني من لوحة التحكم',
  failed: 'مقدرناش نحمّل المعاينة، جرّب تاني',
  leave: 'اخرج من المعاينة',
}

const en: PreviewCopy = {
  region: 'Preview',
  draft: 'Preview: not published',
  catalog: 'Previewing the template {name} {version}: not added yet',
  invalid: 'The preview link has expired: open it again from the dashboard',
  failed: "Couldn't load the preview, try again",
  leave: 'Leave preview',
}

export const previewCopy = (locale: Locale): PreviewCopy => (locale === 'en' ? en : ar)
