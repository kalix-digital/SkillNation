import { postgresToolsRepository } from '../adapters/postgres-tools-repository';
import type { Tool } from '../domain/tool';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Public tool detail (SN-API-123, SN-FS-TOOLS-001 F02/F10). Returns null for hidden or unknown slugs. */
export async function getToolBySlug(slug: string): Promise<Tool | null> {
  if (!SLUG.test(slug) || slug.length < 2 || slug.length > 80) return null;
  return postgresToolsRepository.findPublicToolBySlug(slug);
}
