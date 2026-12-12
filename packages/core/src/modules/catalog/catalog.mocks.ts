import { http, type HttpHandler } from 'msw'
import categories from '../../../test/fixtures/categories.demo.json'
import { apiUrl, ok } from '../../mocks/http'

/** The demo store's real categories (test/fixtures). */
export const catalogHandlers: HttpHandler[] = [http.get(apiUrl('/categories'), () => ok(categories))]
