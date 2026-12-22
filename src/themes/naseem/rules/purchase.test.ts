import { describe, expect, it } from 'vitest'
import { demo } from '../test/fixtures'
import type { StorefrontProduct } from '@/core'
import fixture from '@/core/test/fixtures/render-index.demo.json'
import { canQuickAdd, menuAction, optionGroups, purchaseState } from './purchase'

const tee = Object.values(fixture.data.products).find((p) => p.slug === 'basic-t-shirt') as unknown as StorefrontProduct
const shirt = Object.values(fixture.data.products).find(
  (p) => p.slug === 'white-cotton-shirt',
) as unknown as StorefrontProduct
const live = (extra: Record<string, unknown>) => ({ ...tee, ...extra }) as unknown as StorefrontProduct

describe('menuAction', () => {
  it('nothing to choose and buyable: add', () => expect(menuAction(tee)).toBe('add'))
  it('sizes or questions: choose on its page', () => {
    expect(menuAction(shirt)).toBe('choose')
    expect(menuAction(live({ input_fields: [{}] }))).toBe('choose')
  })
  it('sold out', () => expect(menuAction({ ...tee, in_stock: false })).toBe('sold_out'))
  it('not buyable now comes first', () => {
    expect(menuAction(live({ purchasable: false }))).toBe('unavailable')
    expect(menuAction({ ...live({ purchase_block: 'paused' }), in_stock: false })).toBe('unavailable')
  })
})

describe('canQuickAdd', () => {
  it('a product with no sizes that can be bought now', () => expect(canQuickAdd(tee)).toBe(true))
  it('not when the shopper must pick a size', () => expect(canQuickAdd(shirt)).toBe(false))
  it('not when sold out', () => expect(canQuickAdd({ ...tee, in_stock: false })).toBe(false))
  it('not when it cannot be bought', () => {
    expect(canQuickAdd(live({ purchasable: false }))).toBe(false)
    expect(canQuickAdd(live({ purchase_block: 'paused' }))).toBe(false)
  })
  it('not when it asks the shopper questions', () => expect(canQuickAdd(live({ input_fields: [{}] }))).toBe(false))
  it('not from a backend without the live fields', () => {
    const { purchasable: _p, purchase_block: _b, input_fields: _i, ...old } = tee as unknown as Record<string, unknown>
    expect(canQuickAdd(old as unknown as StorefrontProduct)).toBe(false)
  })
})

describe('purchaseState', () => {
  it('available', () => expect(purchaseState(demo.product())).toBe('available'))
  it('needs_input comes first', () =>
    expect(purchaseState({ ...demo.product(), input_fields: [{}], purchasable: false, in_stock: false })).toBe(
      'needs_input',
    ))
  it('blocked when not purchasable or for any purchase_block other than none', () => {
    expect(purchaseState({ ...demo.product(), purchasable: false, in_stock: false })).toBe('blocked')
    expect(purchaseState({ ...demo.product(), purchase_block: 'some_future_reason' })).toBe('blocked')
  })
  it('sold_out last', () => expect(purchaseState({ ...demo.product(), in_stock: false })).toBe('sold_out'))
})

describe('optionGroups', () => {
  it('keeps first-seen order and marks values with no in-stock variant', () => {
    expect(optionGroups(demo.product().variants)).toEqual([
      {
        key: 'size',
        values: [
          { value: 'S', inStock: true },
          { value: 'M', inStock: true },
          { value: 'L', inStock: false },
        ],
      },
    ])
  })
  it('several keys, and a value in stock through any variant', () => {
    const v = (size: string, color: string, in_stock: boolean) => ({
      ...demo.product().variants[0]!,
      options: { size, color },
      in_stock,
    })
    expect(optionGroups([v('S', 'red', false), v('S', 'blue', true), v('M', 'red', false)])).toEqual([
      {
        key: 'size',
        values: [
          { value: 'S', inStock: true },
          { value: 'M', inStock: false },
        ],
      },
      {
        key: 'color',
        values: [
          { value: 'red', inStock: false },
          { value: 'blue', inStock: true },
        ],
      },
    ])
  })
  it('no variants, no groups', () => expect(optionGroups([])).toEqual([]))
})
