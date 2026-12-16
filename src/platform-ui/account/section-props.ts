import type { Account } from '@/core/contract/curated'
import type { Locale } from '@/core/shared/i18n'
import type { RequestContext } from '@/core/shared/http/request-context'
import type { AccountCopy } from './copy'

/** What every signed-in section gets: who asks, the session's token, and what to call when the server says 401. */
export type SectionProps = {
  ctx: RequestContext
  token: string
  locale: Locale
  copy: AccountCopy
  country: string
  onExpired: () => void
  /** The shopper as the server has them now (after the profile is saved). */
  onCustomer: (customer: Account) => void
}
