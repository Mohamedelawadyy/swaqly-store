import { http, HttpResponse, type HttpHandler } from 'msw'
import type { ProductRating, PublicReview } from '../../contract/curated'
import { apiUrl, ok } from '../../mocks/http'
import { MOCK_SESSION_TOKEN } from '@/core/modules/account/mock-session'

/*
 * A product's published reviews for the dev store (spec 2026-12-17 product reviews §8): 23 on white-cotton-shirt,
 * with photos, store entries, replies and edits; helpful kept in memory for one visitor. Also the order tokens the
 * review form knows a guest by: demo-token (the demo order) and acct-token (an order whose owner has an account).
 */

export const GUEST_TRACKING = 'demo-token'
export const ACCOUNT_TRACKING = 'acct-token'
const SLUG = 'white-cotton-shirt'

const failWith = (status: number, code: string, message: string, errors: unknown = null) =>
  HttpResponse.json({ success: false, message, data: null, errors, code }, { status })
const listed = (data: unknown, meta: unknown) => HttpResponse.json({ success: true, message: 'ok', data, errors: null, code: null, meta })
const day = (n: number) => new Date(Date.UTC(2026, 11, 10) - n * 86400000).toISOString()
const photo = (id: string, n: number) => `https://cdn.mock.invalid/reviews/${id}-${n}.jpg`

const NAMES = ['أحمد ع.', 'منى س.', 'كريم ح.', 'سارة م.', 'يوسف ر.', 'هبة ف.', 'عمر ن.', 'ليلى ك.']
/** Stars, in the order the reviews were written (newest first): 14 fives, 5 fours, 2 threes, a two, a one. */
const STARS = [5, 4, 5, 5, 3, 5, 1, 5, 4, 5, 5, 2, 5, 4, 5, 5, 3, 5, 4, 5, 5, 4, 5]
const PHOTOS: Record<number, number> = { 0: 2, 2: 6, 5: 1, 8: 3, 11: 1, 15: 2, 19: 1 }
const FROM_STORE = new Set([4, 13])
const UNVERIFIED = new Set([9, 17, 21])
const REPLIES = new Set([0, 6, 11, 16])
const EDITED = new Set([1, 10])

function make(i: number): PublicReview {
  const id = i === 3 ? 'rv-own' : i === 7 ? 'rv-gone' : `rv-${i + 1}`
  const fromStore = FROM_STORE.has(i)
  return {
    id,
    rating: STARS[i]!,
    title: i % 3 === 2 ? null : i === 5 ? 'تقييم فيه كود' : `رأيي في القميص ${i + 1}`,
    body:
      i === 5
        ? '<b>غامق</b> <script>x</script>'
        : i === 2
          ? 'الكتان تقيل ومريح، لبسته في الشغل وفي السفر. اللون زي الصور بالظبط، والمقاس مظبوط على الجسم من غير ما يبقى ضيق.'
          : i % 4 === 1
            ? null
            : 'خامة حلوة والتوصيل كان سريع.',
    author_name: i === 2 ? 'عبد الرحمن محمد الشربيني' : NAMES[i % NAMES.length]!,
    verified_purchase: !fromStore && !UNVERIFIED.has(i),
    from_store: fromStore,
    options: fromStore ? {} : { المقاس: ['S', 'M', 'L', 'XL'][i % 4]!, اللون: 'أبيض' },
    photos: Array.from({ length: PHOTOS[i] ?? 0 }, (_, n) => photo(id, n + 1)),
    helpful_count: (i * 7) % 13,
    helpful_by_me: false,
    reply: REPLIES.has(i)
      ? { body: i === 0 ? 'شكرًا لثقتك! سعداء إن المقاس ناسبك، ومستنيينك تاني في الطلب الجاي إن شاء الله.' : 'شكرًا لرأيك.', at: day(i - 1) }
      : null,
    edited: EDITED.has(i),
    created_at: day(i),
  }
}

export const MOCK_PRODUCT_REVIEWS: PublicReview[] = STARS.map((_, i) => make(i))

