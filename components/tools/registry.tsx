import type { ComponentType } from 'react';

/**
 * Free Tools component registry (SN-FS-TOOLS-001 §7, SN-BR-412).
 *
 * Each entry pairs a seeded registry slug with its deterministic on-device component and the short
 * "How it works" instructions shown on the detail page. P14-4 adds the first 20 tool entries and
 * their calculation modules. A slug with no entry is logged and answered with 404 by the page,
 * never a blank card.
 */
export type ToolDefinition = {
  slug: string;
  instructions: string[];
  Component: ComponentType;
};

const REGISTRY: Record<string, ToolDefinition> = {};

export function getToolDefinition(slug: string): ToolDefinition | null {
  return REGISTRY[slug] ?? null;
}
