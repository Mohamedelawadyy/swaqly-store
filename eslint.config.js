import js from '@eslint/js'
import reactHooks from 'eslint-plugin-react-hooks'
import globals from 'globals'
import tseslint from 'typescript-eslint'

/** Package boundaries (spec §5): a theme talks to @souqly/core only; core has no UI. */
const themeBoundary = {
  patterns: [
    { group: ['@souqly/storefront', '@souqly/storefront/*'], message: 'A theme may not import the app.' },
    { group: ['@souqly/theme-*', '@souqly/theme-*/*'], message: 'A theme may not import another theme.' },
    { group: ['@souqly/platform-ui', '@souqly/platform-ui/*'], message: 'A theme may not import platform-ui.' },
  ],
}

const coreBoundary = {
  patterns: [
    { group: ['react', 'react-dom', 'react/*', 'react-dom/*', 'next', 'next/*'], message: 'core has no UI (type imports are fine).', allowTypeImports: true },
    { group: ['*.css'], message: 'core has no CSS.' },
    { group: ['@souqly/theme-*', '@souqly/storefront', '@souqly/storefront/*'], message: 'core imports nothing above it.' },
  ],
}

/** Inside core (spec §5.1): a module uses another module through its index only; shared code uses no module. */
const moduleBoundary = {
  patterns: [
    ...coreBoundary.patterns,
    { regex: '^\\.\\./(?!\\.\\.)[^/]+/.+', message: "Import another module through its index ('../catalog'), not its files." },
  ],
}

const sharedBoundary = {
  patterns: [...coreBoundary.patterns, { regex: '(^|/)modules(/|$)', message: 'shared code may not depend on a feature module.' }],
}

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/.next/**',
      '**/dist/**',
      'docs/**',
      'tooling/lint-fixtures/**',
      'packages/core/src/contract/schema.d.ts',
      'packages/core/src/contract/curated.ts',
      'apps/storefront/public/**',
      'apps/storefront/next-env.d.ts',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
  {
    files: ['themes/**/*.{ts,tsx}', 'tooling/lint-fixtures/themes/**/*.{ts,tsx}'],
    rules: { 'no-restricted-imports': ['error', themeBoundary] },
  },
  {
    files: ['packages/core/**/*.ts', 'tooling/lint-fixtures/packages/core/**/*.ts'],
    rules: { 'no-restricted-imports': ['error', coreBoundary] },
  },
  {
    files: ['packages/core/src/modules/**/*.ts', 'tooling/lint-fixtures/packages/core/modules/**/*.ts'],
    rules: { 'no-restricted-imports': ['error', moduleBoundary] },
  },
  {
    files: ['packages/core/src/shared/**/*.ts', 'tooling/lint-fixtures/packages/core/shared/**/*.ts'],
    rules: { 'no-restricted-imports': ['error', sharedBoundary] },
  },
)
