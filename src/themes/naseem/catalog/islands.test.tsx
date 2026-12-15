import { renderToString } from 'react-dom/server'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { API, http, HttpResponse, mockApi } from '@/core/test/api'
import { catalogProducts } from '@/core/test/fixtures/catalog-products'
import type { StorefrontProduct } from '@/core'
import { AutoSubmit } from './auto-submit'
import { FilterPanel } from './filter-panel'
import { ShowMore, type ShowMoreProps } from './show-more'

const server = mockApi()
const browser = { apiUrl: API, store: 'demo', deviceId: 'device-0123456789abcdef' }

const labels: ShowMoreProps['labels'] = { seen: 'شاهدت {n} من {total}', more: 'عرض المزيد', failed: 'ما قدرناش نجيب منتجات أكتر', retry: 'جرّب تاني' }

function page(items: StorefrontProduct[], last_page = 2) {
  return HttpResponse.json({ success: true, message: 'ok', data: items, errors: null, code: null, meta: { current_page: 2, per_page: 24, total: 30, last_page } })
}

function showMore(over: Partial<ShowMoreProps> = {}) {
  const first = catalogProducts.slice(0, 24)
  return render(
    <ShowMore
      browser={browser}
      locale="ar"
      label="المنتجات"
      params={[['category', 'men'], ['page', '2'], ['per_page', '24']]}
      page={1}
      lastPage={2}
      total={30}
      seen={24}
      knownIds={first.map((p) => p.id)}
      moreHref="?page=2"
      labels={labels}
      {...over}
    >
      {first.map((p) => (
        <li key={p.id}>{p.name}</li>
      ))}
    </ShowMore>,
  )
}

const items = () => within(screen.getByRole('list', { name: 'المنتجات' })).getAllByRole('listitem')

afterEach(() => window.history.replaceState(null, '', '/categories/men'))

describe('ShowMore', () => {
  it('appends the next page and updates seen and the URL', async () => {
    const asked: URL[] = []
    server.use(
      http.get(`${API}/storefront/products`, ({ request }) => {
        asked.push(new URL(request.url))
        expect(request.headers.get('X-Store')).toBe('demo')
        expect(request.headers.get('X-Device-Id')).toBe(browser.deviceId)
        return page(catalogProducts.slice(24))
      }),
    )
    window.history.replaceState(null, '', '/categories/men?f.material=cotton')
    showMore()
    expect(screen.getByRole('link', { name: 'عرض المزيد' })).toHaveAttribute('href', '?page=2')
    fireEvent.click(screen.getByRole('link', { name: 'عرض المزيد' }))
    await waitFor(() => expect(items()).toHaveLength(30))
    expect(asked[0]!.searchParams.get('page')).toBe('2')
    expect(asked[0]!.searchParams.get('category')).toBe('men')
    expect(screen.getByText('شاهدت 30 من 30')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'عرض المزيد' })).toBeNull()
    expect(window.location.search).toBe('?f.material=cotton&page=2')
  })

  it('never adds a product twice', async () => {
    let calls = 0
    server.use(
      http.get(`${API}/storefront/products`, async () => {
        calls += 1
        await new Promise((r) => setTimeout(r, 20))
        // The catalogue moved: the first item of page 2 is one already shown.
        return page([catalogProducts[3]!, ...catalogProducts.slice(24)])
      }),
    )
    showMore()
    const more = screen.getByRole('link', { name: 'عرض المزيد' })
    fireEvent.click(more)
    fireEvent.click(more)
    await waitFor(() => expect(items()).toHaveLength(30))
    expect(calls).toBe(1)
  })

  it('shows retry on failure and retries', async () => {
    let fail = true
    server.use(http.get(`${API}/storefront/products`, () => (fail ? HttpResponse.error() : page(catalogProducts.slice(24)))))
    showMore()
    fireEvent.click(screen.getByRole('link', { name: 'عرض المزيد' }))
    expect(await screen.findByText('ما قدرناش نجيب منتجات أكتر')).toBeInTheDocument()
    fail = false
    fireEvent.click(screen.getByRole('button', { name: 'جرّب تاني' }))
    await waitFor(() => expect(items()).toHaveLength(30))
    expect(screen.queryByText('ما قدرناش نجيب منتجات أكتر')).toBeNull()
  })

  it('hides itself after the last page', () => {
    showMore({ page: 2, lastPage: 2, seen: 30 })
    expect(screen.queryByRole('link', { name: 'عرض المزيد' })).toBeNull()
    expect(screen.getByText('شاهدت 30 من 30')).toBeInTheDocument()
  })
})

/** jsdom has <dialog> without showModal/close; enough of them for the panel. */
beforeAll(() => {
  const proto = HTMLDialogElement.prototype as HTMLDialogElement & { showModal: () => void; close: () => void }
  proto.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  proto.close = function (this: HTMLDialogElement) {
    this.removeAttribute('open')
    this.dispatchEvent(new Event('close'))
  }
})

