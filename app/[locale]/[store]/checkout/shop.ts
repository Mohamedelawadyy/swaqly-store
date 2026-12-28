import type { PublicStore } from '@/core/contract'
import { readCheckoutForm } from '@/core/contract/live-extensions'
import type { Locale } from '@/core/shared/i18n'
import type { CheckoutShop } from '@/platform-ui/checkout/checkout-view'

/** newsletter.consent_text is sent by the backend but not typed in curated.ts. */
function consentText(store: PublicStore, locale: Locale): string | null {
  const newsletter = (
    store as unknown as { newsletter?: { state?: string; consent_text?: Record<string, string | null> } }
  ).newsletter
  if (!newsletter || newsletter.state === 'off') return null
  return newsletter.consent_text?.[locale] || null
}

/** What the checkout (and /book) needs from the store, as plain data for the client island. */
export function shopOf(store: PublicStore, locale: Locale): CheckoutShop {
  return {
    name: store.name,
    country: store.country,
    acceptingOrders: store.accepting_orders !== false,
    holiday: {
      stopOrders: !!store.holiday?.active && !!store.holiday.stop_orders,
      until: store.holiday?.until ?? null,
      message: store.holiday?.message_text ?? null,
    },
    whatsapp: store.contact?.whatsapp ?? null,
    consentText: consentText(store, locale),
    checkoutForm: readCheckoutForm(store),
    checkoutFields: Array.isArray(store.checkout_fields) ? store.checkout_fields : [],
    // A backend without capabilities: coupons stay on, as before.
    coupons: store.capabilities?.coupons !== 'off',
    // A menu store asks for a delivery time (backend reply 2026-12-25 §5.3).
    slots: store.slots?.mode === 'required' && Array.isArray(store.slots.dates) ? { dates: store.slots.dates } : null,
    // The bot check (reply §1.6): a backend without order_protection asks for no token.
    botCheck: store.order_protection?.bot_check === 'on',
  }
}
