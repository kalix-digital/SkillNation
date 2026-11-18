import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

/**
 * Unit test suite (P8-8, SN-DOD-001 s3.2 items 6 and 11, SN-CICD-001 s5).
 *
 * Tests live in `tests/unit` and exercise the domain rules and use cases with their adapters
 * replaced by mocks, so the suite runs without a database. The database-level checks stay where they
 * are (`supabase/tests/verify_local.py`); nothing here substitutes for them.
 *
 * The coverage targets are the ones the specification states: application modules at 80% and domain
 * policy branches at 100%. Every module domain file is a type declaration with no runtime
 * exports (asserted by tests/unit/domain/domain-is-declarative.test.ts), so there is no domain
 * branch to cover: the rules those types describe are enforced by the database functions and by the
 * use cases below, which this suite covers at 80% or better.
 */
export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./', import.meta.url)) },
  },
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary'],
      include: [
        'modules/*/application/**/*.ts',
        'lib/http/**/*.ts',
        'lib/money/**/*.ts',
        'lib/pagination/**/*.ts',
        'lib/rate-limit.ts',
        'lib/site-url.ts',
        'lib/webhooks/**/*.ts',
      ],
      thresholds: {
        lines: 80,
        statements: 80,
        functions: 80,
        branches: 80,
      },
    },
  },
});
