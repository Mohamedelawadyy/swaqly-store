import type { ReactNode } from 'react'
import type {
  Category,
  ProductEntity,
  PublicStore,
  StorefrontRender,
  StorefrontRenderData,
  StorefrontRenderType,
  StorefrontTheme,
  ThemeMediaEntry,
} from '../contract'
import type { CatalogListing } from '../modules/catalog/catalog.types'
import type { MenuSection } from '../modules/catalog/menu'
import type { Locale } from '../shared/i18n'
import type { CssVars } from './css-vars'
import type { PlatformTokens } from './platform-tokens'
import type { ThemeSection } from './document'

/** What every section component gets: its own document entry and the answer it came from. */
export interface SectionProps<S = Record<string, unknown>> {
  section: ThemeSection & { settings: S }
  data: StorefrontRenderData
  media: Record<string, ThemeMediaEntry>
  store: PublicStore
  locale: Locale
  /** What the page is about (the product, category or page); given by templates that have one. */
  entity?: StorefrontRender['entity'] | ProductEntity
  /** Top-level categories for navigation: given to header and footer sections only. */
  nav?: Category[]
  /** For islands that call the API from the browser (a rental's dates and quote): the product page's sections. */
  browser?: { apiUrl: string; store: string; deviceId: string | null }
}

export type SectionComponent = (props: SectionProps<any>) => ReactNode

export interface TemplateProps {
  render: StorefrontRender
  store: PublicStore
  locale: Locale
  /** GET /storefront/categories, active ones (crumbs and sub-category chips). Given to every template. */
  categories?: Category[]
  /** The products list: category and search pages only (the app loads it from the URL). */
  listing?: CatalogListing
  /** For islands that call the API from the browser ("show more", reviews, a rental's dates): category, search and product pages. */
  browser?: { apiUrl: string; store: string; deviceId: string | null }
}

/** A restaurant's /menu page (spec 2026-12-22). */
export interface MenuProps {
  store: PublicStore
  locale: Locale
  /** The menu's groups, in order; null when the products could not be loaded. */
  sections: MenuSection[] | null
}

export interface LayoutProps {
  theme: StorefrontTheme
  store: PublicStore
  /** GET /storefront/categories, active ones; the layout picks the top level. */
  categories: Category[]
  locale: Locale
  children: ReactNode
}

/** A theme, as the storefront app sees it (spec §6). One per backend theme key. */
export interface ThemeModule {
  /** The backend's theme key, e.g. "souqly-basic". */
  key: string
  stylesheet: { href: string }
  tokens(theme: StorefrontTheme): CssVars
  /** The --plt-* variables platform pages (the cart…) are drawn with, from this theme's settings. */
  platformTokens(theme: StorefrontTheme): PlatformTokens
  fontPreloads(theme: StorefrontTheme): { href: string; type: string }[]
  Layout: (props: LayoutProps) => ReactNode
  templates: Partial<Record<StorefrontRenderType, (props: TemplateProps) => ReactNode>>
  /** A restaurant's /menu page; a theme without it has none (404). */
  menu?: (props: MenuProps) => ReactNode
  /** Keyed "type@version", e.g. "hero@1". */
  sections: Record<string, SectionComponent>
}

/** The part of a theme every page's layout needs; the store layout loads only this (shell-registry). */
export type ThemeShell = Omit<ThemeModule, 'templates' | 'sections'>
