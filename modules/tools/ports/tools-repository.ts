import type { ToolCategoryKey } from '../categories';
import type { Tool } from '../domain/tool';

export type ListToolsQuery = {
  category?: ToolCategoryKey;
  q?: string;
};

export type UpdateToolInput = {
  description?: string;
  relatedCategorySlug?: string | null;
  position?: number;
};

export type ToolResult<T> =
  | { ok: true; value: T }
  | { ok: false; code: 'validation_failed' | 'not_found'; message?: string };

export type ToolsRepository = {
  listPublicTools(query: ListToolsQuery): Promise<Tool[]>;
  findPublicToolBySlug(slug: string): Promise<Tool | null>;
  listAdminTools(actorId: string): Promise<Tool[]>;
  updateTool(actorId: string, id: string, input: UpdateToolInput): Promise<{ id: string } | null>;
  setToolActive(actorId: string, id: string, isActive: boolean): Promise<{ id: string; isActive: boolean } | null>;
  setToolsVisibility(actorId: string, enabled: boolean): Promise<void>;
};
