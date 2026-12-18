import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { StorefrontReviewsConfig } from '@/core/contract/curated'
import { accountHandlers } from '@/core/modules/account/account.mocks'
import { MOCK_SESSION_TOKEN } from '@/core/modules/account/mock-session'
import { MOCK_SHAWL, MOCK_SHIRT, resetRewardsMocks, rewardsHandlers } from '@/core/modules/account/rewards.mocks'
import { clearSession, readSession, saveSession } from '@/core/modules/account/session.store'
import { ACCOUNT_TRACKING, GUEST_TRACKING } from '@/core/modules/reviews/reviews.mocks'
import { API, ctx, http, HttpResponse, mockApi } from '@/core/test/api'
import { accountCopy } from '../account/copy'
import { orderCopy } from './copy'
import { OrderReviews } from './order-reviews'

const server = mockApi()
const copy = orderCopy('ar')
const acc = accountCopy('ar')
const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k]))
const num = (n: number) => new Intl.NumberFormat('ar').format(n)
const SETTINGS: StorefrontReviewsConfig = {
  enabled: true,
  verified_only: true,
  requires_approval: true,
  max_photos: 3,
  photo_max_kb: 4096,
  max_body_chars: 2000,
  edit_days: 30,
  reward_points: 20,
}
let asked: URL[] = []
let auths: (string | null)[] = []

beforeEach(() => {
  resetRewardsMocks()
  clearSession(window, location.host)
  asked = []
  auths = []
  server.use(
    http.get(`${API}/storefront/reviews/reviewable`, ({ request }) => {
      asked.push(new URL(request.url))
      auths.push(request.headers.get('authorization'))
      return undefined
    }),
    ...rewardsHandlers,
    ...accountHandlers,
  )
})
afterEach(() => clearSession(window, location.host))

const signIn = (token = MOCK_SESSION_TOKEN) =>
  saveSession(window, location.host, {
    token,
    token_type: 'Bearer',
    expires_at: '2099-01-01T00:00:00Z',
    customer: { id: 'c' } as never,
  })

/** The demo order: in the signed-in demo shopper's orders (account.mocks). */
const MINE = 10482

function draw(
  over: {
    token?: string
    number?: number
    ids?: string[]
    settings?: StorefrontReviewsConfig
    review?: boolean
    product?: string | null
  } = {},
) {
  return render(
    <OrderReviews
      ctx={ctx}
      locale="ar"
      token={over.token ?? GUEST_TRACKING}
      orderNumber={over.number ?? MINE}
      orderProductIds={over.ids ?? [MOCK_SHIRT]}
      settings={over.settings ?? SETTINGS}
      open={{ review: over.review ?? false, product: over.product ?? null }}
    />,
  )
}
const section = () => screen.findByRole('region', { name: copy.rateTitle })

