import { fireEvent, render as draw, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { accountHandlers, MOCK_SESSION_TOKEN, resetAccountMocks } from '@/core/modules/account/account.mocks'
import { checkoutHandlers } from '@/core/modules/checkout/checkout.mocks'
import { API, ctx, http, HttpResponse, mockApi } from '@/core/test/api'
import { AddressesSection } from './addresses-section'
import { accountCopy } from './copy'

const server = mockApi()
const copy = accountCopy('ar')
let posts = 0

const section = (onExpired = vi.fn()) => {
  draw(<AddressesSection ctx={ctx} token={MOCK_SESSION_TOKEN} locale="ar" copy={copy} country="EG" onExpired={onExpired} onCustomer={() => {}} />)
  return onExpired
}
const cards = () => within(screen.getByRole('list', { name: copy.addresses })).getAllByRole('listitem')
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label, { exact: false }), { target: { value } })

beforeEach(() => {
  resetAccountMocks()
  posts = 0
  server.use(
    http.post(`${API}/storefront/me/addresses`, () => {
      posts += 1
      return undefined
    }),
    ...accountHandlers,
    ...checkoutHandlers,
  )
})

describe('addresses', () => {
  it('lists the book with the default marked', async () => {
    section()
    await waitFor(() => expect(cards()).toHaveLength(1))
    const home = cards()[0]!
    expect(within(home).getByText('البيت')).toBeInTheDocument()
    expect(within(home).getByText(copy.defaultBadge)).toBeInTheDocument()
    expect(within(home).getByText(/9 شارع 233/)).toBeInTheDocument()
    expect(within(home).queryByRole('button', { name: copy.makeDefault })).toBeNull()
  })

  it('adds an address; city and street are needed first; one click, one request', async () => {
    section()
    fireEvent.click(await screen.findByRole('button', { name: copy.newAddress }))
    type(copy.label, 'الشغل')
    fireEvent.click(screen.getByRole('button', { name: copy.save }))
    expect(screen.getByLabelText(copy.city, { exact: false })).toHaveAttribute('aria-invalid', 'true')
    expect(posts).toBe(0)
    type(copy.city, 'الجيزة')
    type(copy.street, 'مبنى B5، القرية الذكية')
    const save = screen.getByRole('button', { name: copy.save })
    fireEvent.click(save)
    fireEvent.click(save)
    await waitFor(() => expect(cards()).toHaveLength(2))
    expect(within(cards()[1]!).getByText('الشغل')).toBeInTheDocument()
    expect(posts).toBe(1)
  })

  it('edits an address (the server answers a new id) and it stays the default', async () => {
    section()
    await waitFor(() => expect(cards()).toHaveLength(1))
    fireEvent.click(within(cards()[0]!).getByRole('button', { name: copy.edit }))
    expect(screen.getByLabelText(copy.street, { exact: false })).toHaveValue('9 شارع 233')
    type(copy.street, '12 شارع 9')
    fireEvent.click(screen.getByRole('button', { name: copy.save }))
    await waitFor(() => expect(within(cards()[0]!).getByText(/12 شارع 9/)).toBeInTheDocument())
    expect(cards()).toHaveLength(1)
    expect(within(cards()[0]!).getByText(copy.defaultBadge)).toBeInTheDocument()
  })

  it('makes another address the default', async () => {
    section()
    fireEvent.click(await screen.findByRole('button', { name: copy.newAddress }))
    type(copy.city, 'الجيزة')
    type(copy.street, 'شارع الهرم')
    fireEvent.click(screen.getByRole('button', { name: copy.save }))
    await waitFor(() => expect(cards()).toHaveLength(2))
    fireEvent.click(within(cards()[1]!).getByRole('button', { name: copy.makeDefault }))
    await waitFor(() => expect(within(cards()[1]!).getByText(copy.defaultBadge)).toBeInTheDocument())
    expect(within(cards()[0]!).queryByText(copy.defaultBadge)).toBeNull()
  })

  it('removing asks first, says what it means, then the address goes', async () => {
    section()
    await waitFor(() => expect(cards()).toHaveLength(1))
    fireEvent.click(within(cards()[0]!).getByRole('button', { name: copy.remove }))
    expect(screen.getByText(copy.removeNote)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: copy.removeYes }))
    expect(await screen.findByText(copy.addressesEmpty)).toBeInTheDocument()
  })

  it('in a store that charges by zone, the governorate is asked for', async () => {
    server.use(
      http.get(`${API}/storefront/shipping/regions`, () =>
        HttpResponse.json({
          success: true,
          message: 'ok',
          data: { country: 'EG', mode: 'zones', regions: [{ code: 'EG-C', name: { ar: 'القاهرة', en: 'Cairo' }, name_text: 'القاهرة', served: 'zone', fee_amount: 5000, free_shipping: { mode: 'none', over_amount: 0 }, eta: { mode: 'none', min: 0, max: 0 }, cod: 'allowed', zone: { id: 'z', name: null, name_text: null } }] },
          errors: null,
          code: null,
        }),
      ),
    )
    section()
    fireEvent.click(await screen.findByRole('button', { name: copy.newAddress }))
    const region = await screen.findByLabelText(copy.region, { exact: false })
    expect(within(region).getByRole('option', { name: 'القاهرة' })).toBeInTheDocument()
    type(copy.city, 'القاهرة')
    type(copy.street, 'شارع')
    fireEvent.click(screen.getByRole('button', { name: copy.save }))
    expect(region).toHaveAttribute('aria-invalid', 'true')
  })

  it('401 ends the session', async () => {
    server.use(http.get(`${API}/storefront/me/addresses`, () => HttpResponse.json({ success: false, message: 'x', data: null, errors: null, code: 'unauthenticated' }, { status: 401 })))
    const expired = section()
    await waitFor(() => expect(expired).toHaveBeenCalledTimes(1))
  })
})
