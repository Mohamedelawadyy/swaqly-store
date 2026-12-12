import { dirOf, LOCALES, type Locale } from '@souqly/core'
import type { ReactNode } from 'react'

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }))
}

export default async function RootLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const locale = ((await params).locale === 'en' ? 'en' : 'ar') as Locale
  return (
    <html lang={locale} dir={dirOf(locale)}>
      <body>{children}</body>
    </html>
  )
}
