import { Children, createContext, Fragment, memo, useContext } from 'react';
import { Keyboard, Linking, Platform, ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useColors } from '@/components/ui';
import { readingWords } from '@/domains/reading/reader-model';

const MarkdownText = createContext<{ compact: boolean; selectable?: boolean; textStyle?: StyleProp<TextStyle> }>({ compact: false });

/** What a touched word does. Without `tap`, only holding it opens the look-up. */
export const WordTouch = createContext<{ open: (word: string) => void; tap: boolean } | null>(null);

export function Words({ children }: { children: React.ReactNode }) {
  const touch = useContext(WordTouch);
  if (!touch) return children;
  return Children.map(children, child => {
    if (typeof child !== 'string') return child;
    const words = readingWords(child);
    return <>
      {words.map(({ start, end }, index) => {
        const word = child.slice(start, end);
        const open = () => touch.open(word);
        return <Fragment key={start}>
          {child.slice(index ? words[index - 1].end : 0, start)}
          <Text suppressHighlighting onPress={touch.tap ? open : Keyboard.dismiss} onLongPress={open}>{word}</Text>
        </Fragment>;
      })}
      {child.slice(words.at(-1)?.end ?? 0)}
    </>;
  });
}

function Paragraph({ children, style }: Pick<React.ComponentProps<typeof Text>, 'children' | 'style'>) {
  const colors = useColors();
  const { compact, selectable, textStyle } = useContext(MarkdownText);
  return <Text selectable={selectable ?? Platform.OS === 'web'} style={[styles.text, compact && styles.compact, { color: colors.text }, textStyle, style]}><Words>{children}</Words></Text>;
}

function List({ children, start }: { children: React.ReactNode; start?: number }) {
  return <View style={styles.list}>
    {Children.toArray(children).filter(child => typeof child !== 'string').map((child, index) =>
      <View key={index} style={styles.listRow}>
        <Paragraph>{start === undefined ? '•' : `${start + index}.`}</Paragraph>
        <View style={styles.listBody}>{child}</View>
      </View>)}
  </View>;
}

const components: Components = {
  p: ({ children }) => <Paragraph>{children}</Paragraph>,
  h1: ({ children }) => <Paragraph style={styles.title}>{children}</Paragraph>,
  h2: ({ children }) => <Paragraph style={styles.heading}>{children}</Paragraph>,
  h3: ({ children }) => <Paragraph style={styles.strong}>{children}</Paragraph>,
  h4: ({ children }) => <Paragraph style={styles.strong}>{children}</Paragraph>,
  h5: ({ children }) => <Paragraph style={styles.strong}>{children}</Paragraph>,
  h6: ({ children }) => <Paragraph style={styles.strong}>{children}</Paragraph>,
  strong: ({ children }) => <Text style={styles.strong}><Words>{children}</Words></Text>,
  em: ({ children }) => <Text style={styles.emphasis}><Words>{children}</Words></Text>,
  del: ({ children }) => <Text style={styles.strike}>{children}</Text>,
  code: ({ children }) => <Text style={styles.code}>{children}</Text>,
  pre: ({ children }) => <ScrollView horizontal style={styles.codeBlock}><Paragraph>{children}</Paragraph></ScrollView>,
  blockquote: ({ children }) => <View style={styles.quote}>{blocks(children)}</View>,
  ul: ({ children }) => <List>{children}</List>,
  ol: ({ children, start }) => <List start={start ?? 1}>{children}</List>,
  li: ({ children }) => {
    const items = Children.toArray(children);
    const firstBlock = items.findIndex(child => typeof child === 'object' && 'type' in child
      && listBlocks.some(Component => Component === child.type));
    if (firstBlock < 0) return <Paragraph>{children}</Paragraph>;
    const inline = items.slice(0, firstBlock);
    return <View style={styles.list}>
      {inline.some(child => typeof child !== 'string' || child.trim()) && <Paragraph>{inline}</Paragraph>}
      {blocks(items.slice(firstBlock))}
    </View>;
  },
  section: ({ children }) => <View style={styles.list}>{blocks(children)}</View>,
  sup: ({ children }) => <Text style={styles.code}>{children}</Text>,
  input: ({ checked }) => <Text>{checked ? '☑ ' : '☐ '}</Text>,
  br: () => <Text>{'\n'}</Text>,
  hr: () => <View style={styles.rule} />,
  a: ({ href, children }) => <Text accessibilityRole={href ? 'link' : undefined} style={styles.link}
    onPress={href && /^(https?:|mailto:)/i.test(href) ? () => { void Linking.openURL(href).catch(() => undefined); } : undefined}>
    {children}
  </Text>,
  img: ({ alt }) => <Text style={styles.emphasis}>{alt ? `[Image: ${alt}]` : '[Image]'}</Text>,
  table: ({ children }) => <ScrollView horizontal><View>{blocks(children)}</View></ScrollView>,
  thead: ({ children }) => <View>{blocks(children)}</View>,
  tbody: ({ children }) => <View>{blocks(children)}</View>,
  tr: ({ children }) => <View style={styles.tableRow}>{blocks(children)}</View>,
  th: ({ children }) => <View style={styles.cell}><Paragraph style={styles.strong}>{children}</Paragraph></View>,
  td: ({ children }) => <View style={styles.cell}><Paragraph>{children}</Paragraph></View>,
};

