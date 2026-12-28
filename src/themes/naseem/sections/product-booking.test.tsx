import { fireEvent, render as draw, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ProductEntity, PublicStore, ThemeSection } from '@/core'
import { demo } from '../test/fixtures'
import { go } from '../ui/navigate'
import { ProductMainV1, PRODUCT_FORM_ID } from './product-main.v1'

vi.mock('../ui/navigate', () => ({ go: vi.fn() }))

/* A services store books instead of adding to the cart (spec 2026-12-22 services booking). */

const section = { id: 'main', type: 'productMain', version: 1, blocks: [], disabled: false, settings: { show_quantity: true } } as unknown as ThemeSection & {
  settings: { show_quantity?: boolean }
}
const salon = () => ({ ...demo.store(), blueprint: 'services' as const })

function drawProduct(change: Partial<ProductEntity> = {}, store: PublicStore = salon()) {
  const r = demo.productRender()
  const entity = { ...demo.product(), ...change }
  return draw(<ProductMainV1 section={section} data={r.data} media={r.data.media} store={store} locale="ar" entity={entity} />)
}

const form = () => document.getElementById(PRODUCT_FORM_ID) as HTMLFormElement

beforeEach(() => {
  vi.mocked(go).mockClear()
  localStorage.clear()
})

describe('Naseem productMain in a services store', () => {
  it('«احجز ميعاد», no quantity, no add to cart', () => {
    drawProduct()
    expect(screen.getAllByRole('button', { name: 'احجز ميعاد' })).toHaveLength(2)
    expect(screen.queryByRole('button', { name: 'أضف للسلة' })).toBeNull()
    expect(form().elements.namedItem('quantity')).toBeNull()
  })

  it('an option to choose first', () => {
    drawProduct()
    fireEvent.click(screen.getAllByRole('button', { name: 'احجز ميعاد' })[0]!)
    expect(go).not.toHaveBeenCalled()
    expect(screen.getAllByText(/اختار المقاس/).length).toBeGreaterThan(0)
  })

  it('goes to /book with the service, its option and the way back; the cart stays empty', () => {
    const product = demo.product()
    drawProduct()
    fireEvent.click(screen.getByRole('radio', { name: 'S' }))
    fireEvent.click(screen.getAllByRole('button', { name: 'احجز ميعاد' })[0]!)
    const s = product.variants.find((v) => v.options.size === 'S')!
    expect(go).toHaveBeenCalledWith(`/book?product=${product.id}&variant=${s.id}&from=${product.slug}`)
    expect(Object.keys(localStorage)).toEqual([])
  })

  it('no options: only the service', () => {
    const product = demo.product()
    drawProduct({ variants: [] })
    fireEvent.click(screen.getAllByRole('button', { name: 'احجز ميعاد' })[0]!)
    expect(go).toHaveBeenCalledWith(`/book?product=${product.id}&from=${product.slug}`)
  })

  it('a product with no booking set up (not_bookable) still goes in the cart', () => {
    const base = demo.product()
    drawProduct({ booking: { ...base.booking, state: 'not_bookable', rental: null } } as unknown as Partial<ProductEntity>)
    expect(screen.queryByRole('button', { name: 'احجز ميعاد' })).toBeNull()
    expect(screen.getAllByRole('button', { name: 'أضف للسلة' }).length).toBeGreaterThan(0)
  })

  it('every other store still adds to the cart', () => {
    drawProduct({}, demo.store())
    expect(screen.queryByRole('button', { name: 'احجز ميعاد' })).toBeNull()
    expect(screen.getAllByRole('button', { name: 'أضف للسلة' }).length).toBeGreaterThan(0)
  })
})
