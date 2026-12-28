'use client'

import { useEffect, useState } from 'react'
import type { CheckoutFormToken } from '@/core/contract/curated'
import { fetchFormToken, type BotFields, type CallResult } from '@/core/modules/checkout'
import type { RequestContext } from '@/core/shared/http/request-context'

/*
 * The bot check's form token (backend reply 2026-12-25 §1.6, F-12). Taken when the form opens; a request goes with it no
 * sooner than usable_from, and a new one is taken once it expired or passed max_uses. The times are read against this
 * browser's clock from when the token arrived (issued_at → usable_from / expires_at), so a wrong clock changes nothing.
 * The hidden field website goes empty with every request, whatever the store's mode.
 */

type Held = { token: string; readyAt: number; expiresAt: number; maxUses: number; uses: number }

/** A token this close to its end is not sent: the request could reach the server after it. */
const EXPIRY_MARGIN_MS = 30_000

export type FormTokenDeps = {
  fetch: () => Promise<CallResult<CheckoutFormToken>>
  now?: () => number
  sleep?: (ms: number) => Promise<void>
}

export class FormTokenKeeper {
  private held: Held | null = null
  private loading: Promise<Held | null> | null = null
  private readonly now: () => number
  private readonly sleep: (ms: number) => Promise<void>

  constructor(
    private readonly on: boolean,
    private readonly deps: FormTokenDeps,
  ) {
    this.now = deps.now ?? Date.now
    this.sleep = deps.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)))
  }

  /** When the form opens: take a token ahead (nothing while the check is off). */
  start(): void {
    if (this.on && !this.held && !this.loading) void this.load()
  }

  /**
   * The fields for one request. While the check is on: a fresh token when the one held expired or was used up, then the
   * wait until it may be sent. Without a token (the call failed) the request still goes: the server says what it says.
   */
  async take(): Promise<BotFields> {
    if (!this.on) return { website: '' }
    let held = this.held
    if (!held || this.spent(held)) {
      this.held = null
      held = await (this.loading ?? this.load())
    }
    if (!held) return { website: '' }
    const wait = held.readyAt - this.now()
    if (wait > 0) await this.sleep(wait)
    held.uses += 1
    return { form_token: held.token, website: '' }
  }

  /** After order_not_accepted: the token may be the reason; the next request takes a new one. */
  forget(): void {
    this.held = null
  }

  private spent(held: Held) {
    return held.uses >= held.maxUses || this.now() >= held.expiresAt - EXPIRY_MARGIN_MS
  }

  private load(): Promise<Held | null> {
    const asked = this.now()
    this.loading = this.deps
      .fetch()
      .then((result) => {
        if (!result.ok) return null
        const t = result.data
        const issued = Date.parse(t.issued_at)
        const span = (iso: string) => {
          const ms = Date.parse(iso) - issued
          return Number.isFinite(ms) ? Math.max(0, ms) : 0
        }
        // From when it was asked for: the token is never sent sooner than the server allows.
        const held: Held = {
          token: t.form_token,
          readyAt: asked + span(t.usable_from),
          expiresAt: asked + (span(t.expires_at) || 60 * 60_000),
          maxUses: Math.max(1, t.max_uses),
          uses: 0,
        }
        this.held = held
        return held
      })
      .finally(() => {
        this.loading = null
      })
    return this.loading
  }
}

/** One keeper per form (the page's store and context do not change), started when it mounts. on: order_protection.bot_check. */
export function useFormToken(ctx: RequestContext, on: boolean): FormTokenKeeper {
  const [keeper] = useState(() => new FormTokenKeeper(on, { fetch: () => fetchFormToken(ctx) }))
  useEffect(() => keeper.start(), [keeper])
  return keeper
}
