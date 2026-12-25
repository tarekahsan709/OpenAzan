import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import type { Linter } from 'eslint';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

/** Forbids imports that would point a layer of the azan service outwards. */
function layer(
  name: string,
  forbidden: { group: string[]; message: string }[],
): Linter.Config {
  return {
    files: [`services/azan/src/${name}/**/*.ts`],
    rules: {
      '@typescript-eslint/no-restricted-imports': ['error', { patterns: forbidden }],
    },
  };
}

const outerLayers = ['**/adapters/**', '**/entrypoints/**', '**/composition.ts'];
const vendors = ['@aws-sdk/*', 'ask-sdk-*', 'aws-lambda', 'node:*', 'zod'];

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
  layer('domain', [
    {
      group: [...outerLayers, '**/application/**', ...vendors],
      message: 'The domain holds rules only. It depends on nothing but @openazan/times.',
    },
  ]),
  layer('application', [
    {
      group: [...outerLayers, ...vendors],
      message:
        'Use cases reach the outside world through a port in application/ports.ts.',
    },
  ]),
  layer('adapters', [
    {
      group: ['**/entrypoints/**', '**/composition.ts'],
      message: 'Adapters implement ports. They do not know who calls them.',
    },
  ]),
  {
    files: ['**/test/**/*.ts'],
    rules: {
      '@typescript-eslint/no-non-null-assertion': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
    },
  },
  {
    files: [
      '**/cli/**/*.ts',
      'skill-package/src/render.ts',
      '**/adapters/console-logger.ts',
    ],
    rules: { 'no-console': 'off' },
  },
  prettier,
);
