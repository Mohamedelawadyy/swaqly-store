import { act, fireEvent, render as draw, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { addToCart, cartKey, readCart } from '@/core'
import { AddToCart } from './add-to-cart'
import { go } from './navigate'
import { CartCount } from './cart-count'
import { QuantityStepper } from './quantity-stepper'
import { ShareButton } from './share-button'
import { VariantPrice } from './variant-price'

vi.mock('./navigate', () => ({ go: vi.fn() }))

const FORM = 'f'
const labels = { add: 'أضف للسلة', added: 'اتضاف للسلة ✓', pickOption: 'اختار {name}', cantSave: 'مش قادرين نحفظ السلة', unavailableChoice: 'الاختيار ده خلص', full: 'عندك أقصى كمية' }
const sizes = [
  { id: 'vS', options: { size: 'S' }, in_stock: true, price_amount: 45000, compare_at_amount: null },
  { id: 'vM', options: { size: 'M' }, in_stock: true, price_amount: 50000, compare_at_amount: null },
  { id: 'vL', options: { size: 'L' }, in_stock: false, price_amount: 45000, compare_at_amount: null },
]

/** The server's form: radios S, M and L (L sold out) and a quantity input. */
function Form({ children }: { children?: React.ReactNode }) {
  return (
    <form id={FORM}>
      <fieldset>
        <legend>المقاس</legend>
        {sizes.map((v) => (
          <label key={v.id}>
            <input type="radio" name="size" value={v.options.size} disabled={!v.in_stock} />
            {v.options.size}
          </label>
        ))}
      </fieldset>
      <input type="number" name="quantity" defaultValue={1} aria-label="الكمية" />
      {children}
    </form>
  )
}

const addButton = (variants = sizes, optionKeys = ['size']) => (
  <AddToCart formId={FORM} productId="p" variants={variants} optionKeys={optionKeys} optionNames={{ size: 'المقاس', color: 'اللون' }} labels={labels} />
)

beforeEach(() => localStorage.clear())
afterEach(() => vi.restoreAllMocks())

describe('AddToCart', () => {
  it('no size chosen: a message and focus on the first size', () => {
    draw(<Form>{addButton()}</Form>)
    fireEvent.click(screen.getByRole('button', { name: 'أضف للسلة' }))
    expect(screen.getByText('اختار المقاس')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'S' })).toHaveFocus()
    expect(readCart(window, location.host)).toEqual([])
  })

  it('S chosen, quantity 2: one cart line, then the added message', () => {
    draw(<Form>{addButton()}</Form>)
    fireEvent.click(screen.getByRole('radio', { name: 'S' }))
    fireEvent.change(screen.getByRole('spinbutton', { name: 'الكمية' }), { target: { value: '2' } })
    fireEvent.click(screen.getByRole('button', { name: 'أضف للسلة' }))
    expect(readCart(window, location.host)).toEqual([{ product_id: 'p', variant_id: 'vS', quantity: 2 }])
    expect(screen.getByText('اتضاف للسلة ✓')).toBeInTheDocument()
  })

  it("the store's limit per order (a meta in the page): less goes in, and the message says why", () => {
    const meta = document.createElement('meta')
    meta.name = 'souqly-cart-limit'
    meta.content = '3'
    document.head.append(meta)
    try {
      const limited = { ...labels, limit: 'لحد {n} في الطلب', limitAdded: 'اتضاف {added} بس، لحد {n}' }
      draw(<Form><AddToCart formId={FORM} productId="p" variants={sizes} optionKeys={['size']} optionNames={{ size: 'المقاس' }} labels={limited} /></Form>)
      fireEvent.click(screen.getByRole('radio', { name: 'S' }))
      fireEvent.change(screen.getByRole('spinbutton', { name: 'الكمية' }), { target: { value: '5' } })
      fireEvent.click(screen.getByRole('button', { name: 'أضف للسلة' }))
      expect(readCart(window, location.host)).toEqual([{ product_id: 'p', variant_id: 'vS', quantity: 3 }])
      expect(screen.getByText('اتضاف 3 بس، لحد 3')).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'أضف للسلة' }))
      expect(screen.getByText('لحد 3 في الطلب')).toBeInTheDocument()
    } finally {
      meta.remove()
    }
  })

  it('a variant missing one of the chosen keys is not picked', () => {
    const colored = [{ id: 'v1', options: { size: 'S', color: 'red' }, in_stock: true, price_amount: 1, compare_at_amount: null }]
    draw(<Form>{addButton(colored, ['size', 'color'])}</Form>)
    fireEvent.click(screen.getByRole('radio', { name: 'S' }))
    fireEvent.click(screen.getByRole('button', { name: 'أضف للسلة' }))
    expect(screen.getByText('اختار اللون')).toBeInTheDocument()
    expect(readCart(window, location.host)).toEqual([])
  })

  it('a line already at 99: the full message, never the added one', () => {
    addToCart(window, location.host, { product_id: 'p', variant_id: null, quantity: 99 })
    draw(<Form>{addButton([], [])}</Form>)
    fireEvent.click(screen.getByRole('button', { name: 'أضف للسلة' }))
    expect(screen.getByText('عندك أقصى كمية')).toBeInTheDocument()
    expect(screen.queryByText('اتضاف للسلة ✓')).toBeNull()
  })

  it('a partial add (97 + 5) still says added', () => {
    addToCart(window, location.host, { product_id: 'p', variant_id: null, quantity: 97 })
    draw(<Form>{addButton([], [])}</Form>)
    fireEvent.change(screen.getByRole('spinbutton', { name: 'الكمية' }), { target: { value: '5' } })
    fireEvent.click(screen.getByRole('button', { name: 'أضف للسلة' }))
    expect(screen.getByText('اتضاف للسلة ✓')).toBeInTheDocument()
  })

  it('a product with no variants adds variant_id null', () => {
    draw(<Form>{addButton([], [])}</Form>)
    fireEvent.click(screen.getByRole('button', { name: 'أضف للسلة' }))
    expect(readCart(window, location.host)).toEqual([{ product_id: 'p', variant_id: null, quantity: 1 }])
  })

  it("setItem throwing shows the can't-save message, never the added one", () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota')
    })
    draw(<Form>{addButton([], [])}</Form>)
    fireEvent.click(screen.getByRole('button', { name: 'أضف للسلة' }))
    expect(screen.getByText('مش قادرين نحفظ السلة')).toBeInTheDocument()
    expect(screen.queryByText('اتضاف للسلة ✓')).toBeNull()
  })
})