const ratingOf = (list: PublicReview[]): ProductRating => {
  const breakdown = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } as ProductRating['breakdown']
  for (const r of list) breakdown[String(r.rating) as keyof ProductRating['breakdown']] += 1
  const sum = list.reduce((s, r) => s + r.rating, 0)
  return { average: list.length ? Math.round((sum / list.length) * 100) / 100 : 0, count: list.length, breakdown }
}
export const MOCK_RATING: ProductRating = ratingOf(MOCK_PRODUCT_REVIEWS)
const NO_RATING: ProductRating = ratingOf([])

let helpful = new Map<string, boolean>()
/** Back to no votes (tests call it before each). */
export function resetReviewMocks(): void {
  helpful = new Map()
}

const withVote = (r: PublicReview): PublicReview => {
  const mine = helpful.get(r.id) ?? false
  return { ...r, helpful_by_me: mine, helpful_count: r.helpful_count + (mine ? 1 : 0) }
}
const isOwn = (request: Request, id: string) => id === 'rv-own' && request.headers.get('authorization') === `Bearer ${MOCK_SESSION_TOKEN}`
const published = (id: string) => id !== 'rv-gone' && MOCK_PRODUCT_REVIEWS.some((r) => r.id === id)

const SORTS: Record<string, (a: PublicReview, b: PublicReview) => number> = {
  newest: (a, b) => b.created_at.localeCompare(a.created_at),
  helpful: (a, b) => b.helpful_count - a.helpful_count,
  highest: (a, b) => b.rating - a.rating,
  lowest: (a, b) => a.rating - b.rating,
}

function toggle(request: Request, id: string, on: boolean) {
  if (!published(id)) return failWith(404, 'not_found', 'التقييم مش موجود')
  if (isOwn(request, id)) return failWith(422, 'review_own', 'ما ينفعش تصوّت على تقييمك')
  helpful.set(id, on)
  const r = withVote(MOCK_PRODUCT_REVIEWS.find((x) => x.id === id)!)
  return ok({ helpful_count: r.helpful_count, helpful_by_me: r.helpful_by_me })
}

export const reviewHandlers: HttpHandler[] = [
  http.get(apiUrl('/products/:slug/reviews'), ({ request, params }) => {
    const url = new URL(request.url)
    const all = params.slug === SLUG ? MOCK_PRODUCT_REVIEWS.map(withVote) : []
    const rating = Number(url.searchParams.get('rating')) || null
    const chosen = all
      .filter((r) => (rating ? r.rating === rating : true))
      .filter((r) => (url.searchParams.get('with_photos') === '1' ? r.photos.length > 0 : true))
      .filter((r) => (url.searchParams.get('verified') === '1' ? r.verified_purchase : true))
      .sort(SORTS[url.searchParams.get('sort') ?? 'newest'] ?? SORTS.newest)
    const perPage = Number(url.searchParams.get('per_page') ?? 10) || 10
    const page = Math.max(1, Number(url.searchParams.get('page') ?? 1) || 1)
    const meta = {
      current_page: page,
      per_page: perPage,
      total: chosen.length,
      last_page: Math.max(1, Math.ceil(chosen.length / perPage)),
      rating: params.slug === SLUG ? MOCK_RATING : NO_RATING,
    }
    return listed(chosen.slice((page - 1) * perPage, page * perPage), meta)
  }),

  http.post(apiUrl('/reviews/:id/helpful'), ({ request, params }) => toggle(request, String(params.id), true)),
  http.delete(apiUrl('/reviews/:id/helpful'), ({ request, params }) => toggle(request, String(params.id), false)),

  http.post(apiUrl('/reviews/:id/report'), async ({ request, params }) => {
    const id = String(params.id)
    if (!published(id)) return failWith(404, 'not_found', 'التقييم مش موجود')
    if (isOwn(request, id)) return failWith(422, 'review_own', 'ما ينفعش تبلّغ عن تقييمك')
    const b = (await request.json().catch(() => ({}))) as { reason?: unknown }
    if (!['spam', 'offensive', 'fake', 'other'].includes(String(b.reason))) {
      return failWith(422, 'validation_failed', 'اختار سبب', { reason: ['اختار سبب'] })
    }
    return ok(null)
  }),
]
