'use client';

import { useState } from 'react';
import { ToolResultCard } from '@/components/tools/tool-result-card';
import { FormActions, ToolError, ToolField, parseNumber, toolInputClass } from '@/components/tools/tool-ui';
import { formatJson } from '@/modules/tools/calculations/documents';
import {
  generatePalette,
  generatePassword,
  normalizeHex,
  type PaletteColour,
} from '@/modules/tools/calculations/main';

function secureRandomInt(maxExclusive: number): number {
  const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
  const buffer = new Uint32Array(1);
  let value = 0;
  do {
    crypto.getRandomValues(buffer);
    value = buffer[0] ?? 0;
  } while (value >= limit);
  return value % maxExclusive;
}

export function PasswordGenerator() {
  const [length, setLength] = useState('16');
  const [lower, setLower] = useState(true);
  const [upper, setUpper] = useState(true);
  const [numbers, setNumbers] = useState(true);
  const [symbols, setSymbols] = useState(true);
  const [excludeAmbiguous, setExcludeAmbiguous] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const parsed = parseNumber(length);
    const outcome = generatePassword(
      {
        length: Number.isInteger(parsed) ? parsed : NaN,
        lower,
        upper,
        numbers,
        symbols,
        excludeAmbiguous,
      },
      secureRandomInt,
    );
    if (!outcome.ok) {
      setError(outcome.error);
      setResult(null);
      return;
    }
    setError(null);
    setResult(outcome.value);
  }

  const reset = () => {
    setLength('16');
    setLower(true);
    setUpper(true);
    setNumbers(true);
    setSymbols(true);
    setExcludeAmbiguous(false);
    setError(null);
    setResult(null);
  };

  return (
    <div className="space-y-5">
      <form onSubmit={submit} noValidate className="space-y-4">
        <ToolField label="Length" hint="Choose 8 to 64 characters.">
          <input
            type="number"
            inputMode="numeric"
            min="8"
            max="64"
            step="1"
            value={length}
            onChange={(event) => setLength(event.target.value)}
            className={toolInputClass}
          />
        </ToolField>
        <fieldset className="space-y-2">
          <legend className="text-xs font-bold uppercase tracking-wide text-ink-secondary">Character sets</legend>
          <div className="grid gap-2 min-[480px]:grid-cols-2 text-sm">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={upper} onChange={(event) => setUpper(event.target.checked)} />
              Uppercase (A–Z)
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={lower} onChange={(event) => setLower(event.target.checked)} />
              Lowercase (a–z)
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={numbers} onChange={(event) => setNumbers(event.target.checked)} />
              Numbers (0–9)
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={symbols} onChange={(event) => setSymbols(event.target.checked)} />
              Symbols (!@#$…)
            </label>
          </div>
          <label className="mt-2 flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={excludeAmbiguous}
              onChange={(event) => setExcludeAmbiguous(event.target.checked)}
            />
            Exclude ambiguous characters (0, O, 1, l, I, |)
          </label>
        </fieldset>
        <ToolError message={error} />
        <FormActions onReset={reset} submitLabel="Generate password" />
        <p className="text-xs text-ink-muted">
          Generated in this browser with the secure random generator. The password is never sent, logged or
          stored.
        </p>
      </form>

      {result && (
        <ToolResultCard title="Generated password" copyText={result}>
          <code className="block break-all rounded-xl border border-white/10 bg-surface-overlay px-3 py-2 font-mono text-base text-ink-primary">
            {result}
          </code>
          <p className="mt-3 text-xs text-ink-muted">Copy it now. SkillNation does not save it.</p>
        </ToolResultCard>
      )}
    </div>
  );
}

