import type { StorefrontRender } from '../../contract'
import render from './render-index.demo.json'

export type PageEntity = Extract<NonNullable<StorefrontRender['entity']>, { type: 'page' }>

const page = (slug: string, id: string, over: Partial<PageEntity>): PageEntity => ({
  type: 'page',
  id,
  slug,
  title: { ar: '', en: '' },
  body: { ar: '', en: '' },
  template_suffix: 'default',
  kind: 'standard',
  landing: null,
  seo: { title: { ar: '', en: '' }, description: { ar: '', en: '' } },
  status: 'published',
  published_at: '2026-11-01T10:00:00Z',
  updated_at: '2026-11-20T10:00:00Z',
  ...over,
})

/** «من إحنا»: both languages, a heading, a list and an inside link. */
export const aboutUs = page('about-us', 'pg-about', {
  title: { ar: 'من إحنا', en: 'About us' },
  body: {
    ar: '<h2>قصتنا</h2><p>بدأ متجر النيل سنة 2019 في ورشة صغيرة في المحلة الكبرى.</p><ul><li>خامات طبيعية بس</li><li>تصنيع محلي</li></ul><p><a href="/pages/shipping">سياسة الشحن</a></p>',
    en: '<h2>Our story</h2><p>Nile Store began in 2019 in a small workshop in El Mahalla El Kubra.</p><ul><li>Natural fibres only</li><li>Local making</li></ul><p><a href="/pages/shipping">Shipping policy</a></p>',
  },
  seo: { title: { ar: 'حكاية متجر النيل', en: '' }, description: { ar: 'إزاي بدأنا وبنشتغل إزاي.', en: '' } },
})

/** «سياسة الشحن»: Arabic only, no sections. */
export const shipping = page('shipping', 'pg-shipping', {
  title: { ar: 'سياسة الشحن', en: '' },
  body: { ar: '<p>بنوصّل لكل المحافظات في 2 لـ 4 أيام.</p>', en: '' },
})

export const storePages = [aboutUs, shipping]

const hero = render.document.sections.find((s) => s.type === 'hero')!

/** A free page as the backend draws it: the page as entity; about-us with a small hero after the body. */
export function pageRender(entity: PageEntity = aboutUs): StorefrontRender {
  const sections = entity.slug === 'about-us' ? [{ ...hero, id: 'page-hero', settings: { ...hero.settings, height: 'small' } }] : []
  return {
    ...(render as unknown as StorefrontRender),
    path: `/pages/${entity.slug}`,
    type: 'page',
    http_status: 200,
    template: { ...render.template, type: 'page' } as StorefrontRender['template'],
    document: { schemaVersion: 1, sections } as unknown as StorefrontRender['document'],
    entity,
    cache_tags: [...render.cache_tags.slice(0, 3), `page:${entity.id}`],
  }
}
