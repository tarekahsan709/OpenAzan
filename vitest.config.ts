import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: [
      '{packages,services}/*/test/**/*.test.ts',
      '{infra,skill-package}/test/**/*.test.ts',
    ],
  },
});
