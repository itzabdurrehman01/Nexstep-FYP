/**
 * Renders the small Markdown subset AI replies use — headings, **bold**,
 * bullet and numbered lists — same as the website's ChatText.
 */
import React from 'react';
import { Text, View, type TextStyle, type StyleProp } from 'react-native';

function inline(text: string, keyBase: number) {
  return text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map((part, i) =>
    /^\*\*[^*]+\*\*$/.test(part)
      ? <Text key={`${keyBase}-${i}`} style={{ fontWeight: '700' }}>{part.slice(2, -2)}</Text>
      : <Text key={`${keyBase}-${i}`}>{part}</Text>);
}

export function ChatText({ text = '', style }: { text?: string; style?: StyleProp<TextStyle> }) {
  return (
    <View style={{ gap: 2 }}>
      {String(text).split('\n').map((raw, i) => {
        const line = raw.trimEnd();
        if (!line.trim()) return <View key={i} style={{ height: 4 }} />;
        const heading = line.match(/^#{1,6}\s+(.*)$/);
        if (heading) return <Text key={i} style={[style, { fontWeight: '700' }]}>{inline(heading[1], i)}</Text>;
        const bullet = line.match(/^\s*[-*•]\s+(.*)$/);
        if (bullet) return <Text key={i} style={style}>{'  • '}{inline(bullet[1], i)}</Text>;
        const numbered = line.match(/^\s*(\d+)[.)]\s+(.*)$/);
        if (numbered) return <Text key={i} style={style}>{`  ${numbered[1]}. `}{inline(numbered[2], i)}</Text>;
        return <Text key={i} style={style}>{inline(line, i)}</Text>;
      })}
    </View>
  );
}
