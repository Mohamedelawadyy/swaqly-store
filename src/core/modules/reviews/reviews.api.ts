import type {
  OwnReview,
  PublicReview,
  ReportReason,
  Reviewable,
  ReviewableStatus,
  ReviewInput,
  ReviewPhotoUpload,
  ReviewUpdateInput,
} from '../../contract/curated'
import type { RequestContext } from '../../shared/http/request-context'
import { isObject, storefrontCall, type CallResult } from '../checkout'

/*
 * Reviews (spec 2026-12-17 product reviews §6): what a shopper may review and the form's calls, for a signed-in
 * shopper (Bearer) or a guest with their order's tracking_token; and a product's published reviews, helpful and report.
 */

export type ReviewIdentity = { kind: 'account'; token: string } | { kind: 'guest'; trackingToken: string }

export type ReviewSort = 'newest' | 'helpful' | 'highest' | 'lowest'
export type ReviewQuery = { page: number; sort: ReviewSort; rating: 1 | 2 | 3 | 4 | 5 | null; withPhotos: boolean; verified: boolean }
export type HelpfulState = { helpful_count: number; helpful_by_me: boolean }

const REVIEWS_PER_PAGE = 10

const bearer = (token: string | null): Record<string, string> => (token ? { Authorization: `Bearer ${token}` } : {})
const headersOf = (who: ReviewIdentity) => bearer(who.kind === 'account' ? who.token : null)
/** The guest's token in a query string ("&tracking_token=…" or "?tracking_token=…"); nothing for an account. */
const queryOf = (who: ReviewIdentity, joiner: '?' | '&') =>
  who.kind === 'guest' ? `${joiner}tracking_token=${encodeURIComponent(who.trackingToken)}` : ''
const bodyOf = <T extends object>(who: ReviewIdentity, input: T): T & { tracking_token?: string } =>
  who.kind === 'guest' ? { ...input, tracking_token: who.trackingToken } : input

const isReviewable = (v: unknown): v is Reviewable => isObject(v) && isObject(v.settings) && Array.isArray(v.items)
const isOwnReview = (v: unknown): v is OwnReview => isObject(v) && typeof v.id === 'string' && typeof v.rating === 'number'
const isPhoto = (v: unknown): v is ReviewPhotoUpload => isObject(v) && typeof v.id === 'string' && typeof v.url === 'string'
const isNothing = (v: unknown): v is null => v === null || v === undefined
const isReviewList = (v: unknown): v is PublicReview[] => Array.isArray(v)
const isHelpful = (v: unknown): v is HelpfulState => isObject(v) && typeof v.helpful_count === 'number' && typeof v.helpful_by_me === 'boolean'

/** One page of what the shopper can review (pending), has reviewed (reviewed), or both; meta has the pages. */
export function reviewable(
  ctx: RequestContext,
  who: ReviewIdentity,
  status: ReviewableStatus,
  page: number,
  perPage = 20,
): Promise<CallResult<Reviewable>> {
  return storefrontCall(ctx, 'GET', `/reviews/reviewable?status=${status}&page=${page}&per_page=${perPage}${queryOf(who, '&')}`, {
    headers: headersOf(who),
    accept: isReviewable,
  })
}

/** 409 review_exists (errors.review_id) · 403 review_purchase_required · 403 reviews_disabled · 429. */
export function createReview(ctx: RequestContext, who: ReviewIdentity, input: Omit<ReviewInput, 'tracking_token'>): Promise<CallResult<OwnReview>> {
  return storefrontCall(ctx, 'POST', '/reviews', { body: bodyOf(who, input), headers: headersOf(who), accept: isOwnReview })
}

/** media_ids, when sent, replaces the photos. 409 review_not_editable · 403 review_not_allowed. */
export function updateReview(
  ctx: RequestContext,
  who: ReviewIdentity,
  id: string,
  input: Omit<ReviewUpdateInput, 'tracking_token'>,
): Promise<CallResult<OwnReview>> {
  return storefrontCall(ctx, 'PATCH', `/reviews/${encodeURIComponent(id)}`, { body: bodyOf(who, input), headers: headersOf(who), accept: isOwnReview })
}

export function deleteReview(ctx: RequestContext, who: ReviewIdentity, id: string): Promise<CallResult<null>> {
  return storefrontCall(ctx, 'DELETE', `/reviews/${encodeURIComponent(id)}${queryOf(who, '?')}`, { headers: headersOf(who), accept: isNothing })
}

/** One photo, before the review is sent: its id goes into media_ids. 429 review_limit_reached · 403 review_photos_disabled. */
export function uploadReviewPhoto(ctx: RequestContext, who: ReviewIdentity, file: File): Promise<CallResult<ReviewPhotoUpload>> {
  const form = new FormData()
  form.append('file', file)
  if (who.kind === 'guest') form.append('tracking_token', who.trackingToken)
  return storefrontCall(ctx, 'POST', '/reviews/media', { body: form, headers: headersOf(who), accept: isPhoto })
}

/** A product's published reviews, 10 a page; meta.rating is the product's numbers (null: the store takes no reviews). */
export function productReviews(ctx: RequestContext, slug: string, q: ReviewQuery, token: string | null): Promise<CallResult<PublicReview[]>> {
  const params = new URLSearchParams({ page: String(q.page), per_page: String(REVIEWS_PER_PAGE), sort: q.sort })
  if (q.rating) params.set('rating', String(q.rating))
  if (q.withPhotos) params.set('with_photos', '1')
  if (q.verified) params.set('verified', '1')
  return storefrontCall(ctx, 'GET', `/products/${encodeURIComponent(slug)}/reviews?${params}`, { headers: bearer(token), accept: isReviewList })
}

/** "Helpful" on (POST) or taken back (DELETE). 404: no longer published · 422 review_own · 429. */
export function markHelpful(ctx: RequestContext, id: string, token: string | null, on: boolean): Promise<CallResult<HelpfulState>> {
  return storefrontCall(ctx, on ? 'POST' : 'DELETE', `/reviews/${encodeURIComponent(id)}/helpful`, { headers: bearer(token), accept: isHelpful })
}

/** Always the same success, new or repeated. 404 · 422 review_own or on reason · 429. */
export function reportReview(
  ctx: RequestContext,
  id: string,
  reason: ReportReason,
  note: string | null,
  token: string | null,
): Promise<CallResult<null>> {
  return storefrontCall(ctx, 'POST', `/reviews/${encodeURIComponent(id)}/report`, {
    body: note ? { reason, note } : { reason },
    headers: bearer(token),
    accept: isNothing,
  })
}
