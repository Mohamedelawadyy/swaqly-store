import fs from 'node:fs'
import js from '@eslint/js'
import reactHooks from 'eslint-plugin-react-hooks'
import globals from 'globals'
import tseslint from 'typescript-eslint'

/** Code boundaries (spec §5): a theme talks to @/core only; core has no UI and knows nothing above it. */
const appCode = ['@/lib', '@/lib/*', '@/app', '@/app/*', '@/env']

/** The theme folders, so each theme's rule can name the others (a relative '../atelier/x' too). */
const themeNames = (dir) =>
  fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name) : []

function themeBoundary(name, all) {
  const others = all.filter((n) => n !== name)
  return {
    patterns: [
      { group: appCode, message: 'A theme may not import the app: it talks to @/core only.' },
      { group: ['@/themes', '@/themes/*'], message: 'A theme may not import another theme or the registry.' },
      ...(others.length ? [{ regex: `^\\.\\.?/(?:\\.\\./)*(?:${others.join('|')})(?:/|$)`, message: 'A theme may not import another theme.' }] : []),
    ],
  }
}

const themeBlocks = (root) => {
  const names = themeNames(root)
  return names.map((name) => ({
    files: [`${root}/${name}/**/*.{ts,tsx}`],
    rules: { 'no-restricted-imports': ['error', themeBoundary(name, names)] },
  }))
}

const coreBoundary = {
  patterns: [
    { group: ['react', 'react-dom', 'react/*', 'react-dom/*', 'next', 'next/*'], message: 'core has no UI (type imports are fine).', allowTypeImports: true },
    { group: ['*.css'], message: 'core has no CSS.' },
    { group: [...appCode, '@/themes', '@/themes/*'], message: 'core imports nothing above it.' },
  ],
}

/** Inside core (spec §5): a module uses another module through its index only; shared code uses no module. */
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
      'src/core/contract/schema.d.ts',
      'src/core/contract/curated.ts',
      'src/core/contract/types/**',
      'public/**',
      'next-env.d.ts',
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
  ...themeBlocks('src/themes'),
  {
    // Platform pages' UI: like a theme, it talks to @/core only (the app hands it what it needs).
    files: ['src/platform-ui/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: appCode, message: 'platform-ui may not import the app: it talks to @/core only.' },
            { group: ['@/themes', '@/themes/*'], message: 'platform-ui is the same for every theme: it imports none.' },
          ],
        },
      ],
    },
  },
  ...themeBlocks('tooling/lint-fixtures/src/themes'),
  {
    files: ['src/core/**/*.ts', 'tooling/lint-fixtures/src/core/**/*.ts'],
    rules: { 'no-restricted-imports': ['error', coreBoundary] },
  },
  {
    files: ['src/core/modules/**/*.ts', 'tooling/lint-fixtures/src/core/modules/**/*.ts'],
    rules: { 'no-restricted-imports': ['error', moduleBoundary] },
  },
  {
    files: ['src/core/shared/**/*.ts', 'tooling/lint-fixtures/src/core/shared/**/*.ts'],
    rules: { 'no-restricted-imports': ['error', sharedBoundary] },
  },
)
