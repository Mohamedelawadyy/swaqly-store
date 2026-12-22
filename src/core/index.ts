/**
 * What themes and the app use from core. Shared helpers and the theme contract live here; the backend calls are in
 * their modules (@/core/modules/<name>), so a theme's client code never pulls them in by accident.
 */
export { ApiError, type RequestContext } from './shared/http'
export * from './shared/i18n'
export * from './shared/money'
export * from './shared/links'
export * from './shared/storage'
export * from './modules/catalog/catalog.rules'
export * from './modules/catalog/catalog.query'
export * from './modules/catalog/menu'
export * from './modules/booking'
export type * from './modules/catalog/catalog.types'
export * from './modules/cart'
export * from './theme-contract/css-vars'
export * from './theme-contract/document'
export * from './theme-contract/platform-tokens'
export type * from './theme-contract/module'
export * from './theme-contract/render-sections'
export type * from './contract'
export { isProductEntity } from './contract/live-extensions'
