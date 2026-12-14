import type { ReactNode } from 'react';

/**
 * The reading view for a lesson with no video and no audio (P8-44, 16 December 2026).
 *
 * Text lessons (`type = text`), image lessons (`type = image`, SN-FS-CM-F04) and mixed
 * lessons whose content is writing and pictures — the lessons that read like a blog
 * post — open here instead of in the video frame. The layout matches the rest of the
 * learning page: the same card, border and colours as the Lesson Overview panel, the
 * lesson picture first when the record carries one, then the stored body set as
 * readable paragraphs. There is no player and no fake control; the green Mark as
 * Complete card in the right column is how the learner finishes the lesson.
 *
 * The body is stored as Markdown (`body_markdown`). This renders the small, safe
 * subset those records use — `#`/`##`/`###` headings, paragraphs, `-`/`*` bullets,
 * `1.` numbered lists, `>` quotes, `**bold**`, `` `code` `` and `[label](https://…)`
 * links — without a Markdown dependency. Anything else is shown as plain text.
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
      nodes.push(<strong key={nodeKey} className="font-semibold text-ink-primary">{token.slice(2, -2)}</strong>);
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
            rel="noreferrer"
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
      blocks.push({ kind: 'heading', level: (heading[1]!.length + 1) as 2 | 3 | 4, text: heading[2] ?? '' });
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

export function LessonArticle({
  title,
  body,
  imageUrl,
}: {
  title: string;
  body: string | null;
  imageUrl: string | null;
}) {
  const blocks = body ? toBlocks(body) : [];

  return (
    <article className="overflow-hidden rounded-card border border-surface-line bg-surface-raised/60">
      <h2 className="sr-only">{title}</h2>
      {imageUrl && (
        <figure>
          {/* A lesson picture is gated media behind a short-lived signed URL, so a plain
              img is used (the same choice the video player's image branch makes). */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={imageUrl} alt={title} className="max-h-[480px] w-full object-cover" />
        </figure>
      )}
      <div className="p-5 sm:p-8">
        {blocks.length === 0 ? (
          <p className="text-sm leading-relaxed text-ink-secondary">
            This lesson has no written content yet. Its picture is shown above.
          </p>
        ) : (
          <div className="mx-auto max-w-2xl space-y-4">
            {blocks.map((block, index) => {
              const key = `${block.kind}-${index}`;
              if (block.kind === 'heading') {
                const className =
                  block.level === 2
                    ? 'text-xl font-extrabold tracking-tight'
                    : block.level === 3
                      ? 'text-lg font-bold tracking-tight'
                      : 'text-base font-bold tracking-tight';
                const Heading = (`h${block.level}`) as 'h2' | 'h3' | 'h4';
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
        )}
      </div>
    </article>
  );
}
