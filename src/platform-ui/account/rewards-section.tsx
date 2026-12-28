'use client'

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import type { CreditEntry, LoyaltySummary, PointEntry } from '@/core/contract/curated'
import { creditStatement, getLoyalty, pointsStatement, redeemPoints } from '@/core/modules/account/loyalty.api'
import type { CallResult } from '@/core/modules/checkout'
import { formatMoney } from '@/core/shared/money'
import { westernDigits } from '../lookup/lookup-form'
import type { SectionProps } from './section-props'

/*
 * «نقاطي ورصيدي» (spec 2026-12-17 §5): the credit, the points and what they are worth, turning points into credit, and
 * the two statements twenty lines at a time.
 */

type Load = { kind: 'loading' } | { kind: 'failed' } | { kind: 'ready'; summary: LoyaltySummary }
type Tab = 'points' | 'credit'
type Line = (PointEntry & { kind: 'points' }) | (CreditEntry & { kind: 'credit' })
type Statement = { tab: Tab; lines: Line[]; page: number; lastPage: number; state: 'loading' | 'ready' | 'failed'; more: 'idle' | 'busy' | 'failed' }

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ''))

export function RewardsSection({ ctx, token, locale, copy, onExpired }: SectionProps) {
  const [load, setLoad] = useState<Load>({ kind: 'loading' })
  const [statement, setStatement] = useState<Statement | null>(null)
  const [typed, setTyped] = useState('')
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [alert, setAlert] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const [redeemOff, setRedeemOff] = useState(false)
  const [busy, setBusy] = useState(false)
  const inFlight = useRef(false)

  const num = (n: number) => new Intl.NumberFormat(locale).format(n)
  const money = (minor: number, currency: string) => formatMoney(minor, currency, locale)
  const date = (iso: string) => {
    const d = new Date(iso)
    return Number.isNaN(d.getTime()) ? '' : new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(d)
  }

  /** true: the session ended (already reported). */
  const expired = useCallback(
    <T,>(result: CallResult<T>): boolean => {
      if (!result.ok && result.status === 401) {
        onExpired()
        return true
      }
      return false
    },
    [onExpired],
  )

  /** null: the session ended. */
  const readPage = useCallback(
    async (tab: Tab, page: number): Promise<{ lines: Line[]; lastPage: number } | 'failed' | null> => {
      const result: CallResult<Line[]> =
        tab === 'points'
          ? await pointsStatement(ctx, token, page).then((r) => (r.ok ? { ...r, data: r.data.map((l) => ({ ...l, kind: 'points' as const })) } : r))
          : await creditStatement(ctx, token, page).then((r) => (r.ok ? { ...r, data: r.data.map((l) => ({ ...l, kind: 'credit' as const })) } : r))
      if (expired(result)) return null
      if (!result.ok) return 'failed'
      return { lines: result.data, lastPage: result.meta?.last_page ?? page }
    },
    [ctx, token, expired],
  )

  const openTab = useCallback(
    (tab: Tab) => {
      setStatement({ tab, lines: [], page: 1, lastPage: 1, state: 'loading', more: 'idle' })
      void readPage(tab, 1).then((next) => {
        if (next === null) return
        setStatement((s) =>
          s?.tab !== tab ? s : next === 'failed' ? { ...s, state: 'failed' } : { ...s, lines: next.lines, lastPage: next.lastPage, state: 'ready' },
        )
      })
    },
    [readPage],
  )

  useEffect(() => {
    let live = true
    void getLoyalty(ctx, token).then((result) => {
      if (!live || expired(result)) return
      if (!result.ok) return setLoad({ kind: 'failed' })
      setLoad({ kind: 'ready', summary: result.data })
      setTyped(String(result.data.points.balance))
      openTab(result.data.points.enabled ? 'points' : 'credit')
    })
    return () => {
      live = false
    }
  }, [ctx, token, expired, openTab])

  const showMore = async () => {
    if (!statement || statement.more === 'busy') return
    const { tab, page } = statement
    setStatement({ ...statement, more: 'busy' })
    const next = await readPage(tab, page + 1)
    if (next === null) return
    setStatement((s) =>
      s?.tab !== tab
        ? s
        : next === 'failed'
          ? { ...s, more: 'failed' }
          : { ...s, lines: [...s.lines, ...next.lines.filter((l) => !s.lines.some((o) => o.id === l.id))], page: page + 1, lastPage: next.lastPage, more: 'idle' },
    )
  }

  if (load.kind === 'loading') {
    return (
      <p className="plt-note" role="status">
        {copy.loading}
      </p>
    )
  }
  if (load.kind === 'failed') {
    return (
      <div className="plt-account__card">
        <p role="alert" className="plt-alert">
          {copy.failed}
        </p>
      </div>
    )
  }

  const { credit, points } = load.summary
  const parsed = westernDigits(typed).trim()
  const wanted = /^\d+$/.test(parsed) ? Number(parsed) : null
  const tooLow = !points.can_redeem && points.balance < points.min_redeem_points
  const formShown = points.enabled && !redeemOff

  const redeem = async (e: FormEvent) => {
    e.preventDefault()
    if (inFlight.current) return
    setDone(null)
    setAlert(null)
    const problem =
      wanted === null
        ? copy.redeemWhole
        : wanted < points.min_redeem_points
          ? fill(copy.redeemTooFew, { min: num(points.min_redeem_points) })
          : wanted > points.balance
            ? fill(copy.redeemTooMany, { balance: num(points.balance) })
            : null
    setFieldError(problem)
    if (problem || wanted === null) {
      document.getElementById('acc-redeem')?.focus()
      return
    }
    inFlight.current = true
    setBusy(true)
    const result = await redeemPoints(ctx, token, wanted)
    inFlight.current = false
    setBusy(false)
    if (expired(result)) return
    if (result.ok) {
      const { credit_added_amount: added, ...summary } = result.data
      setLoad({ kind: 'ready', summary })
      setTyped(String(summary.points.balance))
      setDone(fill(copy.redeemDone, { amount: money(added, summary.credit.currency) }))
      if (statement) openTab(statement.tab)
      return
    }
    if (result.code === 'points_unavailable') return setRedeemOff(true)
    if (result.code === 'points_insufficient') {
      const errors = (typeof result.errors === 'object' && result.errors !== null ? result.errors : {}) as Record<string, unknown>
      const min = typeof errors.min_redeem_points === 'number' ? errors.min_redeem_points : points.min_redeem_points
      const balance = typeof errors.balance === 'number' ? errors.balance : points.balance
      return setFieldError(fill(copy.redeemNeedMore, { min: num(min), balance: num(balance) }))
    }
    setAlert(result.status === 429 ? copy.tooMany : copy.failed)
  }

  const expiry = points.expiry_status === 'scheduled' && points.expires_at ? date(points.expires_at) : null

  return (
    <>
      <div className="plt-account__cards">
        <section className="plt-account__card plt-account__balance" aria-labelledby="acc-credit">
          <h2 id="acc-credit" className="plt-account__label">
            {copy.creditTitle}
          </h2>
          <p className="plt-account__big">{money(credit.balance_amount, credit.currency)}</p>
          <p className="plt-note">{copy.creditHint}</p>
        </section>
        {points.enabled ? (
          <section className="plt-account__card plt-account__balance" aria-labelledby="acc-points">
            <h2 id="acc-points" className="plt-account__label">
              {copy.pointsTitle}
            </h2>
            <p className="plt-account__big">
              <span>{num(points.balance)}</span> <small>{fill(copy.pointsWorth, { amount: money(points.worth_amount, credit.currency) })}</small>
            </p>
            {expiry ? <p className="plt-note">{fill(copy.pointsExpire, { date: expiry })}</p> : null}
            {formShown ? (
              <form className="plt-account__redeem" noValidate onSubmit={(e) => void redeem(e)}>
                <label htmlFor="acc-redeem" className="plt-field__label">
                  {fill(copy.redeemLabel, { min: num(points.min_redeem_points) })}
                </label>
                <div className="plt-account__redeem-row">
                  <input
                    id="acc-redeem"
                    className="plt-input"
                    inputMode="numeric"
                    dir="ltr"
                    value={typed}
                    disabled={tooLow}
                    aria-invalid={fieldError ? true : undefined}
                    aria-describedby={fieldError ? 'acc-redeem-error' : tooLow ? 'acc-redeem-note' : undefined}
                    onChange={(e) => {
                      setTyped(e.target.value)
                      setFieldError(null)
                    }}
                  />
                  <button type="submit" className="plt-button" disabled={busy || tooLow}>
                    {fill(copy.redeemButton, { amount: money((wanted ?? 0) * points.point_value_amount, credit.currency) })}
                  </button>
                </div>
                {fieldError ? (
                  <p id="acc-redeem-error" className="plt-field-error">
                    {fieldError}
                  </p>
                ) : tooLow ? (
                  <p id="acc-redeem-note" className="plt-note">
                    {fill(copy.redeemNeedMore, { min: num(points.min_redeem_points), balance: num(points.balance) })}
                  </p>
                ) : null}
                {alert ? (
                  <p role="alert" className="plt-alert">
                    {alert}
                  </p>
                ) : null}
                {done ? (
                  <p role="status" className="plt-account__done">
                    {done}
                  </p>
                ) : null}
              </form>
            ) : null}
          </section>
        ) : null}
      </div>

      {statement ? (
        <section className="plt-account__card plt-account__statement" aria-labelledby="acc-statement">
          <h2 id="acc-statement" className="plt-order__h2">
            {copy.statement}
          </h2>
          <div role="tablist" className="plt-account__tabs">
            {(points.enabled ? (['points', 'credit'] as const) : (['credit'] as const)).map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={statement.tab === tab}
                className="plt-account__tab"
                onClick={() => statement.tab !== tab && openTab(tab)}
              >
                {tab === 'points' ? copy.pointsTab : copy.creditTab}
              </button>
            ))}
          </div>
          {statement.state === 'loading' ? (
            <p className="plt-note" role="status">
              {copy.loading}
            </p>
          ) : statement.state === 'failed' ? (
            <p role="alert" className="plt-alert">
              {copy.failed}
            </p>
          ) : statement.lines.length === 0 ? (
            <p className="plt-note">{copy.noMoves}</p>
          ) : (
            <ul className="plt-account__moves" aria-label={copy.statement}>
              {statement.lines.map((l) => {
                const change = l.kind === 'points' ? l.points : l.amount
                const shown = (n: number) => (l.kind === 'points' ? num(n) : money(n, credit.currency))
                return (
                  <li key={l.id} className="plt-account__move">
                    <span className="plt-account__move-what">
                      <b>{l.reason_label}</b>
                      {l.note ? <span className="plt-note">{l.note}</span> : null}
                      <time className="plt-note" dateTime={l.created_at}>
                        {date(l.created_at)}
                      </time>
                    </span>
                    {/* null only on the dashboard (money_hidden); the shopper always gets the figures. */}
                    <span className="plt-account__move-sum">
                      {change !== null ? (
                        <b className={change > 0 ? 'plt-account__plus' : undefined} dir="ltr">
                          {change > 0 ? '+' : '−'}
                          {shown(Math.abs(change))}
                        </b>
                      ) : null}
                      {l.balance_after !== null ? (
                        <span className="plt-note">{fill(copy.balanceAfter, { balance: shown(l.balance_after) })}</span>
                      ) : null}
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
          {statement.state === 'ready' && statement.page < statement.lastPage ? (
            <div className="plt-account__more">
              {statement.more === 'failed' ? (
                <p role="alert" className="plt-alert">
                  {copy.failed}
                </p>
              ) : null}
              <button type="button" className="plt-button plt-button--quiet" disabled={statement.more === 'busy'} onClick={() => void showMore()}>
                {statement.more === 'failed' ? copy.retry : copy.more}
              </button>
            </div>
          ) : null}
        </section>
      ) : null}
    </>
  )
}
