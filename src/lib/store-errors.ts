export type StoreProblem = 'store_not_found' | 'unavailable'

/**
 * An ApiError by its fields, not its class: one thrown inside a 'use cache' function reaches the component as a
 * copy, and `instanceof` fails on it.
 */
function apiFields(error: unknown): { status: number; code: string } | null {
  if (typeof error !== 'object' || error === null) return null
  const { name, status, code } = error as { name?: unknown; status?: unknown; code?: unknown }
  return name === 'ApiError' && typeof status === 'number' && typeof code === 'string' ? { status, code } : null
}

/**
 * The backend's answers for a store that cannot be shown (README: 404 store_not_found, 403 store_suspended,
 * 410 store_closed, 503 store_unavailable) and an outage (network, 5xx). Anything else is a bug: rethrown.
 */
export function storeProblem(error: unknown): StoreProblem {
  const api = apiFields(error)
  if (!api) throw error
  if (api.status === 404 && api.code === 'store_not_found') return 'store_not_found'
  if (api.status === 0 || api.status === 403 || api.status === 410 || api.status >= 500) return 'unavailable'
  throw error
}
