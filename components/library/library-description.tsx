import type { ReactNode } from 'react';

/**
 * Safe Markdown renderer for Library descriptions (SN-FS-LIB-001 §5).
 *
 * Supports the small safe subset: headings, paragraphs, bullets, numbered lists, quotes, bold,
 * inline code and https links. Raw HTML is never injected; it is rendered as plain text because
 * React escapes every string. Links open in a new tab with noopener noreferrer.
 */

function inline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\(https:\/\/[^\s)]+\))/g;
  let last = 0;
  let key = 0;
  for (const match of text.matchAll(pattern)) {
    const start = match.index ?? 0;
    if (start > last) nodes.push(text.slice(last, start));
    const token = match[0];
    const nodeKey = `${keyPrefix}-${key}`;
    key += 1;
    if (token.startsWith('**')) {
      nodes.push(
        <strong key={nodeKey} className="font-semibold text-ink-primary">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith('`')) {
      nodes.push(
        <code key={nodeKey} className="rounded bg-surface-overlay px-1.5 py-0.5 text-[0.85em] text-ink-primary">
          {token.slice(1, -1)}
        </code>,
      );
    } else {
      const link = token.match(/^\[([^\]]+)\]\((https:\/\/[^\s)]+)\)$/);
      if (link) {
        nodes.push(
          <a
            key={nodeKey}
            href={link[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-violet-accent underline hover:text-ink-primary"
          >
            {link[1]}
          </a>,
        );
      } else {
        nodes.push(token);
      }
    }
    last = start + token.length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

type Block =
  | { kind: 'heading'; level: 2 | 3 | 4; text: string }
  | { kind: 'paragraph'; text: string }
  | { kind: 'quote'; text: string }
  | { kind: 'list'; ordered: boolean; items: string[] };

function toBlocks(body: string): Block[] {
  const blocks: Block[] = [];
  const lines = body.replace(/\r\n/g, '\n').split('\n');
  let paragraph: string[] = [];
  let list: Block & { kind: 'list' } | null = null;

  const flushParagraph = () => {
    if (paragraph.length > 0) {
      blocks.push({ kind: 'paragraph', text: paragraph.join(' ') });
      paragraph = [];
    }
  };
  const flushList = () => {
    if (list) {
      blocks.push(list);
      list = null;
    }
  };

  for (const raw of lines) {
    const line = raw.trim();
    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    const bullet = line.match(/^[-*•]\s+(.+)$/);
    const numbered = line.match(/^\d+[.)]\s+(.+)$/);
    const quote = line.match(/^>\s*(.+)$/);

    if (!line) {
      flushParagraph();
      flushList();
    } else if (heading) {
      flushParagraph();
      flushList();
      blocks.push({
        kind: 'heading',
        level: (heading[1]!.length + 1) as 2 | 3 | 4,
        text: heading[2] ?? '',
      });
    } else if (bullet || numbered) {
      flushParagraph();
      const ordered = Boolean(numbered);
      const item = (bullet?.[1] ?? numbered?.[1] ?? '').trim();
      if (!list || list.ordered !== ordered) {
        flushList();
        list = { kind: 'list', ordered, items: [] };
      }
      list.items.push(item);
    } else if (quote) {
      flushParagraph();
      flushList();
      blocks.push({ kind: 'quote', text: quote[1] ?? '' });
    } else {
      flushList();
      paragraph.push(line);
    }
  }
  flushParagraph();
  flushList();
  return blocks;
}

export function LibraryDescription({ body }: { body: string }) {
  const blocks = toBlocks(body);
  if (blocks.length === 0) {
    return <p className="text-sm leading-relaxed text-ink-secondary">No description was added for this resource.</p>;
  }

  return (
    <div className="space-y-4">
      {blocks.map((block, index) => {
        const key = `${block.kind}-${index}`;
        if (block.kind === 'heading') {
          const className =
            block.level === 2
              ? 'text-xl font-extrabold tracking-tight'
              : block.level === 3
                ? 'text-lg font-bold tracking-tight'
                : 'text-base font-bold tracking-tight';
          const Heading = `h${block.level}` as 'h2' | 'h3' | 'h4';
          return (
            <Heading key={key} className={`${className} pt-2`}>
              {inline(block.text, key)}
            </Heading>
          );
        }
        if (block.kind === 'quote') {
          return (
            <blockquote
              key={key}
              className="border-l-4 border-violet-accent bg-violet-accent/10 px-4 py-3 text-sm italic leading-relaxed text-ink-primary"
            >
              {inline(block.text, key)}
            </blockquote>
          );
        }
        if (block.kind === 'list') {
          const ListTag = block.ordered ? 'ol' : 'ul';
          return (
            <ListTag
              key={key}
              className={`space-y-2 pl-5 text-sm leading-relaxed text-ink-secondary ${
                block.ordered ? 'list-decimal' : 'list-disc'
              }`}
            >
              {block.items.map((item, itemIndex) => (
                <li key={`${key}-${itemIndex}`}>{inline(item, `${key}-${itemIndex}`)}</li>
              ))}
            </ListTag>
          );
        }
        return (
          <p key={key} className="text-[15px] leading-[1.85] text-ink-secondary">
            {inline(block.text, key)}
          </p>
        );
      })}
    </div>
  );
}
