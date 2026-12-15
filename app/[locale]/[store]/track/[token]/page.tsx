import { redirect } from 'next/navigation'
import { Suspense } from 'react'
import { localizedHref } from '@/core/shared/i18n'
import { localeParam } from '@/lib/locale-param'

type Params = Promise<{ locale: string; store: string; token: string }>
type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>

/** The short tracking link (/track/{token}, as sent in messages) opens the order page, query kept. */
export default function TrackRedirect({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  return (
    <Suspense fallback={null}>
      <Go params={params} searchParams={searchParams} />
    </Suspense>
  )
}

async function Go({ params, searchParams }: { params: Params; searchParams: SearchParams }): Promise<never> {
  const [{ locale, token }, query] = await Promise.all([params, searchParams])
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    for (const v of Array.isArray(value) ? value : value === undefined ? [] : [value]) search.append(key, v)
  }
  const qs = search.toString()
  redirect(`${localizedHref(localeParam(locale), `/orders/track/${token}`)}${qs ? `?${qs}` : ''}`)
}