export function JsonFormatter() {
  const [text, setText] = useState('');
  const [action, setAction] = useState<'format' | 'minify'>('format');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const outcome = formatJson(text, action);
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
        <ToolField label="JSON text">
          <textarea
            rows={7}
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder='{"name":"SkillNation"}'
            className={`${toolInputClass} font-mono text-xs`}
          />
        </ToolField>
        <ToolField label="Action">
          <select
            value={action}
            onChange={(event) => setAction(event.target.value as 'format' | 'minify')}
            className={toolInputClass}
          >
            <option value="format">Format with 2-space indent</option>
            <option value="minify">Minify</option>
          </select>
        </ToolField>
        <ToolError message={error} />
        <FormActions onReset={() => { setText(''); setAction('format'); setError(null); setResult(null); }} submitLabel={action === 'format' ? 'Format' : 'Minify'} />
        <p className="text-xs text-ink-muted">Parsed with the browser&apos;s strict JSON parser. Nothing is sent to the server.</p>
      </form>

      {result !== null && (
        <ToolResultCard title="JSON result" copyText={result}>
          <pre className="max-h-96 overflow-auto whitespace-pre-wrap break-words font-mono text-xs">{result}</pre>
        </ToolResultCard>
      )}
    </div>
  );
}

export function ColourPaletteGenerator() {
  const [hex, setHex] = useState('#7c3aed');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PaletteColour[] | null>(null);
  const [copiedHex, setCopiedHex] = useState<string | null>(null);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const outcome = generatePalette(hex);
    if (!outcome.ok) {
      setError(outcome.error);
      setResult(null);
      return;
    }
    setError(null);
    setResult(outcome.value);
  }

  async function copyHex(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedHex(value);
    } catch {
      setCopiedHex(null);
    }
  }

  const pickerValue = normalizeHex(hex) ?? '#000000';
  const roleLabels: Record<PaletteColour['role'], string> = {
    shade: 'Shade',
    base: 'Base',
    tint: 'Tint',
  };

  return (
    <div className="space-y-5">
      <form onSubmit={submit} noValidate className="space-y-4">
        <div className="grid gap-3 min-[480px]:grid-cols-[1fr_auto] sm:items-end">
          <ToolField label="Base colour (hex)">
            <input
              value={hex}
              onChange={(event) => setHex(event.target.value)}
              placeholder="#7c3aed"
              className={toolInputClass}
            />
          </ToolField>
          <label className="block">
            <span className="text-xs font-bold uppercase tracking-wide text-ink-secondary">Colour picker</span>
            <input
              type="color"
              value={pickerValue}
              onChange={(event) => setHex(event.target.value)}
              className="mt-1 block h-[38px] w-full min-w-[80px] cursor-pointer rounded-xl border border-surface-line bg-surface-overlay px-1"
            />
          </label>
        </div>
        <ToolError message={error} />
        <FormActions onReset={() => { setHex('#7c3aed'); setError(null); setResult(null); setCopiedHex(null); }} submitLabel="Generate palette" />
      </form>

      {result && (
        <ToolResultCard title="Colour palette" copyText={result.map((colour) => colour.hex).join(', ')}>
          <ul className="grid gap-3 sm:grid-cols-2">
            {result.map((colour) => (
              <li key={`${colour.role}-${colour.hex}`} className="rounded-xl border border-white/10 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wide text-ink-secondary">
                    {roleLabels[colour.role]}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyHex(colour.hex)}
                    className="text-xs font-semibold text-violet-accent hover:underline"
                    aria-label={`Copy ${colour.hex}`}
                  >
                    {copiedHex === colour.hex ? 'Copied' : 'Copy hex'}
                  </button>
                </div>
                <div
                  className="mt-2 h-14 w-full rounded-lg border border-white/10"
                  style={{ backgroundColor: colour.hex }}
                />
                <p className="mt-2 font-mono text-sm text-ink-primary">{colour.hex}</p>
                <p className="mt-1 text-xs text-ink-secondary">
                  On white: {colour.contrastWithWhite.toFixed(2)}:1 {colour.aaOnWhite && <span className="font-bold text-emerald-300">· AA</span>}
                </p>
                <p className="text-xs text-ink-secondary">
                  On black: {colour.contrastWithBlack.toFixed(2)}:1 {colour.aaOnBlack && <span className="font-bold text-emerald-300">· AA</span>}
                </p>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-ink-muted">
            AA marks normal-text contrast of at least 4.5:1 against that background. Lightness steps are 12 points
            from the base colour.
          </p>
        </ToolResultCard>
      )}
    </div>
  );
}
