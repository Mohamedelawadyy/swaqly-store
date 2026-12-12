/** What every failed call becomes: the backend's envelope code, or `network` (status 0) when nothing came back. */
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly errors: Record<string, string[]> | null

  constructor(status: number, code: string, message: string, errors: Record<string, string[]> | null = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.errors = errors
  }
}
