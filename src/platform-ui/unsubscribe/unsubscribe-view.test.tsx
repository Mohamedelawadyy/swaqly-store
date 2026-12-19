import { fireEvent, render as draw, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { renderToString } from 'react-dom/server'
import { marketingHandlers, MOCK_SUBSCRIBED_TOKEN, MOCK_UNSUBSCRIBED_TOKEN } from '@/core/modules/marketing/marketing.mocks'
import { API, http, HttpResponse, mockApi } from '@/core/test/api'
import { unsubscribeCopy } from './copy'
import { UnsubscribeView } from './unsubscribe-view'

const server = mockApi()
const copy = unsubscribeCopy('ar')
const URL_OF = (token: string) => `${API}/storefront/unsubscribe/${token}`
const fail = (status: number, code: string) => HttpResponse.json({ success: false, message: code, data: null, errors: null, code }, { status })

const view = (token: string, locale: 'ar' | 'en' = 'ar') =>
  draw(<UnsubscribeView apiUrl={API} store="demo" storeName="متجر النيل" locale={locale} deviceId="device-1" token={token} copy={unsubscribeCopy(locale)} />)

let posts = 0
beforeEach(() => {
  posts = 0
  server.use(
    http.post(`${API}/storefront/unsubscribe/:token`, () => {
      posts += 1
      return undefined
    }),
    ...marketingHandlers,
  )
})

describe('UnsubscribeView', () => {
  it('subscribed: explains, then stops on the button; nothing personal is shown', async () => {
    view(MOCK_SUBSCRIBED_TOKEN)
    expect(screen.getByRole('status')).toHaveTextContent(copy.loading)
    const stop = await screen.findByRole('button', { name: copy.stop })
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(copy.title)
    expect(screen.getByText(copy.subscribed.replace('{store}', 'متجر النيل'))).toBeInTheDocument()
    expect(screen.getByRole('link', { name: copy.keep })).toHaveAttribute('href', '/')
    expect(posts).toBe(0)
    fireEvent.click(stop)
    expect(await screen.findByText(copy.done.replace('{store}', 'متجر النيل'))).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: copy.stop })).toBeNull()
    expect(screen.getByRole('link', { name: copy.backToStore })).toHaveAttribute('href', '/')
    expect(posts).toBe(1)
  })

  it('already off: says so, no button', async () => {
    view(MOCK_UNSUBSCRIBED_TOKEN, 'en')
    const en = unsubscribeCopy('en')
    expect(await screen.findByText(en.already)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: en.stop })).toBeNull()
    expect(screen.getByRole('link', { name: en.backToStore })).toHaveAttribute('href', '/en')
  })

  it('a wrong link', async () => {
    view('nope')
    expect(await screen.findByText(copy.invalid)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: copy.stop })).toBeNull()
  })

  it('a failed read offers to try again', async () => {
    server.use(http.get(URL_OF(MOCK_SUBSCRIBED_TOKEN), () => HttpResponse.error()))
    view(MOCK_SUBSCRIBED_TOKEN)
    expect(await screen.findByRole('alert')).toHaveTextContent(copy.failed)
    server.resetHandlers()
    server.use(...marketingHandlers)
    fireEvent.click(screen.getByRole('button', { name: copy.retry }))
    expect(await screen.findByRole('button', { name: copy.stop })).toBeInTheDocument()
  })

  it('too many tries asks to wait', async () => {
    server.use(http.get(URL_OF(MOCK_SUBSCRIBED_TOKEN), () => fail(429, 'too_many_requests')))
    view(MOCK_SUBSCRIBED_TOKEN)
    expect(await screen.findByRole('alert')).toHaveTextContent(copy.tooMany)
  })

  it('a failed stop keeps the button and says so', async () => {
    server.use(http.post(URL_OF(MOCK_SUBSCRIBED_TOKEN), () => fail(500, 'server_error')))
    view(MOCK_SUBSCRIBED_TOKEN)
    fireEvent.click(await screen.findByRole('button', { name: copy.stop }))
    expect(await screen.findByRole('alert')).toHaveTextContent(copy.stopFailed)
    expect(screen.getByRole('button', { name: copy.stop })).toBeEnabled()
  })
})

// With JavaScript off the island never mounts: the page's <noscript> note hides this mark, so only the note shows.
it('the waiting state drawn on the server is marked for no-JS pages', () => {
  const html = renderToString(
    <UnsubscribeView
      apiUrl={API}
      store="demo"
      storeName="متجر النيل"
      locale="ar"
      deviceId="device-1"
      token={MOCK_SUBSCRIBED_TOKEN}
      copy={unsubscribeCopy('ar')}
    />,
  )
  expect(html).toContain('data-plt-waiting')
})
