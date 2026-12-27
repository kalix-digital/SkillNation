'use client';

import { useState } from 'react';
import { AssetUpload } from '@/components/instructor/asset-upload';
import type { LessonKind } from '@/modules/authoring/domain/authoring';

const FIELD = 'mt-1 w-full rounded-xl border border-white/10 bg-surface-base/60 px-3 py-2 text-sm placeholder:text-ink-muted';
const LABEL = 'text-xs font-medium text-ink-secondary';

const TYPES: LessonKind[] = ['video', 'text', 'image', 'resource', 'audio'];

const TYPE_LABELS: Record<LessonKind, string> = {
  video: 'Video (YouTube)',
  text: 'Text',
  image: 'Image',
  resource: 'Resource (download link)',
  audio: 'Audio (uploaded file)',
};

export type LessonDefaults = {
  title?: string;
  type?: LessonKind;
  body?: string | null;
  mediaUrl?: string | null;
  durationSeconds?: number | null;
  imageUrl?: string | null;
  imageAssetId?: string | null;
  resourceUrl?: string | null;
  resourceName?: string | null;
  resourceAssetId?: string | null;
  /** P8-45: the stored upload or https link an audio lesson plays. */
  audioUrl?: string | null;
  audioAssetId?: string | null;
};

/**
 * Lesson inputs for SN-FS-CM-F04. Only the fields of the chosen type are rendered, so the form can
 * never submit a video id alongside an image url; the use case validates whichever set arrives.
 */
export function LessonFields({
  defaults = {},
  lockedType = false,
  upload,
}: {
  defaults?: LessonDefaults;
  lockedType?: boolean;
  /** The instructor editor can upload; the admin console keeps the link-only form. */
  upload?: {
    imageAssetId?: (assetId: string) => void;
    resourceAssetId?: (assetId: string) => void;
    audioAssetId?: (assetId: string) => void;
  };
}) {
  const [type, setType] = useState<LessonKind>(defaults.type ?? 'video');
  // A confirmed upload is resent by id on every later autosave: the storage path itself is the
  // server's to write, and this is the only value a client may name (SN-UPL-001 D3/D4).
  const [imageAssetId, setImageAssetId] = useState(defaults.imageAssetId ?? '');
  const [resourceAssetId, setResourceAssetId] = useState(defaults.resourceAssetId ?? '');
  const [audioAssetId, setAudioAssetId] = useState(defaults.audioAssetId ?? '');

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="imageAssetId" value={imageAssetId} />
      <input type="hidden" name="resourceAssetId" value={resourceAssetId} />
      <input type="hidden" name="audioAssetId" value={audioAssetId} />
      <label className="sm:col-span-2">
        <span className={LABEL}>Title</span>
        <input
          name="title"
          required
          minLength={2}
          maxLength={120}
          defaultValue={defaults.title ?? ''}
          className={FIELD}
        />
      </label>

      <label>
        <span className={LABEL}>Type</span>
        {lockedType ? (
          <>
            <input type="hidden" name="type" value={type} />
            <input value={TYPE_LABELS[type]} disabled className={`${FIELD} opacity-70`} />
          </>
        ) : (
          <select
            name="type"
            value={type}
            onChange={(event) => setType(event.target.value as LessonKind)}
            className={FIELD}
          >
            {TYPES.map((kind) => (
              <option key={kind} value={kind}>
                {TYPE_LABELS[kind]}
              </option>
            ))}
          </select>
        )}
      </label>

      {type === 'video' && (
        <>
          <label>
            <span className={LABEL}>YouTube link or id</span>
            <input
              name="mediaUrl"
              required
              placeholder="https://youtu.be/dQw4w9WgXcQ"
              defaultValue={defaults.mediaUrl ?? ''}
              className={FIELD}
            />
          </label>
          <label>
            <span className={LABEL}>Duration (seconds)</span>
            <input
              name="durationSeconds"
              type="number"
              min={1}
              max={10800}
              defaultValue={defaults.durationSeconds ?? ''}
              className={FIELD}
            />
          </label>
        </>
      )}

      {type === 'text' && (
        <label className="sm:col-span-2">
          <span className={LABEL}>Lesson text</span>
          <textarea
            name="body"
            required
            rows={8}
            maxLength={20000}
            defaultValue={defaults.body ?? ''}
            className={FIELD}
          />
        </label>
      )}

      {type === 'image' && upload?.imageAssetId && (
        <div className="sm:col-span-2">
          <AssetUpload
            kind="image"
            onUploaded={(assetId) => {
              setImageAssetId(assetId);
              upload.imageAssetId?.(assetId);
            }}
          />
        </div>
      )}

      {type === 'image' && (
        <label className="sm:col-span-2">
          <span className={LABEL}>{upload?.imageAssetId ? 'Or paste an image link' : 'Image link'}</span>
          <input
            name="imageUrl"
            required={!upload?.imageAssetId}
            placeholder="https://cdn.example.com/diagram.png"
            defaultValue={defaults.imageUrl ?? ''}
            className={FIELD}
          />
          <span className="mt-1 block text-xs text-ink-muted">Direct https link to a JPEG, PNG or WebP file.</span>
        </label>
      )}

      {type === 'audio' && upload?.audioAssetId && (
        <div className="sm:col-span-2">
          <AssetUpload
            kind="audio"
            onUploaded={(assetId) => {
              setAudioAssetId(assetId);
              upload.audioAssetId?.(assetId);
            }}
          />
        </div>
      )}

      {type === 'audio' && (
        <>
          <label className="sm:col-span-2">
            <span className={LABEL}>{upload?.audioAssetId ? 'Or paste an audio link' : 'Audio link'}</span>
            <input
              name="audioUrl"
              required={!upload?.audioAssetId}
              placeholder="https://cdn.example.com/lesson.mp3"
              defaultValue={defaults.audioUrl ?? ''}
              className={FIELD}
            />
            <span className="mt-1 block text-xs text-ink-muted">
              Direct https link to an MP3, M4A, AAC, Ogg or WAV file.
            </span>
          </label>
          <label>
            <span className={LABEL}>Duration (seconds)</span>
            <input
              name="durationSeconds"
              type="number"
              min={1}
              max={10800}
              defaultValue={defaults.durationSeconds ?? ''}
              className={FIELD}
            />
          </label>
        </>
      )}

      {type === 'resource' && (
        <>
          {upload?.resourceAssetId && (
            <div className="sm:col-span-2">
              <AssetUpload
                kind="resource"
                onUploaded={(assetId) => {
                  setResourceAssetId(assetId);
                  upload.resourceAssetId?.(assetId);
                }}
              />
            </div>
          )}
          <label>
            <span className={LABEL}>Resource name</span>
            <input
              name="resourceName"
              required
              minLength={2}
              maxLength={120}
              defaultValue={defaults.resourceName ?? ''}
              className={FIELD}
            />
          </label>
          <label>
            <span className={LABEL}>{upload?.resourceAssetId ? 'Or paste a resource link' : 'Resource link'}</span>
            <input
              name="resourceUrl"
              required={!upload?.resourceAssetId}
              placeholder="https://cdn.example.com/worksheet.pdf"
              defaultValue={defaults.resourceUrl ?? ''}
              className={FIELD}
            />
          </label>
        </>
      )}
    </div>
  );
}
