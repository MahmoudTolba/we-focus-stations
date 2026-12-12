import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';

export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  // Generated Supabase types: user-regenerated; do not lint (encoding varies).
  globalIgnores(['.next/**', 'node_modules/**', 'playwright-report/**', 'test-results/**', 'src/types/database.ts']),
]);
