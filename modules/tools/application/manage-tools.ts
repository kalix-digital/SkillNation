import { postgresToolsRepository } from '../adapters/postgres-tools-repository';
import type { Tool } from '../domain/tool';
import type { ToolResult, UpdateToolInput } from '../ports/tools-repository';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function sqlErrorCode(error: unknown): string | undefined {
  return (error as { code?: string } | null)?.code;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : '';
}

/** Admin tools list (SN-API-133, SN-FS-TOOLS-001 F09). */
export async function listAdminTools(actorId: string): Promise<Tool[]> {
  return postgresToolsRepository.listAdminTools(actorId);
}

/**
 * Update tool metadata (SN-API-133, F09/F11). Partial input is merged with the current row in the
 * adapter before the guarded database function writes the change and its audit entry.
 */
export async function updateTool(
  actorId: string,
  id: string,
  body: unknown,
): Promise<ToolResult<{ id: string }>> {
  const { description, relatedCategorySlug, position } = (body ?? {}) as Record<string, unknown>;
  const input: UpdateToolInput = {};

  if (description !== undefined) {
    if (typeof description !== 'string' || description.trim().length < 1 || description.trim().length > 4000) {
      return {
        ok: false,
        code: 'validation_failed',
        message: 'Description is required and must be at most 4000 characters.',
      };
    }
    input.description = description.trim();
  }

  if (relatedCategorySlug !== undefined) {
    if (relatedCategorySlug === null || relatedCategorySlug === '') {
      input.relatedCategorySlug = null;
    } else if (
      typeof relatedCategorySlug !== 'string' ||
      relatedCategorySlug.trim().length > 60 ||
      !SLUG.test(relatedCategorySlug.trim())
    ) {
      return { ok: false, code: 'validation_failed', message: 'Choose a valid related category.' };
    } else {
      input.relatedCategorySlug = relatedCategorySlug.trim();
    }
  }

  if (position !== undefined) {
    if (typeof position !== 'number' || !Number.isInteger(position) || position < 0 || position > 100000) {
      return { ok: false, code: 'validation_failed', message: 'Position must be a whole number of zero or more.' };
    }
    input.position = position;
  }

  if (Object.keys(input).length === 0) {
    return {
      ok: false,
      code: 'validation_failed',
      message: 'Send a description, related category or position to update.',
    };
  }

  try {
    const updated = await postgresToolsRepository.updateTool(actorId, id, input);
    if (!updated) return { ok: false, code: 'not_found' };
    return { ok: true, value: updated };
  } catch (error) {
    const code = sqlErrorCode(error);
    if (code === 'P0002') return { ok: false, code: 'not_found' };
    if (code === '22023') {
      return { ok: false, code: 'validation_failed', message: errorMessage(error) };
    }
    throw error;
  }
}

/** Toggle public visibility of one tool (SN-API-133, F09/F10/F11). */
export async function setToolActive(
  actorId: string,
  id: string,
  body: unknown,
): Promise<ToolResult<{ id: string; isActive: boolean }>> {
  const { isActive } = (body ?? {}) as Record<string, unknown>;
  if (typeof isActive !== 'boolean') {
    return { ok: false, code: 'validation_failed', message: 'isActive must be true or false.' };
  }
  try {
    const updated = await postgresToolsRepository.setToolActive(actorId, id, isActive);
    if (!updated) return { ok: false, code: 'not_found' };
    return { ok: true, value: updated };
  } catch (error) {
    if (sqlErrorCode(error) === 'P0002') return { ok: false, code: 'not_found' };
    if (sqlErrorCode(error) === '22023') {
      return { ok: false, code: 'validation_failed', message: errorMessage(error) };
    }
    throw error;
  }
}

/** Administrator-only hub flag switch (SN-FS-TOOLS-001 F13, SN-BR-420). */
export async function setToolsVisibility(
  actorId: string,
  body: unknown,
): Promise<ToolResult<{ enabled: boolean }>> {
  const { enabled } = (body ?? {}) as Record<string, unknown>;
  if (typeof enabled !== 'boolean') {
    return { ok: false, code: 'validation_failed', message: 'enabled must be true or false.' };
  }
  await postgresToolsRepository.setToolsVisibility(actorId, enabled);
  return { ok: true, value: { enabled } };
}
