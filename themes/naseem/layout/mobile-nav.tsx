'use client'

import { Dialog } from 'radix-ui'

interface MobileNavProps {
  label: string
  closeLabel: string
  links: Array<{ href: string; label: string }>
}

/** The phone menu: a side sheet (Radix Dialog, the base of shadcn's Sheet), shown under the nav breakpoint only. */
export function MobileNav({ label, closeLabel, links }: MobileNavProps) {
  return (
    <Dialog.Root>
      <Dialog.Trigger
        aria-label={label}
        className="nsm:grid nsm:size-11 nsm:place-items-center nsm:rounded-theme nsm:border nsm:border-line nsm:nav:hidden"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="nsm:fixed nsm:inset-0 nsm:z-40 nsm:bg-black/40" />
        <Dialog.Content className="nsm:fixed nsm:inset-y-0 nsm:start-0 nsm:z-50 nsm:flex nsm:w-[min(20rem,85vw)] nsm:flex-col nsm:gap-2 nsm:bg-surface nsm:p-5 nsm:text-ink nsm:shadow-xl">
          <div className="nsm:mb-2 nsm:flex nsm:items-center nsm:justify-between">
            <Dialog.Title className="nsm:text-lg nsm:font-bold">{label}</Dialog.Title>
            <Dialog.Close aria-label={closeLabel} className="nsm:grid nsm:size-11 nsm:place-items-center nsm:rounded-theme">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </Dialog.Close>
          </div>
          <Dialog.Description className="nsm:sr-only">{label}</Dialog.Description>
          <nav aria-label={label}>
            <ul className="nsm:flex nsm:flex-col">
              {links.map((link) => (
                <li key={link.href}>
                  <a href={link.href} className="nsm:flex nsm:min-h-12 nsm:items-center nsm:border-b nsm:border-line nsm:font-medium">
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
