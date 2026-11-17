import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * SN-CICD-001 s5 asks for 100% branch coverage of domain policy. The domain layers here hold type
 * declarations and no executable code — the policies those types describe live in the database
 * functions (covered by supabase/tests) and in the application use cases (covered by tests/unit).
 *
 * This guard keeps that statement true: the moment a domain module exports runtime code, the suite
 * fails and the new logic has to be tested, with the domain directories added back to the coverage
 * include list in vitest.config.ts.
 */

const MODULES = fileURLToPath(new URL('../../../modules/', import.meta.url));

function domainFiles(): string[] {
  return readdirSync(MODULES, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((entry) => {
      const domainDir = join(MODULES, entry.name, 'domain');
      try {
        return readdirSync(domainDir)
          .filter((file) => file.endsWith('.ts'))
          .map((file) => join(domainDir, file));
      } catch {
        return [];
      }
    });
}

describe('domain layer is declarative (SN-CICD-001 s5)', () => {
  it('finds the domain modules', () => {
    expect(domainFiles().length).toBeGreaterThan(0);
  });

  it('exports no runtime values from any domain module', async () => {
    const withRuntimeCode: string[] = [];

    for (const file of domainFiles()) {
      const loaded: Record<string, unknown> = await import(pathToFileURL(file).href);
      if (Object.keys(loaded).length > 0) withRuntimeCode.push(file.slice(MODULES.length));
    }

    expect(withRuntimeCode).toEqual([]);
  });
});
