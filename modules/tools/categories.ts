/** SN-FS-TOOLS-001 §5: fixed R5 tool categories, in display order. */
export const TOOL_CATEGORIES = [
  { key: 'education', label: 'Education', order: 1 },
  { key: 'business', label: 'Business', order: 2 },
  { key: 'documents', label: 'Documents', order: 3 },
  { key: 'career', label: 'Career', order: 4 },
  { key: 'technology', label: 'Technology', order: 5 },
  { key: 'practical', label: 'Practical Work', order: 6 },
] as const;

export type ToolCategoryKey = (typeof TOOL_CATEGORIES)[number]['key'];

const CATEGORY_KEYS = new Set<string>(TOOL_CATEGORIES.map((category) => category.key));

export function isToolCategoryKey(value: string): value is ToolCategoryKey {
  return CATEGORY_KEYS.has(value);
}

export function toolCategoryLabel(key: string): string {
  return TOOL_CATEGORIES.find((category) => category.key === key)?.label ?? key;
}
