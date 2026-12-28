import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetReviewMocks, reviewHandlers } from '@/core/modules/reviews/reviews.mocks'
import { API, mockApi } from '@/core/test/api'
import { copy } from '../copy'
import { ReviewsIsland } from './reviews-island'

const server = mockApi()
const props = { browser: { apiUrl: API, store: 'demo', deviceId: null }, locale: 'ar' as const, slug: 'white-cotton-shirt', productId: 'p', storeName: 'س', verifiedOnly: false }
let seen: ((entries: { isIntersecting: boolean }[]) => void) | null = null

beforeEach(() => {
  resetReviewMocks()
  server.use(...reviewHandlers)
  seen = null
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(cb: (entries: { isIntersecting: boolean }[]) => void) {
        seen = cb
      }
      observe() {}
      disconnect() {}
    },
  )
})
afterEach(() => vi.unstubAllGlobals())

describe('the reviews island', () => {
  it('loads nothing until the block is near, then the list', async () => {
    render(<ReviewsIsland {...props} />)
    await act(async () => {})
    expect(screen.queryByText(copy.ar.loadingReviews)).toBeNull()
    await act(async () => seen!([{ isIntersecting: true }]))
    // The list's code loads lazily, cold in this first test: a busy machine needs more than the default second.
    expect(await screen.findByRole('button', { name: copy.ar.showMore }, { timeout: 5000 })).toBeInTheDocument()
  })

  it('without IntersectionObserver it loads at once', async () => {
    vi.stubGlobal('IntersectionObserver', undefined)
    render(<ReviewsIsland {...props} />)
    expect(await screen.findByRole('button', { name: copy.ar.showMore })).toBeInTheDocument()
  })
})
