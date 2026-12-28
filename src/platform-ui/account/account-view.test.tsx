import { act, fireEvent, render as draw, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { renderToString } from 'react-dom/server'
import { accountHandlers, MOCK_ACCOUNT_PHONE, MOCK_NEW_PHONE, MOCK_PASSWORD, MOCK_SESSION_TOKEN, resetAccountMocks } from '@/core/modules/account/account.mocks'
import { checkoutHandlers, MOCK_OTP_CODE } from '@/core/modules/checkout/checkout.mocks'
import { API, http, HttpResponse, mockApi } from '@/core/test/api'
import { AccountView } from './account-view'
import { accountCopy } from './copy'

const server = mockApi()
const copy = accountCopy('ar')
const KEY = `souqly:session:${location.host}`
let logins = 0

let navigated: string[] = []
function view(path: string[] = [], signup = false, next: 'checkout' | null = null, features = { invite: true, reviews: true }) {
  return draw(
    <AccountView
      apiUrl={API}
      store="demo"
      locale="ar"
      deviceId="device-1"
      country="EG"
      path={path}
      signup={signup}
      next={next}
      features={features}
      copy={copy}
      navigate={(url) => navigated.push(url)}
    />,
  )
}

const signedIn = () =>
  localStorage.setItem(
    KEY,
    JSON.stringify({
      token: MOCK_SESSION_TOKEN,
      token_type: 'Bearer',
      expires_at: '2099-01-01T00:00:00Z',
      customer: { name: 'منى سامي', phone: '+201001234567', phone_display: '+20 100 123 4567', email: null, marketing_consent: false, credit_balance: 0, points_balance: 0 },
    }),
  )

const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })

beforeEach(() => {
  localStorage.clear()
  resetAccountMocks()
  logins = 0
  navigated = []
  server.use(
    http.post(`${API}/storefront/auth/login`, () => {
      logins += 1
      return undefined
    }),
    ...accountHandlers,
    ...checkoutHandlers,
  )
})

