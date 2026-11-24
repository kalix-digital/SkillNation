'use client';

import { useRef } from 'react';
import { LessonFields } from '@/components/admin/lesson-fields';
import type { AuthoringLesson } from '@/modules/authoring';
import { SaveIndicator, useAutosave } from './autosave';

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

  function send(): void {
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
    } else if (type === 'text') {
      payload.body = data.get('body') ?? '';
    } else if (type === 'image') {
      payload.imageUrl = data.get('imageUrl') ?? '';
    } else {
      payload.resourceUrl = data.get('resourceUrl') ?? '';
      payload.resourceName = data.get('resourceName') ?? '';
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
          defaults={{
            title: lesson.title,
            type: lesson.type,
            body: lesson.body,
            mediaUrl: lesson.mediaAssetId,
            durationSeconds: lesson.durationSeconds,
            imageUrl: lesson.imageUrl,
            resourceUrl: lesson.resourceUrl,
            resourceName: lesson.resourceName,
          }}
        />
      </fieldset>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-ink-muted">{editable ? 'Changes save as you type.' : 'Locked.'}</p>
        <SaveIndicator state={state} message={message} />
      </div>
    </form>
  );
}
