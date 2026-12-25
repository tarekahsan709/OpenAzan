import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import type { Linter } from 'eslint';
import { defineConfig, globalIgnores } from 'eslint/config';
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
  globalIgnores(['**/cdk.out', '**/build', '**/coverage']),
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
  layerOfCore(
    'domain',
    ['**/application/**'],
    'The domain holds rules only. It depends on nothing but @openazan/times.',
  ),
  layerOfCore(
    'application',
    [],
    'Use cases reach the outside world through a port in application/ports.ts.',
  ),
  {
    files: ['**/test/**/*.ts'],
    rules: {
      '@typescript-eslint/no-non-null-assertion': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
    },
  },
  {
    files: [
      'infra/bin/**/*.ts',
      'packages/adapters/src/system/console-logger.ts',
      'packages/config/src/check.ts',
      'skill-package/src/render.ts',
    ],
    rules: { 'no-console': 'off' },
  },
  prettier,
);