function setWidth(wide: boolean) {
  window.matchMedia = vi.fn().mockImplementation((q: string) => ({
    matches: wide,
    media: q,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia
}

describe('FilterPanel', () => {
  const panel = () =>
    render(
      <FilterPanel buttonLabel="فلترة · 2" title="الفلاتر" closeLabel="قفل">
        <form aria-label="فلترة المنتجات">
          <input type="checkbox" aria-label="قطن" />
        </form>
      </FilterPanel>,
    )

  it('before scripts, CSS alone decides: the button for phones, the form for wide screens', () => {
    const host = document.createElement('div')
    host.innerHTML = renderToString(
      <FilterPanel buttonLabel="فلترة · 2" title="الفلاتر" closeLabel="قفل">
        <form aria-label="فلترة المنتجات" />
      </FilterPanel>,
    )
    const button = host.querySelector('button')!
    expect(button.textContent).toContain('فلترة · 2')
    expect(button.className).toContain('nsm:nav:hidden')
    const wrap = host.querySelector('form')!.parentElement!
    expect(wrap.className).toContain('nsm:hidden')
    expect(wrap.className).toContain('nsm:nav:block')
  })

  it('wide screens: the form in place, no button', () => {
    setWidth(true)
    panel()
    expect(screen.getByRole('form', { name: 'فلترة المنتجات' })).toBeVisible()
    expect(screen.queryByRole('button', { name: 'فلترة · 2' })).toBeNull()
  })

  it('phones: a button opens the sheet; Escape closes it and focus goes back', async () => {
    setWidth(false)
    panel()
    const button = await screen.findByRole('button', { name: 'فلترة · 2' })
    const dialog = document.querySelector('dialog')!
    expect(dialog.hasAttribute('open')).toBe(false)
    fireEvent.click(button)
    expect(dialog.hasAttribute('open')).toBe(true)
    expect(within(dialog).getByRole('form', { name: 'فلترة المنتجات' })).toBeInTheDocument()
    act(() => dialog.close())
    expect(dialog.hasAttribute('open')).toBe(false)
    expect(button).toHaveFocus()
    fireEvent.click(button)
    fireEvent.click(within(dialog).getByRole('button', { name: 'قفل' }))
    expect(dialog.hasAttribute('open')).toBe(false)
  })
})

describe('AutoSubmit', () => {
  function form(always: boolean) {
    const submitted = vi.fn((e: Event) => e.preventDefault())
    render(
      <form aria-label="ترتيب" onSubmit={(e) => submitted(e.nativeEvent)}>
        <select name="sort" aria-label="الترتيب" defaultValue="">
          <option value="">الأحدث</option>
          <option value="price_asc">السعر</option>
        </select>
        <input type="hidden" name="rating" value="" />
        <div data-catalog-apply="">
          <button type="submit">رتّب</button>
        </div>
        <AutoSubmit always={always} />
      </form>,
    )
    return submitted
  }

  it('submits on change and hides its button', async () => {
    setWidth(false)
    const submitted = form(true)
    await waitFor(() => expect(screen.getByRole('button', { name: 'رتّب', hidden: true }).closest('[data-catalog-apply]')).toHaveAttribute('hidden'))
    fireEvent.change(screen.getByRole('combobox', { name: 'الترتيب' }), { target: { value: 'price_asc' } })
    expect(submitted).toHaveBeenCalledTimes(1)
  })

  it('after the page comes back, focus returns to the control that was changed', async () => {
    setWidth(true)
    const filters = () =>
      render(
        <form aria-label="فلترة" onSubmit={(e) => e.preventDefault()}>
          <input type="checkbox" name="f.material" value="cotton" aria-label="قطن" />
          <input type="checkbox" name="f.material" value="linen" aria-label="كتان" />
          <AutoSubmit always={false} />
        </form>,
      )
    const first = filters()
    fireEvent.click(screen.getByRole('checkbox', { name: 'كتان' }))
    first.unmount()
    filters()
    await waitFor(() => expect(screen.getByRole('checkbox', { name: 'كتان' })).toHaveFocus())
    sessionStorage.clear()
  })

  it('a filter form on a phone keeps its button and waits for it', () => {
    setWidth(false)
    const submitted = form(false)
    fireEvent.change(screen.getByRole('combobox', { name: 'الترتيب' }), { target: { value: 'price_asc' } })
    expect(submitted).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'رتّب' })).toBeVisible()
  })

  it('leaves empty values out of the address', () => {
    setWidth(true)
    form(true)
    const hidden = document.querySelector<HTMLInputElement>('input[name=rating]')!
    fireEvent.submit(hidden.form!)
    expect(hidden.disabled).toBe(true)
    expect(screen.getByRole('combobox', { name: 'الترتيب' })).toBeDisabled()
  })
})
