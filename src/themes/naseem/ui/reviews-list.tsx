'use client'

import { storageScope } from '@/core/shared/storage'
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import type { OwnReview, PublicReview, ReportReason, ReviewListMeta } from '@/core/contract/curated'
import { clearSession, readSession } from '@/core/modules/account/session.store'
import {
  markHelpful,
  productReviews,
  reportReview,
  reviewable,
  type ReviewQuery,
  type ReviewSort,
} from '@/core/modules/reviews/reviews.api'
import { localizedHref, type Locale } from '@/core/shared/i18n'
import type { RequestContext } from '@/core/shared/http/request-context'
import { copy } from '../copy'

/*
 * The product's published reviews (spec 2026-12-17 product reviews §4.2), loaded in the browser once the block is near:
 * one filter at a time, a sort, "show more", helpful and report, and the signed-in shopper's own review on top.
 * The server's star bars (in #reviews) become the star filter once this runs.
 */

export type ReviewsListProps = {
  browser: { apiUrl: string; store: string; deviceId: string | null }
  locale: Locale
  slug: string
  productId: string
  storeName: string
  /** Every review is from a buyer: the "verified" chip would filter nothing. */
  verifiedOnly: boolean
}

type Filter = 'all' | 'photos' | 'verified' | 1 | 2 | 3 | 4 | 5
type Phase = 'loading' | 'failed' | 'ready'
type Note = { id: string; text: string }

const STARS = [5, 4, 3, 2, 1] as const
const REASONS: ReportReason[] = ['spam', 'offensive', 'fake', 'other']
const NOTE_MAX = 300
const OWN_PER_PAGE = 50

const queryOf = (filter: Filter, sort: ReviewSort, page: number): ReviewQuery => ({
  page,
  sort,
  rating: typeof filter === 'number' ? filter : null,
  withPhotos: filter === 'photos',
  verified: filter === 'verified',
})

function Stars({ n, label }: { n: number; label: string }) {
  return (
    <span role="img" aria-label={label} className="nsm:tracking-wider nsm:text-accent-text">
      <span aria-hidden="true">
        {'★'.repeat(n)}
        <span className="nsm:text-line">{'★'.repeat(5 - n)}</span>
      </span>
    </span>
  )
}

const chip =
  'nsm:rounded-full nsm:border nsm:border-line nsm:px-3.5 nsm:py-1.5 nsm:text-sm nsm:transition nsm:aria-pressed:border-primary nsm:aria-pressed:bg-primary nsm:aria-pressed:text-on-primary'
const quiet =
  'nsm:inline-flex nsm:items-center nsm:gap-1 nsm:rounded-full nsm:px-3 nsm:py-1 nsm:text-sm nsm:text-muted nsm:transition nsm:hover:bg-soft nsm:disabled:opacity-60'

