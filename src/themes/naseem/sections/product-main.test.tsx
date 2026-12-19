import { render as draw, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { formatMoney, type ProductEntity, type ThemeSection } from '@/core'
import { demo } from '../test/fixtures'
import { ProductMainV1, PRODUCT_FORM_ID } from './product-main.v1'

const section = { id: 'main', type: 'productMain', version: 1, blocks: [], disabled: false, settings: { show_share: true, show_quantity: true } } as unknown as ThemeSection & {
  settings: { show_share?: boolean; show_quantity?: boolean }
}

function drawProduct(change: Partial<ProductEntity> = {}, locale: 'ar' | 'en' = 'ar') {
  const r = demo.productRender()
  const entity = { ...demo.product(), ...change }
  return draw(<ProductMainV1 section={section} data={r.data} media={r.data.media} store={demo.store()} locale={locale} entity={entity} />)
}

const form = () => document.getElementById(PRODUCT_FORM_ID) as HTMLFormElement

describe('Naseem productMain', () => {
  it('name, price and discount', () => {
    drawProduct()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('قميص قطن أبيض')
    expect(document.querySelector('[data-nsm-price]')).toHaveTextContent(formatMoney(45000, 'EGP', 'ar').replace(/\s+/g, ' '))
    // once in the page, once in the phone's sticky bar
    expect(screen.getAllByText('-25%')).toHaveLength(2)
    expect(screen.getByRole('link', { name: 'رجالي' })).toHaveAttribute('href', '/categories/men')
  })

  it('sizes: S and M enabled, L disabled and labelled sold out, none chosen', () => {
    drawProduct()
    const group = screen.getByRole('group', { name: 'المقاس' })
    const radios = within(group).getAllByRole('radio') as HTMLInputElement[]
    expect(radios.map((r) => r.value)).toEqual(['S', 'M', 'L'])
    expect(radios.map((r) => r.disabled)).toEqual([false, false, true])
    expect(radios[2]).toHaveAccessibleName(/نفدت الكمية/)
    expect(radios.some((r) => r.checked)).toBe(false)
    expect(form().elements.namedItem('product_id')).toHaveValue(demo.product().id)
  })

  it('the only size in stock is chosen', () => {
    const variants = demo.product().variants.map((v) => ({ ...v, in_stock: v.options.size === 'M' }))
    drawProduct({ variants })
    expect(screen.getByRole('radio', { name: 'M' })).toBeChecked()
  })

  it('quantity input only when show_quantity is not false', () => {
    drawProduct()
    expect(form().elements.namedItem('quantity')).toHaveValue(1)
  })

  it('no images: a placeholder with the first letter', () => {
    drawProduct()
    expect(document.querySelector('[data-nsm-gallery-empty]')).toHaveTextContent('ق')
  })

  it('images: one slide each, the first loaded eagerly, thumbnails linking to them', () => {
    drawProduct({ images: ['/a.jpg', '/b.jpg'] })
    const slides = document.querySelectorAll('[data-nsm-slide]')
    expect(slides).toHaveLength(2)
    expect(slides[1]!.id).toBe('nsm-img-1')
    expect(document.querySelector('a[href="#nsm-img-1"]')).not.toBeNull()
  })

  it('specs from the store fields that have a value', () => {
    drawProduct()
    const store = demo.store()
    const material = store.product_fields.find((f) => f.key === 'material')!
    const cotton = material.options.find((o) => o.value === 'cotton')!
    const specs = screen.getByRole('region', { name: 'المواصفات' })
    expect(within(specs).getByText(material.label_text)).toBeInTheDocument()
    expect(within(specs).getByText(cotton.label_text)).toBeInTheDocument()
    expect(within(specs).queryByText('الفئة')).toBeNull()
  })

  it('rating: none yet, off, and an average', () => {
    const { unmount } = drawProduct()
    expect(screen.getByText('لا توجد تقييمات بعد')).toBeInTheDocument()
    unmount()
    const off = drawProduct({ rating_status: 'disabled', rating: null })
    expect(screen.queryByText('لا توجد تقييمات بعد')).toBeNull()
    expect(screen.queryByRole('img', { name: /تقييم/ })).toBeNull()
    off.unmount()
    drawProduct({ rating: { average: 4.5, count: 2, breakdown: { 1: 0, 2: 0, 3: 0, 4: 1, 5: 1 } } })
    expect(screen.getByText('4.5 (2 تقييم)')).toBeInTheDocument()
  })

  it.each([
    [{ purchasable: false }, 'غير متاح للشراء حاليًا'],
    [{ purchase_block: 'unknown_future_value' }, 'غير متاح للشراء حاليًا'],
    [{ input_fields: [{}] }, 'المنتج ده محتاج بيانات إضافية، قريبًا'],
    [{ in_stock: false }, 'نفدت الكمية'],
  ] as const)('a product that cannot be bought: %o', (change, reason) => {
    drawProduct(change as Partial<ProductEntity>)
    const buttons = screen.getAllByRole('button', { name: reason })
    for (const b of buttons) expect(b).toBeDisabled()
  })

  it('an html description with nothing left after sanitizing has no heading; text left from a dropped link keeps it', () => {
    const { unmount } = drawProduct({ description_format: 'html', description: '<script>x</script>' })
    expect(screen.queryByRole('region', { name: 'الوصف' })).toBeNull()
    expect(screen.queryByText('الوصف')).toBeNull()
    unmount()
    drawProduct({ description_format: 'html', description: '<p><a href="javascript:x">قطن</a>&nbsp;</p>' })
    expect(screen.getByRole('region', { name: 'الوصف' })).toHaveTextContent('قطن')
  })

  it('html description is sanitized; text description becomes paragraphs', () => {
    const { unmount } = drawProduct({ description_format: 'html', description: '<p>a</p><script>x</script>' })
    expect(screen.getByRole('region', { name: 'الوصف' })).toHaveTextContent('a')
    expect(document.querySelector('script')).toBeNull()
    unmount()
    drawProduct({ description_format: 'text', description: 'a\n\nb' })
    expect(screen.getByRole('region', { name: 'الوصف' }).querySelectorAll('p')).toHaveLength(2)
  })

  it('sizes with different prices start at the lowest', () => {
    const variants = demo.product().variants.map((v, i) => ({ ...v, price_amount: i === 0 ? 45000 : 50000 }))
    drawProduct({ variants })
    expect(document.querySelector('[data-nsm-price]')).toHaveTextContent('من')
  })

  it('English', () => {
    drawProduct({}, 'en')
    expect(screen.getByRole('group', { name: 'Size' })).toBeInTheDocument()
  })
})
