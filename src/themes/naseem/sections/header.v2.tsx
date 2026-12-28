import { isRestaurant, isServices, localizedHref, type SectionProps, type StorefrontTheme } from '@/core'
import { copy } from '../copy'
import { MobileNav } from '../layout/mobile-nav'
import { CartCount, WhenCartFilled } from '../ui/cart-count'
import { navLinks } from '../layout/nav-links'
import { Container } from '../ui/container'
import { cn } from '../ui/cn'

type Settings = { sticky?: boolean; show_search?: boolean; transparent?: boolean }

const icon =
  'nsm:grid nsm:size-11 nsm:place-items-center nsm:rounded-theme nsm:border nsm:border-line nsm:bg-surface nsm:shadow-soft nsm:transition nsm:hover:border-primary nsm:hover:text-primary'

export function HeaderV2({ section, store, locale, nav, brand }: SectionProps<Settings> & { brand?: StorefrontTheme['brand'] }) {
  const t = copy[locale]
  const categories = navLinks(nav, locale)
  // A restaurant's menu comes first (spec 2026-12-22).
  const links = isRestaurant(store) ? [{ href: localizedHref(locale, '/menu'), label: t.menuPage }, ...categories] : categories
  const logo = brand?.logo?.status === 'active' && brand.logo.url ? brand.logo.url : null
  const home = localizedHref(locale, '/')
  const cartLink = (
    <a href={localizedHref(locale, '/cart')} aria-label={t.cart} className={cn(icon, 'nsm:relative')}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M5 7h14l-1.5 12h-11z" />
        <path d="M9 7a3 3 0 0 1 6 0" />
      </svg>
      <CartCount label={t.cart} labelWithCount={t.cartWithCount} />
    </a>
  )

  return (
    <header
      className={cn(
        'nsm:z-30 nsm:border-b nsm:border-line/70',
        section.settings.transparent ? 'nsm:bg-transparent' : 'nsm:bg-surface/80 nsm:shadow-soft nsm:backdrop-blur-xl',
        section.settings.sticky !== false && 'nsm:sticky nsm:top-0',
      )}
    >
      <Container className="nsm:flex nsm:flex-wrap nsm:items-center nsm:gap-x-3 nsm:gap-y-3 nsm:py-4 nsm:md:gap-x-6">
        {links.length > 0 ? <MobileNav label={t.menu} closeLabel={t.closeMenu} links={links} /> : null}
        <a href={home} className="nsm:text-2xl nsm:font-bold">
          {logo ? <img src={logo} alt={store.name} height={40} className="nsm:h-10 nsm:w-auto" /> : store.name}
        </a>
        {links.length > 0 ? (
          <nav aria-label={t.categories} className="nsm:hidden nsm:nav:block">
            <ul className="nsm:flex nsm:gap-6 nsm:text-[15px] nsm:font-medium">
              {links.map((link) => (
                <li key={link.href}>
                  <a href={link.href} className="nsm:relative nsm:py-1 nsm:transition-colors nsm:hover:text-primary nsm:after:absolute nsm:after:inset-x-0 nsm:after:-bottom-0.5 nsm:after:h-0.5 nsm:after:origin-center nsm:after:scale-x-0 nsm:after:rounded-full nsm:after:bg-brand-line nsm:after:transition-transform nsm:hover:after:scale-x-100">
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
        <div className="nsm:ms-auto nsm:flex nsm:items-center nsm:gap-2 nsm:md:gap-2.5">
          {section.settings.show_search !== false ? (
            <form role="search" action={localizedHref(locale, '/search')} className="nsm:hidden nsm:md:block">
              <label className="nsm:flex nsm:h-11 nsm:min-w-56 nsm:items-center nsm:gap-2 nsm:rounded-full nsm:border nsm:border-line nsm:bg-bg nsm:px-4 nsm:text-muted nsm:shadow-[inset_0_1px_2px_color-mix(in_oklab,var(--ink)_6%,transparent)] nsm:transition nsm:focus-within:border-primary nsm:focus-within:ring-4 nsm:focus-within:ring-primary/15">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </svg>
                <span className="nsm:sr-only">{t.search}</span>
                <input type="search" name="q" placeholder={t.searchPlaceholder} className="nsm:w-full nsm:bg-transparent nsm:text-ink nsm:outline-none" />
              </label>
            </form>
          ) : null}
          {section.settings.show_search !== false ? (
            // Phones: the box above is desktop-only, so a link to the search page, which has its own box.
            <a href={localizedHref(locale, '/search')} aria-label={t.search} className={cn(icon, 'nsm:md:hidden')}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
            </a>
          ) : null}
          <a href={localizedHref(locale, '/account')} aria-label={t.account} className={icon}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
            </svg>
          </a>
          {isServices(store) ? (
            // A services store books from the product page (spec 2026-12-22 services booking), so no cart link,
            // until a product with no booking set up is added: then the shopper needs a way to the cart.
            <WhenCartFilled>{cartLink}</WhenCartFilled>
          ) : (
            cartLink
          )}
        </div>
      </Container>
    </header>
  )
}
