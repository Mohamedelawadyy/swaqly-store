import { fireEvent, render as draw, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { accountHandlers, MOCK_PASSWORD, MOCK_SESSION_TOKEN, resetAccountMocks } from '@/core/modules/account/account.mocks'
import { API, ctx, http, HttpResponse, mockApi } from '@/core/test/api'
import { accountCopy } from './copy'
import { ProfileSection } from './profile-section'

const server = mockApi()
const copy = accountCopy('ar')
let patches = 0

const section = () => {
  const onExpired = vi.fn()
  const onCustomer = vi.fn()
  draw(<ProfileSection ctx={ctx} token={MOCK_SESSION_TOKEN} locale="ar" copy={copy} country="EG" onExpired={onExpired} onCustomer={onCustomer} />)
  return { onExpired, onCustomer }
}
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label, { exact: false }), { target: { value } })

beforeEach(() => {
  resetAccountMocks()
  patches = 0
  server.use(
    http.patch(`${API}/storefront/me`, () => {
      patches += 1
      return undefined
    }),
    ...accountHandlers,
  )
})

describe('profile', () => {
  it('shows the shopper; the phone is shown, not edited', async () => {
    section()
    expect(await screen.findByLabelText(copy.name, { exact: false })).toHaveValue('منى سامي')
    expect(screen.getByText('+20 100 123 4567')).toBeInTheDocument()
    expect(screen.getByText(copy.phoneFixed)).toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: copy.phone })).toBeNull()
  })

  it('saves name, email and offers, and tells the page', async () => {
    const { onCustomer } = section()
    await screen.findByLabelText(copy.name, { exact: false })
    type(copy.name, 'منى علي')
    type(copy.email, 'mona@example.test')
    fireEvent.click(screen.getByRole('checkbox', { name: copy.marketing }))
    fireEvent.click(screen.getByRole('button', { name: copy.save }))
    expect(await screen.findByText(copy.saved)).toBeInTheDocument()
    expect(onCustomer).toHaveBeenCalledWith(expect.objectContaining({ name: 'منى علي', email: 'mona@example.test', marketing_consent: true }))
    expect(patches).toBe(1)
  })

  it('a bad email or an empty name is not sent', async () => {
    section()
    await screen.findByLabelText(copy.name, { exact: false })
    type(copy.email, 'nope')
    fireEvent.click(screen.getByRole('button', { name: copy.save }))
    expect(screen.getByText(copy.emailInvalid)).toBeInTheDocument()
    type(copy.email, '')
    type(copy.name, ' ')
    fireEvent.click(screen.getByRole('button', { name: copy.save }))
    expect(screen.getByLabelText(copy.name, { exact: false })).toHaveAttribute('aria-invalid', 'true')
    expect(patches).toBe(0)
  })

  it('change password: a wrong current one is pointed out; a weak new one is not sent; then done', async () => {
    section()
    await screen.findByLabelText(copy.currentPassword, { exact: false })
    type(copy.currentPassword, 'wrong123')
    type(copy.newPassword, 'short')
    fireEvent.click(screen.getByRole('button', { name: copy.updatePassword }))
    expect(screen.getByText(copy.passwordWeak)).toBeInTheDocument()
    type(copy.newPassword, 'new12345')
    fireEvent.click(screen.getByRole('button', { name: copy.updatePassword }))
    expect(await screen.findByText(copy.currentWrong)).toBeInTheDocument()
    type(copy.currentPassword, MOCK_PASSWORD)
    fireEvent.click(screen.getByRole('button', { name: copy.updatePassword }))
    expect(await screen.findByText(copy.passwordChanged)).toBeInTheDocument()
    expect(screen.getByLabelText(copy.currentPassword, { exact: false })).toHaveValue('')
  })

  it('401 ends the session', async () => {
    server.use(http.get(`${API}/storefront/me`, () => HttpResponse.json({ success: false, message: 'x', data: null, errors: null, code: 'unauthenticated' }, { status: 401 })))
    const { onExpired } = section()
    await waitFor(() => expect(onExpired).toHaveBeenCalledTimes(1))
  })
})
