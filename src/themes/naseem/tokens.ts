import { safe, type CssVars, type PlatformTokens, type StorefrontTheme } from '@/core'

/** Naseem's defaults: used whenever a setting is missing or not a valid value. */
const DEFAULTS = {
  primary: '#0F766E',
  accent: '#F59E0B',
  ink: '#10201C',
  bg: '#F6F8F7',
  radius: 12,
} as const

const CONTAINER = { narrow: '1080px', normal: '1280px', wide: '1440px' } as const
const DARK_TEXT = '#111827'
const LIGHT_TEXT = '#FFFFFF'

// ── colour maths (sRGB / WCAG / OKLab), kept here: only this theme needs it ──

type Rgb = [number, number, number]

const toRgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Rgb
const toHex = (rgb: Rgb) =>
  '#' +
  rgb
    .map((c) =>
      Math.round(Math.min(1, Math.max(0, c)) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')
    .toUpperCase()
const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const unlin = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)

function luminance(hex: string): number {
  const [r, g, b] = toRgb(hex).map(lin) as Rgb
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

function toOklab(hex: string): Rgb {
  const [r, g, b] = toRgb(hex).map(lin) as Rgb
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

function fromOklab([L, a, b]: Rgb): string {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return toHex(
    [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ].map(unlin) as Rgb,
  )
}

/** The colour, darkened in OKLab lightness until it reads at 4.5:1 on `bg`. */
function readableOn(color: string, bg: string): string {
  const lab = toOklab(color)
  let out = color
  while (contrastRatio(out, bg) < 4.5 && lab[0] > 0) {
    lab[0] -= 0.02
    out = fromOklab(lab)
  }
  return contrastRatio(out, bg) >= 4.5 ? out : DARK_TEXT
}

/** `amount` of `top` over `base`, in sRGB. */
function mix(top: string, base: string, amount: number): string {
  const a = toRgb(top)
  const b = toRgb(base)
  return toHex(a.map((c, i) => c * amount + (b[i] ?? 0) * (1 - amount)) as Rgb)
}

/**
 * The second stop of the brand gradient: the merchant's secondary colour. Text on primary must read on every point of
 * the gradient, so a secondary it would not read on is moved in OKLab lightness only (hue and chroma kept) — darker
 * under light text, lighter under dark text — until it does. If even that fails, the gradient falls back to primary
 * (a flat fill is better than an unreadable one).
 */
function gradientEnd(secondary: string, primary: string, onPrimary: string): string {
  const target = Math.min(4.5, contrastRatio(onPrimary, primary))
  if (contrastRatio(onPrimary, secondary) >= target) return secondary
  const lab = toOklab(secondary)
  const towards = onPrimary === LIGHT_TEXT ? -1 : 1
  for (let i = 0; i < 50; i++) {
    lab[0] += towards * 0.02
    if (lab[0] < 0 || lab[0] > 1) break
    const candidate = fromOklab(lab)
    if (contrastRatio(onPrimary, candidate) >= target) return candidate
  }
  return primary
}

export function naseemTokens(theme: StorefrontTheme): CssVars {
  const s = theme.settings
  const primary = safe.color(theme.brand?.color_primary?.value, DEFAULTS.primary)
  const accent = safe.color(s.color_secondary, DEFAULTS.accent)
  const ink = safe.color(s.color_text, DEFAULTS.ink)
  const bg = safe.color(s.color_background, DEFAULTS.bg)
  const container = safe.oneOf(s.container_width, ['narrow', 'normal', 'wide'] as const, 'normal')

  const onPrimary = contrastRatio(LIGHT_TEXT, primary) >= 4.5 ? LIGHT_TEXT : DARK_TEXT

  return {
    '--primary': primary,
    '--primary-2': gradientEnd(accent, primary, onPrimary),
    '--on-primary': onPrimary,
    '--accent': accent,
    '--on-accent': contrastRatio(DARK_TEXT, accent) >= contrastRatio(LIGHT_TEXT, accent) ? DARK_TEXT : LIGHT_TEXT,
    '--accent-text': readableOn(accent, bg),
    '--ink': ink,
    '--muted': readableOn(mix(ink, bg, 0.7), bg),
    '--bg': bg,
    '--surface': mix('#FFFFFF', bg, 0.6),
    '--soft': mix(primary, bg, 0.1),
    '--soft-2': mix(accent, bg, 0.16),
    '--line': mix(ink, bg, 0.12),
    '--r': safe.px(s.radius, 0, 32, DEFAULTS.radius),
    '--rl': safe.px(typeof s.radius === 'number' ? s.radius * 2 : undefined, 0, 48, DEFAULTS.radius * 2),
    '--container': CONTAINER[container],
  }
}

/** The first of these that reads at 4.5:1 on the surface; black or white always does. */
const DANGER = ['#B42318', '#FCA5A5', '#000000', '#FFFFFF']

/** Platform pages (the cart…) in Naseem's colours: taken from naseemTokens, so the two never disagree. */
export function naseemPlatformTokens(theme: StorefrontTheme): PlatformTokens {
  const t = naseemTokens(theme)
  const surface = t['--surface']!
  const danger =
    DANGER.find((c) => contrastRatio(c, surface) >= 4.5) ??
    DANGER.reduce((a, b) => (contrastRatio(a, surface) >= contrastRatio(b, surface) ? a : b))
  return {
    '--plt-bg': t['--bg'],
    '--plt-surface': surface,
    '--plt-text': t['--ink'],
    '--plt-muted': t['--muted'],
    '--plt-line': t['--line'],
    '--plt-primary': t['--primary'],
    '--plt-primary-2': t['--primary-2'],
    '--plt-on-primary': t['--on-primary'],
    '--plt-danger': danger,
    '--plt-radius': t['--r'],
    '--plt-font': 'var(--font-sans)',
  }
}
