import type { Locale, MenuProps, MenuSection, StorefrontProduct, StorefrontProductLive } from '@/core'
import { localizedHref } from '@/core/shared/i18n'
import { menuAction } from '../rules/purchase'
import { Container } from '../ui/container'
import { Media } from '../ui/media'
import { Price } from '../ui/price'
import { QuickAdd } from '../ui/quick-add'

const words = {
  ar: {
    title: 'المنيو',
    groups: 'أقسام المنيو',
    others: 'أصناف تانية',
    choose: 'اختار',
    chooseLabel: (name: string) => `اختار ${name}`,
    soldOut: 'خلص',
    soldOutToday: 'خلص النهارده',
    unavailable: 'مش متاح دلوقتي',
    failed: 'مقدرناش نحمّل المنيو، جرّب تاني',
    empty: 'لسه مفيش أصناف في المنيو',
    add: (name: string) => `أضف ${name} للسلة`,
    added: 'اتضافت للسلة',
    cantSave: 'مقدرناش نحفظ السلة في المتصفح',
    full: 'عندك أقصى كمية من الصنف ده في السلة (99)',
    limit: 'المحل بيبيع لحد {n} من الصنف ده في الطلب الواحد',
  },
  en: {
    title: 'Menu',
    groups: 'Menu sections',
    others: 'More items',
    choose: 'Choose',
    chooseLabel: (name: string) => `Choose ${name}`,
    soldOut: 'Sold out',
    soldOutToday: 'Sold out today',
    unavailable: 'Not available now',
    failed: "Couldn't load the menu, try again",
    empty: 'Nothing on the menu yet',
    add: (name: string) => `Add ${name} to cart`,
    added: 'Added to cart',
    cantSave: "Couldn't save the cart in this browser",
    full: 'Your cart already has the most of this you can add (99)',
    limit: 'The store sells up to {n} of this per order',
  },
}

const anchor = (section: MenuSection) => `menu-${section.slug ?? 'others'}`

/** A restaurant's menu (spec 2026-12-22): chips to each group, then the groups' items as rows to order from. */
export function MenuTemplate({ locale, sections }: MenuProps) {
  const t = words[locale]
  return (
    <Container className="nsm:flex nsm:flex-col nsm:gap-6 nsm:py-10">
      <h1 className="nsm:text-3xl nsm:font-bold">{t.title}</h1>
      {sections === null ? (
        <p role="alert" className="nsm:text-muted">
          {t.failed}
        </p>
      ) : sections.length === 0 ? (
        <p className="nsm:text-muted">{t.empty}</p>
      ) : (
        <>
          <nav aria-label={t.groups} className="nsm:sticky nsm:top-19 nsm:z-20 nsm:-mx-5 nsm:bg-bg/90 nsm:px-5 nsm:py-3 nsm:backdrop-blur">
            <ul className="nsm:flex nsm:gap-2 nsm:overflow-x-auto">
              {sections.map((section) => (
                <li key={anchor(section)} className="nsm:shrink-0">
                  <a
                    href={`#${anchor(section)}`}
                    className="nsm:block nsm:rounded-full nsm:border nsm:border-line nsm:bg-surface nsm:px-4 nsm:py-2 nsm:text-sm nsm:font-medium nsm:transition nsm:hover:border-primary nsm:hover:text-primary"
                  >
                    {section.name || t.others}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          {sections.map((section) => (
            <section key={anchor(section)} id={anchor(section)} className="nsm:scroll-mt-36" aria-labelledby={`${anchor(section)}-title`}>
              <h2 id={`${anchor(section)}-title`} className="nsm:mb-3 nsm:text-xl nsm:font-bold">
                {section.name || t.others}
              </h2>
              <ul className="nsm:divide-y nsm:divide-line/70 nsm:rounded-theme-l nsm:border nsm:border-line/60 nsm:bg-surface">
                {section.items.map((product) => (
                  <MenuRow key={product.id} product={product} locale={locale} />
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </Container>
  )
}

function MenuRow({ product, locale }: { product: StorefrontProduct; locale: Locale }) {
  const t = words[locale]
  const href = localizedHref(locale, `/products/${product.slug}`)
  const action = menuAction(product)
  const line = (product as StorefrontProduct & Partial<StorefrontProductLive>).description_text ?? null
  return (
    <li className="nsm:flex nsm:items-center nsm:gap-4 nsm:p-3">
      <div className="nsm:w-16 nsm:shrink-0 nsm:overflow-hidden nsm:rounded-theme">
        <Media src={product.images[0]} alt="" ratio="1/1" sizes="64px" className={action === 'add' || action === 'choose' ? undefined : 'nsm:opacity-60'} />
      </div>
      <div className="nsm:flex nsm:min-w-0 nsm:flex-1 nsm:flex-col nsm:gap-1">
        <a href={href} className="nsm:font-medium nsm:hover:text-primary">
          {product.name}
        </a>
        {line ? <p className="nsm:truncate nsm:text-sm nsm:text-muted">{line}</p> : null}
        <Price amount={product.price.amount} compareAt={product.price.compare_at_amount} currency={product.price.currency} locale={locale} />
      </div>
      <div className="nsm:shrink-0">
        {action === 'add' ? (
          <QuickAdd
            productId={product.id}
            placement="inline"
            labels={{ add: t.add(product.name), added: t.added, cantSave: t.cantSave, full: t.full, limit: t.limit }}
          />
        ) : action === 'choose' ? (
          <a
            href={href}
            aria-label={t.chooseLabel(product.name)}
            className="nsm:rounded-full nsm:border nsm:border-line nsm:px-4 nsm:py-2 nsm:text-sm nsm:font-medium nsm:hover:border-primary nsm:hover:text-primary"
          >
            {t.choose} ›
          </a>
        ) : (
          <span className="nsm:text-sm nsm:text-muted">{action === 'sold_out' ? t.soldOut : action === 'sold_out_today' ? t.soldOutToday : t.unavailable}</span>
        )}
      </div>
    </li>
  )
}
