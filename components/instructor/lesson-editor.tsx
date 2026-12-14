'use client';

import { useRef } from 'react';
import { LessonFields } from '@/components/admin/lesson-fields';
import { formatBytes } from '@/lib/format';
import type { AuthoringLesson } from '@/modules/authoring';
import { SaveIndicator, useAutosave } from './autosave';

/** SN-API-050/048: the uploaded file becomes the lesson's media at the next autosave. */
type UploadedAsset = { field: 'imageAssetId' | 'resourceAssetId' | 'audioAssetId'; id: string };

/** A stored upload is a bucket path, not a link, so it must never be put into the link box. */
function linkOnly(value: string | null): string | null {
  return value && /^https?:\/\//i.test(value) ? value : null;
}

/**
 * F04's lesson content, autosaved through SN-API-048 (F11). The type is fixed after creation, as in
 * the console: changing it would silently discard the other type's payload, and the schema's lesson
 * is one of four shapes.
 */
export function LessonEditor({
  courseId,
  lesson,
  editable,
}: {
  courseId: string;
  lesson: AuthoringLesson;
  editable: boolean;
}): React.JSX.Element {
  const form = useRef<HTMLFormElement>(null);
  const { state, message, save } = useAutosave(
    `/api/v1/instructor/courses/${courseId}/lessons/${lesson.id}`,
  );

  function send(asset?: UploadedAsset): void {
    const element = form.current;
    if (!element) return;

    const data = new FormData(element);
    const type = String(data.get('type') ?? lesson.type);
    const payload: Record<string, unknown> = {
      title: data.get('title') ?? '',
      type,
    };

    if (type === 'video') {
      payload.mediaUrl = data.get('mediaUrl') ?? '';
      payload.durationSeconds = data.get('durationSeconds') ?? '';
    } else if (type === 'audio') {
      const link = String(data.get('audioUrl') ?? '').trim();
      payload.audioUrl = link;
      // A typed link replaces the stored upload; otherwise the stored upload is resent by id.
      const assetId = asset?.field === 'audioAssetId' ? asset.id : data.get('audioAssetId');
      if (!link && assetId) payload.audioAssetId = assetId;
      payload.durationSeconds = data.get('durationSeconds') ?? '';
    } else if (type === 'text') {
      payload.body = data.get('body') ?? '';
    } else if (type === 'image') {
      const link = String(data.get('imageUrl') ?? '').trim();
      payload.imageUrl = link;
      // A typed link replaces the stored upload; otherwise the stored upload is resent by id.
      const assetId = asset?.field === 'imageAssetId' ? asset.id : data.get('imageAssetId');
      if (!link && assetId) payload.imageAssetId = assetId;
    } else {
      const link = String(data.get('resourceUrl') ?? '').trim();
      payload.resourceUrl = link;
      payload.resourceName = data.get('resourceName') ?? '';
      const assetId = asset?.field === 'resourceAssetId' ? asset.id : data.get('resourceAssetId');
      if (!link && assetId) payload.resourceAssetId = assetId;
    }

    save(payload);
  }

  return (
    <form
      ref={form}
      onSubmit={(event) => event.preventDefault()}
      onChange={() => {
        if (editable) send();
      }}
      className="mt-3"
    >
      <fieldset disabled={!editable}>
        <LessonFields
          lockedType
          upload={
            editable
              ? {
                  imageAssetId: (assetId) => send({ field: 'imageAssetId', id: assetId }),
                  resourceAssetId: (assetId) => send({ field: 'resourceAssetId', id: assetId }),
                  audioAssetId: (assetId) => send({ field: 'audioAssetId', id: assetId }),
                }
              : undefined
          }
          defaults={{
            title: lesson.title,
            type: lesson.type,
            body: lesson.body,
            mediaUrl: lesson.mediaAssetId,
            durationSeconds: lesson.durationSeconds,
            imageUrl: linkOnly(lesson.imageUrl),
            imageAssetId: lesson.imageAssetId,
            resourceUrl: linkOnly(lesson.resourceUrl),
            resourceName: lesson.resourceName,
            resourceAssetId: lesson.resourceAssetId,
            audioUrl: linkOnly(lesson.mediaAssetId),
            audioAssetId: lesson.audioAssetId,
          }}
        />
      </fieldset>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-ink-muted">
          {editable ? 'Changes save as you type.' : 'Locked.'}
          {lesson.type === 'resource' && lesson.resourceSizeBytes
            ? ` Resource file: ${formatBytes(lesson.resourceSizeBytes)}.`
            : null}
          {lesson.type === 'audio' && lesson.audioAssetId ? ' Audio file uploaded to this lesson.' : null}
        </p>
        <SaveIndicator state={state} message={message} />
      </div>
    </form>
  );
}
