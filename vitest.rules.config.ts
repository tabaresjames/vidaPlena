import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    include: ['tests/rules.test.ts', 'tests/rules.qa.test.ts'],
    environment: 'node',
    testTimeout: 20000,
    fileParallelism: false,
  },
});
