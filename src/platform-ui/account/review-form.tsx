'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import type { OwnReview, ReviewableItem, StorefrontReviewsConfig } from '@/core/contract/curated'
import { createReview, reviewable, updateReview, uploadReviewPhoto, type ReviewIdentity } from '@/core/modules/reviews/reviews.api'
import type { CallResult } from '@/core/modules/checkout'
import { localizedHref, type Locale } from '@/core/shared/i18n'
import type { RequestContext } from '@/core/shared/http/request-context'
import type { AccountCopy } from './copy'
import { reviewHref, type ReviewTarget } from './sections'

/*
 * The review form (spec 2026-12-17 §10): stars (the one thing asked), a title, the text, and photos uploaded one by one
 * as they are picked. Writing or changing; in the account the product is looked up by the address (every page there is a
 * full load); the order page hands it the item it already has. A shopper's account or a guest's order token
 * (spec 2026-12-17 product reviews §6).
 */

/** Where the form is opened from: an address in the account, or a row the order page already has. */
export type FormTarget = ReviewTarget | { kind: 'item'; item: ReviewableItem; settings: StorefrontReviewsConfig }

type Props = {
  ctx: RequestContext
  identity: ReviewIdentity
  locale: Locale
  copy: AccountCopy
  /** The account's session ended (a 401 that is not about who may review). */
  onExpired: () => void
  target: FormTarget
  /** Given: after sending, a button back to the caller with the saved review, instead of the next product to rate. */
  onDone?: (review: OwnReview) => void
  /** Where "sign in" goes when the server asks a guest to (review_sign_in_required). */
  signInHref?: string
}

type Find =
  | { kind: 'loading' }
  | { kind: 'failed' }
  | { kind: 'off' }
  | { kind: 'missing' }
  | { kind: 'locked' }
  | { kind: 'ready'; item: ReviewableItem; settings: StorefrontReviewsConfig }
type Photo = { key: number; id: string; url: string } | { key: number; id: null; url: null }
type Field = 'rating' | 'title' | 'body' | 'photos'
type Done = { text: string; next: string | null; review: OwnReview }

const TITLE_MAX = 150
const PER_PAGE = 50
const TYPES = ['image/jpeg', 'image/png', 'image/webp']
/** A 401 with these is about who may review, not the session: never sign out over it (API guide 13.5). */
const NOT_SESSION = ['review_identity_required', 'review_sign_in_required']

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ''))

const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((id, i) => id === b[i])

/** The messages a 422 gives for one field. */
const said = (errors: unknown, key: string): string | null => {
  if (typeof errors !== 'object' || errors === null) return null
  const value = (errors as Record<string, unknown>)[key]
  const first = Array.isArray(value) ? value[0] : value
  return typeof first === 'string' && first ? first : null
}

