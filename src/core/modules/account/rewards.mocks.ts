import { http, HttpResponse, type HttpHandler } from 'msw'
import type { CreditEntry, LoyaltySummary, OwnReview, PointEntry, ReviewableItem, StorefrontReviewsConfig } from '../../contract/curated'
import { apiUrl, ok } from '../../mocks/http'
import { MOCK_CREDIT } from '@/core/modules/checkout/mock-pricing'
import { MOCK_SESSION_TOKEN } from './mock-session'
import { ACCOUNT_TRACKING, GUEST_TRACKING } from '@/core/modules/reviews/reviews.mocks'

/*
 * The demo shopper's rewards and reviews (spec 2026-12-17), kept in memory like the address book. 1260 points (100 at
 * least to redeem, 10 piasters each), the credit the dev quote uses, the friend code K7MNP2QR; two products waiting for a
 * review and one reviewed.
 */

export const MOCK_REFERRAL_CODE = 'K7MNP2QR'
export const MOCK_SHIRT = '01a20f95-7cdb-7cb8-8b9a-68a2364ee8f2'
export const MOCK_MUG = 'mock-product-mug'
export const MOCK_SHAWL = 'mock-product-shawl'
const POINT_VALUE = 10
const MIN_REDEEM = 100

const failWith = (status: number, code: string, message: string, errors: unknown = null) =>
  HttpResponse.json({ success: false, message, data: null, errors, code }, { status })
const signedIn = (request: Request) => request.headers.get('authorization') === `Bearer ${MOCK_SESSION_TOKEN}`
const unauthenticated = () => failWith(401, 'unauthenticated', 'سجّل الدخول')
/**
 * Who writes a review: the demo session, or a guest by their order's token (demo-token reaches the shirt only;
 * acct-token belongs to a shopper with an account). The token comes in the query, the JSON body or the photo's form.
 */
type Writer = 'account' | 'guest'
const writer = (request: Request, token: unknown): Writer | Response => {
  if (signedIn(request)) return 'account'
  const t = typeof token === 'string' ? token : new URL(request.url).searchParams.get('tracking_token')
  if (t === GUEST_TRACKING) return 'guest'
  if (t === ACCOUNT_TRACKING) return failWith(401, 'review_sign_in_required', 'ادخل حسابك عشان تكمّل')
  return failWith(401, 'review_identity_required', 'ادخل حسابك أو افتح رابط طلبك')
}
const GUEST_PRODUCTS = new Set([MOCK_SHIRT])
const page = <T,>(all: T[], url: URL, fallback = 20) => {
  const perPage = Number(url.searchParams.get('per_page') ?? fallback) || fallback
  const current = Math.max(1, Number(url.searchParams.get('page') ?? 1) || 1)
  const meta = { current_page: current, per_page: perPage, total: all.length, last_page: Math.max(1, Math.ceil(all.length / perPage)) }
  return { items: all.slice((current - 1) * perPage, current * perPage), meta }
}
const listed = (data: unknown, meta: unknown) => HttpResponse.json({ success: true, message: 'ok', data, errors: null, code: null, meta })

const day = (n: number) => new Date(Date.UTC(2026, 10, 30) - n * 86400000).toISOString()
const line = { debt_change: 0, debt_after: 0, money_hidden: false, note: null, note_code: 'none' as const, note_params: {} }

/** 25 lines, newest first, ending at 1260. */
const basePoints = (): PointEntry[] => {
  const out: PointEntry[] = []
  let balance = 1260
  for (let i = 0; i < 25; i++) {
    const points = i % 6 === 3 ? -100 : 60 + (i % 4) * 10
    out.push({ ...line, id: `pts-${i}`, points, reason: points < 0 ? 'redeemed' : 'order_earned', reason_label: points < 0 ? 'تحويل لرصيد' : `نقط طلب #${10482 - i}`, order_number: points < 0 ? null : 10482 - i, balance_after: balance, created_at: day(i) })
    balance -= points
  }
  return out
}
const baseCredit = (): CreditEntry[] => [
  { ...line, id: 'cr-0', amount: 10000, reason: 'referral_reward', reason_label: 'مكافأة دعوة صديق', order_number: null, balance_after: MOCK_CREDIT, created_at: day(1) },
  { ...line, id: 'cr-1', amount: -6000, reason: 'order_payment', reason_label: 'دفع طلب #10470', order_number: 10470, balance_after: MOCK_CREDIT - 10000, created_at: day(8) },
  { ...line, id: 'cr-2', amount: 20000, reason: 'manual', reason_label: 'تعديل من المتجر', note: 'هدية عيد ميلادك', order_number: null, balance_after: MOCK_CREDIT - 4000, created_at: day(20) },
]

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
const PRODUCTS: ReviewableItem['product'][] = [
  { id: MOCK_SHIRT, slug: 'white-cotton-shirt', name: 'قميص قطن أبيض', image: null },
  { id: MOCK_MUG, slug: 'ceramic-mug', name: 'كوب سيراميك', image: null },
  { id: MOCK_SHAWL, slug: 'embroidered-shawl', name: 'شال صوف مطرّز', image: null },
]
const OPTIONS: Record<string, Record<string, string>> = { [MOCK_SHIRT]: { المقاس: 'S' } }

