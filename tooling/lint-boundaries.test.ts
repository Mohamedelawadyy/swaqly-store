import { ESLint } from 'eslint'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const root = path.resolve(import.meta.dirname, '..')
const eslint = new ESLint({ cwd: root, ignore: false })

async function restrictedImports(file: string) {
  const [result] = await eslint.lintFiles([path.join(root, file)])
  return (result?.messages ?? []).filter((m) => m.ruleId === 'no-restricted-imports')
}

describe('package boundaries', { timeout: 30_000 }, () => {
  it('a theme may not import the app or another theme', async () => {
    const errors = await restrictedImports('tooling/lint-fixtures/themes/naseem/imports-app.ts')
    expect(errors).toHaveLength(2)
  })

  it('core may not import React or CSS', async () => {
    const errors = await restrictedImports('tooling/lint-fixtures/packages/core/imports-react.ts')
    expect(errors).toHaveLength(2)
  })

  it('a core module uses another module through its index only', async () => {
    const errors = await restrictedImports('tooling/lint-fixtures/packages/core/modules/cart/imports-other-module.ts')
    expect(errors.map((e) => e.line)).toEqual([2])
  })

  it('shared code may not import a module', async () => {
    const errors = await restrictedImports('tooling/lint-fixtures/packages/core/shared/money/imports-module.ts')
    expect(errors.map((e) => e.line)).toEqual([2])
  })
})