describe('signed out', () => {
  it('signed in from checkout (?next=checkout): back to checkout', async () => {
    view(['login'], false, 'checkout')
    type(copy.phone, MOCK_ACCOUNT_PHONE)
    type(copy.password, MOCK_PASSWORD)
    fireEvent.click(screen.getByRole('button', { name: copy.signIn }))
    await waitFor(() => expect(navigated).toEqual(['/checkout']))
    expect(localStorage.getItem(KEY)).not.toBeNull()
  })

  it('any account page asks to sign in; the right password opens my orders and keeps the session', async () => {
    view(['addresses'])
    expect(await screen.findByRole('heading', { level: 1, name: copy.signInTitle })).toBeInTheDocument()
    type(copy.phone, MOCK_ACCOUNT_PHONE)
    type(copy.password, MOCK_PASSWORD)
    fireEvent.click(screen.getByRole('button', { name: copy.signIn }))
    expect(await screen.findByRole('heading', { level: 1, name: copy.addresses })).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem(KEY)!).token).toBe(MOCK_SESSION_TOKEN)
    expect(screen.getByRole('navigation', { name: copy.nav })).toBeInTheDocument()
  })

  it('a wrong password says so, without saying which one is wrong, and one click sends one request', async () => {
    view(['login'])
    await screen.findByRole('heading', { name: copy.signInTitle })
    type(copy.phone, MOCK_ACCOUNT_PHONE)
    type(copy.password, 'wrong1234')
    const button = screen.getByRole('button', { name: copy.signIn })
    fireEvent.click(button)
    fireEvent.click(button)
    expect(await screen.findByRole('alert')).toHaveTextContent(copy.wrongCredentials)
    expect(logins).toBe(1)
    expect(localStorage.getItem(KEY)).toBeNull()
  })

  it('a locked sign-in counts down', async () => {
    server.use(
      http.post(`${API}/storefront/auth/login`, () =>
        HttpResponse.json({ success: false, message: 'x', data: null, errors: { retry_after: 120 }, code: 'too_many_attempts' }, { status: 429 }),
      ),
    )
    view(['login'])
    await screen.findByRole('heading', { name: copy.signInTitle })
    type(copy.phone, MOCK_ACCOUNT_PHONE)
    type(copy.password, MOCK_PASSWORD)
    fireEvent.click(screen.getByRole('button', { name: copy.signIn }))
    expect(await screen.findByRole('alert')).toHaveTextContent(copy.locked.replace('{s}', '120'))
  })

  it('empty fields are marked and nothing is sent', async () => {
    view(['login'])
    await screen.findByRole('heading', { name: copy.signInTitle })
    fireEvent.click(screen.getByRole('button', { name: copy.signIn }))
    expect(screen.getByLabelText(copy.phone)).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText(copy.phone)).toHaveFocus()
    expect(logins).toBe(0)
  })

  it('sign up: number, code, details, then signed in', async () => {
    view([], true)
    expect(await screen.findByRole('heading', { level: 1, name: copy.signUpTitle })).toBeInTheDocument()
    type(copy.phone, MOCK_NEW_PHONE)
    fireEvent.click(screen.getByRole('button', { name: copy.sendCode }))
    await screen.findByLabelText(copy.codeLabel)
    type(copy.codeLabel, '000000')
    fireEvent.click(screen.getByRole('button', { name: copy.codeCheck }))
    expect(await screen.findByText(/الكود غلط/)).toBeInTheDocument()
    type(copy.codeLabel, MOCK_OTP_CODE)
    fireEvent.click(screen.getByRole('button', { name: copy.codeCheck }))
    expect(await screen.findByText(copy.confirmedPhone, { exact: false })).toBeInTheDocument()
    type(copy.name, 'سارة')
    type(copy.password, 'short')
    fireEvent.click(screen.getByRole('button', { name: copy.createButton }))
    expect(screen.getByText(copy.passwordWeak)).toBeInTheDocument()
    type(copy.password, 'abc12345')
    fireEvent.click(screen.getByRole('button', { name: copy.createButton }))
    expect(await screen.findByRole('heading', { level: 1, name: copy.orders })).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem(KEY)!).customer.name).toBe('سارة')
  })

  it('sign up with the bot check on: the code request carries the token taken when the form opened', async () => {
    const asked: Record<string, unknown>[] = []
    let tokens = 0
    server.use(
      http.get(`${API}/storefront/checkout/form-token`, () => {
        tokens += 1
        return undefined
      }),
      http.post(`${API}/storefront/otp/request`, async ({ request }) => {
        asked.push((await request.clone().json()) as Record<string, unknown>)
        return undefined
      }),
    )
    draw(
      <AccountView apiUrl={API} store="demo" locale="ar" deviceId="device-1" country="EG" path={[]} signup next={null} copy={copy} botCheck navigate={(url) => navigated.push(url)} />,
    )
    await screen.findByRole('heading', { level: 1, name: copy.signUpTitle })
    await waitFor(() => expect(tokens).toBe(1))
    type(copy.phone, MOCK_NEW_PHONE)
    fireEvent.click(screen.getByRole('button', { name: copy.sendCode }))
    await screen.findByLabelText(copy.codeLabel, {}, { timeout: 3000 })
    expect(asked).toHaveLength(1)
    expect(asked[0]).toMatchObject({ website: '' })
    expect(String(asked[0]!.form_token)).toMatch(/^ft-/)
  })

  it('sign up with a number that has an account offers sign in and reset', async () => {
    view(['register'])
    await screen.findByRole('heading', { name: copy.signUpTitle })
    type(copy.phone, MOCK_ACCOUNT_PHONE)
    fireEvent.click(screen.getByRole('button', { name: copy.sendCode }))
    await screen.findByLabelText(copy.codeLabel)
    type(copy.codeLabel, MOCK_OTP_CODE)
    fireEvent.click(screen.getByRole('button', { name: copy.codeCheck }))
    expect(await screen.findByText(copy.alreadyAccount)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: copy.forgot }))
    expect(await screen.findByRole('heading', { level: 1, name: copy.resetTitle })).toBeInTheDocument()
  })

  it('reset: number, code, new password, then signed in', async () => {
    view(['reset'])
    await screen.findByRole('heading', { name: copy.resetTitle })
    type(copy.phone, MOCK_ACCOUNT_PHONE)
    fireEvent.click(screen.getByRole('button', { name: copy.sendCode }))
    await screen.findByLabelText(copy.codeLabel)
    type(copy.codeLabel, MOCK_OTP_CODE)
    fireEvent.click(screen.getByRole('button', { name: copy.codeCheck }))
    await screen.findByLabelText(copy.newPassword)
    type(copy.newPassword, 'new12345')
    fireEvent.click(screen.getByRole('button', { name: copy.resetButton }))
    expect(await screen.findByRole('heading', { level: 1, name: copy.orders })).toBeInTheDocument()
  })

  it('reset for a number without an account says so and offers sign up', async () => {
    view(['reset'])
    await screen.findByRole('heading', { name: copy.resetTitle })
    type(copy.phone, MOCK_NEW_PHONE)
    fireEvent.click(screen.getByRole('button', { name: copy.sendCode }))
    await screen.findByLabelText(copy.codeLabel)
    type(copy.codeLabel, MOCK_OTP_CODE)
    fireEvent.click(screen.getByRole('button', { name: copy.codeCheck }))
    await screen.findByLabelText(copy.newPassword)
    type(copy.newPassword, 'new12345')
    fireEvent.click(screen.getByRole('button', { name: copy.resetButton }))
    expect(await screen.findByRole('alert')).toHaveTextContent(copy.noAccountForPhone)
    expect(screen.getByRole('button', { name: copy.createAccount })).toBeInTheDocument()
  })
})

