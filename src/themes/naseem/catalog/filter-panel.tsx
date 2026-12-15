'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'

const WIDE = '(min-width: 52rem)'

/**
 * The filters (spec §8): in place on wide screens; on phones, a «filter · n» button that opens them in a sheet from the
 * bottom. The sheet is a modal <dialog>: Escape and × close it, and focus returns to the button. Before scripts run, CSS
 * alone picks the button or the form, so a phone never sees the whole form drawn above the grid and then collapse.
 */
export function FilterPanel({
  buttonLabel,
  title,
  closeLabel,
  children,
}: {
  buttonLabel: string
  title: string
  closeLabel: string
  children: ReactNode
}) {
  const [mode, setMode] = useState<'unknown' | 'sheet' | 'wide'>('unknown')
  const dialog = useRef<HTMLDialogElement>(null)
  const button = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia(WIDE)
    const apply = () => setMode(mq.matches ? 'wide' : 'sheet')
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [])

  if (mode === 'wide') return <>{children}</>
  return (
    <>
      <button
        ref={button}
        type="button"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
        className="nsm:inline-flex nsm:nav:hidden nsm:min-h-11 nsm:items-center nsm:gap-2 nsm:rounded-full nsm:border nsm:border-line nsm:bg-surface nsm:px-5 nsm:font-semibold nsm:shadow-soft"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <path d="M4 6h16M7 12h10M10 18h4" />
        </svg>
        {buttonLabel}
      </button>
      {mode === 'unknown' ? <div className="nsm:hidden nsm:nav:block">{children}</div> : null}
      {mode === 'sheet' ? (
        <dialog
          ref={dialog}
          aria-label={title}
          onClose={() => button.current?.focus()}
          className="nsm:m-0 nsm:mt-auto nsm:max-h-[85dvh] nsm:w-full nsm:max-w-none nsm:overflow-y-auto nsm:rounded-t-theme-l nsm:bg-surface nsm:p-5 nsm:text-ink nsm:shadow-lift nsm:backdrop:bg-ink/40"
        >
          <div className="nsm:mb-4 nsm:flex nsm:items-center nsm:justify-between">
            <h2 className="nsm:text-lg nsm:font-bold">{title}</h2>
            <button
              type="button"
              aria-label={closeLabel}
              onClick={() => dialog.current?.close()}
              className="nsm:grid nsm:size-11 nsm:place-items-center nsm:rounded-theme nsm:border nsm:border-line"
            >
              <span aria-hidden="true">×</span>
            </button>
          </div>
          {children}
        </dialog>
      ) : null}
    </>
  )
}
