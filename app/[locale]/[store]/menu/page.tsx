import { isRestaurant, menuSections } from '@/core'
import { loadMenu, loadStoreBundle } from '@/lib/data'
import { localeParam } from '@/lib/locale-param'
import { loadTheme } from '@/themes/registry'
import { ThemeMissing } from '../theme-missing'

/** Blocking, like the store layout: the page is rendered before the first byte, not streamed in hidden. */
export const instant = false

type Params = Promise<{ locale: string; store: string }>

const title = { ar: 'المنيو — {store}', en: 'Menu — {store}' }

/**
 * A restaurant's menu (spec 2026-12-22): every product grouped by category, drawn by the theme. Any other store, or a
 * theme without a menu, has no such page.
 */
export default function MenuPage({ params }: { params: Params }) {
  return <MenuContent params={params} />
}

async function MenuContent({ params }: { params: Params }) {
  const { locale: raw, store: rawStore } = await params
  const locale = localeParam(raw)
  const store = decodeURIComponent(rawStore)
  const bundle = await loadStoreBundle(store, locale)
  // An unknown or closed store: the layout shows the platform's page instead.
  if (!bundle.ok) return null
  const { store: info, theme, categories } = bundle.value
  const mod = await loadTheme(theme.theme.key)
  const Menu = mod.menu
  if (!isRestaurant(info) || !Menu) return <ThemeMissing mod={mod} store={info} locale={locale} />
  const menu = await loadMenu(store, locale)
  return (
    <>
      <title>{title[locale].replace('{store}', info.name)}</title>
      <Menu store={info} locale={locale} sections={menu.ok ? menuSections(categories, menu.value, locale) : null} />
    </>
  )
}
