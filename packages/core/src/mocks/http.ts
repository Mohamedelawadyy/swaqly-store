import { HttpResponse } from 'msw'

/** The backend's envelope, for the modules' mock handlers. */
export const ok = (data: unknown, status = 200) =>
  HttpResponse.json({ success: true, message: 'ok', data, errors: null, code: null }, { status })

export const fail = (status: number, code: string) =>
  HttpResponse.json({ success: false, message: code, data: null, errors: null, code }, { status })

/** Any API host: the dev server and the tests point at different ones. */
export const apiUrl = (path: string) => `*/storefront${path}`
