'use client'

import { useEffect, useRef } from 'react'

const WIDE = '(min-width: 52rem)'

/**
 * Put inside a GET form. Leaves empty values out of the address (no "sort=&rating="), and, when `always` (the sort) or
 * on a wide screen (the filters beside the grid), submits on every change and hides the form's own button. On a phone
 * the filters wait for their button, inside the sheet.
 */
export function AutoSubmit({ always }: { always: boolean }) {
  const marker = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const form = marker.current?.closest('form')
    if (!form || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia(WIDE)
    const auto = () => always || mq.matches
    const apply = form.querySelector<HTMLElement>('[data-catalog-apply]')
    const showButton = () => {
      if (apply) apply.hidden = auto()
    }
    showButton()

    const onChange = () => {
      if (auto()) form.requestSubmit()
    }
    const onSubmit = () => {
      const empty = [...form.elements].filter(
        (el): el is HTMLInputElement | HTMLSelectElement =>
          (el instanceof HTMLInputElement || el instanceof HTMLSelectElement) && el.name !== '' && !el.disabled && el.value === '' && (!(el instanceof HTMLInputElement) || el.type !== 'radio' || el.checked),
      )
      for (const el of empty) el.disabled = true
      // Back to the page from history: the inputs must work again.
      setTimeout(() => empty.forEach((el) => (el.disabled = false)), 0)
    }
    form.addEventListener('change', onChange)
    form.addEventListener('submit', onSubmit)
    mq.addEventListener('change', showButton)
    return () => {
      form.removeEventListener('change', onChange)
      form.removeEventListener('submit', onSubmit)
      mq.removeEventListener('change', showButton)
    }
  }, [always])

  return <span ref={marker} hidden />
}
