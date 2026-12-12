import { ESLint } from 'eslint'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const root = path.resolve(import.meta.dirname, '..')
const eslint = new ESLint({ cwd: root, ignore: false })

async function restrictedImports(file: string) {
  const [result] = await eslint.lintFiles([path.join(root, file)])
  return (result?.messages ?? []).filter((m) => m.ruleId === 'no-restricted-imports')
}

describe('code boundaries', { timeout: 30_000 }, () => {
  it('a theme may not import the app or another theme, by alias or by path', async () => {
    const errors = await restrictedImports('tooling/lint-fixtures/src/themes/naseem/imports-app.ts')
    expect(errors.map((e) => e.line)).toEqual([2, 3, 4])
  })

  it('core may not import React or CSS', async () => {
    const errors = await restrictedImports('tooling/lint-fixtures/src/core/imports-react.ts')
    expect(errors).toHaveLength(2)
  })

  it('core may not import the app or a theme', async () => {
    const errors = await restrictedImports('tooling/lint-fixtures/src/core/imports-app.ts')
    expect(errors.map((e) => e.line)).toEqual([2, 3, 4])
  })

  it('a core module uses another module through its index only', async () => {
    const errors = await restrictedImports('tooling/lint-fixtures/src/core/modules/cart/imports-other-module.ts')
    expect(errors.map((e) => e.line)).toEqual([2])
  })

  it('shared code may not import a module', async () => {
    const errors = await restrictedImports('tooling/lint-fixtures/src/core/shared/money/imports-module.ts')
    expect(errors.map((e) => e.line)).toEqual([2])
  })
})