export function ReviewsList({ browser, locale, slug, productId, storeName, verifiedOnly }: ReviewsListProps) {
  const t = copy[locale]
  const ctx: RequestContext = useMemo(
    () => ({ apiUrl: browser.apiUrl, store: browser.store, locale }),
    [browser.apiUrl, browser.store, locale],
  )
  const [token, setToken] = useState<string | null | undefined>(undefined)
  const [filter, setFilter] = useState<Filter>('all')
  const [sort, setSort] = useState<ReviewSort>('newest')
  const [reviews, setReviews] = useState<PublicReview[]>([])
  const [meta, setMeta] = useState<ReviewListMeta | null>(null)
  const [phase, setPhase] = useState<Phase>('loading')
  const [more, setMore] = useState(false)
  const [busy, setBusy] = useState<Set<string>>(new Set())
  const [quietIds, setQuietIds] = useState<Set<string>>(new Set())
  const [reported, setReported] = useState<Set<string>>(new Set())
  const [notes, setNotes] = useState<Note[]>([])
  const [own, setOwn] = useState<OwnReview | null>(null)
  const [reporting, setReporting] = useState<string | null>(null)
  const [reason, setReason] = useState<ReportReason | null>(null)
  const [note, setNote] = useState('')
  const [reportError, setReportError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [photo, setPhoto] = useState<{ src: string; label: string } | null>(null)
  const reportDialog = useRef<HTMLDialogElement>(null)
  const photoDialog = useRef<HTMLDialogElement>(null)
  const asked = useRef(0)

  // Who is asking: the saved session, read once in the browser.
  useEffect(() => {
    /* eslint-disable-next-line react-hooks/set-state-in-effect -- the browser's storage is only readable after hydration */
    setToken(readSession(window, storageScope(window))?.token ?? null)
  }, [])

  const say = (id: string, text: string) => setNotes((before) => [...before.filter((n) => n.id !== id), { id, text }])
  const unsay = (id: string) => setNotes((before) => before.filter((n) => n.id !== id))
  const drop = (id: string) => setReviews((before) => before.filter((r) => r.id !== id))
  const hideButtons = (id: string) => setQuietIds((before) => new Set(before).add(id))

  /** One page of the list; page 1 replaces it. A 401 means the session ended: forget it and ask again as a visitor. */
  const load = useCallback(
    async (page: number, who: string | null) => {
      const call = ++asked.current
      unsay('more') // a new try: an old "show more" failure no longer applies
      if (page === 1) setPhase('loading')
      else setMore(true)
      const result = await productReviews(ctx, slug, queryOf(filter, sort, page), who)
      if (!result.ok && result.status === 401 && who) {
        clearSession(window, storageScope(window))
        setToken(null)
        return
      }
      if (call !== asked.current) return
      setMore(false)
      if (!result.ok) {
        if (page === 1) setPhase('failed')
        else say('more', t.reviewsFailed)
        return
      }
      const list = result.data
      const next = (result.meta ?? null) as ReviewListMeta | null
      if (next && next.rating === null) {
        document.getElementById('reviews')?.setAttribute('hidden', '')
        return
      }
      setMeta(next)
      setReviews((before) =>
        page === 1 ? list : [...before, ...list.filter((r) => !before.some((b) => b.id === r.id))],
      )
      setPhase('ready')
    },
    [ctx, slug, filter, sort, t.reviewsFailed],
  )

  useEffect(() => {
    if (token === undefined) return
    /* eslint-disable-next-line react-hooks/set-state-in-effect -- a new filter, sort or shopper asks the API again; "loading" shows at once */
    void load(1, token)
  }, [load, token])

  // The signed-in shopper's own review of this product, from what they have written.
  useEffect(() => {
    if (!token) return
    let live = true
    void (async () => {
      for (let page = 1; page < 50; page++) {
        const result = await reviewable(ctx, { kind: 'account', token }, 'reviewed', page, OWN_PER_PAGE)
        if (!live || !result.ok) return
        const mine = result.data.items.find((i) => i.product.id === productId)?.review
        if (mine) return setOwn(mine)
        if (page >= (result.meta?.last_page ?? page)) return
      }
    })()
    return () => {
      live = false
    }
  }, [ctx, token, productId])

  // The server's bars become the star filter.
  useEffect(() => {
    const bars = document.querySelectorAll<HTMLButtonElement>('#reviews button[data-rating]')
    const onClick = (e: Event) => {
      const n = Number((e.currentTarget as HTMLButtonElement).dataset.rating) as 1 | 2 | 3 | 4 | 5
      setFilter((before) => (before === n ? 'all' : n))
    }
    bars.forEach((bar) => {
      bar.disabled = false
      bar.setAttribute('aria-pressed', String(filter === Number(bar.dataset.rating)))
      bar.addEventListener('click', onClick)
    })
    return () => bars.forEach((bar) => bar.removeEventListener('click', onClick))
  }, [filter])

  const helpful = async (review: PublicReview) => {
    if (busy.has(review.id)) return
    setBusy((before) => new Set(before).add(review.id))
    const result = await markHelpful(ctx, review.id, token ?? null, !review.helpful_by_me)
    setBusy((before) => {
      const next = new Set(before)
      next.delete(review.id)
      return next
    })
    if (result.ok) {
      setReviews((before) => before.map((r) => (r.id === review.id ? { ...r, ...result.data } : r)))
      return
    }
    if (result.status === 404) drop(review.id)
    else if (result.code === 'review_own') {
      hideButtons(review.id)
      say(review.id, result.message || t.ownReview)
    } else say(review.id, result.status === 429 ? t.wait : t.reviewsFailed)
  }

  const openReport = (id: string) => {
    setReporting(id)
    setReason(null)
    setNote('')
    setReportError(null)
    reportDialog.current?.showModal()
  }

  const sendReport = async (e: FormEvent) => {
    e.preventDefault()
    if (!reporting || sending) return
    if (!reason) {
      setReportError(t.reportReason)
      return
    }
    setSending(true)
    const id = reporting
    const result = await reportReview(ctx, id, reason, note.trim() || null, token ?? null)
    setSending(false)
    if (!result.ok && result.code === 'validation_failed') {
      setReportError(result.message || t.reportReason)
      return
    }
    reportDialog.current?.close()
    setReporting(null)
    if (result.ok) {
      setReported((before) => new Set(before).add(id))
      say(id, t.reportThanks)
    } else if (result.status === 404) drop(id)
    else if (result.code === 'review_own') {
      hideButtons(id)
      say(id, result.message || t.ownReview)
    } else say(id, result.status === 429 ? t.wait : t.reviewsFailed)
  }

  const showPhoto = (src: string, label: string) => {
    setPhoto({ src, label })
    photoDialog.current?.showModal()
  }

  const date = (iso: string) =>
    new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso))
  const filters: { key: Filter; label: string }[] = [
    { key: 'all', label: t.filterAll },
    { key: 'photos', label: t.filterPhotos },
    ...(verifiedOnly ? [] : [{ key: 'verified' as const, label: t.filterVerified }]),
    ...STARS.map((n) => ({ key: n as Filter, label: t.stars(n) })),
  ]
  const statusLabel = (s: OwnReview['status']) =>
    ({ pending: t.statusPending, published: t.statusPublished, rejected: t.statusRejected, hidden: t.statusHidden })[
      s
    ] ?? s

  return (
    <div className="nsm:flex nsm:flex-col nsm:gap-5">
      {own ? (
        <section
          aria-labelledby="nsm-your-review"
          className="nsm:rounded-2xl nsm:border-2 nsm:border-primary nsm:bg-surface nsm:p-4"
        >
          <div className="nsm:flex nsm:flex-wrap nsm:items-center nsm:gap-2">
            <h3 id="nsm-your-review" className="nsm:font-bold">
              {t.yourReview}
            </h3>
            <Stars n={own.rating} label={t.starsOf(own.rating)} />
            <span className="nsm:rounded-full nsm:bg-soft nsm:px-2.5 nsm:py-0.5 nsm:text-xs nsm:font-bold">
              {statusLabel(own.status)}
            </span>
          </div>
          {own.title ? <p className="nsm:mt-2 nsm:font-bold nsm:break-words">{own.title}</p> : null}
          {own.body ? <p className="nsm:mt-1 nsm:whitespace-pre-line nsm:break-words">{own.body}</p> : null}
          {own.status !== 'published' ? <p className="nsm:mt-2 nsm:text-xs nsm:text-muted">{t.onlyYouSee}</p> : null}
          {own.can_edit ? (
            <a
              href={localizedHref(locale, `/account/reviews/edit/${encodeURIComponent(own.id)}`)}
              className="nsm:mt-2 nsm:inline-block nsm:text-sm nsm:font-bold nsm:text-primary nsm:underline"
            >
              {t.edit}
            </a>
          ) : null}
        </section>
      ) : null}

      <div className="nsm:flex nsm:flex-wrap nsm:items-center nsm:justify-between nsm:gap-3">
        <div className="nsm:flex nsm:flex-wrap nsm:gap-2" role="group" aria-label={t.filterLabel}>
          {filters.map((f) => (
            <button
              key={String(f.key)}
              type="button"
              className={chip}
              aria-pressed={filter === f.key}
              onClick={() => setFilter(f.key)}
            >
              {f.label}
            </button>
          ))}
        </div>
        <label className="nsm:flex nsm:items-center nsm:gap-2 nsm:text-sm">
          <span>{t.sortLabel}</span>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as ReviewSort)}
            className="nsm:rounded-full nsm:border nsm:border-line nsm:bg-surface nsm:px-3 nsm:py-1.5"
          >
            <option value="newest">{t.sortNewest}</option>
            <option value="helpful">{t.sortHelpful}</option>
            <option value="highest">{t.sortHighest}</option>
            <option value="lowest">{t.sortLowest}</option>
          </select>
        </label>
      </div>

      {phase === 'loading' ? (
        <p role="status" className="nsm:text-sm nsm:text-muted">
          {t.loadingReviews}
        </p>
      ) : phase === 'failed' ? (
        <div role="alert" className="nsm:flex nsm:items-center nsm:gap-3">
          <p>{t.reviewsFailed}</p>
          <button type="button" className={chip} onClick={() => void load(1, token ?? null)}>
            {t.retry}
          </button>
        </div>
      ) : reviews.length === 0 ? (
        <div className="nsm:flex nsm:items-center nsm:gap-3">
          <p>{t.noMatch}</p>
          <button type="button" className={chip} onClick={() => setFilter('all')}>
            {t.showAll}
          </button>
        </div>
      ) : (
        <ul className="nsm:flex nsm:flex-col nsm:divide-y nsm:divide-line">
          {reviews.map((r) => {
            const mine = quietIds.has(r.id) || own?.id === r.id
            const bought = Object.entries(r.options)
              .map(([k, v]) => `${k}: ${v}`)
              .join(' · ')
            const said = notes.find((n) => n.id === r.id)
            return (
              <li key={r.id} className="nsm:py-5 nsm:first:pt-0">
                <article aria-labelledby={`nsm-rv-${r.id}`} className="nsm:flex nsm:flex-col nsm:gap-2">
                  <div className="nsm:flex nsm:flex-wrap nsm:items-center nsm:gap-2">
                    <span
                      aria-hidden="true"
                      className="nsm:grid nsm:h-9 nsm:w-9 nsm:shrink-0 nsm:place-items-center nsm:rounded-full nsm:bg-soft nsm:font-bold"
                    >
                      {Array.from(r.author_name)[0] ?? ''}
                    </span>
                    <b id={`nsm-rv-${r.id}`} className="nsm:min-w-0 nsm:break-words">
                      {r.author_name}
                    </b>
                    <Stars n={r.rating} label={t.starsOf(r.rating)} />
                    {r.verified_purchase ? (
                      <span className="nsm:rounded-full nsm:bg-soft nsm:px-2.5 nsm:py-0.5 nsm:text-xs nsm:font-bold nsm:text-primary">
                        {t.verifiedBadge}
                      </span>
                    ) : r.from_store ? (
                      <span className="nsm:rounded-full nsm:bg-soft-2 nsm:px-2.5 nsm:py-0.5 nsm:text-xs nsm:font-bold">
                        {t.storeBadge}
                      </span>
                    ) : null}
                  </div>
                  {r.title ? <p className="nsm:font-bold nsm:break-words">{r.title}</p> : null}
                  {r.body ? (
                    <p className="nsm:whitespace-pre-line nsm:break-words">
                      {r.body}
                      {r.edited ? <span className="nsm:ms-1 nsm:text-xs nsm:text-muted">{t.edited}</span> : null}
                    </p>
                  ) : r.edited ? (
                    <p className="nsm:text-xs nsm:text-muted">{t.edited}</p>
                  ) : null}
                  <p className="nsm:text-xs nsm:text-muted">
                    {bought ? `${bought} · ` : ''}
                    <time dateTime={r.created_at}>{date(r.created_at)}</time>
                  </p>
                  {r.photos.length ? (
                    <ul className="nsm:flex nsm:flex-wrap nsm:gap-2">
                      {r.photos.map((src, i) => {
                        const label = t.photoOf(i + 1, r.photos.length)
                        return (
                          <li key={src}>
                            <button
                              type="button"
                              aria-label={label}
                              aria-haspopup="dialog"
                              onClick={() => showPhoto(src, label)}
                              className="nsm:block nsm:overflow-hidden nsm:rounded-lg"
                            >
                              <img
                                src={src}
                                alt=""
                                width={72}
                                height={72}
                                loading="lazy"
                                className="nsm:h-[72px] nsm:w-[72px] nsm:bg-soft nsm:object-cover"
                              />
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  ) : null}
                  {r.reply ? (
                    <div className="nsm:rounded-xl nsm:bg-soft nsm:p-3 nsm:text-sm">
                      <p className="nsm:font-bold">
                        {t.replyFrom(storeName)}
                        {r.reply.at ? (
                          <span className="nsm:font-normal nsm:text-muted"> · {date(r.reply.at)}</span>
                        ) : null}
                      </p>
                      <p className="nsm:mt-1 nsm:whitespace-pre-line nsm:break-words">{r.reply.body}</p>
                    </div>
                  ) : null}
                  {mine ? null : (
                    <div className="nsm:flex nsm:flex-wrap nsm:gap-1">
                      <button
                        type="button"
                        className={quiet}
                        aria-pressed={r.helpful_by_me}
                        disabled={busy.has(r.id)}
                        onClick={() => void helpful(r)}
                      >
                        {t.helpful(r.helpful_count)}
                      </button>
                      <button
                        type="button"
                        className={quiet}
                        aria-haspopup="dialog"
                        disabled={reported.has(r.id)}
                        onClick={() => openReport(r.id)}
                      >
                        {t.report}
                      </button>
                    </div>
                  )}
                  {said ? (
                    <p role="status" className="nsm:text-sm nsm:text-muted">
                      {said.text}
                    </p>
                  ) : null}
                </article>
              </li>
            )
          })}
        </ul>
      )}

      {phase === 'ready' && meta && meta.current_page < meta.last_page && reviews.length > 0 ? (
        <button
          type="button"
          className="nsm:self-center nsm:rounded-full nsm:border nsm:border-line nsm:px-6 nsm:py-2.5 nsm:text-sm nsm:font-bold nsm:transition nsm:hover:bg-soft"
          disabled={more}
          aria-busy={more || undefined}
          onClick={() => void load(meta.current_page + 1, token ?? null)}
        >
          {t.showMore}
        </button>
      ) : null}
      {notes.find((n) => n.id === 'more') ? <p role="status">{t.reviewsFailed}</p> : null}

      <dialog
        ref={reportDialog}
        aria-labelledby="nsm-report-title"
        onClose={() => setReporting(null)}
        className="nsm:m-auto nsm:w-[min(28rem,calc(100%-2rem))] nsm:rounded-2xl nsm:bg-surface nsm:p-5 nsm:text-ink nsm:backdrop:bg-black/40"
      >
        <form onSubmit={(e) => void sendReport(e)} className="nsm:flex nsm:flex-col nsm:gap-4" noValidate>
          <h3 id="nsm-report-title" className="nsm:text-lg nsm:font-bold">
            {t.reportTitle}
          </h3>
          <fieldset className="nsm:flex nsm:flex-col nsm:gap-2">
            <legend className="nsm:mb-1 nsm:font-bold">{t.reportReason}</legend>
            {REASONS.map((r) => (
              <label key={r} className="nsm:flex nsm:items-center nsm:gap-2">
                <input type="radio" name="reason" value={r} checked={reason === r} onChange={() => setReason(r)} />
                {{ spam: t.reasonSpam, offensive: t.reasonOffensive, fake: t.reasonFake, other: t.reasonOther }[r]}
              </label>
            ))}
          </fieldset>
          <div className="nsm:flex nsm:flex-col nsm:gap-1">
            <label htmlFor="nsm-report-note" className="nsm:font-bold">
              {t.reportNote}
            </label>
            <textarea
              id="nsm-report-note"
              aria-describedby="nsm-report-count"
              value={note}
              maxLength={NOTE_MAX}
              rows={3}
              onChange={(e) => setNote(e.target.value)}
              className="nsm:rounded-xl nsm:border nsm:border-line nsm:bg-surface nsm:p-2"
            />
            <span id="nsm-report-count" className="nsm:text-xs nsm:text-muted">{`${note.length} / ${NOTE_MAX}`}</span>
          </div>
          {reportError ? (
            <p role="alert" className="nsm:text-sm nsm:font-bold">
              {reportError}
            </p>
          ) : null}
          <div className="nsm:flex nsm:justify-end nsm:gap-2">
            <button type="button" className={chip} onClick={() => reportDialog.current?.close()}>
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={sending}
              aria-busy={sending || undefined}
              className="nsm:rounded-full nsm:bg-primary nsm:px-4 nsm:py-1.5 nsm:text-sm nsm:font-bold nsm:text-on-primary"
            >
              {t.sendReport}
            </button>
          </div>
        </form>
      </dialog>

      <dialog
        ref={photoDialog}
        aria-label={photo?.label}
        onClose={() => setPhoto(null)}
        className="nsm:m-auto nsm:max-h-[90vh] nsm:max-w-[min(48rem,calc(100%-2rem))] nsm:rounded-2xl nsm:bg-surface nsm:p-3 nsm:backdrop:bg-black/60"
      >
        {photo ? (
          <img src={photo.src} alt={photo.label} className="nsm:max-h-[80vh] nsm:w-auto nsm:rounded-xl" />
        ) : null}
        <form method="dialog" className="nsm:mt-2 nsm:text-center">
          <button type="submit" className={chip}>
            {t.close}
          </button>
        </form>
      </dialog>
    </div>
  )
}
