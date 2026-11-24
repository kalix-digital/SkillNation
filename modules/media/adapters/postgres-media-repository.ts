import { readAs } from '@/lib/db';
import type { MediaAsset, MediaKind, MediaStatus } from '../domain/media';
import type { ConfirmOutcome, MediaRepository, RequestAssetInput } from '../ports/media-repository';

type AssetBody = {
  id: string;
  kind: string;
  status: string;
  path: string;
  contentType: string;
  declaredSizeBytes: number | string;
  confirmedSizeBytes: number | string | null;
  rejectionReason: string | null;
};

function toAsset(body: AssetBody): MediaAsset {
  return {
    id: body.id,
    kind: body.kind as MediaKind,
    status: body.status as MediaStatus,
    path: body.path,
    contentType: body.contentType,
    declaredSizeBytes: Number(body.declaredSizeBytes),
    confirmedSizeBytes: body.confirmedSizeBytes === null ? null : Number(body.confirmedSizeBytes),
    rejectionReason: body.rejectionReason,
  };
}

/** 42501 is the functions' answer for a foreign asset; it is not an error the caller can act on. */
async function nullOnRefusal<T>(run: () => Promise<T>): Promise<T | null> {
  try {
    return await run();
  } catch (error) {
    if ((error as { code?: string }).code === '42501') return null;
    throw error;
  }
}

export const postgresMediaRepository: MediaRepository = {
  async requestAsset(actorId: string, input: RequestAssetInput): Promise<MediaAsset> {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query<{ body: AssetBody }>(
          `select media.request_asset($1, $2, $3, $4) as body`,
          [input.kind, input.name, input.contentType, input.sizeBytes],
        );
        const body = result.rows[0]?.body;
        if (!body) throw new Error('media.request_asset returned no row');
        return toAsset(body);
      },
      actorId,
    );
  },

  async asset(actorId: string, assetId: string): Promise<MediaAsset | null> {
    return nullOnRefusal(() =>
      readAs(
        'authenticated',
        async (client) => {
          const result = await client.query<{ body: AssetBody }>(`select media.asset($1) as body`, [assetId]);
          const body = result.rows[0]?.body;
          return body ? toAsset(body) : null;
        },
        actorId,
      ),
    );
  },

  async confirmAsset(
    actorId: string,
    assetId: string,
    sizeBytes: number,
    contentType: string,
  ): Promise<ConfirmOutcome | null> {
    return nullOnRefusal(() =>
      readAs(
        'authenticated',
        async (client) => {
          const result = await client.query<{
            body: { status?: string; path?: string | null; sizeBytes?: number | string | null; reason?: string | null };
          }>(`select media.confirm_asset($1, $2, $3) as body`, [assetId, sizeBytes, contentType]);
          const body = result.rows[0]?.body;
          if (!body) return null;
          return body.status === 'ready'
            ? ({
                status: 'ready',
                path: body.path ?? '',
                sizeBytes: Number(body.sizeBytes ?? 0),
              } as ConfirmOutcome)
            : ({ status: 'rejected', reason: body.reason ?? 'The upload was rejected.' } as ConfirmOutcome);
        },
        actorId,
      ),
    );
  },

  async readyPath(actorId: string, assetId: string): Promise<string | null> {
    return nullOnRefusal(() =>
      readAs(
        'authenticated',
        async (client) => {
          const result = await client.query<{ path: string | null }>(
            `select media.ready_asset_path($1) as path`,
            [assetId],
          );
          return result.rows[0]?.path ?? null;
        },
        actorId,
      ),
    );
  },
};
