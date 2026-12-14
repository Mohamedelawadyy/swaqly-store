/**
 * What platform pages (cart, later checkout and account) are styled with. Every theme fills these from its own
 * settings through ThemeModule.platformTokens, so a platform page looks like the store without knowing the theme.
 * The platform CSS has a neutral fallback for each, so a theme that leaves one out still draws a usable page.
 */
export const PLATFORM_TOKEN_NAMES = [
  '--plt-bg',
  '--plt-surface',
  '--plt-text',
  '--plt-muted',
  '--plt-line',
  '--plt-primary',
  /** The brand gradient's second stop. Text in --plt-on-primary must read on it as on --plt-primary; falls back to --plt-primary (a flat fill). */
  '--plt-primary-2',
  '--plt-on-primary',
  '--plt-danger',
  '--plt-radius',
  '--plt-font',
] as const

export type PlatformTokenName = (typeof PLATFORM_TOKEN_NAMES)[number]
export type PlatformTokens = Partial<Record<PlatformTokenName, string>>
