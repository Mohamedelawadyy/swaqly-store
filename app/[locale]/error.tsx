'use client'

/** Last resort when a page fails in a way the store pages do not catch: a plain message, never Next's crash screen. */
export default function StoreError({ reset }: { error: Error; reset: () => void }) {
  const en = typeof document !== 'undefined' && document.documentElement.lang === 'en'
  return (
    <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '2rem', fontFamily: 'system-ui, sans-serif', textAlign: 'center' }}>
      <div>
        <h1 style={{ fontSize: '1.5rem', margin: '0 0 1rem' }}>{en ? 'Something went wrong' : 'حصلت مشكلة'}</h1>
        <button type="button" onClick={reset} style={{ minHeight: 44, padding: '0 1.25rem' }}>
          {en ? 'Try again' : 'جرّب تاني'}
        </button>
      </div>
    </main>
  )
}
