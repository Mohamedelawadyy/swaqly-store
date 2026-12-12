import { setupServer } from 'msw/node'
import { handlers } from './handlers'

/** The mock backend in Node: the storefront's dev server and e2e run (instrumentation.ts), and tests. */
export const server = setupServer(...handlers)
