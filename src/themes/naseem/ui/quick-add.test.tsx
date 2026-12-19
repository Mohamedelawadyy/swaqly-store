import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { addToCart, readCart } from '@/core/modules/cart'
import { QuickAdd } from './quick-add'

const labels = {
  add: 'أضف تيشيرت للسلة',
  added: 'اتضافت للسلة',
  cantSave: 'مقدرناش نحفظ السلة في المتصفح',
  full: 'عندك أقصى كمية',
}

describe('QuickAdd', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => {
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it('one press puts one of the product in the cart and says so', () => {
    render(<QuickAdd productId="p" labels={labels} />)
    fireEvent.click(screen.getByRole('button', { name: labels.add }))
    expect(readCart(window, location.host)).toEqual([{ product_id: 'p', variant_id: null, quantity: 1 }])
    expect(screen.getByText(labels.added)).toBeInTheDocument()
  })

  it('two presses make one line of two', () => {
    render(<QuickAdd productId="p" labels={labels} />)
    const button = screen.getByRole('button', { name: labels.add })
    fireEvent.click(button)
    fireEvent.click(button)
    expect(readCart(window, location.host)).toEqual([{ product_id: 'p', variant_id: null, quantity: 2 }])
  })

  it('the added mark goes away after two seconds', () => {
    vi.useFakeTimers()
    const { container } = render(<QuickAdd productId="p" labels={labels} />)
    fireEvent.click(screen.getByRole('button', { name: labels.add }))
    expect(container.querySelector('[data-added]')).not.toBeNull()
    act(() => vi.advanceTimersByTime(2000))
    expect(container.querySelector('[data-added]')).toBeNull()
    expect(screen.queryByText(labels.added)).toBeNull()
  })

  it('a line already at 99: says full, with no check mark', () => {
    addToCart(window, location.host, { product_id: 'p', variant_id: null, quantity: 99 })
    const { container } = render(<QuickAdd productId="p" labels={labels} />)
    fireEvent.click(screen.getByRole('button', { name: labels.add }))
    expect(screen.getByText(labels.full)).toBeInTheDocument()
    expect(screen.queryByText(labels.added)).toBeNull()
    expect(container.querySelector('[data-added]')).toBeNull()
  })

  it("a browser that won't save: the can't-save message, never the added one", () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full')
    })
    const { container } = render(<QuickAdd productId="p" labels={labels} />)
    fireEvent.click(screen.getByRole('button', { name: labels.add }))
    expect(screen.getByText(labels.cantSave)).toBeInTheDocument()
    expect(screen.queryByText(labels.added)).toBeNull()
    expect(container.querySelector('[data-added]')).toBeNull()
  })
})
