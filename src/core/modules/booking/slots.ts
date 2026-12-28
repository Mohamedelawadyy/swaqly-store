/**
 * A services store books a time instead of a cart (business-types §66.2): the days and starts come from the booking API
 * (services.ts); this only says which stores book.
 */
export function isServices(store: { blueprint?: string | null }): boolean {
  return store.blueprint === 'services'
}

/** A store that books services: its blueprint, or the bookings capability switched on (business-types §66). */
export function takesBookings(store: { blueprint?: string | null; capabilities?: Partial<Record<string, string>> | null }): boolean {
  return isServices(store) || store.capabilities?.bookings === 'on'
}
