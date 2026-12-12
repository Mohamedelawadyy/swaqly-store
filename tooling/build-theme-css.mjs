#!/usr/bin/env node
// One stylesheet per theme (spec §8): Tailwind v4 compiled from the theme's own folder only, minified, hashed, and
// written to public/themes/<key>/<hash>.css with the theme's fonts beside it. The layout links the published theme's
// file only, so no theme ever ships another theme's CSS.
//   node tooling/build-theme-css.mjs                       every theme in src/themes
//   node tooling/build-theme-css.mjs src/themes/naseem     one theme
import { compile, optimize } from '@tailwindcss/node'
import { Scanner } from '@tailwindcss/oxide'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DEFAULT_PUBLIC = path.join(ROOT, 'public')
const THEMES = path.join(ROOT, 'src', 'themes')

/** @param {{ themeDir: string, publicDir?: string }} options */
export async function buildThemeCss({ themeDir, publicDir = DEFAULT_PUBLIC }) {
  const manifest = JSON.parse(fs.readFileSync(path.join(themeDir, 'manifest.json'), 'utf8'))
  const key = manifest.theme
  if (!/^[a-z0-9-]+$/.test(key)) throw new Error(`bad theme key in manifest: ${key}`)

  const entry = path.join(themeDir, 'styles', 'theme.css')
  const compiler = await compile(fs.readFileSync(entry, 'utf8'), {
    base: path.dirname(entry),
    onDependency: () => {},
    // Themes live anywhere (tests use a temp folder): tailwindcss always resolves from this workspace.
    customCssResolver: async (id) => (id === 'tailwindcss' ? require.resolve('tailwindcss/index.css') : undefined),
  })
  const scanner = new Scanner({
    sources: compiler.sources
      .filter((s) => !s.negated)
      .map((s) => ({ base: s.base, pattern: s.pattern, negated: false }))
      .concat([{ base: path.resolve(themeDir, 'node_modules'), pattern: '**/*', negated: true }]),
  })
  const built = compiler.build(scanner.scan())
  const { code } = optimize(built, { minify: true })
  // The source points at ../fonts/; the output sits beside its fonts/ folder.
  const css = code.replaceAll('../fonts/', 'fonts/')

  const hash = crypto.createHash('sha256').update(css).digest('hex').slice(0, 8)
  const outDir = path.join(publicDir, 'themes', key)
  fs.rmSync(outDir, { recursive: true, force: true })
  fs.mkdirSync(outDir, { recursive: true })
  const file = path.join(outDir, `${hash}.css`)
  fs.writeFileSync(file, css)

  const fontsDir = path.join(themeDir, 'fonts')
  if (fs.existsSync(fontsDir)) fs.cpSync(fontsDir, path.join(outDir, 'fonts'), { recursive: true })

  const href = `/themes/${key}/${hash}.css`
  fs.mkdirSync(path.join(themeDir, 'dist'), { recursive: true })
  fs.writeFileSync(path.join(themeDir, 'dist', 'stylesheet.json'), JSON.stringify({ href }, null, 2) + '\n')
  return { href, file }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const dirs = process.argv.length > 2
    ? process.argv.slice(2).map((d) => path.resolve(d))
    : fs.readdirSync(THEMES).map((d) => path.join(THEMES, d)).filter((d) => fs.existsSync(path.join(d, 'manifest.json')))
  for (const themeDir of dirs) {
    const { href, file } = await buildThemeCss({ themeDir })
    console.log(`✔ ${href} (${(fs.statSync(file).size / 1024).toFixed(1)} KB)`)
  }
}