describe('signed in', () => {
  it('the sign-in address opens my orders; the greeting has the name', async () => {
    signedIn()
    view(['login'])
    expect(await screen.findByRole('heading', { level: 1, name: copy.orders })).toBeInTheDocument()
    expect(screen.getByText('أهلًا، منى سامي')).toBeInTheDocument()
  })

  it('a session the server no longer knows: back to sign in, told why', async () => {
    localStorage.setItem(KEY, JSON.stringify({ token: 'old', token_type: 'Bearer', expires_at: '2099-01-01T00:00:00Z', customer: { name: 'x', phone: '+20' } }))
    view(['profile'])
    expect(await screen.findByRole('heading', { level: 1, name: copy.signInTitle })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(copy.expired)
    expect(localStorage.getItem(KEY)).toBeNull()
  })

  it('sign out clears the session and shows sign in', async () => {
    signedIn()
    view()
    const nav = await screen.findByRole('navigation', { name: copy.nav })
    fireEvent.click(within(nav).getByRole('button', { name: copy.signOut }))
    expect(await screen.findByRole('heading', { level: 1, name: copy.signInTitle })).toBeInTheDocument()
    expect(localStorage.getItem(KEY)).toBeNull()
  })

  it('signing out in another tab signs out here', async () => {
    signedIn()
    view()
    await screen.findByRole('heading', { level: 1, name: copy.orders })
    act(() => {
      localStorage.removeItem(KEY)
      window.dispatchEvent(new StorageEvent('storage', { key: KEY }))
    })
    await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(copy.signInTitle))
  })
})

describe('round two in the menu', () => {
  it('the menu in order, and what the store switched off is not in it', async () => {
    signedIn()
    view()
    const nav = await screen.findByRole('navigation', { name: copy.nav })
    expect(within(nav).getAllByRole('link').map((a) => a.textContent)).toEqual([copy.orders, copy.rewards, copy.reviews, copy.invite, copy.addresses, copy.profile])
    expect(within(nav).getByRole('link', { name: copy.reviews })).toHaveAttribute('href', '/account/reviews')
  })

  it('with invites and reviews off: not in the menu, and their addresses show my orders', async () => {
    signedIn()
    view(['invite'], false, null, { invite: false, reviews: false })
    const nav = await screen.findByRole('navigation', { name: copy.nav })
    expect(within(nav).queryByRole('link', { name: copy.invite })).toBeNull()
    expect(within(nav).queryByRole('link', { name: copy.reviews })).toBeNull()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(copy.orders)
  })

  it('the review form addresses have their own titles', async () => {
    signedIn()
    view(['reviews', 'write', 'p-1'])
    expect(await screen.findByRole('heading', { level: 1, name: copy.writeReview })).toBeInTheDocument()
    expect(within(screen.getByRole('navigation', { name: copy.nav })).getByRole('link', { name: copy.reviews })).toHaveAttribute('aria-current', 'page')
  })
})

// With JavaScript off the island never mounts: the page's <noscript> note hides this mark, so only the note shows.
it('the waiting state drawn on the server is marked for no-JS pages', () => {
  const html = renderToString(
    <AccountView
      apiUrl={API}
      store="demo"
      locale="ar"
      deviceId="device-1"
      country="EG"
      path={[]}
      signup={false}
      next={null}
      features={{ invite: true, reviews: true }}
      copy={copy}
      navigate={() => {}}
    />,
  )
  expect(html).toContain('data-plt-waiting')
})