describe('AddToCart with questions', () => {
  const asks = [
    { key: 'name', kind: 'text' as const },
    { key: 'age', kind: 'number' as const },
    { key: 'wrap', kind: 'choice' as const },
  ]
  function Questions() {
    return (
      <>
        <input name="input:name" aria-label="الاسم" required maxLength={10} />
        <input name="input:age" aria-label="السن" type="number" min={1} max={99} />
        <select name="input:wrap" aria-label="التغليف" defaultValue="">
          <option value="">من غير</option>
          <option value="gift">هدية</option>
        </select>
      </>
    )
  }
  const button = <AddToCart formId={FORM} productId="p" variants={[]} optionKeys={[]} optionNames={{}} inputs={asks} labels={{ ...labels, answer: 'كمّل البيانات' }} />

  it('a required answer left empty: the message, focus on it, nothing added', () => {
    draw(<Form><Questions />{button}</Form>)
    fireEvent.click(screen.getByRole('button', { name: 'أضف للسلة' }))
    expect(screen.getByText('كمّل البيانات')).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'الاسم' })).toHaveFocus()
    expect(readCart(window, location.host)).toEqual([])
  })

  it('answers go with the line: text trimmed, a number as a number, empty optional ones left out', () => {
    draw(<Form><Questions />{button}</Form>)
    fireEvent.change(screen.getByRole('textbox', { name: 'الاسم' }), { target: { value: '  منى ' } })
    fireEvent.change(screen.getByRole('spinbutton', { name: 'السن' }), { target: { value: '7' } })
    fireEvent.click(screen.getByRole('button', { name: 'أضف للسلة' }))
    expect(readCart(window, location.host)).toEqual([{ product_id: 'p', variant_id: null, quantity: 1, inputs: { name: 'منى', age: 7 } }])
  })

  it('a booked service carries its answers in the booking link', () => {
    draw(
      <Form>
        <Questions />
        <AddToCart formId={FORM} productId="p" variants={[]} optionKeys={[]} optionNames={{}} inputs={asks} labels={labels} book={{ href: '/book', from: 'cut' }} />
      </Form>,
    )
    fireEvent.change(screen.getByRole('textbox', { name: 'الاسم' }), { target: { value: 'منى' } })
    fireEvent.change(screen.getByRole('combobox', { name: 'التغليف' }), { target: { value: 'gift' } })
    fireEvent.click(screen.getByRole('button', { name: 'أضف للسلة' }))
    const url = new URL(vi.mocked(go).mock.calls.at(-1)![0], 'https://shop.test')
    expect(url.pathname).toBe('/book')
    expect(JSON.parse(url.searchParams.get('inputs')!)).toEqual({ name: 'منى', wrap: 'gift' })
    expect(readCart(window, location.host)).toEqual([])
  })
})

