'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { UnsubscribeState } from '@/core/contract/curated'
import { stopMarketing, unsubscribeState } from '@/core/modules/marketing/unsubscribe.api'
import { localizedHref, type Locale } from '@/core/shared/i18n'
import type { UnsubscribeCopy } from './copy'

/*
 * The unsubscribe page (spec 2026-12-16 §5). Opening the link only reads (a link preview must not unsubscribe); the
 * button stops marketing. Asked from the browser (the limit is per device). Nothing personal is shown: links get
 * forwarded.
 */

type Props = {
  apiUrl: string
  store: string
  storeName: string
  locale: Locale
  deviceId: string | null
  token: string
  copy: UnsubscribeCopy
}

type Phase =
  | { kind: 'loading' }
  | { kind: 'subscribed' }
  | { kind: 'done'; at: string | null }
  | { kind: 'already' }
  | { kind: 'invalid' }
  | { kind: 'failed'; message: string }

export function UnsubscribeView({ apiUrl, store, storeName, locale, deviceId, token, copy }: Props) {
  const [phase, setPhase] = useState<Phase>({ kind: 'loading' })
  const [stopping, setStopping] = useState(false)
  const [stopError, setStopError] = useState<string | null>(null)
  const busy = useRef(false)
  const ctx = useMemo(() => ({ apiUrl, store, locale, deviceId: deviceId ?? undefined }), [apiUrl, store, locale, deviceId])
  const home = localizedHref(locale, '/')
  const fill = (s: string) => s.replace('{store}', storeName)

  const read = useCallback(
    (signal?: AbortSignal) =>
      unsubscribeState(ctx, token, signal).then((result): Phase => {
        if (result.ok) return result.data.marketing_consent ? { kind: 'subscribed' } : { kind: 'already' }
        if (result.status === 404) return { kind: 'invalid' }
        return { kind: 'failed', message: result.status === 429 ? copy.tooMany : copy.failed }
      }),
    [ctx, token, copy],
  )

  useEffect(() => {
    const controller = new AbortController()
    void read(controller.signal).then((next) => {
      if (!controller.signal.aborted) setPhase(next)
    })
    return () => controller.abort()
  }, [read])

  async function stop() {
    if (busy.current) return
    busy.current = true
    setStopping(true)
    setStopError(null)
    const result = await stopMarketing(ctx, token)
    busy.current = false
    setStopping(false)
    if (result.ok) return setPhase(afterStop(result.data))
    if (result.status === 404) return setPhase({ kind: 'invalid' })
    setStopError(result.status === 429 ? copy.tooMany : copy.stopFailed)
  }

  const afterStop = (state: UnsubscribeState): Phase => (state.marketing_consent ? { kind: 'subscribed' } : { kind: 'done', at: state.marketing_consent_changed_at })
  const date = (iso: string | null) => {
    const d = iso ? new Date(iso) : null
    return d && !Number.isNaN(d.getTime()) ? new Intl.DateTimeFormat(locale, { dateStyle: 'long' }).format(d) : null
  }
  const back = (
    <a className="plt-button plt-button--quiet" href={home}>
      {copy.backToStore}
    </a>
  )

  let body: ReactNode
  switch (phase.kind) {
    case 'loading':
      body = (
        <p className="plt-note" role="status" data-plt-waiting="">
          {copy.loading}
        </p>
      )
      break
    case 'subscribed':
      body = (
        <>
          <p className="plt-unsub__lead">{fill(copy.subscribed)}</p>
          <ul className="plt-unsub__list">
            <li>{copy.noMore}</li>
            <li>{copy.ordersStill}</li>
          </ul>
          {stopError ? (
            <p role="alert" className="plt-alert">
              {stopError}
            </p>
          ) : null}
          <div className="plt-unsub__actions">
            <button type="button" className="plt-button" disabled={stopping} onClick={() => void stop()}>
              {copy.stop}
            </button>
            <a href={home}>{copy.keep}</a>
          </div>
          {stopping ? (
            <p className="plt-note" role="status">
              {copy.stopping}
            </p>
          ) : null}
        </>
      )
      break
    case 'done': {
      const at = date(phase.at)
      body = (
        <>
          <p className="plt-unsub__done" role="status">
            {fill(copy.done)}
          </p>
          {at ? <p className="plt-note">{copy.doneAt.replace('{date}', at)}</p> : null}
          <div className="plt-unsub__actions">{back}</div>
        </>
      )
      break
    }
    case 'already':
      body = (
        <>
          <p className="plt-unsub__done">{copy.already}</p>
          <div className="plt-unsub__actions">{back}</div>
        </>
      )
      break
    case 'invalid':
      body = (
        <>
          <p className="plt-unsub__done">{copy.invalid}</p>
          <p className="plt-note">{copy.invalidHint}</p>
          <div className="plt-unsub__actions">{back}</div>
        </>
      )
      break
    case 'failed':
      body = (
        <>
          <p role="alert" className="plt-alert">
            {phase.message}
          </p>
          <div className="plt-unsub__actions">
            <button
              type="button"
              className="plt-button"
              onClick={() => {
                setPhase({ kind: 'loading' })
                void read().then(setPhase)
              }}
            >
              {copy.retry}
            </button>
          </div>
        </>
      )
      break
  }

  return (
    <div className="plt-page plt-unsub">
      <h1 className="plt-cart__title">{copy.title}</h1>
      <div className="plt-unsub__card" aria-live="polite">
        {body}
      </div>
    </div>
  )
}
