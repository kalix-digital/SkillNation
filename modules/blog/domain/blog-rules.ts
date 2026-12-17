/** Declarations shared by the blog rules and adapters. Runtime rules live in application/rules.ts. */

export type UploadFileInput = {
  name: string;
  type: string;
  size: number;
  bytes: Uint8Array;
};

export type BlogFields = {
  slug: string;
  title: string;
  excerpt: string;
  categoryId: string | null;
  coverImagePath: string | null;
  coverImageAlt: string | null;
  authorDisplayName: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  bodySections: unknown;
  tags: string[];
};
