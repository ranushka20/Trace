interface CodeEditorProps {
  value: string;
  onChange?: (next: string) => void;
  placeholder?: string;
  readOnly?: boolean;
  minHeight?: number;
}

export function CodeEditor({
  value,
  onChange,
  placeholder = '',
  readOnly = false,
  minHeight = 160,
}: CodeEditorProps) {
  const lineCount = Math.max(1, value.split('\n').length);
  const lines = Array.from({ length: Math.max(lineCount, 6) }, (_, idx) => idx + 1);

  return (
    <div className="code-editor-box" style={{ minHeight }}>
      <div className="code-gutter" aria-hidden="true">
        {lines.map((n) => (
          <div key={n}>{n}</div>
        ))}
      </div>
      <textarea
        className="code-textarea"
        style={{ minHeight }}
        value={value}
        placeholder={placeholder}
        readOnly={readOnly}
        spellCheck={false}
        onChange={(e) => onChange?.(e.target.value)}
      />
    </div>
  );
}