describe('rate your purchases', () => {
  it('guest lists the order products with status=all and tracking_token', async () => {
    draw()
    const box = await section()
    expect(within(box).getByText('قميص قطن أبيض')).toBeInTheDocument()
    expect(within(box).getByRole('button', { name: acc.rate })).toBeInTheDocument()
    expect(asked[0]!.searchParams.get('status')).toBe('all')
    expect(asked[0]!.searchParams.get('tracking_token')).toBe(GUEST_TRACKING)
    expect(auths[0]).toBeNull()
  })

  it('points line', async () => {
    draw()
    expect(within(await section()).getByText(fill(copy.earnPoints, { n: num(20) }))).toBeInTheDocument()
  })

  it('no points line when the store gives none (the server settings rule)', async () => {
    server.use(
      http.get(`${API}/storefront/reviews/reviewable`, () =>
        HttpResponse.json({
          success: true,
          message: 'ok',
          data: {
            settings: { ...SETTINGS, reward_points: 0 },
            items: [
              { product: { id: MOCK_SHIRT, slug: 's', name: 'قميص قطن أبيض', image: null }, options: {}, review: null },
            ],
          },
          errors: null,
          code: null,
          meta: { current_page: 1, per_page: 50, total: 1, last_page: 1 },
        }),
      ),
    )
    draw()
    await section()
    expect(screen.queryByText(fill(copy.earnPoints, { n: num(20) }))).toBeNull()
  })

  it('account keeps only this order products', async () => {
    signIn()
    draw({ token: ACCOUNT_TRACKING, ids: [MOCK_SHIRT, MOCK_SHAWL] })
    const box = await section()
    expect(auths[0]).toBeNull()
    expect(auths.at(-1)).toBe(`Bearer ${MOCK_SESSION_TOKEN}`)
    expect(within(box).getAllByRole('listitem')).toHaveLength(2)
    expect(within(box).queryByText('كوب سيراميك')).toBeNull()
    const shawl = within(box).getByText('شال صوف مطرّز').closest('li')!
    expect(within(shawl).getByRole('img', { name: fill(acc.stars, { n: num(5) }) })).toBeInTheDocument()
    expect(within(shawl).getByText(acc.reviewPublished)).toBeInTheDocument()
    expect(within(shawl).getByRole('button', { name: acc.reviewEdit })).toBeInTheDocument()
  })

  it("signed in, on an order placed as a guest: that order's products, never the account's", async () => {
    signIn()
    draw({ ids: [MOCK_SHIRT, MOCK_SHAWL] })
    const box = await section()
    expect(within(box).getAllByRole('listitem')).toHaveLength(1)
    expect(within(box).getByText('قميص قطن أبيض')).toBeInTheDocument()
    expect(auths.every((a) => a === null)).toBe(true)
  })

  it("signed in, on an order that is not in this account: none of the account's rows, a link to the account", async () => {
    signIn()
    draw({ token: ACCOUNT_TRACKING, number: 1, ids: [MOCK_SHIRT, MOCK_SHAWL] })
    const box = await section()
    expect(within(box).getByRole('link', { name: copy.rateInAccount })).toHaveAttribute('href', '/account/reviews')
    expect(within(box).queryByRole('listitem')).toBeNull()
    expect(auths.some((a) => a !== null)).toBe(false)
  })

  it("an expired session on an account's order: forgotten, and asked to sign in", async () => {
    signIn('expired')
    draw({ token: ACCOUNT_TRACKING })
    expect(within(await section()).getByText(copy.signInToRate)).toBeInTheDocument()
    expect(readSession(window, location.host)).toBeNull()
  })

  it('rate opens the form in place and done returns with the row updated', async () => {
    draw()
    fireEvent.click(within(await section()).getByRole('button', { name: acc.rate }))
    fireEvent.click(screen.getByRole('radio', { name: acc.rating4 }))
    fireEvent.click(screen.getByRole('button', { name: acc.sendReview }))
    fireEvent.click(await screen.findByRole('button', { name: acc.backToPurchases }))
    const box = await section()
    expect(within(box).getByRole('img', { name: fill(acc.stars, { n: num(4) }) })).toBeInTheDocument()
    expect(within(box).getByText(acc.reviewPending)).toBeInTheDocument()
    expect(within(box).queryByRole('button', { name: acc.rate })).toBeNull()
  })

  it('review=1 with product opens that product form', async () => {
    signIn()
    draw({ token: ACCOUNT_TRACKING, ids: [MOCK_SHIRT, 'mock-product-mug'], review: true, product: 'mock-product-mug' })
    expect(await screen.findByRole('radio', { name: acc.rating5 })).toBeInTheDocument()
    expect(screen.getByText('كوب سيراميك')).toBeInTheDocument()
    expect(screen.queryByText('قميص قطن أبيض')).toBeNull()
  })

  it('review=1 with one pending opens it', async () => {
    draw({ review: true })
    expect(await screen.findByRole('radio', { name: acc.rating5 })).toBeInTheDocument()
    expect(screen.getByText('قميص قطن أبيض')).toBeInTheDocument()
  })

  it('review=1 with several shows the list', async () => {
    signIn()
    draw({ token: ACCOUNT_TRACKING, ids: [MOCK_SHIRT, 'mock-product-mug'], review: true })
    const box = await section()
    expect(within(box).getAllByRole('button', { name: acc.rate })).toHaveLength(2)
    expect(screen.queryByRole('radio', { name: acc.rating5 })).toBeNull()
  })

  it('all reviewed thanks', async () => {
    signIn()
    draw({ token: ACCOUNT_TRACKING, ids: [MOCK_SHAWL], review: true })
    expect(await within(await section()).findByText(copy.allReviewedThanks)).toBeInTheDocument()
  })

  it('sign-in-required shows the link', async () => {
    draw({ token: ACCOUNT_TRACKING })
    const box = await section()
    expect(within(box).getByText(copy.signInToRate)).toBeInTheDocument()
    expect(within(box).getByRole('link', { name: acc.signIn })).toHaveAttribute('href', '/account/reviews')
  })

  it('nothing for an unknown token or an empty list', async () => {
    const { container } = draw({ token: 'nope' })
    await waitFor(() => expect(asked).toHaveLength(1))
    await new Promise((r) => setTimeout(r, 20))
    expect(container).toBeEmptyDOMElement()
  })
})
