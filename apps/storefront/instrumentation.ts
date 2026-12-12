/** API_MOCKING=true: the backend is answered from the demo fixtures (development and e2e only). */
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs' && process.env.API_MOCKING === 'true') {
    const { server } = await import('./mocks/server')
    server.listen({ onUnhandledFrame: 'bypass' })
    console.log('[storefront] API mocking on')
  }
}