describe('AddToCart, review fixes', () => {
  it('Enter in the quantity box (a form submit) adds instead of reloading the page', () => {
    draw(<Form>{addButton()}</Form>)
    fireEvent.click(screen.getByRole('radio', { name: 'M' }))
    const submit = new Event('submit', { bubbles: true, cancelable: true })
    document.getElementById(FORM)!.dispatchEvent(submit)
    expect(submit.defaultPrevented).toBe(true)
    expect(readCart(window, location.host)).toEqual([{ product_id: 'p', variant_id: 'vM', quantity: 1 }])
  })

  it('every option chosen but that combination is sold out: says so, not "choose the size"', () => {
    const combos = [
      { id: 'a', options: { size: 'S', color: 'red' }, in_stock: true, price_amount: 1, compare_at_amount: null },
      { id: 'b', options: { size: 'S', color: 'blue' }, in_stock: false, price_amount: 1, compare_at_amount: null },
    ]
    draw(
      <form id={FORM}>
        <input type="radio" name="size" value="S" defaultChecked aria-label="S" />
        <input type="radio" name="color" value="blue" defaultChecked aria-label="blue" />
        {addButton(combos, ['size', 'color'])}
      </form>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'أضف للسلة' }))
    expect(screen.getByText('الاختيار ده خلص')).toBeInTheDocument()
    expect(screen.queryByText(/اختار/)).toBeNull()
    expect(readCart(window, location.host)).toEqual([])
  })

  it('a variant with fewer keys is bought when its own options are chosen', () => {
    const mixed = [
      { id: 'a', options: { size: 'S', color: 'red' }, in_stock: true, price_amount: 1, compare_at_amount: null },
      { id: 'b', options: { size: 'M' }, in_stock: true, price_amount: 1, compare_at_amount: null },
    ]
    draw(
      <form id={FORM}>
        <input type="radio" name="size" value="M" defaultChecked aria-label="M" />
        <input type="radio" name="color" value="red" defaultChecked aria-label="red" />
        {addButton(mixed, ['size', 'color'])}
      </form>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'أضف للسلة' }))
    expect(readCart(window, location.host)).toEqual([{ product_id: 'p', variant_id: 'b', quantity: 1 }])
  })

  it("the phone's compact button shows its error where it can be seen", () => {
    draw(
      <Form>
        <AddToCart formId={FORM} productId="p" variants={sizes} optionKeys={['size']} optionNames={{ size: 'المقاس' }} labels={labels} compact />
      </Form>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'أضف للسلة' }))
    expect(screen.getByText('اختار المقاس').className).not.toContain('sr-only')
  })

  it('the compact button does not also catch the form submit (one add per Enter)', () => {
    draw(
      <Form>
        {addButton()}
        <AddToCart formId={FORM} productId="p" variants={sizes} optionKeys={['size']} optionNames={{ size: 'المقاس' }} labels={labels} compact />
      </Form>,
    )
    fireEvent.click(screen.getByRole('radio', { name: 'S' }))
    document.getElementById(FORM)!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    expect(readCart(window, location.host)).toEqual([{ product_id: 'p', variant_id: 'vS', quantity: 1 }])
  })
})

