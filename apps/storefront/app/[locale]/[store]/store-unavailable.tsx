import type { Locale } from '@souqly/core'
import type { StoreProblem } from '../../../lib/store-errors'

const copy: Record<StoreProblem, Record<Locale, { title: string; body: string }>> = {
  store_not_found: {
    ar: { title: 'المتجر غير موجود', body: 'اتأكد من العنوان وجرّب تاني.' },
    en: { title: 'Store not found', body: 'Check the address and try again.' },
  },
  unavailable: {
    ar: { title: 'المتجر غير متاح حاليًا', body: 'جرّب تاني بعد شوية.' },
    en: { title: 'This store is currently unavailable', body: 'Please try again shortly.' },
  },
}

/** The platform's own page, with no theme (there is no store to take one from): never indexed. */
export function StoreUnavailable({ problem, locale }: { problem: StoreProblem; locale: Locale }) {
  const { title, body } = copy[problem][locale]
  return (
    <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '2rem', fontFamily: 'system-ui, sans-serif', textAlign: 'center' }}>
      <meta name="robots" content="noindex" />
      <title>{title}</title>
      <div>
        <h1 style={{ fontSize: '1.5rem', margin: '0 0 .5rem' }}>{title}</h1>
        <p style={{ margin: 0, color: '#555' }}>{body}</p>
      </div>
    </main>
  )
}