const listBlocks = [
  components.p, components.ul, components.ol, components.blockquote, components.pre,
  components.h1, components.h2, components.h3, components.h4, components.h5, components.h6,
  components.table, components.hr, components.section,
];

function blocks(children: React.ReactNode) {
  return Children.toArray(children).filter(child => typeof child !== 'string');
}

const plugins = [remarkGfm];
const stripRootWhitespace = () => (tree: { children: { type: string; value?: string }[] }) => {
  tree.children = tree.children.filter(node => node.type !== 'text' || node.value?.trim());
};
const rehypePlugins = [stripRootWhitespace];

export const MessageMarkdown = memo(function MessageMarkdown({ text, compact = false, selectable, textStyle }: {
  text: string; compact?: boolean; selectable?: boolean; textStyle?: StyleProp<TextStyle>;
}) {
  return <MarkdownText.Provider value={{ compact, selectable, textStyle }}><View style={styles.markdown}>
    <ReactMarkdown components={components} remarkPlugins={plugins} rehypePlugins={rehypePlugins} skipHtml>{text}</ReactMarkdown>
  </View></MarkdownText.Provider>;
});

const styles = StyleSheet.create({
  markdown: { gap: 8, minWidth: 0 },
  text: Platform.OS === 'web' ? { fontFamily: 'Inter-Regular', fontSize: 15, lineHeight: 24.375 } : { fontFamily: 'Inter-Regular', fontSize: 17, lineHeight: 23 },
  compact: { fontSize: 14, lineHeight: 20 },
  title: { fontFamily: 'Inter-SemiBold', fontSize: 18, lineHeight: 25 },
  heading: { fontFamily: 'Inter-SemiBold', fontSize: 16 },
  strong: { fontFamily: 'Inter-SemiBold' },
  emphasis: { fontStyle: 'italic' },
  strike: { textDecorationLine: 'line-through' },
  code: { fontFamily: 'monospace', fontSize: 13 },
  codeBlock: { backgroundColor: '#88888818', borderRadius: 8, padding: 8 },
  list: { gap: 4 },
  listRow: { flexDirection: 'row', gap: 6, paddingLeft: 8 },
  listBody: { flexShrink: 1, minWidth: 0 },
  quote: { gap: 6, borderLeftWidth: 2, borderColor: '#88888866', paddingLeft: 10 },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: '#88888866' },
  link: { textDecorationLine: 'underline' },
  tableRow: { flexDirection: 'row' },
  cell: { width: 120, borderWidth: StyleSheet.hairlineWidth, borderColor: '#88888866', padding: 5 },
});
