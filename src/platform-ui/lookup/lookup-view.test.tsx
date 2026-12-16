import { act, fireEvent, render as draw, screen, waitFor } from '@testing-library/react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { beforeEach, describe, expect, it } from 'vitest'
import { checkoutHandlers, MOCK_LOOKUP_PHONE } from '@/core/modules/checkout/checkout.mocks'
import { API, http, HttpResponse, mockApi } from '@/core/test/api'
import { lookupCopy } from './copy'
import { LookupView } from './lookup-view'

const server = mockApi()
const copy = lookupCopy('ar')
let navigated: string[] = []
let asked = 0

function lookup(locale: 'ar' | 'en' = 'ar') {
  return draw(
    <LookupView
      apiUrl={API}
      store="demo"
      locale={locale}
      deviceId="device-1"
      whatsapp="+201001112223"
      copy={lookupCopy(locale)}
      navigate={(url) => navigated.push(url)}
    />,
  )
}

function fill(number: string, phone: string, words = copy) {
  fireEvent.change(screen.getByLabelText(words.number), { target: { value: number } })
  fireEvent.change(screen.getByLabelText(words.phone), { target: { value: phone } })
  fireEvent.click(screen.getByRole('button', { name: words.find }))
}

beforeEach(() => {
  navigated = []
  asked = 0
  server.use(
    http.get(`${API}/storefront/orders/:number`, () => {
      asked += 1
      return undefined
    }),
    ...checkoutHandlers,
  )
})

describe('LookupView', () => {
  it('a found order opens its page', async () => {
    lookup()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(copy.title)
    fill('#10482', MOCK_LOOKUP_PHONE)
    await waitFor(() => expect(navigated).toEqual(['/orders/track/demo-token']))
  })

  it('in English the order page is under /en', async () => {
    const en = lookupCopy('en')
    lookup('en')
    fill('10482', MOCK_LOOKUP_PHONE, en)
    await waitFor(() => expect(navigated).toEqual(['/en/orders/track/demo-token']))
  })

  it('not found says so without saying which one is wrong, and keeps what was typed', async () => {
    lookup()
    fill('10482', '01009999999')
    expect(await screen.findByRole('alert')).toHaveTextContent(copy.notFound)
    expect(screen.getByLabelText(copy.number)).toHaveValue('10482')
    expect(navigated).toEqual([])
  })

  it('too many tries asks to wait', async () => {
    server.use(http.get(`${API}/storefront/orders/:number`, () => HttpResponse.json({ success: false, message: 'x', data: null, errors: { retry_after: 60 }, code: 'too_many_requests' }, { status: 429 })))
    lookup()
    fill('10482', MOCK_LOOKUP_PHONE)
    expect(await screen.findByRole('alert')).toHaveTextContent(copy.tooMany)
  })

  it('a dropped connection or a server error asks to try again', async () => {
    server.use(http.get(`${API}/storefront/orders/:number`, () => HttpResponse.error()))
    lookup()
    fill('10482', MOCK_LOOKUP_PHONE)
    expect(await screen.findByRole('alert')).toHaveTextContent(copy.failed)
  })

  it('empty fields are marked and nothing is sent', async () => {
    lookup()
    fireEvent.click(screen.getByRole('button', { name: copy.find }))
    expect(screen.getByLabelText(copy.number)).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText(copy.phone)).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText(copy.number)).toHaveFocus()
    expect(asked).toBe(0)
  })

  it('one search at a time', async () => {
    lookup()
    fill('10482', '01009999999')
    expect(screen.getByRole('button', { name: copy.find })).toBeDisabled()
    await screen.findByRole('alert')
    expect(asked).toBe(1)
    expect(screen.getByRole('button', { name: copy.find })).toBeEnabled()
  })

  it('offers the store on WhatsApp', () => {
    lookup()
    expect(screen.getByRole('link', { name: copy.whatsapp })).toHaveAttribute('href', 'https://wa.me/201001112223')
  })
})

describe('typed before the page woke up', () => {
  it('keeps what was typed before hydration and finds the order with it', async () => {
    const page = (
      <LookupView apiUrl={API} store="demo" locale="ar" deviceId="device-1" whatsapp={null} copy={copy} navigate={(url) => navigated.push(url)} />
    )
    const box = document.createElement('div')
    box.innerHTML = renderToString(page)
    document.body.appendChild(box)
    ;(box.querySelector('#plt-lookup-number') as HTMLInputElement).value = '10482'
    await act(async () => {
      hydrateRoot(box, page)
    })
    expect(screen.getByLabelText(copy.number)).toHaveValue('10482')
    fireEvent.change(screen.getByLabelText(copy.phone), { target: { value: MOCK_LOOKUP_PHONE } })
    fireEvent.click(screen.getByRole('button', { name: copy.find }))
    await waitFor(() => expect(navigated).toEqual(['/orders/track/demo-token']))
    box.remove()
  })
})
