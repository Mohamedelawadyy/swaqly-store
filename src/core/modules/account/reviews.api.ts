import type { OwnReview, Reviewable, ReviewableStatus, ReviewInput, ReviewPhotoUpload, ReviewUpdateInput } from '../../contract/curated'
import type { RequestContext } from '../../shared/http/request-context'
import { isObject, storefrontCall, type CallResult } from '../checkout'

/* «تقييماتي» for a signed-in shopper (spec 2026-12-17 §9–10): what is waiting, what was written, and the form's calls. */

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` })

const isReviewable = (v: unknown): v is Reviewable => isObject(v) && isObject(v.settings) && Array.isArray(v.items)
const isOwnReview = (v: unknown): v is OwnReview => isObject(v) && typeof v.id === 'string' && typeof v.rating === 'number'
const isPhoto = (v: unknown): v is ReviewPhotoUpload => isObject(v) && typeof v.id === 'string' && typeof v.url === 'string'
const isNothing = (v: unknown): v is null => v === null || v === undefined

/** One page of what the shopper can review (pending), has reviewed (reviewed), or both; meta has the pages. */
export function reviewable(
  ctx: RequestContext,
  token: string,
  status: ReviewableStatus,
  page: number,
  perPage = 20,
): Promise<CallResult<Reviewable>> {
  return storefrontCall(ctx, 'GET', `/reviews/reviewable?status=${status}&page=${page}&per_page=${perPage}`, {
    headers: bearer(token),
    accept: isReviewable,
  })
}

/** 409 review_exists (errors.review_id) · 403 review_purchase_required · 403 reviews_disabled · 429. */
export function createReview(ctx: RequestContext, token: string, input: Omit<ReviewInput, 'tracking_token'>): Promise<CallResult<OwnReview>> {
  return storefrontCall(ctx, 'POST', '/reviews', { body: input, headers: bearer(token), accept: isOwnReview })
}

/** media_ids, when sent, replaces the photos. 409 review_not_editable · 403 review_not_allowed. */
export function updateReview(ctx: RequestContext, token: string, id: string, input: Omit<ReviewUpdateInput, 'tracking_token'>): Promise<CallResult<OwnReview>> {
  return storefrontCall(ctx, 'PATCH', `/reviews/${encodeURIComponent(id)}`, { body: input, headers: bearer(token), accept: isOwnReview })
}

export function deleteReview(ctx: RequestContext, token: string, id: string): Promise<CallResult<null>> {
  return storefrontCall(ctx, 'DELETE', `/reviews/${encodeURIComponent(id)}`, { headers: bearer(token), accept: isNothing })
}

/** One photo, before the review is sent: its id goes into media_ids. 429 review_limit_reached · 403 review_photos_disabled. */
export function uploadReviewPhoto(ctx: RequestContext, token: string, file: File): Promise<CallResult<ReviewPhotoUpload>> {
  const form = new FormData()
  form.append('file', file)
  return storefrontCall(ctx, 'POST', '/reviews/media', { body: form, headers: bearer(token), accept: isPhoto })
}
