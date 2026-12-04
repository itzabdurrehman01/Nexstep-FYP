import React from 'react';

/** **bold** spans inside one line, as React elements (no HTML is injected). */
function inline(text, keyBase) {
  return text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map((part, i) =>
    /^\*\*[^*]+\*\*$/.test(part)
      ? <strong key={`${keyBase}-${i}`}>{part.slice(2, -2)}</strong>
      : <React.Fragment key={`${keyBase}-${i}`}>{part}</React.Fragment>);
}

/**
 * Renders the small Markdown subset AI replies use — headings, **bold**,
 * bullet and numbered lists — so students don't see raw ** and ### marks.
 */
export function ChatText({ text = '' }) {
  const lines = String(text).split('\n');
  return (
    <div className="space-y-1 break-words">
      {lines.map((raw, i) => {
        const line = raw.trimEnd();
        if (!line.trim()) return <div key={i} className="h-1" aria-hidden="true" />;
        const heading = line.match(/^#{1,6}\s+(.*)$/);
        if (heading) return <p key={i} className="font-bold mt-1">{inline(heading[1], i)}</p>;
        const bullet = line.match(/^\s*[-*•]\s+(.*)$/);
        if (bullet) return <p key={i} className="pl-4 relative"><span className="absolute left-1" aria-hidden="true">•</span>{inline(bullet[1], i)}</p>;
        const numbered = line.match(/^\s*(\d+)[.)]\s+(.*)$/);
        if (numbered) return <p key={i} className="pl-5 relative"><span className="absolute left-0">{numbered[1]}.</span>{inline(numbered[2], i)}</p>;
        return <p key={i}>{inline(line, i)}</p>;
      })}
    </div>
  );
}

export default ChatText;
