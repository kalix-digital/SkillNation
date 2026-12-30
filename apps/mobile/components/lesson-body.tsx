import type { ReactNode } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { colors } from '../lib/theme';

/**
 * Reading view for a lesson body (SN-MOB-001 §8).
 *
 * The body is stored as Markdown. This renders the small, safe subset the lesson records use —
 * `#`/`##`/`###` headings, paragraphs, `-`/`*` bullets, `1.` numbered lists, `>` quotes,
 * `**bold**`, `` `code` `` and `[label](https://…)` links — as native Text, mirroring the web
 * `LessonArticle` component. Anything else is shown as plain text.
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
        <Text key={nodeKey} style={styles.strong}>
          {token.slice(2, -2)}
        </Text>,
      );
    } else if (token.startsWith('`')) {
      nodes.push(
        <Text key={nodeKey} style={styles.code}>
          {token.slice(1, -1)}
        </Text>,
      );
    } else {
      const link = token.match(/^\[([^\]]+)\]\((https:\/\/[^\s)]+)\)$/);
      if (link) {
        nodes.push(
          <Text key={nodeKey} style={styles.link} onPress={() => void Linking.openURL(link[2]!)}>
            {link[1]}
          </Text>,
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
  | { kind: 'heading'; level: 1 | 2 | 3; text: string }
  | { kind: 'paragraph'; text: string }
  | { kind: 'quote'; text: string }
  | { kind: 'list'; ordered: boolean; items: string[] };

function toBlocks(body: string): Block[] {
  const blocks: Block[] = [];
  const lines = body.replace(/\r\n/g, '\n').split('\n');
  let paragraph: string[] = [];
  let list: (Block & { kind: 'list' }) | null = null;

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
      blocks.push({ kind: 'heading', level: heading[1]!.length as 1 | 2 | 3, text: heading[2] ?? '' });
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

export function LessonBody({ body }: { body: string | null }) {
  const blocks = body ? toBlocks(body) : [];

  if (blocks.length === 0) {
    return <Text style={styles.empty}>This lesson has no written content yet.</Text>;
  }

  return (
    <View style={styles.container}>
      {blocks.map((block, index) => {
        const key = `${block.kind}-${index}`;
        if (block.kind === 'heading') {
          return (
            <Text
              key={key}
              accessibilityRole="header"
              style={[styles.heading, block.level === 1 ? styles.heading1 : block.level === 2 ? styles.heading2 : styles.heading3]}
            >
              {inline(block.text, key)}
            </Text>
          );
        }
        if (block.kind === 'quote') {
          return (
            <View key={key} style={styles.quote}>
              <Text style={styles.quoteText}>{inline(block.text, key)}</Text>
            </View>
          );
        }
        if (block.kind === 'list') {
          return (
            <View key={key} style={styles.list}>
              {block.items.map((item, itemIndex) => (
                <View key={`${key}-${itemIndex}`} style={styles.listItem}>
                  <Text style={styles.bullet}>{block.ordered ? `${itemIndex + 1}.` : '•'}</Text>
                  <Text style={styles.paragraph}>{inline(item, `${key}-${itemIndex}`)}</Text>
                </View>
              ))}
            </View>
          );
        }
        return (
          <Text key={key} style={styles.paragraph}>
            {inline(block.text, key)}
          </Text>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 14 },
  heading: { color: colors.text, fontWeight: '700' },
  heading1: { fontSize: 21 },
  heading2: { fontSize: 19 },
  heading3: { fontSize: 17 },
  paragraph: { color: colors.textSecondary, fontSize: 15, lineHeight: 24, flexShrink: 1 },
  strong: { color: colors.text, fontWeight: '700' },
  code: { color: colors.text, backgroundColor: colors.overlay, fontFamily: 'monospace', fontSize: 14 },
  link: { color: colors.violet, textDecorationLine: 'underline' },
  quote: {
    borderLeftWidth: 3,
    borderLeftColor: colors.violet,
    backgroundColor: 'rgba(167,139,250,0.12)',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
  },
  quoteText: { color: colors.text, fontSize: 14, fontStyle: 'italic', lineHeight: 21 },
  list: { gap: 8 },
  listItem: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  bullet: { color: colors.textMuted, fontSize: 15, lineHeight: 24 },
  empty: { color: colors.textSecondary, fontSize: 15, lineHeight: 24 },
});
