import type { CreditEntry, LoyaltySummary, PointEntry } from '../../contract/curated'
import type { RequestContext } from '../../shared/http/request-context'
import { isObject, storefrontCall, type CallResult } from '../checkout'

/* «نقاطي ورصيدي» (spec 2026-12-17 §5): the summary, the two statements, and turning points into credit. */

export const STATEMENT_PER_PAGE = 20

/** POST /me/points/redeem answers the summary as it is now, and what was added. */
export type Redeemed = LoyaltySummary & { credit_added_amount: number }

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` })

const isLoyalty = (v: unknown): v is LoyaltySummary => isObject(v) && isObject(v.credit) && isObject(v.points) && isObject(v.referral)
const isRedeemed = (v: unknown): v is Redeemed => isLoyalty(v) && isObject(v) && typeof (v as { credit_added_amount?: unknown }).credit_added_amount === 'number'
const isCreditLines = (v: unknown): v is CreditEntry[] => Array.isArray(v) && v.every((e) => isObject(e) && typeof e.amount === 'number')
const isPointLines = (v: unknown): v is PointEntry[] => Array.isArray(v) && v.every((e) => isObject(e) && typeof e.points === 'number')

export function getLoyalty(ctx: RequestContext, token: string): Promise<CallResult<LoyaltySummary>> {
  return storefrontCall(ctx, 'GET', '/me/loyalty', { headers: bearer(token), accept: isLoyalty })
}

/** 422 points_insufficient (errors.balance, errors.min_redeem_points) · 422 points_unavailable (points are off). */
export function redeemPoints(ctx: RequestContext, token: string, points: number): Promise<CallResult<Redeemed>> {
  return storefrontCall(ctx, 'POST', '/me/points/redeem', { body: { points }, headers: bearer(token), accept: isRedeemed })
}

export function creditStatement(ctx: RequestContext, token: string, page: number): Promise<CallResult<CreditEntry[]>> {
  return storefrontCall(ctx, 'GET', `/me/wallet?page=${page}&per_page=${STATEMENT_PER_PAGE}`, { headers: bearer(token), accept: isCreditLines })
}

export function pointsStatement(ctx: RequestContext, token: string, page: number): Promise<CallResult<PointEntry[]>> {
  return storefrontCall(ctx, 'GET', `/me/points?page=${page}&per_page=${STATEMENT_PER_PAGE}`, { headers: bearer(token), accept: isPointLines })
}
