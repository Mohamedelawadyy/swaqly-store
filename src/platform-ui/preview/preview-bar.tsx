import type { Locale } from '@/core/shared/i18n'
import { previewCopy } from './copy'
import { ForgetPreview } from './forget-preview'

/**
 * The bar's own quiet colours, so it never reads as part of the theme. Inline and drawn only in a preview: theme pages
 * do not load platform.css, and a shopper's page must not grow by a single byte for this.
 */
const STYLE = `.plt-preview {
  position: sticky;
  top: 0;
  z-index: 60;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.5rem 1rem;
  padding: 0.5rem 1rem;
  background: #1f2937;
  color: #ffffff;
  font-family: var(--plt-font, system-ui, sans-serif);
  font-size: 0.875rem;
  line-height: 1.4;
}
.plt-preview--invalid,
.plt-preview--failed {
  background: #7a2e0e;
}
.plt-preview__text {
  margin: 0;
}
.plt-preview form {
  margin: 0;
}
.plt-preview__leave {
  min-height: 2.25rem;
  padding: 0.25rem 0.875rem;
  border: 1px solid rgb(255 255 255 / 0.6);
  border-radius: 999px;
  background: transparent;
  color: inherit;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.plt-preview__leave:hover {
  background: rgb(255 255 255 / 0.12);
}
.plt-preview__leave:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
}`

/** What the merchant is looking at (frontend guide 20.15, 20.24). */
export type PreviewState =
  | { kind: 'store_theme' }
  | { kind: 'catalog_version'; name: string; version: string }
  | { kind: 'invalid' }
  | { kind: 'failed' }

/**
 * The bar above a previewed store. Leaving is a plain form (POST /api/preview drops the cookie and comes back here),
 * so it works without JavaScript; the only script is the one that drops an expired link's cookie by itself.
 */
export function PreviewBar({ state, locale }: { state: PreviewState; locale: Locale }) {
  const copy = previewCopy(locale)
  const text =
    state.kind === 'store_theme'
      ? copy.draft
      : state.kind === 'catalog_version'
        ? copy.catalog.replace('{name}', state.name).replace('{version}', state.version)
        : state.kind === 'invalid'
          ? copy.invalid
          : copy.failed
  return (
    <section
      className={`plt-preview plt-preview--${state.kind}`}
      aria-label={copy.region}
      dir={locale === 'en' ? 'ltr' : 'rtl'}
    >
      <p className="plt-preview__text" role="status">
        {text}
      </p>
      <form method="post" action="/api/preview">
        <button type="submit" className="plt-preview__leave">
          {copy.leave}
        </button>
      </form>
      {state.kind === 'invalid' ? <ForgetPreview /> : null}
      <style href="plt-preview" precedence="platform">
        {STYLE}
      </style>
    </section>
  )
}