export function ReviewForm({ ctx, identity: given_, locale, copy, onExpired, target, onDone, signInHref }: Props) {
  // Callers pass a fresh object each render: keep one per token, or the lookup below would run (and reset) every time.
  const secret = given_.kind === 'account' ? given_.token : given_.trackingToken
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const identity = useMemo(() => given_, [given_.kind, secret])
  const given = target.kind === 'item' ? target : null
  const [find, setFind] = useState<Find>(given ? { kind: 'ready', item: given.item, settings: given.settings } : { kind: 'loading' })
  const [rating, setRating] = useState(given?.item.review?.rating ?? 0)
  const [title, setTitle] = useState(given?.item.review?.title ?? '')
  const [body, setBody] = useState(given?.item.review?.body ?? '')
  const [photos, setPhotos] = useState<Photo[]>(() =>
    (given?.item.review?.photo_ids ?? []).map((id, i) => ({ key: i, id, url: given?.item.review?.photos[i] ?? '' })),
  )
  const [photosOff, setPhotosOff] = useState(false)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({})
  const [alert, setAlert] = useState<{ text: string; edit?: string; signIn?: string } | null>(null)
  const [locked, setLocked] = useState(false)
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState<Done | null>(null)
  const inFlight = useRef(false)
  const photoKey = useRef(given?.item.review?.photo_ids.length ?? 0)

  const num = (n: number, digits = 0) => new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(n)

  /** true: the session ended (already reported). */
  // The latest callback, without making the lookup below run again when a parent passes a new one.
  const expiredRef = useRef(onExpired)
  useEffect(() => {
    expiredRef.current = onExpired
  }, [onExpired])
  const ended = useCallback(<T,>(result: CallResult<T>): boolean => {
    if (!result.ok && result.status === 401 && !NOT_SESSION.includes(result.code)) {
      expiredRef.current()
      return true
    }
    return false
  }, [])

  // The product (or the review) by its address: page by page through what is waiting, or what was written.
  useEffect(() => {
    if (target.kind === 'item') return
    let live = true
    const look = async (): Promise<Find | null> => {
      for (let page = 1; ; page++) {
        const result = await reviewable(ctx, identity, target.kind === 'write' ? 'pending' : 'reviewed', page, PER_PAGE)
        if (ended(result)) return null
        if (!result.ok) return { kind: 'failed' }
        const { settings, items } = result.data
        if (!settings.enabled) return { kind: 'off' }
        const item = items.find((i) => (target.kind === 'write' ? i.product.id === target.productId : i.review?.id === target.reviewId))
        if (item) return target.kind === 'edit' && !item.review?.can_edit ? { kind: 'locked' } : { kind: 'ready', item, settings }
        if (page >= (result.meta?.last_page ?? page)) return { kind: 'missing' }
      }
    }
    void look().then((found) => {
      if (!live || !found) return
      setFind(found)
      const review = found.kind === 'ready' ? found.item.review : null
      if (review) {
        setRating(review.rating)
        setTitle(review.title ?? '')
        setBody(review.body ?? '')
        setPhotos(review.photo_ids.map((id, i) => ({ key: photoKey.current++, id, url: review.photos[i] ?? '' })))
      }
    })
    return () => {
      live = false
    }
  }, [ctx, identity, target, ended])

  const back = localizedHref(locale, '/account/reviews')

  if (find.kind === 'loading') {
    return (
      <p className="plt-note" role="status">
        {copy.loading}
      </p>
    )
  }
  if (find.kind !== 'ready') {
    const text = { failed: copy.failed, off: copy.reviewsOff, missing: target.kind === 'edit' ? copy.reviewNotFound : copy.notPending, locked: copy.editOver }[
      find.kind
    ]
    return (
      <div className="plt-account__card">
        <p className={find.kind === 'failed' ? 'plt-alert' : undefined} role={find.kind === 'failed' ? 'alert' : undefined}>
          {text}
        </p>
        <a href={back}>{copy.backToReviews}</a>
      </div>
    )
  }

  const { item, settings } = find
  const review: OwnReview | null = item.review
  const bought = Object.entries(item.options)
    .map(([k, v]) => `${k}: ${v}`)
    .join(' · ')
  const maxPhotos = photosOff ? 0 : settings.max_photos
  const uploading = photos.some((p) => p.id === null)
  const names = [copy.rating1, copy.rating2, copy.rating3, copy.rating4, copy.rating5]

  if (done) {
    return (
      <div className="plt-account__card plt-review__done">
        <p role="status" className="plt-account__done">
          {done.text}
        </p>
        <p className="plt-account__actions">
          {onDone ? (
            <button type="button" className="plt-button" onClick={() => onDone(done.review)}>
              {copy.backToPurchases}
            </button>
          ) : null}
          {onDone ? null : done.next ? (
            <a className="plt-button" href={done.next}>
              {copy.nextReview}
            </a>
          ) : null}
          {onDone ? null : (
            <a className={done.next ? 'plt-link' : 'plt-button'} href={back}>
              {copy.backToReviews}
            </a>
          )}
        </p>
      </div>
    )
  }

  const addPhotos = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    setPhotoError(null)
    setErrors((before) => ({ ...before, photos: undefined }))
    const room = maxPhotos - photos.length
    for (const file of files.slice(0, Math.max(0, room))) {
      if (!TYPES.includes(file.type) || file.size > settings.photo_max_kb * 1024) {
        setPhotoError(fill(copy.photoBad, { name: file.name, n: num(settings.photo_max_kb / 1024, 1) }))
        continue
      }
      const key = photoKey.current++
      setPhotos((before) => [...before, { key, id: null, url: null }])
      void uploadReviewPhoto(ctx, identity, file).then((result) => {
        if (ended(result)) return
        if (result.ok) {
          setPhotos((before) => before.map((p) => (p.key === key ? { key, id: result.data.id, url: result.data.url } : p)))
          return
        }
        setPhotos((before) => before.filter((p) => p.key !== key))
        if (result.status === 403 && result.code === 'review_photos_disabled') {
          setPhotosOff(true)
          setPhotos([])
        } else if (result.status === 401) setPhotoError(result.code === 'review_sign_in_required' ? copy.signInToReview : copy.identityNeeded)
        else setPhotoError(result.status === 429 ? copy.photoTooMany : copy.failed)
      })
    }
  }

  /** What was asked for after sending: the next product still waiting, if any. */
  const nextWaiting = async (): Promise<string | null> => {
    if (onDone) return null
    const result = await reviewable(ctx, identity, 'pending', 1)
    const next = result.ok ? result.data.items.find((i) => i.product.id !== item.product.id) : undefined
    return next ? reviewHref(locale, { kind: 'write', productId: next.product.id }) : null
  }

  const send = async (e: FormEvent) => {
    e.preventDefault()
    if (inFlight.current || uploading || locked) return
    setAlert(null)
    if (!rating) {
      setErrors({ rating: copy.ratingRequired })
      document.getElementById('acc-star-1')?.focus()
      return
    }
    setErrors({})
    const ids = photos.flatMap((p) => (p.id ? [p.id] : []))
    const typedTitle = title.trim()
    const typedBody = body.trim()
    inFlight.current = true
    setSending(true)
    let result: CallResult<OwnReview>
    if (review) {
      const change: Parameters<typeof updateReview>[3] = {}
      if (rating !== review.rating) change.rating = rating
      if (typedTitle !== (review.title ?? '')) change.title = typedTitle || null
      if (typedBody !== (review.body ?? '')) change.body = typedBody || null
      if (!sameList(ids, review.photo_ids)) change.media_ids = ids
      result = await updateReview(ctx, identity, review.id, Object.keys(change).length ? change : { rating })
    } else {
      result = await createReview(ctx, identity, {
        product_id: item.product.id,
        rating,
        ...(typedTitle ? { title: typedTitle } : {}),
        ...(typedBody ? { body: typedBody } : {}),
        ...(ids.length ? { media_ids: ids } : {}),
      })
    }
    if (ended(result)) return
    if (result.ok) {
      const saved = result.data
      const text =
        saved.status === 'published'
          ? `${copy.donePublished}${saved.points_awarded > 0 ? ` ${fill(copy.doneEarned, { n: num(saved.points_awarded) })}` : ''}`
          : copy.donePending
      setDone({ text, next: await nextWaiting(), review: saved })
      return
    }
    inFlight.current = false
    setSending(false)
    const { status, code } = result
    if (code === 'review_sign_in_required') setAlert({ text: copy.signInToReview, signIn: signInHref ?? localizedHref(locale, '/account/reviews') })
    else if (code === 'review_identity_required') setAlert({ text: copy.identityNeeded })
    else if (code === 'review_exists') {
      const id = said(result.errors, 'review_id')
      const edit = id && identity.kind === 'account' ? reviewHref(locale, { kind: 'edit', reviewId: id }) : undefined
      setAlert({ text: copy.reviewExists, edit })
    } else if (code === 'review_purchase_required') setAlert({ text: copy.purchaseRequired })
    else if (code === 'review_not_editable') {
      setLocked(true)
      setAlert({ text: copy.editOver })
    } else if (code === 'review_not_allowed') setAlert({ text: copy.notAllowed })
    else if (code === 'reviews_disabled') setAlert({ text: copy.reviewsOff })
    else if (status === 429) setAlert({ text: copy.tooManyReviews })
    else if (code === 'validation_failed') {
      const next: Partial<Record<Field, string>> = {}
      for (const key of ['rating', 'title', 'body'] as const) {
        const message = said(result.errors, key)
        if (message) next[key] = message
      }
      if (said(result.errors, 'media_ids')) {
        next.photos = copy.photosAgain
        setPhotos([])
      }
      setErrors(next)
      if (!Object.keys(next).length) setAlert({ text: result.message || copy.failed })
    } else setAlert({ text: copy.failed })
  }

  const counter = (n: number, max: number) => fill(copy.counter, { n: num(n), max: num(max) })

  return (
    <form className="plt-account__card plt-review" noValidate onSubmit={(e) => void send(e)}>
      <div className="plt-account__rate plt-review__product">
        <span className="plt-account__rate-media">{item.product.image ? <img src={item.product.image} alt="" width={56} height={56} /> : null}</span>
        <div className="plt-account__rate-body">
          <b>{item.product.name}</b>
          {bought ? <span className="plt-note">{fill(copy.bought, { options: bought })}</span> : null}
        </div>
      </div>

      <fieldset className="plt-review__stars" aria-describedby={errors.rating ? 'acc-stars-error' : undefined}>
        <legend className="plt-field__label">
          {copy.yourRating}
          <span className="plt-field__mark" aria-hidden="true">
            {' '}
            *
          </span>
        </legend>
        <div className="plt-review__row">
          {names.map((name, i) => {
            const n = i + 1
            return (
              <label key={n} className={`plt-review__star${n <= rating ? ' plt-review__star--on' : ''}`}>
                <input
                  id={`acc-star-${n}`}
                  type="radio"
                  name="rating"
                  value={n}
                  className="plt-sr-only"
                  checked={rating === n}
                  onChange={() => {
                    setRating(n)
                    setErrors((before) => ({ ...before, rating: undefined }))
                  }}
                />
                <span aria-hidden="true">★</span>
                <span className="plt-sr-only">{name}</span>
              </label>
            )
          })}
          {rating ? <span className="plt-review__picked">{names[rating - 1]}</span> : null}
        </div>
        {errors.rating ? (
          <p id="acc-stars-error" className="plt-field-error">
            {errors.rating}
          </p>
        ) : null}
      </fieldset>

      <div className="plt-field">
        <label htmlFor="acc-review-title" className="plt-field__label">
          {copy.reviewTitle}
          <span className="plt-field__optional"> ({copy.optional})</span>
        </label>
        <input
          id="acc-review-title"
          className="plt-input"
          value={title}
          maxLength={TITLE_MAX}
          aria-invalid={errors.title ? true : undefined}
          aria-describedby={errors.title ? 'acc-review-title-error' : 'acc-review-title-count'}
          onChange={(e) => setTitle(e.target.value)}
        />
        <p id="acc-review-title-count" className="plt-note plt-review__count">
          {counter(title.length, TITLE_MAX)}
        </p>
        {errors.title ? (
          <p id="acc-review-title-error" className="plt-field-error">
            {errors.title}
          </p>
        ) : null}
      </div>

      <div className="plt-field">
        <label htmlFor="acc-review-body" className="plt-field__label">
          {copy.reviewBody}
          <span className="plt-field__optional"> ({copy.optional})</span>
        </label>
        <textarea
          id="acc-review-body"
          className="plt-input plt-review__text"
          rows={5}
          value={body}
          maxLength={settings.max_body_chars}
          aria-invalid={errors.body ? true : undefined}
          aria-describedby={errors.body ? 'acc-review-body-error' : 'acc-review-body-count'}
          onChange={(e) => setBody(e.target.value)}
        />
        <p id="acc-review-body-count" className="plt-note plt-review__count">
          {counter(body.length, settings.max_body_chars)}
        </p>
        {errors.body ? (
          <p id="acc-review-body-error" className="plt-field-error">
            {errors.body}
          </p>
        ) : null}
      </div>

      {maxPhotos > 0 ? (
        <div className="plt-field">
          <span className="plt-field__label">
            {copy.photos} <span className="plt-field__optional">({fill(copy.photosMax, { n: num(maxPhotos) })})</span>
          </span>
          {photos.length ? (
            <ul className="plt-review__photos" aria-label={copy.photos}>
              {photos.map((p, i) => (
                <li key={p.key} className="plt-review__photo">
                  {p.id ? (
                    <>
                      <img src={p.url} alt={fill(copy.photoAlt, { n: num(i + 1) })} width={80} height={80} />
                      <button type="button" className="plt-link" onClick={() => setPhotos((before) => before.filter((o) => o.key !== p.key))}>
                        {copy.removePhoto}
                      </button>
                    </>
                  ) : (
                    <span role="status" className="plt-note">
                      {copy.uploading}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          ) : null}
          {photos.length < maxPhotos ? (
            <label className="plt-button plt-button--quiet plt-review__add">
              {copy.addPhoto}
              <input type="file" accept={TYPES.join(',')} multiple className="plt-sr-only" onChange={addPhotos} />
            </label>
          ) : null}
          {photoError || errors.photos ? <p className="plt-field-error">{photoError ?? errors.photos}</p> : null}
        </div>
      ) : null}

      {alert ? (
        <div role="alert" className="plt-alert">
          <p>{alert.text}</p>
          {alert.edit ? <a href={alert.edit}>{copy.editReview}</a> : null}
          {alert.signIn ? <a href={alert.signIn}>{copy.signIn}</a> : null}
        </div>
      ) : null}

      <button type="submit" className="plt-button plt-button--wide" disabled={sending || uploading || locked} aria-busy={sending || undefined}>
        {sending ? copy.sending : review ? copy.saveReview : copy.sendReview}
      </button>
      <ul className="plt-review__notes">
        {settings.requires_approval ? <li>{copy.approvalNote}</li> : null}
        <li>{settings.edit_days > 0 ? fill(copy.editDaysNote, { n: num(settings.edit_days) }) : copy.noEditNote}</li>
        {settings.reward_points > 0 ? <li>{fill(copy.rewardNote, { n: num(settings.reward_points) })}</li> : null}
      </ul>
    </form>
  )
}
