import { dirOf, LOCALES } from '@souqly/core'
import type { ReactNode } from 'react'
import { localeParam } from '../../lib/locale-param'

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }))
}

export default async function RootLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const locale = localeParam((await params).locale)
  return (
    <html lang={locale} dir={dirOf(locale)}>
      <body>{children}</body>
    </html>
  )
}
