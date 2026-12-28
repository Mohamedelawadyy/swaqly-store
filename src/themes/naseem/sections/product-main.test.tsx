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

  it('the size guide: a disclosure under the sizes with the chart, its unit and notes', () => {
    const chart = {
      id: 'c1',
      source: 'category' as const,
      name: 'قمصان رجالي',
      unit: 'cm' as const,
      columns: ['المقاس', 'الصدر', 'الطول'],
      rows: [
        ['S', '96', '70'],
        ['M', '102', '72'],
      ],
      notes: 'لو بين مقاسين خد الأكبر.',
    }
    drawProduct({ size_chart_state: 'set', size_chart: chart })
    const guide = screen.getByText('دليل المقاسات').closest('details')!
    expect(guide).not.toHaveAttribute('open')
    expect(form()).toContainElement(guide)
    const table = within(guide).getByRole('table')
    expect(within(table).getAllByRole('columnheader').map((c) => c.textContent)).toEqual(['المقاس', 'الصدر', 'الطول'])
    expect(within(table).getByRole('rowheader', { name: 'M' })).toBeInTheDocument()
    expect(within(table).getAllByRole('cell').map((c) => c.textContent)).toEqual(['96', '70', '102', '72'])
    expect(table).toHaveTextContent('المقاسات بالسنتيمتر')
    expect(guide).toHaveTextContent('لو بين مقاسين خد الأكبر.')
  })

  it('no size guide when the product has none or the store does not use them', () => {
    drawProduct({ size_chart_state: 'none', size_chart: 'none' })
    expect(screen.queryByText('دليل المقاسات')).toBeNull()
    drawProduct({ size_chart_state: 'off', size_chart: 'none' })
    expect(screen.queryByText('دليل المقاسات')).toBeNull()
  })

  it('a rental: the date picker instead of the quantity and the cart button, and the phone bar leads to it', () => {
    const r = demo.productRender()
    const base = demo.product()
    const rental = { pricing_unit: 'day', min_units: 1, max_units: 7, check_in_time: '10:00', check_out_time: '10:00', grace_minutes: 0, security_deposit_amount: 0, id_check: 'none' }
    const entity = { ...base, booking: { ...base.booking, state: 'bookable', rental } } as unknown as ProductEntity
    draw(
      <ProductMainV1
        section={section}
        data={r.data}
        media={r.data.media}
        store={demo.store()}
        locale="ar"
        entity={entity}
        browser={{ apiUrl: 'http://api.test', store: 'demo', deviceId: null }}
      />,
    )
    expect(screen.getByRole('region', { name: 'اختار أيام الإيجار' })).toBeInTheDocument()
    expect(form().elements.namedItem('quantity')).toBeNull()
    expect(screen.queryByRole('button', { name: 'أضف للسلة' })).toBeNull()
    expect(screen.getByRole('link', { name: 'اختار الأيام' })).toHaveAttribute('href', '#nsm-rental')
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
    [{ in_stock: false }, 'نفدت الكمية'],
    [{ today_left: 0 }, 'خلص النهارده'],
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

  it('the questions in the form: text, number and choice, with the limits, optional and extra price', () => {
    drawProduct({
      input_fields: [
        { key: 'name', label: 'الاسم على التيشيرت', kind: 'text', required: true, max_length: 12, min_value: 0, max_value: 0, choices: [], extra_price_amount: 5000 },
        { key: 'number', label: 'الرقم', kind: 'number', required: false, max_length: 0, min_value: 1, max_value: 99, choices: [], extra_price_amount: 0 },
        { key: 'wrap', label: 'التغليف', kind: 'choice', required: true, max_length: 0, min_value: 0, max_value: 0, choices: [{ value: 'gift', label: 'هدية' }], extra_price_amount: 0 },
      ],
    })
    const name = screen.getByRole('textbox', { name: /الاسم على التيشيرت/ })
    expect(name).toBeRequired()
    expect(name).toHaveAttribute('maxlength', '12')
    expect(name).toHaveAttribute('name', 'input:name')
    expect(screen.getByText(`+${formatMoney(5000, 'EGP', 'ar')} للقطعة`.replace(/\s+/g, ' '))).toBeInTheDocument()
    const number = screen.getByRole('spinbutton', { name: /الرقم/ })
    expect(number).not.toBeRequired()
    expect(number).toHaveAttribute('min', '1')
    expect(number).toHaveAttribute('max', '99')
    expect(screen.getByText('(اختياري)')).toBeInTheDocument()
    const wrap = screen.getByRole('combobox', { name: /التغليف/ })
    expect(wrap).toBeRequired()
    expect(within(wrap).getByRole('option', { name: 'هدية' })).toHaveValue('gift')
    expect(form().contains(wrap)).toBe(true)
    expect(screen.getAllByRole('button', { name: 'أضف للسلة' })[0]).toBeEnabled()
  })

  it("a daily menu's portions left today; nothing while not limited", () => {
    const { unmount } = drawProduct({ today_left: 4 })
    expect(screen.getByText('فاضل 4 بس النهارده')).toBeInTheDocument()
    unmount()
    drawProduct({ today_left: 'not_limited' })
    expect(screen.queryByText(/النهارده/)).toBeNull()
  })

  describe('offers and linked products', () => {
    const offer = (over: Record<string, unknown>) =>
      ({
        id: 'of-1',
        kind: 'quantity_tiers',
        label: 'وفّر لما تشتري أكتر',
        stacking: 'exclusive',
        ends_at: null,
        uses_left: null,
        role: 'covered',
        tiers: [],
        buy_x_get_y: null,
        bundle: null,
        ...over,
      }) as unknown as ProductEntity['offers'][number]
    const card = (id: string, slug: string, name: string, purchase: 'simple' | 'has_variants') => ({
      id,
      slug,
      name,
      image: null,
      price: { amount: 20000, compare_at_amount: null, currency: 'EGP' },
      purchase,
    })

    it('the running offers with what each gives; nothing while there are none', () => {
      drawProduct({
        offers_state: 'listed',
        offers: [
          offer({ tiers: [{ min_quantity: 2, mode: 'percent', value: 10 }, { min_quantity: 3, mode: 'amount', value: 5000 }], uses_left: 7 }),
          offer({ id: 'of-2', kind: 'buy_x_get_y', label: 'اشتري واكسب', stacking: 'with_coupon', buy_x_get_y: { buy_quantity: 2, get_quantity: 1, get_percent: 100, repeat: 'every_set' } }),
        ],
      })
      const box = screen.getByRole('region', { name: 'عروض على المنتج ده' })
      expect(within(box).getByText('وفّر لما تشتري أكتر')).toBeInTheDocument()
      expect(within(box).getByText('2 قطع أو أكتر: خصم 10%')).toBeInTheDocument()
      expect(within(box).getByText(`3 قطع أو أكتر: خصم ${formatMoney(5000, 'EGP', 'ar')}`.replace(/\s+/g, ' '))).toBeInTheDocument()
      expect(within(box).getByText('فاضل 7')).toBeInTheDocument()
      expect(within(box).getAllByText('مش بيتجمع مع كود خصم')).toHaveLength(1)
      expect(within(box).getByText('اشتري 2 وخد 1 ببلاش على كل مجموعة')).toBeInTheDocument()
    })

    it('no offers box when the offers are off or none run', () => {
      drawProduct({ offers_state: 'not_applicable', offers: [offer({})] })
      expect(screen.queryByRole('region', { name: 'عروض على المنتج ده' })).toBeNull()
    })

    it('a bundle names its set and says when it is on hold', () => {
      drawProduct({
        offers_state: 'listed',
        offers: [
          offer({
            kind: 'bundle',
            label: 'طقم الصيف',
            bundle: {
              mode: 'fixed_price',
              value: 70000,
              state: 'member_unavailable',
              members: [
                { product_id: 'p1', variant_id: null, quantity: 1, name: 'شورت', slug: 'shorts', state: 'available' },
                { product_id: 'p2', variant_id: null, quantity: 2, name: 'شراب', slug: 'socks', state: 'unavailable' },
              ],
            },
          }),
        ],
      })
      const box = screen.getByRole('region', { name: 'عروض على المنتج ده' })
      expect(within(box).getByText(`المجموعة كلها بـ ${formatMoney(70000, 'EGP', 'ar')}`.replace(/\s+/g, ' '))).toBeInTheDocument()
      expect(within(box).getByRole('link', { name: 'شورت' })).toHaveAttribute('href', '/products/shorts')
      expect(within(box).queryByRole('link', { name: 'شراب' })).toBeNull()
      expect(within(box).getByText(/العرض واقف/)).toBeInTheDocument()
    })

    it('bought together and related, each under its own heading; a list without cards draws nothing', () => {
      drawProduct({
        linked_products: {
          state: 'listed',
          frequently_bought_together: [card('c1', 'belt', 'حزام جلد', 'simple'), card('c2', 'shoes', 'جزمة', 'has_variants')],
          related: [],
        },
      })
      const together = screen.getByRole('region', { name: 'بيتشروا معاه كتير' })
      expect(within(together).getByRole('link', { name: 'حزام جلد' })).toHaveAttribute('href', '/products/belt')
      expect(within(together).getByRole('link', { name: 'جزمة' })).toHaveAttribute('href', '/products/shoes')
      expect(screen.queryByRole('region', { name: 'ممكن يعجبك كمان' })).toBeNull()
    })

    it('a product list answer (detail_only) draws no linked lists', () => {
      drawProduct({ linked_products: { state: 'detail_only', frequently_bought_together: [], related: [] } })
      expect(screen.queryByRole('region', { name: 'بيتشروا معاه كتير' })).toBeNull()
    })
  })
})
