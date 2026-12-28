import { describe, expect, it, vi } from 'vitest'
import {
  addToCart,
  CART_EVENT,
  cartCount,
  cartKey,
  clearCoupon,
  couponKey,
  lineKey,
  readCart,
  readCoupon,
  removeLines,
  saveCoupon,
  setLineQuantity,
  subscribeCart,
} from './cart.store'

/** An in-memory Storage; `failWrites` makes setItem throw, as a full or blocked storage does. */
function memoryStorage(failWrites = false): Storage {
  const map = new Map<string, string>()
  return {
    get length() {
      return map.size
    },
    clear: () => map.clear(),
    getItem: (k) => map.get(k) ?? null,
    key: (i) => [...map.keys()][i] ?? null,
    removeItem: (k) => void map.delete(k),
    setItem: (k, v) => {
      if (failWrites) throw new Error('QuotaExceededError')
      map.set(k, String(v))
    },
  }
}

const host = 'shop.test'

/** A window with only what the cart uses: localStorage and events. */
const fakeWindow = (storage = memoryStorage()) =>
  Object.assign(new EventTarget(), { localStorage: storage }) as unknown as Window

describe('cart store', () => {
  it('adds a line', () => {
    const s = fakeWindow()
    expect(addToCart(s, host, { product_id: 'p', variant_id: 'v', quantity: 1 })).toEqual({
      ok: true,
      lines: [{ product_id: 'p', variant_id: 'v', quantity: 1 }],
      added: 1,
      limited: false,
      limit: 0,
    })
    expect(readCart(s, host)).toEqual([{ product_id: 'p', variant_id: 'v', quantity: 1 }])
  })

  it("keeps to the store's limit per product or option, its lines (other answers) together", () => {
    const s = fakeWindow()
    expect(addToCart(s, host, { product_id: 'p', variant_id: 'v', quantity: 3, inputs: { name: 'منى' } }, 5)).toMatchObject({ added: 3, limited: false })
    // Another line of the same option: only what the limit leaves.
    expect(addToCart(s, host, { product_id: 'p', variant_id: 'v', quantity: 4, inputs: { name: 'سارة' } }, 5)).toMatchObject({ added: 2, limited: true, limit: 5 })
    expect(addToCart(s, host, { product_id: 'p', variant_id: 'v', quantity: 1, inputs: { name: 'سارة' } }, 5)).toMatchObject({ added: 0, limited: true })
    // Another option is counted on its own.
    expect(addToCart(s, host, { product_id: 'p', variant_id: 'w', quantity: 5 }, 5)).toMatchObject({ added: 5, limited: false })
    expect(readCart(s, host).map((l) => l.quantity)).toEqual([3, 2, 5])
    // Raising a line stops where the limit does.
    setLineQuantity(s, host, { product_id: 'p', variant_id: 'v', inputs: { name: 'منى' } }, 9, 5)
    expect(readCart(s, host)[0]!.quantity).toBe(3)
  })

  it("reads the store's limit from the page", () => {
    const s = fakeWindow()
    const meta = { getAttribute: (name: string) => (name === 'content' ? '2' : null) }
    Object.assign(s, { document: { querySelector: (q: string) => (q.includes('souqly-cart-limit') ? meta : null) } })
    expect(addToCart(s, host, { product_id: 'p', variant_id: null, quantity: 5 })).toMatchObject({ added: 2, limited: true, limit: 2 })
  })

  it('same product and variant add up', () => {
    const s = fakeWindow()
    addToCart(s, host, { product_id: 'p', variant_id: 'v', quantity: 2 })
    addToCart(s, host, { product_id: 'p', variant_id: 'v', quantity: 3 })
    addToCart(s, host, { product_id: 'p', variant_id: 'w', quantity: 1 })
    expect(readCart(s, host)).toEqual([
      { product_id: 'p', variant_id: 'v', quantity: 5 },
      { product_id: 'p', variant_id: 'w', quantity: 1 },
    ])
  })

  it('null and missing variant_id are the same line', () => {
    const s = fakeWindow()
    addToCart(s, host, { product_id: 'p', quantity: 1 })
    addToCart(s, host, { product_id: 'p', variant_id: null, quantity: 1 })
    expect(readCart(s, host)).toEqual([{ product_id: 'p', variant_id: null, quantity: 2 }])
  })

  it('caps a line at 99 and clamps what is added to 1..99', () => {
    const s = fakeWindow()
    addToCart(s, host, { product_id: 'p', quantity: 98 })
    addToCart(s, host, { product_id: 'p', quantity: 5 })
    expect(readCart(s, host)[0]!.quantity).toBe(99)
    addToCart(s, host, { product_id: 'q', quantity: 0 })
    addToCart(s, host, { product_id: 'r', quantity: 500 })
    expect(readCart(s, host).map((l) => l.quantity)).toEqual([99, 1, 99])
  })

  it('addToCart says how many it really added: all, what fit, or none at 99', () => {
    const s = fakeWindow()
    expect(addToCart(s, host, { product_id: 'p', quantity: 97 })).toMatchObject({ ok: true, added: 97 })
    expect(addToCart(s, host, { product_id: 'p', quantity: 5 })).toMatchObject({ ok: true, added: 2 })
    expect(addToCart(s, host, { product_id: 'p', quantity: 1 })).toMatchObject({ ok: true, added: 0 })
    expect(readCart(s, host)[0]!.quantity).toBe(99)
  })

  it('bad JSON reads as an empty cart', () => {
    const s = fakeWindow()
    s.localStorage.setItem(cartKey(host), '{not json')
    expect(readCart(s, host)).toEqual([])
    s.localStorage.setItem(cartKey(host), '{"a":1}')
    expect(readCart(s, host)).toEqual([])
  })

  it('lines of the wrong shape are dropped', () => {
    const s = fakeWindow()
    s.localStorage.setItem(
      cartKey(host),
      JSON.stringify([{ product_id: 1 }, { product_id: 'a', quantity: 2 }, { product_id: 'b', quantity: -1 }, null]),
    )
    expect(readCart(s, host)).toEqual([{ product_id: 'a', variant_id: null, quantity: 2 }])
  })

  it('each store has its own key', () => {
    const s = fakeWindow()
    addToCart(s, 'a.test', { product_id: 'p', quantity: 1 })
    expect(cartKey('a.test')).toBe('souqly:cart:a.test')
    expect(readCart(s, 'b.test')).toEqual([])
  })

  it('a storage that throws on setItem is ok:false and the event is not sent', () => {
    const heard = vi.fn()
    const win = fakeWindow(memoryStorage(true))
    win.addEventListener(CART_EVENT, heard)
    expect(addToCart(win, host, { product_id: 'p', quantity: 1 })).toEqual({ ok: false })
    expect(heard).not.toHaveBeenCalled()
  })

  it('subscribeCart hears the event and other tabs storage events, and stops after unsubscribe', () => {
    const win = fakeWindow()
    const seen: number[] = []
    const stop = subscribeCart(win, host, (lines) => seen.push(cartCount(lines)))
    addToCart(win, host, { product_id: 'p', quantity: 2 })
    const other = Object.assign(new Event('storage'), { key: cartKey(host) })
    win.dispatchEvent(other)
    win.dispatchEvent(Object.assign(new Event('storage'), { key: 'something-else' }))
    stop()
    win.dispatchEvent(new Event(CART_EVENT))
    expect(seen).toEqual([2, 2])
  })

  it('subscribeCart reads the cart again when another tab clears the whole storage (key null)', () => {
    const win = fakeWindow()
    addToCart(win, host, { product_id: 'p', quantity: 2 })
    const seen: number[] = []
    subscribeCart(win, host, (lines) => seen.push(cartCount(lines)))
    win.localStorage.clear()
    win.dispatchEvent(Object.assign(new Event('storage'), { key: null }))
    expect(seen).toEqual([0])
  })

  it('cartCount sums quantities', () => {
    expect(
      cartCount([
        { product_id: 'a', quantity: 2 },
        { product_id: 'b', quantity: 3 },
      ]),
    ).toBe(5)
    expect(cartCount([])).toBe(0)
  })

  it('a window whose localStorage itself throws (blocked storage) reads empty and adds ok:false', () => {
    const win = Object.defineProperty(new EventTarget(), 'localStorage', {
      get() {
        throw new Error('SecurityError')
      },
    }) as unknown as Window
    expect(readCart(win, host)).toEqual([])
    expect(addToCart(win, host, { product_id: 'p', quantity: 1 })).toEqual({ ok: false })
  })
})

