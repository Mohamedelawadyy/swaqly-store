import { HttpResponse } from 'msw'

/**
 * The mock preview tokens (frontend guide 20.15, 20.24), sent as X-Preview-Token:
 * - theme: a library theme's drafts (primary colour #7C3AED)
 * - catalog: a catalogue version not added yet (2.0.0)
 * - expired: 401 preview_token_invalid, reason expired; any other token: reason unknown
 */
export const MOCK_PREVIEW = {
  theme: 'pv1.demo.theme.sig',
  catalog: 'pv1.demo.catalog.sig',
  expired: 'pv1.demo.expired.sig',
} as const

export const MOCK_DRAFT_PRIMARY = '#7C3AED'

export type MockPreviewKind = 'store_theme' | 'catalog_version'

/** null without a preview, the kind for a good token, or the 401 the backend gives a bad one. */
export function mockPreview(request: Request): null | { kind: MockPreviewKind } | { refused: Response } {
  const token = request.headers.get('X-Preview-Token')
  if (token === null) return null
  if (token === MOCK_PREVIEW.theme) return { kind: 'store_theme' }
  if (token === MOCK_PREVIEW.catalog) return { kind: 'catalog_version' }
  const reason = token === MOCK_PREVIEW.expired ? 'expired' : 'unknown'
  return {
    refused: HttpResponse.json(
      {
        success: false,
        message: 'preview_token_invalid',
        data: null,
        errors: { reason: [reason] },
        code: 'preview_token_invalid',
      },
      { status: 401 },
    ),
  }
}
