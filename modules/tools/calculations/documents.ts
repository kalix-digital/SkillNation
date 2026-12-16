import { fail, ok, type CalcResult } from './result';

/** SN-FS-TOOLS-001 §6.3 rows 10–11: word counter and text formatter rules. */
export type TextStats = {
  words: number;
  charactersWithSpaces: number;
  charactersWithoutSpaces: number;
  sentences: number;
  paragraphs: number;
  readingMinutes: number;
};

export function countText(text: string): CalcResult<TextStats> {
  const source = typeof text === 'string' ? text : '';
  const trimmed = source.trim();
  const words = trimmed ? trimmed.split(/\s+/u).length : 0;
  const charactersWithSpaces = Array.from(source).length;
  const charactersWithoutSpaces = Array.from(source.replace(/\s/gu, '')).length;
  const sentences = trimmed
    ? trimmed.split(/[.!?]+/u).filter((part) => part.trim().length > 0).length
    : 0;
  const paragraphs = trimmed
    ? trimmed.split(/\r?\n[ \t]*\r?\n/u).filter((part) => part.trim().length > 0).length
    : 0;
  const readingMinutes = words === 0 ? 0 : Math.ceil(words / 200);
  return ok({
    words,
    charactersWithSpaces,
    charactersWithoutSpaces,
    sentences,
    paragraphs,
    readingMinutes,
  });
}

export type TextAction =
  | 'trim'
  | 'collapse-spaces'
  | 'remove-blank-lines'
  | 'upper'
  | 'lower'
  | 'sentence'
  | 'title';

export const TEXT_ACTIONS: { value: TextAction; label: string }[] = [
  { value: 'trim', label: 'Trim ends' },
  { value: 'collapse-spaces', label: 'Collapse spaces' },
  { value: 'remove-blank-lines', label: 'Remove extra blank lines' },
  { value: 'upper', label: 'UPPERCASE' },
  { value: 'lower', label: 'lowercase' },
  { value: 'sentence', label: 'Sentence case' },
  { value: 'title', label: 'Title Case' },
];

export function formatText(text: string, action: TextAction): CalcResult<string> {
  if (typeof text !== 'string') return fail('Enter text to format.');
  switch (action) {
    case 'trim':
      return ok(text.trim());
    case 'collapse-spaces':
      return ok(text.replace(/[^\S\r\n]+/gu, ' ').trim());
    case 'remove-blank-lines':
      return ok(text.replace(/\r\n/gu, '\n').replace(/\n[ \t]*\n(?:[ \t]*\n)+/gu, '\n\n').trim());
    case 'upper':
      return ok(text.toUpperCase());
    case 'lower':
      return ok(text.toLowerCase());
    case 'sentence': {
      const lower = text.toLowerCase();
      return ok(
        lower.replace(/(^\s*\p{Ll}|[.!?]\s+\p{Ll})/gu, (match) => match.toUpperCase()),
      );
    }
    case 'title':
      return ok(
        text.replace(/\S+/gu, (word) => {
          const chars = Array.from(word);
          return (chars[0] ?? '').toLocaleUpperCase() + chars.slice(1).join('').toLocaleLowerCase();
        }),
      );
    default:
      return fail('Choose a formatting action.');
  }
}

export function formatJson(text: string, action: 'format' | 'minify'): CalcResult<string> {
  if (typeof text !== 'string' || text.trim() === '') return fail('Paste JSON text.');
  if (action !== 'format' && action !== 'minify') return fail('Choose format or minify.');
  try {
    const parsed: unknown = JSON.parse(text);
    return ok(action === 'format' ? JSON.stringify(parsed, null, 2) : JSON.stringify(parsed));
  } catch (error) {
    return fail(error instanceof Error ? error.message : 'Invalid JSON.');
  }
}