const review = (over: Partial<OwnReview> & Pick<OwnReview, 'id' | 'product_id' | 'rating'>): OwnReview => ({
  title: null,
  body: null,
  author_name: 'منى س.',
  verified_purchase: true,
  from_store: false,
  options: OPTIONS[over.product_id] ?? {},
  photos: [],
  photo_ids: [],
  helpful_count: 0,
  helpful_by_me: false,
  reply: null,
  edited: false,
  created_at: day(3),
  status: 'pending',
  can_edit: true,
  editable_until: new Date(Date.now() + 30 * 86400000).toISOString(),
  points_awarded: 0,
  ...over,
})

let points = basePoints()
let credit = baseCredit()
let written = new Map<string, OwnReview>()
let media = 0
let reviewId = 1

/** Back to the demo shopper's rewards as they start (tests call it before each). */
export function resetRewardsMocks(): void {
  points = basePoints()
  credit = baseCredit()
  written = new Map([[MOCK_SHAWL, review({ id: 'review-shawl', product_id: MOCK_SHAWL, rating: 5, title: 'جودة ممتازة', status: 'published', points_awarded: 20 })]])
  media = 0
  reviewId = 1
}
resetRewardsMocks()

const summary = (): LoyaltySummary => {
  const balance = points[0]?.balance_after ?? 0
  return {
    credit: { balance_amount: credit[0]?.balance_after ?? 0, currency: 'EGP' },
    points: {
      enabled: true,
      balance,
      worth_amount: balance * POINT_VALUE,
      point_value_amount: POINT_VALUE,
      min_redeem_points: MIN_REDEEM,
      can_redeem: balance >= MIN_REDEEM,
      expiry_status: 'scheduled',
      expires_at: '2027-11-17T10:00:00+00:00',
    },
    referral: { enabled: true, code: MOCK_REFERRAL_CODE, friend_discount_amount: 5000, reward_amount: 5000, min_order_amount: 10000, invited_count: 3, rewarded_count: 2, earned_amount: 10000 },
  }
}

const photoUrl = (id: string) => `https://cdn.mock.invalid/reviews/${id}.jpg`
type Body = Record<string, unknown>

