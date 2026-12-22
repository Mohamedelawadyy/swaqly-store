import { isServices, pickText, type Bilingual, type SectionProps, type StorefrontProduct } from '@/core'
import { Container } from '../ui/container'
import { ProductCard } from '../ui/product-card'
import { SectionHeader } from '../ui/section-header'

type Settings = { limit?: number; title?: Bilingual; columns?: number }

const columnClass: Record<number, string> = {
  2: 'nsm:md:grid-cols-2',
  3: 'nsm:md:grid-cols-3',
  4: 'nsm:md:grid-cols-4',
  5: 'nsm:md:grid-cols-5',
  6: 'nsm:md:grid-cols-6',
}

export function ProductGridV1({ section, data, store, locale }: SectionProps<Settings>) {
  const ids = data.sections[section.id]?.products ?? []
  const limit = Math.max(1, Math.min(48, section.settings.limit ?? 8))
  const products = ids
    .map((id) => data.products[id])
    .filter((p): p is StorefrontProduct => Boolean(p))
    .slice(0, limit)
  if (products.length === 0) return null
  const title = pickText(section.settings.title, locale)
  const headingId = `${section.id}-title`
  const columns = columnClass[section.settings.columns ?? 4] ?? columnClass[4]

  return (
    <section aria-labelledby={title ? headingId : undefined} className="nsm:py-8 nsm:md:py-10">
      <Container>
        {title ? <SectionHeader id={headingId} title={title} /> : null}
        <div className={`nsm:grid nsm:grid-cols-2 nsm:gap-x-4 nsm:gap-y-8 nsm:md:gap-5 ${columns}`}>
          {products.map((product) => (
            <ProductCard key={product.id} product={product} locale={locale} quickAdd={!isServices(store)} />
          ))}
        </div>
      </Container>
    </section>
  )
}