describe('QuantityStepper', () => {
  it('clamps to 1..99', () => {
    draw(
      <Form>
        <QuantityStepper formId={FORM} labels={{ increase: 'زيادة', decrease: 'تقليل' }} />
      </Form>,
    )
    const input = screen.getByRole('spinbutton', { name: 'الكمية' })
    fireEvent.click(screen.getByRole('button', { name: 'تقليل' }))
    expect(input).toHaveValue(1)
    fireEvent.click(screen.getByRole('button', { name: 'زيادة' }))
    expect(input).toHaveValue(2)
    fireEvent.change(input, { target: { value: '99' } })
    fireEvent.click(screen.getByRole('button', { name: 'زيادة' }))
    expect(input).toHaveValue(99)
  })
})

describe('VariantPrice', () => {
  it("shows M's price after choosing M", () => {
    draw(
      <Form>
        <div data-nsm-price="">
          <VariantPrice formId={FORM} variants={sizes} optionKeys={['size']} currency="EGP" locale="en">
            server price
          </VariantPrice>
        </div>
      </Form>,
    )
    expect(document.querySelector('[data-nsm-price]')).toHaveTextContent('server price')
    fireEvent.click(screen.getByRole('radio', { name: 'M' }))
    expect(document.querySelector('[data-nsm-price]')).toHaveTextContent('500')
  })
})

describe('CartCount', () => {
  const count = () => (
    <a href="/cart" aria-label="السلة">
      <CartCount label="السلة" labelWithCount="السلة ({n})" />
    </a>
  )

  it('starts hidden, shows 3 after adding 3, and keeps its space', () => {
    draw(count())
    const badge = document.querySelector('[data-nsm-cart-count]') as HTMLElement
    expect(badge.style.visibility).toBe('hidden')
    act(() => void addToCart(window, location.host, { product_id: 'p', quantity: 3 }))
    expect(badge).toHaveTextContent('3')
    expect(badge.style.visibility).toBe('visible')
    expect(screen.getByRole('link')).toHaveAttribute('aria-label', 'السلة (3)')
  })

  it('updates on a storage event from another tab', () => {
    draw(count())
    localStorage.setItem(cartKey(location.host), JSON.stringify([{ product_id: 'p', quantity: 4 }]))
    act(() => void window.dispatchEvent(new StorageEvent('storage', { key: cartKey(location.host) })))
    expect(document.querySelector('[data-nsm-cart-count]')).toHaveTextContent('4')
  })
})

describe('ShareButton', () => {
  it('falls back to copying the link', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true })
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    draw(<ShareButton title="قميص" labels={{ share: 'مشاركة', linkCopied: 'اتنسخ الرابط' }} />)
    await act(async () => void fireEvent.click(screen.getByRole('button', { name: 'مشاركة' })))
    expect(writeText).toHaveBeenCalledWith(location.href)
    expect(screen.getByText('اتنسخ الرابط')).toBeInTheDocument()
  })

  it('the copied note goes away after three seconds', async () => {
    vi.useFakeTimers()
    try {
      Object.defineProperty(navigator, 'share', { value: undefined, configurable: true })
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn().mockResolvedValue(undefined) }, configurable: true })
      draw(<ShareButton title="قميص" labels={{ share: 'مشاركة', linkCopied: 'اتنسخ الرابط' }} />)
      await act(async () => void fireEvent.click(screen.getByRole('button', { name: 'مشاركة' })))
      expect(screen.getByText('اتنسخ الرابط')).toBeInTheDocument()
      act(() => vi.advanceTimersByTime(3000))
      expect(screen.queryByText('اتنسخ الرابط')).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })
})
