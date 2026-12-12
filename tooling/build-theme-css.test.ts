import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { buildThemeCss } from './build-theme-css.mjs'

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'theme-css-'))
const themeDir = path.join(tmp, 'themes', 'test')
const publicDir = path.join(tmp, 'public')
fs.mkdirSync(path.join(themeDir, 'styles'), { recursive: true })
fs.mkdirSync(path.join(themeDir, 'fonts'), { recursive: true })
fs.writeFileSync(path.join(themeDir, 'manifest.json'), JSON.stringify({ theme: 'test-theme', version: '1.0.0' }))
fs.writeFileSync(
  path.join(themeDir, 'styles', 'theme.css'),
  '@import "tailwindcss" prefix(tt);\n@source "../";\n@font-face { font-family: X; src: url("../fonts/x.woff2") format("woff2"); }\n',
)
fs.writeFileSync(path.join(themeDir, 'card.tsx'), 'export const C = () => <div className="tt:flex tt:gap-4 flex">x</div>\n')
fs.writeFileSync(path.join(themeDir, 'fonts', 'x.woff2'), 'font')

afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }))

describe('buildThemeCss', { timeout: 60_000 }, () => {
  it('builds one prefixed, hashed stylesheet per theme', async () => {
    const { href, file } = await buildThemeCss({ themeDir, publicDir })
    expect(href).toMatch(/^\/themes\/test-theme\/[0-9a-f]{8}\.css$/)
    const css = fs.readFileSync(file, 'utf8')
    expect(css).toContain('.tt\\:flex')
    expect(css).toContain('.tt\\:gap-4')
    expect(css).not.toMatch(/(^|[}\s])\.flex\s*\{/)
  })

  it('writes dist/stylesheet.json and copies fonts next to the css', async () => {
    const { href } = await buildThemeCss({ themeDir, publicDir })
    const json = JSON.parse(fs.readFileSync(path.join(themeDir, 'dist', 'stylesheet.json'), 'utf8'))
    expect(json).toEqual({ href })
    expect(fs.existsSync(path.join(publicDir, 'themes', 'test-theme', 'fonts', 'x.woff2'))).toBe(true)
  })
})