describe('changing lines', () => {
  const seed = () => {
    const w = fakeWindow()
    addToCart(w, host, { product_id: 'p', variant_id: 's', quantity: 1 })
    addToCart(w, host, { product_id: 'p', variant_id: 'm', quantity: 2 })
    addToCart(w, host, { product_id: 'q', variant_id: null, quantity: 3 })
    return w
  }

  it('lineKey joins product and variant', () => {
    expect(lineKey({ product_id: 'p', variant_id: 's' })).toBe('p:s')
    expect(lineKey({ product_id: 'q', variant_id: null, quantity: 1 })).toBe('q:')
  })

  it('setLineQuantity changes only the matching line', () => {
    const w = seed()
    expect(setLineQuantity(w, host, { product_id: 'p', variant_id: 's' }, 5)).toMatchObject({ ok: true })
    expect(readCart(w, host).map((l) => l.quantity)).toEqual([5, 2, 3])
  })

  it('setLineQuantity clamps to 1…99', () => {
    const w = seed()
    setLineQuantity(w, host, { product_id: 'p', variant_id: 's' }, 0)
    setLineQuantity(w, host, { product_id: 'p', variant_id: 'm' }, 150)
    expect(readCart(w, host).map((l) => l.quantity)).toEqual([1, 99, 3])
  })

  it('setLineQuantity ignores NaN', () => {
    const w = seed()
    setLineQuantity(w, host, { product_id: 'q', variant_id: null }, Number.NaN)
    expect(readCart(w, host)[2]!.quantity).toBe(3)
  })

  it('setLineQuantity on a missing line changes nothing', () => {
    const w = seed()
    expect(setLineQuantity(w, host, { product_id: 'x', variant_id: null }, 4)).toMatchObject({ ok: true })
    expect(readCart(w, host).map((l) => l.quantity)).toEqual([1, 2, 3])
  })

  it('removeLines removes several lines in one write and one event', () => {
    const w = seed()
    const onChange = vi.fn()
    w.addEventListener(CART_EVENT, onChange)
    const result = removeLines(w, host, [
      { product_id: 'p', variant_id: 's' },
      { product_id: 'q', variant_id: null },
    ])
    expect(result).toEqual({ ok: true, lines: [{ product_id: 'p', variant_id: 'm', quantity: 2 }] })
    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it('refused writes report ok:false and keep the saved cart', () => {
    const storage = memoryStorage()
    const w = fakeWindow(storage)
    addToCart(w, host, { product_id: 'p', variant_id: 's', quantity: 1 })
    storage.setItem = () => {
      throw new Error('QuotaExceededError')
    }
    expect(setLineQuantity(w, host, { product_id: 'p', variant_id: 's' }, 4)).toEqual({ ok: false })
    expect(removeLines(w, host, [{ product_id: 'p', variant_id: 's' }])).toEqual({ ok: false })
    expect(readCart(w, host)).toEqual([{ product_id: 'p', variant_id: 's', quantity: 1 }])
  })
})

describe('saved coupon', () => {
  it('round-trips, trimmed, per store', () => {
    const w = fakeWindow()
    expect(saveCoupon(w, host, '  SAVE10 ')).toBe(true)
    expect(readCoupon(w, host)).toBe('SAVE10')
    expect(w.localStorage.getItem(couponKey(host))).toBe('SAVE10')
    expect(readCoupon(w, 'other.test')).toBeNull()
  })

  it('clearCoupon and an empty code give null', () => {
    const w = fakeWindow()
    saveCoupon(w, host, 'SAVE10')
    clearCoupon(w, host)
    expect(readCoupon(w, host)).toBeNull()
    w.localStorage.setItem(couponKey(host), '   ')
    expect(readCoupon(w, host)).toBeNull()
  })

  it('storage switched off: readCoupon gives null and clearCoupon reports false, neither throws', () => {
    const off = { ...memoryStorage(), getItem: () => { throw new Error('SecurityError') }, removeItem: () => { throw new Error('SecurityError') } } as Storage
    const w = fakeWindow(off)
    expect(readCoupon(w, host)).toBeNull()
    expect(clearCoupon(w, host)).toBe(false)
  })

  it('saveCoupon reports a refused write', () => {
    expect(saveCoupon(fakeWindow(memoryStorage(true)), host, 'SAVE10')).toBe(false)
  })
})

describe("the shopper's answers (inputs)", () => {
  it('the same product with different answers is two lines; the same answers add up', () => {
    const w = fakeWindow()
    addToCart(w, host, { product_id: 'mug', variant_id: null, quantity: 1, inputs: { name: 'منى' } })
    addToCart(w, host, { product_id: 'mug', variant_id: null, quantity: 1, inputs: { name: 'سارة' } })
    addToCart(w, host, { product_id: 'mug', variant_id: null, quantity: 2, inputs: { name: 'منى' } })
    expect(readCart(w, host)).toEqual([
      { product_id: 'mug', variant_id: null, quantity: 3, inputs: { name: 'منى' } },
      { product_id: 'mug', variant_id: null, quantity: 1, inputs: { name: 'سارة' } },
    ])
  })

  it('answers in any order name the same line; a quote line keyed by its list matches the cart line', () => {
    const cart = lineKey({ product_id: 'mug', variant_id: null, inputs: { size: 3, name: 'منى' } })
    expect(lineKey({ product_id: 'mug', variant_id: null, inputs: { name: 'منى', size: 3 } })).toBe(cart)
    expect(lineKey({ product_id: 'mug', variant_id: null, inputs: [{ key: 'name', value: 'منى' }, { key: 'size', value: 3 }] })).toBe(cart)
    expect(lineKey({ product_id: 'mug', variant_id: null, inputs: {} })).toBe('mug:')
  })

  it('a quantity change and a remove touch only the line with those answers', () => {
    const w = fakeWindow()
    addToCart(w, host, { product_id: 'mug', variant_id: null, quantity: 1, inputs: { name: 'منى' } })
    addToCart(w, host, { product_id: 'mug', variant_id: null, quantity: 1, inputs: { name: 'سارة' } })
    setLineQuantity(w, host, { product_id: 'mug', variant_id: null, inputs: { name: 'سارة' } }, 4)
    removeLines(w, host, [{ product_id: 'mug', variant_id: null, inputs: { name: 'منى' } }])
    expect(readCart(w, host)).toEqual([{ product_id: 'mug', variant_id: null, quantity: 4, inputs: { name: 'سارة' } }])
  })

  it('unreadable answers are dropped when read back, the line kept', () => {
    const w = fakeWindow()
    w.localStorage.setItem(cartKey(host), JSON.stringify([{ product_id: 'mug', quantity: 1, inputs: { name: 'منى', bad: { x: 1 }, n: Infinity } }, { product_id: 'cup', quantity: 1, inputs: 'x' }]))
    expect(readCart(w, host)).toEqual([
      { product_id: 'mug', variant_id: null, quantity: 1, inputs: { name: 'منى' } },
      { product_id: 'cup', variant_id: null, quantity: 1 },
    ])
  })
})
