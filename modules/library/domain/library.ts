export type ResourceType = 'pdf' | 'document' | 'worksheet' | 'guide' | 'external_link';
export type RightsBasis = 'platform_authored' | 'licensed' | 'public_domain' | 'permission_granted';
export type ResourceStatus = 'draft' | 'published' | 'archived';
export type ResourceSort = 'newest' | 'downloads';

export type LibraryCategory = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  position: number;
  isActive: boolean;
  resourceCount?: number;
};

export type LibraryTag = {
  id: string;
  slug: string;
  name: string;
  isActive: boolean;
};

export type ResourceTag = { slug: string; name: string };

export type ResourceAcademy = { id: string; slug: string; name: string };

export type ResourceSummary = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  category: { id: string; slug: string; name: string };
  academy: ResourceAcademy | null;
  resourceType: ResourceType;
  authorName: string;
  coverImagePath: string | null;
  downloadCount: number;
  publishedAt: string | null;
  tags: ResourceTag[];
};

export type ResourceDetail = ResourceSummary & {
  description: string;
  sourceName: string;
  licenceName: string;
  licenceUrl: string | null;
  rightsBasis: RightsBasis;
  rightsNote: string | null;
  fileName: string | null;
  fileSizeBytes: number | null;
  mimeType: string | null;
};

export type AdminResource = ResourceDetail & {
  categoryId: string;
  academyId: string | null;
  filePath: string | null;
  externalUrl: string | null;
  coverImagePath: string | null;
  status: ResourceStatus;
  rightsConfirmedBy: string | null;
  rightsConfirmedAt: string | null;
  createdBy: string | null;
  updatedBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type LibraryFacets = {
  categories: LibraryCategory[];
  tags: LibraryTag[];
  academies: ResourceAcademy[];
};

export type AccessTarget = {
  resourceType: ResourceType;
  filePath: string | null;
  externalUrl: string | null;
  fileName: string | null;
  mimeType: string | null;
};

export type LibraryResult<T> =
  | { ok: true; value: T }
  | {
      ok: false;
      code: 'validation_failed' | 'not_found' | 'conflict' | 'invalid_state' | 'forbidden' | 'unavailable';
      message?: string;
      fields?: Record<string, string>;
    };
