import { localizedHref, pickText, type Bilingual, type SectionProps } from '@/core'
import { copy } from '../copy'
import { navLinks } from '../layout/nav-links'
import { Container } from '../ui/container'

type Settings = { copyright_text?: Bilingual; show_payment_icons?: boolean }

export function FooterV1({ section, store, locale, nav }: SectionProps<Settings>) {
  const t = copy[locale]
  const links = navLinks(nav, locale)
  const copyright = pickText(section.settings.copyright_text, locale)
  const s = store as {
    contact?: { whatsapp?: string | null }
    payment_methods?: string[]
    branding?: { powered_by?: boolean }
  }
  const whatsapp = s.contact?.whatsapp?.replace(/[^\d]/g, '')
  const cod = section.settings.show_payment_icons !== false && (s.payment_methods ?? []).includes('cod')

  return (
    // The brand gradient, with the text colour tokens.ts checks against both stops: full strength, no dimming.
    <footer className="nsm:mt-10 nsm:bg-brand nsm:text-on-primary">
      <Container className="nsm:grid nsm:grid-cols-2 nsm:gap-8 nsm:py-12 nsm:text-sm nsm:md:grid-cols-4">
        <div className="nsm:col-span-2 nsm:flex nsm:flex-col nsm:gap-2 nsm:md:col-span-1">
          <div className="nsm:text-2xl nsm:font-bold">{store.name}</div>
        </div>
        {links.length > 0 ? (
          <nav aria-label={t.categories} className="nsm:flex nsm:flex-col nsm:gap-1">
            <b className="nsm:mb-1">{t.categories}</b>
            {links.map((link) => (
              <a key={link.href} href={link.href} className="nsm:py-1.5 nsm:underline-offset-4 nsm:hover:underline">
                {link.label}
              </a>
            ))}
          </nav>
        ) : null}
        <nav aria-label={t.help} className="nsm:flex nsm:flex-col nsm:gap-1">
          <b className="nsm:mb-1">{t.help}</b>
          <a href={localizedHref(locale, '/orders')} className="nsm:py-1.5 nsm:underline-offset-4 nsm:hover:underline">
            {t.track}
          </a>
          {whatsapp ? (
            <a href={`https://wa.me/${whatsapp}`} className="nsm:py-1.5 nsm:underline-offset-4 nsm:hover:underline">
              {t.whatsapp}
            </a>
          ) : null}
        </nav>
        {cod ? (
          <div className="nsm:flex nsm:flex-col nsm:gap-1">
            <b className="nsm:mb-1">{t.payment}</b>
            <span className="nsm:py-1.5">{t.cod}</span>
          </div>
        ) : null}
      </Container>
      {copyright ? (
        <div data-copyright="" className="nsm:pb-6 nsm:text-center nsm:text-xs">
          {copyright}
        </div>
      ) : null}
      {/* The platform's mark, while the store's plan keeps it (GET /storefront/store branding.powered_by). */}
      {s.branding?.powered_by === true ? (
        <div data-powered-by="" className="nsm:pb-6 nsm:text-center nsm:text-xs">
          {t.poweredBy}
        </div>
      ) : null}
    </footer>
  )
}
