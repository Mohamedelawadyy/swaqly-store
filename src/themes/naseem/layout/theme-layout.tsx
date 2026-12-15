import { resolveSections, type LayoutProps } from '@/core'
import { shellSections as sections } from '../sections/shell'

const KEY = 'souqly-basic'

/** Header group, page, footer group: the group documents come with GET /storefront/theme. */
export function ThemeLayout({ theme, store, categories, locale, children }: LayoutProps) {
  const groupProps = { data: theme.data, media: theme.media, store, locale, nav: categories, brand: theme.brand }
  const header = resolveSections({ key: KEY, sections }, theme.header.document)
  const footer = resolveSections({ key: KEY, sections }, theme.footer.document)
  return (
    <div className="nsm:flex nsm:min-h-screen nsm:flex-col">
      {header.map(({ section, Component }) => (
        <Component key={section.id} section={section} {...groupProps} />
      ))}
      <main id="main" className="nsm:flex-1">
        {children}
      </main>
      {footer.map(({ section, Component }) => (
        <Component key={section.id} section={section} {...groupProps} />
      ))}
    </div>
  )
}
