/** The API contract, generated from docs/ (pnpm contract:gen). Import types from here, never from the generated files. */
export type { paths } from './schema'
export type {
  Bilingual,
  CartLine,
  Category,
  PublicStore,
  Quote,
  StorefrontFilter,
  StorefrontProduct,
  StorefrontRender,
  StorefrontRenderData,
  StorefrontRenderType,
  StorefrontRevalidateBody,
  StorefrontTheme,
  ThemeLinkValue,
  ThemeMediaEntry,
  ThemeSettingValues,
  MediaRef,
} from './curated'
export {
  isProductEntity,
  isQuoteLive,
  type ProductEntity,
  type PurchaseBlock,
  type QuoteLive,
  type QuoteRemaining,
  type StorefrontProductLive,
} from './live-extensions'
