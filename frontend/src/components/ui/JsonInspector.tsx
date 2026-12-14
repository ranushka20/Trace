import { useMemo, useState } from 'react';
import { Check, Copy, Search } from 'lucide-react';

interface JsonInspectorProps {
  body: string | null | undefined;
  contentType: string | null | undefined;
}

type TokenKind = 'key' | 'string' | 'number' | 'boolean' | 'null' | 'punct';

interface Token {
  text: string;
  kind: TokenKind;
}

function tokenizeJson(formatted: string): Token[] {
  const tokens: Token[] = [];
  const pattern =
    /("(?:\\u[a-fA-F0-9]{4}|\\[^u]|[^\\"])*"(?=\s*:))|("(?:\\u[a-fA-F0-9]{4}|\\[^u]|[^\\"])*")|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|\b(true|false)\b|\b(null)\b|([{}\[\],:])|(\s+)|([^\s{}\[\],:"]+)/g;

  let match: RegExpExecArray | null;
  while ((match = pattern.exec(formatted)) !== null) {
    if (match[1]) tokens.push({ text: match[1], kind: 'key' });
    else if (match[2]) tokens.push({ text: match[2], kind: 'string' });
    else if (match[3]) tokens.push({ text: match[3], kind: 'number' });
    else if (match[4]) tokens.push({ text: match[4], kind: 'boolean' });
    else if (match[5]) tokens.push({ text: match[5], kind: 'null' });
    else tokens.push({ text: match[0], kind: 'punct' });
  }
  return tokens;
}

function renderWithSearch(text: string, query: string) {
  if (!query) return text;
  const lower = text.toLowerCase();
  const q = query.toLowerCase();
  const parts: Array<{ str: string; hit: boolean }> = [];
  let cursor = 0;

  while (cursor < text.length) {
    const idx = lower.indexOf(q, cursor);
    if (idx === -1) {
      parts.push({ str: text.slice(cursor), hit: false });
      break;
    }
    if (idx > cursor) {
      parts.push({ str: text.slice(cursor, idx), hit: false });
    }
    parts.push({ str: text.slice(idx, idx + query.length), hit: true });
    cursor = idx + query.length;
  }

  return parts.map((p, i) =>
    p.hit ? (
      <mark key={i} className="json-search-hit">
        {p.str}
      </mark>
    ) : (
      <span key={i}>{p.str}</span>
    )
  );
}

export function JsonInspector({ body, contentType }: JsonInspectorProps) {
  const [viewMode, setViewMode] = useState<'pretty' | 'raw'>('pretty');
  const [searchQuery, setSearchQuery] = useState('');
  const [copied, setCopied] = useState(false);

  const rawBody = body ?? '';

  const parsedInfo = useMemo(() => {
    if (!rawBody.trim()) return { isJson: false, formatted: '' };
    try {
      const parsed = JSON.parse(rawBody);
      return { isJson: true, formatted: JSON.stringify(parsed, null, 2) };
    } catch {
      return { isJson: false, formatted: rawBody };
    }
  }, [rawBody]);

  const displayedText =
    viewMode === 'pretty' && parsedInfo.isJson ? parsedInfo.formatted : rawBody;

  const lines = useMemo(() => displayedText.split('\n'), [displayedText]);

  const matchCount = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || !displayedText) return 0;
    const hay = displayedText.toLowerCase();
    let count = 0;
    let pos = 0;
    while ((pos = hay.indexOf(q, pos)) !== -1) {
      count++;
      pos += q.length;
    }
    return count;
  }, [displayedText, searchQuery]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(displayedText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="json-inspector">
      <div className="json-toolbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div className="segmented" role="group" aria-label="Response format">
            <button
              type="button"
              className={`segmented-item ${viewMode === 'pretty' ? 'is-active' : ''}`}
              onClick={() => setViewMode('pretty')}
            >
              Pretty
            </button>
            <button
              type="button"
              className={`segmented-item ${viewMode === 'raw' ? 'is-active' : ''}`}
              onClick={() => setViewMode('raw')}
            >
              Raw
            </button>
          </div>
          {contentType && (
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              {contentType.split(';')[0]}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div className="trace-search-box" style={{ width: 200, height: 26 }}>
            <Search size={12} strokeWidth={1.6} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Find in response…"
              aria-label="Search within response"
            />
            {searchQuery.trim() && (
              <span className="mono" style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                {matchCount}
              </span>
            )}
          </div>

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={handleCopy}
            title="Copy response to clipboard"
          >
            {copied ? (
              <>
                <Check size={12} strokeWidth={1.8} style={{ color: 'var(--tone-success)' }} />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy size={12} strokeWidth={1.6} />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
      </div>

      <div className="json-code-surface">
        {lines.map((line, idx) => {
          const lineTokens =
            viewMode === 'pretty' && parsedInfo.isJson
              ? tokenizeJson(line)
              : [{ text: line, kind: 'punct' as TokenKind }];

          return (
            <div key={idx} className="json-line">
              <span className="json-line-num">{idx + 1}</span>
              <span className="json-line-content">
                {lineTokens.map((tok, tIdx) => (
                  <span key={tIdx} className={`tok-${tok.kind}`}>
                    {renderWithSearch(tok.text, searchQuery.trim())}
                  </span>
                ))}
                {line === '' ? ' ' : null}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

