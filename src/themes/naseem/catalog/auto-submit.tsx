'use client'

import { useEffect, useRef } from 'react'

const WIDE = '(min-width: 52rem)'
/** The control a change submitted, so focus can go back to it once the new page is up (the page reloads). */
const FOCUS = 'nsm:catalog-focus'

type Changed = { path: string; name: string; value: string }

function refocus(form: HTMLFormElement) {
  let changed: Changed | null = null
  try {
    changed = JSON.parse(sessionStorage.getItem(FOCUS) ?? 'null') as Changed | null
  } catch {
    changed = null
  }
  if (!changed) return
  if (changed.path !== window.location.pathname) return sessionStorage.removeItem(FOCUS)
  const target = [...form.elements].find(
    (el): el is HTMLInputElement | HTMLSelectElement =>
      (el instanceof HTMLInputElement || el instanceof HTMLSelectElement) &&
      el.name === changed.name &&
      (!(el instanceof HTMLInputElement) ||
        (el.type !== 'checkbox' && el.type !== 'radio') ||
        el.value === changed.value),
  )
  if (!target) return
  sessionStorage.removeItem(FOCUS)
  target.focus()
}

function remember(target: EventTarget | null) {
  if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement) || target.name === '') return
  try {
    sessionStorage.setItem(
      FOCUS,
      JSON.stringify({ path: window.location.pathname, name: target.name, value: target.value } satisfies Changed),
    )
  } catch {
    // Storage off: the page still works, focus just starts at the top.
  }
}

/**
 * Put inside a GET form. Leaves empty values out of the address (no "sort=&rating="), and, when `always` (the sort) or
 * on a wide screen (the filters beside the grid), submits on every change and hides the form's own button. On a phone
 * the filters wait for their button, inside the sheet. After an automatic submit, focus goes back to the changed control.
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
    refocus(form)

    const onChange = (e: Event) => {
      if (!auto()) return
      remember(e.target)
      form.requestSubmit()
    }
    const onSubmit = () => {
      const empty = [...form.elements].filter(
        (el): el is HTMLInputElement | HTMLSelectElement =>
          (el instanceof HTMLInputElement || el instanceof HTMLSelectElement) &&
          el.name !== '' &&
          !el.disabled &&
          el.value === '' &&
          (!(el instanceof HTMLInputElement) || el.type !== 'radio' || el.checked),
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
