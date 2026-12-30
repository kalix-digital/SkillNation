import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FlatCompat } from '@eslint/eslintrc';

/**
 * Lint configuration (P0-4 / P8-5, SN-CICD-001 s2 "Validate: install, lint, typecheck").
 *
 * Next's shared rule sets are used so the linter agrees with the framework: React, hooks, a11y and
 * the TypeScript rules the framework expects. The formatting check named in the same stage is a
 * separate, repo-wide decision and is not enabled here (see the roadmap).
 */
const compat = new FlatCompat({ baseDirectory: dirname(fileURLToPath(import.meta.url)) });

const config = [
  {
    ignores: ['.next/**', 'node_modules/**', 'artifacts/**', 'next-env.d.ts', 'apps/mobile/**'],
  },
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
  {
    rules: {
      // The design system uses `font-sans` variables and framework primitives; nothing here needs a
      // blanket override yet. Place step-specific adjustments below with a comment naming the reason.
    },
  },
];

export default config;
