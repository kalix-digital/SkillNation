'use client';

import { useEffect, useRef, useState } from 'react';
import { downloadBlob } from '@/components/tools/download';
import { ToolResultCard } from '@/components/tools/tool-result-card';
import { FormActions, ResultRow, ToolError, ToolField, toolInputClass } from '@/components/tools/tool-ui';
import {
  TEXT_ACTIONS,
  countText,
  formatText,
  type TextAction,
  type TextStats,
} from '@/modules/tools/calculations/documents';
import { encodeQr, qrToSvg, type QrMatrix } from '@/modules/tools/calculations/qr';

export function WordCounter() {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TextStats | null>(null);

  function statsOf(input: string): TextStats | null {
    const outcome = countText(input);
    return outcome.ok ? outcome.value : null;
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!text.trim()) {
      setError('Paste or type some text to count.');
      setResult(null);
      return;
    }
    setError(null);
    setResult(statsOf(text));
  }

  return (
    <div className="space-y-5">
      <form onSubmit={submit} noValidate className="space-y-4">
        <ToolField label="Text">
          <textarea
            rows={7}
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Paste your text here"
            className={toolInputClass}
          />
        </ToolField>
        <ToolError message={error} />
        <FormActions onReset={() => { setText(''); setError(null); setResult(null); }} submitLabel="Count" />
      </form>

      {result && (
        <ToolResultCard
          title="Text counts"
          copyText={`Words: ${result.words}, characters (with spaces): ${result.charactersWithSpaces}, characters (without spaces): ${result.charactersWithoutSpaces}, sentences: ${result.sentences}, paragraphs: ${result.paragraphs}, reading time: ${result.readingMinutes} min`}
        >
          <ResultRow label="Words" value={result.words} />
          <ResultRow label="Characters (with spaces)" value={result.charactersWithSpaces} />
          <ResultRow label="Characters (without spaces)" value={result.charactersWithoutSpaces} />
          <ResultRow label="Sentences" value={result.sentences} />
          <ResultRow label="Paragraphs" value={result.paragraphs} />
          <ResultRow label="Reading time" value={`${result.readingMinutes} min`} />
          <p className="mt-3 text-xs text-ink-muted">Reading time uses 200 words per minute, rounded up.</p>
        </ToolResultCard>
      )}
    </div>
  );
}

export function TextFormatter() {
  const [text, setText] = useState('');
  const [action, setAction] = useState<TextAction>('trim');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!text) {
      setError('Enter text to format.');
      setResult(null);
      return;
    }
    const outcome = formatText(text, action);
    if (!outcome.ok) {
      setError(outcome.error);
      setResult(null);
      return;
    }
    setError(null);
    setResult(outcome.value);
  }

  return (
    <div className="space-y-5">
      <form onSubmit={submit} noValidate className="space-y-4">
        <ToolField label="Text">
          <textarea
            rows={6}
            value={text}
            onChange={(event) => setText(event.target.value)}
            className={toolInputClass}
          />
        </ToolField>
        <ToolField label="Action">
          <select
            value={action}
            onChange={(event) => setAction(event.target.value as TextAction)}
            className={toolInputClass}
          >
            {TEXT_ACTIONS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </ToolField>
        <ToolError message={error} />
        <FormActions onReset={() => { setText(''); setAction('trim'); setError(null); setResult(null); }} submitLabel="Format" />
      </form>

      {result !== null && (
        <ToolResultCard title="Formatted text" copyText={result}>
          <pre className="whitespace-pre-wrap break-words font-sans text-sm">{result}</pre>
        </ToolResultCard>
      )}
    </div>
  );
}

export function QrCodeGenerator() {
  const [text, setText] = useState('');
  const [sizePx, setSizePx] = useState(300);
  const [matrix, setMatrix] = useState<QrMatrix | null>(null);
  const [error, setError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!matrix || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const quietZone = 4;
    const scale = Math.max(3, Math.floor(sizePx / (matrix.size + quietZone * 2)));
    const dimension = (matrix.size + quietZone * 2) * scale;
    canvas.width = dimension;
    canvas.height = dimension;
    const context = canvas.getContext('2d');
    if (!context) return;
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, dimension, dimension);
    context.fillStyle = '#000000';
    for (let y = 0; y < matrix.size; y += 1) {
      for (let x = 0; x < matrix.size; x += 1) {
        if (matrix.modules[y]?.[x]) {
          context.fillRect((x + quietZone) * scale, (y + quietZone) * scale, scale, scale);
        }
      }
    }
  }, [matrix, sizePx]);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const outcome = encodeQr(text);
    if (!outcome.ok) {
      setError(outcome.error);
      setMatrix(null);
      return;
    }
    setError(null);
    setMatrix(outcome.value);
  }

  function downloadPng() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (blob) downloadBlob(blob, 'qr-code.png', 'image/png');
    }, 'image/png');
  }

  function downloadSvg() {
    if (!matrix) return;
    downloadBlob(qrToSvg(matrix), 'qr-code.svg', 'image/svg+xml');
  }

  const svg = matrix ? qrToSvg(matrix) : '';

  return (
    <div className="space-y-5">
      <p role="note" className="rounded-xl border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
        Do not put passwords, private keys or other secrets in a QR code. Anyone who scans it can read the text.
      </p>
      <form onSubmit={submit} noValidate className="space-y-4">
        <ToolField label="Text or URL">
          <textarea
            rows={3}
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="https://example.com"
            className={toolInputClass}
          />
        </ToolField>
        <ToolField label="Image size" hint="The PNG is drawn at about this size in pixels.">
          <select
            value={sizePx}
            onChange={(event) => setSizePx(Number(event.target.value))}
            className={toolInputClass}
          >
            <option value={200}>200 px</option>
            <option value={300}>300 px</option>
            <option value={400}>400 px</option>
          </select>
        </ToolField>
        <ToolError message={error} />
        <FormActions onReset={() => { setText(''); setMatrix(null); setError(null); }} submitLabel="Generate" />
      </form>

      {matrix && (
        <ToolResultCard title="QR code" copyText={matrix.text}>
          <div className="flex flex-col items-start gap-3">
            <div
              className="overflow-hidden rounded-xl bg-white p-2"
              style={{ width: '100%', maxWidth: Math.min(sizePx, 320) }}
              dangerouslySetInnerHTML={{ __html: svg }}
            />
            <canvas ref={canvasRef} className="hidden" aria-hidden="true" />
            <p className="break-all text-xs text-ink-secondary">
              Encoded text: <span className="font-mono text-ink-primary">{matrix.text}</span>
            </p>
            <div className="flex flex-wrap gap-3">
              <button type="button" onClick={downloadPng} className="btn-primary !px-4 !py-2 text-sm">
                Download PNG
              </button>
              <button type="button" onClick={downloadSvg} className="btn-ghost !px-4 !py-2 text-sm">
                Download SVG
              </button>
            </div>
          </div>
        </ToolResultCard>
      )}
    </div>
  );
}
