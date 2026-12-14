'use client';

import { useRef, useState } from 'react';

/**
 * SN-FS-CM-F05/F06 upload control (SN-API-050).
 *
 * The browser asks for an intent, PUTs the file straight to the signed URL, and only then tells the
 * parent to save the lesson with the asset id. The attach call confirms the object, so this control
 * never claims a file is ready before the server has checked it (SN-UPL-001 §4.3). The stages are
 * shown as they happen because the specification asks for a visible processing state.
 */

type Phase = 'idle' | 'requesting' | 'uploading' | 'saving' | 'done' | 'error';

const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp';
const AUDIO_ACCEPT = '.mp3,.m4a,.aac,.ogg,.opus,.wav,audio/mpeg,audio/mp4,audio/ogg,audio/opus,audio/wav';
const RESOURCE_ACCEPT = '.pdf,.zip,.fig,.sketch,.ppt,.pptx,.doc,.docx,.xls,.xlsx,.txt,.csv,.rar,.7z';

export function AssetUpload({
  kind,
  onUploaded,
  label,
}: {
  kind: 'image' | 'resource' | 'audio';
  onUploaded: (assetId: string) => void;
  label?: string;
}): React.JSX.Element {
  const input = useRef<HTMLInputElement>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const [message, setMessage] = useState('');

  const fail = (text: string): void => {
    setPhase('error');
    setMessage(text);
    if (input.current) input.current.value = '';
  };

  async function upload(file: File): Promise<void> {
    setPhase('requesting');
    setMessage('Requesting an upload…');

    let intent: Response;
    try {
      intent = await fetch('/api/v1/uploads/intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind,
          name: file.name,
          contentType: file.type || 'application/octet-stream',
          sizeBytes: file.size,
        }),
      });
    } catch {
      fail('The upload could not be started.');
      return;
    }

    const body = (await intent.json().catch(() => ({}))) as {
      data?: { assetId?: string; uploadUrl?: string };
      error?: { message?: string };
    };

    if (!intent.ok || !body.data?.assetId || !body.data.uploadUrl) {
      fail(body.error?.message ?? 'The upload was refused.');
      return;
    }

    setPhase('uploading');
    setMessage(`Uploading ${file.name}…`);

    let stored: Response;
    try {
      stored = await fetch(body.data.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': file.type || 'application/octet-stream' },
        body: file,
      });
    } catch {
      fail('The file did not finish uploading.');
      return;
    }

    if (!stored.ok) {
      fail('The file did not finish uploading.');
      return;
    }

    setPhase('saving');
    setMessage('Uploaded. Saving the lesson…');
    onUploaded(body.data.assetId);
    setPhase('done');
    if (input.current) input.current.value = '';
  }

  return (
    <div className="rounded border border-dashed border-line-strong p-3">
      <label className="block">
        <span className="text-xs font-medium text-ink-secondary">
          {label ??
            (kind === 'image'
              ? 'Upload an image (JPEG, PNG or WebP, max 5 MB)'
              : kind === 'audio'
                ? 'Upload an audio file (MP3, M4A, AAC, Ogg or WAV, max 50 MB)'
                : 'Upload a resource file (max 50 MB)')}
        </span>
        <input
          ref={input}
          type="file"
          accept={
            kind === 'image' ? IMAGE_ACCEPT : kind === 'audio' ? AUDIO_ACCEPT : RESOURCE_ACCEPT
          }
          disabled={phase === 'requesting' || phase === 'uploading'}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void upload(file);
          }}
          className="mt-1 block w-full text-sm"
        />
      </label>
      <p
        role="status"
        aria-live="polite"
        className={`mt-2 text-xs ${phase === 'error' ? 'text-red-400' : 'text-ink-muted'}`}
      >
        {message}
      </p>
    </div>
  );
}
