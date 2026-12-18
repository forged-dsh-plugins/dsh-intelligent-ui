import js from '@eslint/js'
import { defineConfig } from 'eslint/config'
import hooks from 'eslint-plugin-react-hooks'
import ts from 'typescript-eslint'

function restrictImports(regex, message) {
  return ['error', { patterns: [{ regex, message }] }]
}

export default defineConfig(
  {
    // Vendored third-party bundles are shipped verbatim, never linted or formatted.
    ignores: ['src/third_party/**'],
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ts.configs.recommended],
    rules: {
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
      'no-duplicate-imports': ['error', { allowSeparateTypeImports: true }],
      'no-implicit-coercion': 'error',
      'no-var': 'error',
      'prefer-const': 'error',
      'eqeqeq': 'error',
    },
  },
  {
    files: ['src/{components,hooks,styles,dsh-bindings/client,dsh-bindings/settings}/**/*.{ts,tsx}'],
    ignores: ['src/dsh-bindings/settings/persistence.ts'],
    plugins: { 'react-hooks': hooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
      'no-restricted-imports': restrictImports('(^node:|(^|/)host/|/persistence(\\.js)?$)', 'Keep host-only code out of the browser.'),
    },
  },
  {
    files: ['src/{components,hooks,styles}/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': restrictImports('^node:|^@deepseek-ai/|(^|/)(dsh-bindings|post-check)/', 'Pass data and callbacks to components instead of importing the application.'),
    },
  },
  {
    files: ['src/dsh-bindings/host/**/*.ts', 'src/dsh-bindings/settings/persistence.ts'],
    rules: {
      'no-restricted-imports': restrictImports('(^|/)(client|components|hooks|styles)/|/settings/(browser|store|UiModeButton)|^(react(-dom)?|@deepseek-ai/dsh-client[^/]*)(/|$)', 'Host modules cannot import the Web client.'),
    },
  },
  {
    files: ['src/{protocol,config,post-check}/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': restrictImports('^(?!\\.{1,2}/|zod$)|(^|/)(dsh-bindings|hooks|styles|components)/', 'Checks and protocol must be platform independent.'),
    },
  },
)
