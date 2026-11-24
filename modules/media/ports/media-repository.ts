import type { MediaAsset, MediaKind } from '../domain/media';

export type RequestAssetInput = {
  kind: MediaKind;
  name: string;
  contentType: string;
  sizeBytes: number;
};

/** What `media.confirm_asset` answers for the object that actually landed. */
export type ConfirmOutcome =
  | { status: 'ready'; path: string; sizeBytes: number }
  | { status: 'rejected'; reason: string };

/**
 * Persistence port (SN-SDD-001 §4). Every function takes the actor explicitly and the database
 * re-derives `auth.uid()`, so a foreign asset is a refusal rather than a zero-row write.
 */
export interface MediaRepository {
  /** SN-API-050: validates the declared upload and reserves a path. */
  requestAsset(actorId: string, input: RequestAssetInput): Promise<MediaAsset>;
  /** The caller's own asset, or null when it does not exist or belongs to someone else. */
  asset(actorId: string, assetId: string): Promise<MediaAsset | null>;
  /** Re-checks what arrived; null when the asset is not the caller's. */
  confirmAsset(
    actorId: string,
    assetId: string,
    sizeBytes: number,
    contentType: string,
  ): Promise<ConfirmOutcome | null>;
  /** The attach check: a path only for the owner and only when the object is ready. */
  readyPath(actorId: string, assetId: string): Promise<string | null>;
}
