type Quote = { id: string; quote: string };
type EmailTextProps = { text: string; quotes: Quote[]; activeId: string | null; onActive: (id: string | null) => void };

/** Cuts the email at every quoted phrase, in the order the phrases appear. */
function splitByQuotes(text: string, quotes: Quote[]) {
  const found = quotes
    .map((q) => ({ ...q, at: text.indexOf(q.quote) }))
    .filter((q) => q.at >= 0 && q.quote)
    .sort((a, b) => a.at - b.at);
  const parts: { id: string | null; text: string }[] = [];
  let end = 0;
  for (const { id, quote, at } of found) {
    if (at < end) continue;
    parts.push({ id: null, text: text.slice(end, at) }, { id, text: quote });
    end = at + quote.length;
  }
  return [...parts, { id: null, text: text.slice(end) }];
}

/** The original email. The words behind each request line are marked. */
export function EmailText({ text, quotes, activeId, onActive }: EmailTextProps) {
  return (
    <p className="email-text">
      {splitByQuotes(text, quotes).map((part, i) =>
        part.id ? (
          <mark key={i} data-active={part.id === activeId || undefined} onMouseEnter={() => onActive(part.id)} onMouseLeave={() => onActive(null)}>{part.text}</mark>
        ) : (
          part.text
        ),
      )}
    </p>
  );
}