export const rewardsHandlers: HttpHandler[] = [
  http.get(apiUrl('/me/loyalty'), ({ request }) => (signedIn(request) ? ok(summary()) : unauthenticated())),

  http.post(apiUrl('/me/points/redeem'), async ({ request }) => {
    if (!signedIn(request)) return unauthenticated()
    const asked = Number(((await request.json().catch(() => ({}))) as Body).points)
    const now = summary()
    if (!Number.isInteger(asked) || asked < MIN_REDEEM || asked > now.points.balance) {
      return failWith(422, 'points_insufficient', `الحد الأدنى للتحويل ${MIN_REDEEM} نقطة.`, { balance: now.points.balance, min_redeem_points: MIN_REDEEM })
    }
    const added = asked * POINT_VALUE
    points = [{ ...line, id: `pts-r${points.length}`, points: -asked, reason: 'redeemed', reason_label: 'تحويل لرصيد', order_number: null, balance_after: now.points.balance - asked, created_at: new Date().toISOString() }, ...points]
    credit = [{ ...line, id: `cr-r${credit.length}`, amount: added, reason: 'points_redeemed', reason_label: 'تحويل نقط', order_number: null, balance_after: now.credit.balance_amount + added, created_at: new Date().toISOString() }, ...credit]
    return ok({ ...summary(), credit_added_amount: added })
  }),

  http.get(apiUrl('/me/points'), ({ request }) => {
    if (!signedIn(request)) return unauthenticated()
    const { items, meta } = page(points, new URL(request.url))
    return listed(items, meta)
  }),

  http.get(apiUrl('/me/wallet'), ({ request }) => {
    if (!signedIn(request)) return unauthenticated()
    const { items, meta } = page(credit, new URL(request.url))
    return listed(items, meta)
  }),

  http.get(apiUrl('/reviews/reviewable'), ({ request }) => {
    const who = writer(request, null)
    if (who instanceof Response) return who
    const url = new URL(request.url)
    const status = url.searchParams.get('status') ?? 'pending'
    const rows: ReviewableItem[] = PRODUCTS.filter((p) => who === 'account' || GUEST_PRODUCTS.has(p.id)).map((product) => ({ product, options: OPTIONS[product.id] ?? {}, review: written.get(product.id) ?? null }))
    const chosen = rows.filter((r) => (status === 'all' ? true : status === 'reviewed' ? r.review !== null : r.review === null))
    const { items, meta } = page(chosen, url)
    return listed({ settings: SETTINGS, items }, meta)
  }),

  http.post(apiUrl('/reviews/media'), async ({ request }) => {
    const form = await request.formData().catch(() => null)
    const who = writer(request, form?.get('tracking_token') ?? null)
    if (who instanceof Response) return who
    const file = form?.get('file')
    if (!(file instanceof File)) return failWith(422, 'validation_failed', 'الصورة مطلوبة', { file: ['الصورة مطلوبة'] })
    media += 1
    return ok({ id: `media-${media}`, url: photoUrl(`media-${media}`) }, 201)
  }),

  http.post(apiUrl('/reviews'), async ({ request }) => {
    const b = (await request.json().catch(() => ({}))) as Body
    const who = writer(request, b.tracking_token ?? null)
    if (who instanceof Response) return who
    const productId = String(b.product_id ?? '')
    if (!PRODUCTS.some((p) => p.id === productId) || (who === 'guest' && !GUEST_PRODUCTS.has(productId))) return failWith(403, 'review_purchase_required', 'التقييم للي استلم المنتج بس')
    const existing = written.get(productId)
    if (existing) return failWith(409, 'review_exists', 'قيّمت المنتج ده قبل كده', { review_id: existing.id })
    const ids = Array.isArray(b.media_ids) ? (b.media_ids as string[]) : []
    const made = review({ id: `review-${reviewId++}`, product_id: productId, rating: Number(b.rating), title: (b.title as string) || null, body: (b.body as string) || null, photo_ids: ids, photos: ids.map(photoUrl), created_at: new Date().toISOString() })
    written.set(productId, made)
    return ok(made, 201)
  }),

  http.patch(apiUrl('/reviews/:id'), async ({ request, params }) => {
    const b = (await request.json().catch(() => ({}))) as Body
    const who = writer(request, b.tracking_token ?? null)
    if (who instanceof Response) return who
    const found = [...written.values()].find((r) => r.id === params.id)
    if (!found) return failWith(404, 'not_found', 'مش موجود')
    if (!found.can_edit) return failWith(409, 'review_not_editable', 'خلصت مدة التعديل')
    const ids = Array.isArray(b.media_ids) ? (b.media_ids as string[]) : found.photo_ids
    const next: OwnReview = {
      ...found,
      ...(typeof b.rating === 'number' ? { rating: b.rating } : {}),
      ...('title' in b ? { title: (b.title as string) || null } : {}),
      ...('body' in b ? { body: (b.body as string) || null } : {}),
      photo_ids: ids,
      photos: ids.map(photoUrl),
      edited: true,
      status: 'pending',
    }
    written.set(found.product_id, next)
    return ok(next)
  }),

  http.delete(apiUrl('/reviews/:id'), ({ request, params }) => {
    const who = writer(request, null)
    if (who instanceof Response) return who
    const found = [...written.values()].find((r) => r.id === params.id)
    if (!found) return failWith(404, 'not_found', 'مش موجود')
    written.delete(found.product_id)
    return ok(null)
  }),
]
