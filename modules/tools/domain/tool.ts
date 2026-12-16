/** Registry row from `tools.tools` (SN-DBD-001 §12.2). No personal data fields exist. */
export type Tool = {
  id: string;
  slug: string;
  name: string;
  summary: string;
  description: string;
  categoryKey: string;
  iconKey: string | null;
  relatedCategorySlug: string | null;
  position: number;
  isActive: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
};
