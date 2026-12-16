import { postgresToolsRepository } from '../adapters/postgres-tools-repository';
import { isToolCategoryKey } from '../categories';
import type { Tool } from '../domain/tool';

export type ListToolsInput = {
  category?: string | null;
  q?: string | null;
};

export type ListToolsOutput = {
  items: Tool[];
  error?: { field: 'category' | 'q'; message: string };
};

/** Public tools list (SN-API-122, SN-FS-TOOLS-001 F01). RLS limits reads to active rows. */
export async function listTools(input: ListToolsInput = {}): Promise<ListToolsOutput> {
  const category = input.category?.trim();
  if (category && !isToolCategoryKey(category)) {
    return {
      items: [],
      error: { field: 'category', message: 'Unsupported category.' },
    };
  }

  const q = input.q?.trim() ?? '';
  if (q.length > 80) {
    return {
      items: [],
      error: { field: 'q', message: 'Search must be 80 characters or fewer.' },
    };
  }

  const items = await postgresToolsRepository.listPublicTools({
    category: category && isToolCategoryKey(category) ? category : undefined,
    q: q || undefined,
  });
  return { items };
}
