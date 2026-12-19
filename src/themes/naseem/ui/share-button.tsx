'use client'

import { useEffect, useState } from 'react'

/** The phone's share sheet when there is one; otherwise copies the page's link. */
export function ShareButton({ title, labels }: { title: string; labels: { share: string; linkCopied: string } }) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 3000)
    return () => clearTimeout(timer)
  }, [copied])

  async function share() {
    const url = location.href
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, url })
      } catch {
        // The shopper closed the sheet: nothing to say.
      }
      return
    }
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
    } catch {
      // No clipboard either: the address bar still has the link.
    }
  }

  return (
    <div className="nsm:flex nsm:items-center nsm:gap-3">
      <button type="button" onClick={share} className="nsm:min-h-11 nsm:text-sm nsm:font-bold nsm:text-primary nsm:underline">
        {labels.share}
      </button>
      <span aria-live="polite" className="nsm:text-sm nsm:text-muted">
        {copied ? labels.linkCopied : null}
      </span>
    </div>
  )
}
