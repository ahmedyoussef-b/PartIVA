import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = resolve(__filename, '..');

export default {
  test: {
    globals: true,
    environment: 'node',
    environmentMatchGlobs: [['src/**/*.test.tsx', 'jsdom']],
    include: ['src/**/*.test.ts', 'src/**/*.spec.ts', 'src/**/*.test.tsx'],
    setupFiles: ['./src/test/setup.ts'],
    cache: false,
    testTimeout: 30000,
    maxWorkers: 4,
  },
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
  },
};
