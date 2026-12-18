'use client'

import { useEffect } from 'react'

/** An expired or revoked preview link: drop the cookie once, so the next page is simply the published store. */
export function ForgetPreview() {
  useEffect(() => {
    void fetch('/api/preview?quiet=1', { method: 'POST' }).catch(() => undefined)
  }, [])
  return null
}
