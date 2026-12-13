import { describe, expect, it } from 'vitest'
import { demo } from '../test/fixtures'
import { optionGroups, purchaseState } from './purchase'

describe('purchaseState', () => {
  it('available', () => expect(purchaseState(demo.product())).toBe('available'))
  it('needs_input comes first', () =>
    expect(purchaseState({ ...demo.product(), input_fields: [{}], purchasable: false, in_stock: false })).toBe('needs_input'))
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
    const v = (size: string, color: string, in_stock: boolean) => ({ ...demo.product().variants[0]!, options: { size, color }, in_stock })
    expect(optionGroups([v('S', 'red', false), v('S', 'blue', true), v('M', 'red', false)])).toEqual([
      { key: 'size', values: [{ value: 'S', inStock: true }, { value: 'M', inStock: false }] },
      { key: 'color', values: [{ value: 'red', inStock: false }, { value: 'blue', inStock: true }] },
    ])
  })
  it('no variants, no groups', () => expect(optionGroups([])).toEqual([]))
})
