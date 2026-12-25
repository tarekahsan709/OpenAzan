import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import type { Linter } from 'eslint';
import { defineConfig, globalIgnores } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

/**
 * Each package can only import what its package.json lists, which keeps the packages in order.
 * This does the same for the two layers inside `packages/core`.
 */
function layerOfCore(name: string, forbidden: string[], message: string): Linter.Config {
  return {
    files: [`packages/core/src/${name}/**/*.ts`],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        { patterns: [{ group: [...forbidden, 'node:*'], message }] },
      ],
    },
  };
}

export default defineConfig(
  globalIgnores([
    '**/build',
    '**/coverage',
    '**/.next',
    '**/next-env.d.ts',
    '**/test-results',
    '**/playwright-report',
    // Written by Payload.
    'apps/web/src/admin/migrations',
    'apps/web/src/admin/payload-types.ts',
    'apps/web/src/app/(admin)/admin/importMap.js',
  ]),
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { varsIgnorePattern: '^_' }],
      '@typescript-eslint/restrict-template-expressions': [
        'error',
        { allowNumber: true },
      ],
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      'no-console': 'error',
      eqeqeq: 'error',
    },
  },
  {
    // Small functions and short files, so that each one can be read at a glance.
    ignores: ['**/test/**', 'apps/web/e2e/**'],
    rules: {
      complexity: ['error', 10],
      'max-depth': ['error', 3],
      'max-params': ['error', 4],
      'max-lines': ['error', 250],
      'max-lines-per-function': [
        'error',
        { max: 40, skipBlankLines: true, skipComments: true },
      ],
    },
  },
  { files: ['apps/web/**/*.tsx'], ...reactHooks.configs.flat.recommended },
  layerOfCore(
    'domain',
    ['**/application/**'],
    'The domain holds rules only. It depends on nothing but @openazan/times.',
  ),
  layerOfCore(
    'application',
    [],
    'Use cases reach the outside world through a port in application/ports.',
  ),
  {
    files: ['**/test/**/*.ts', 'apps/web/e2e/**/*.ts'],
    rules: {
      '@typescript-eslint/no-non-null-assertion': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
    },
  },
  {
    files: [
      'tools/**/*.ts',
      'packages/adapters/src/system/console-logger.ts',
      'packages/config/src/check.ts',
      'skill-package/src/render.ts',
    ],
    rules: { 'no-console': 'off' },
  },
  prettier,
);
