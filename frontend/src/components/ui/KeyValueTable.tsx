import { Plus, Trash2 } from 'lucide-react';
import type { KeyValueRow } from '../../types/trace';
import { createKeyValueRow } from '../../data/workspaceDefaults';

interface KeyValueTableProps {
  rows: KeyValueRow[];
  keyPlaceholder?: string;
  valuePlaceholder?: string;
  onChange: (nextRows: KeyValueRow[]) => void;
}

export function KeyValueTable({
  rows,
  keyPlaceholder = 'key',
  valuePlaceholder = 'value',
  onChange,
}: KeyValueTableProps) {
  const handleUpdate = (id: string, patch: Partial<KeyValueRow>) => {
    const next = rows.map((row) => (row.id === id ? { ...row, ...patch } : row));
    onChange(next);
  };

  const handleRemove = (id: string) => {
    const filtered = rows.filter((row) => row.id !== id);
    onChange(filtered.length > 0 ? filtered : [createKeyValueRow()]);
  };

  const handleAdd = () => {
    onChange([...rows, createKeyValueRow()]);
  };

  return (
    <div>
      <div className="kv-table">
        <div className="kv-head">
          <div />
          <div>Key</div>
          <div>Value</div>
          <div />
        </div>
        {rows.map((row) => (
          <div
            key={row.id}
            className={`kv-row ${row.enabled ? '' : 'is-disabled'}`}
          >
            <label className="kv-cell-check" title="Enable row">
              <input
                type="checkbox"
                checked={row.enabled}
                onChange={(e) => handleUpdate(row.id, { enabled: e.target.checked })}
                aria-label={`Enable ${row.key || 'row'}`}
              />
            </label>
            <input
              className="kv-cell-input"
              type="text"
              value={row.key}
              placeholder={keyPlaceholder}
              onChange={(e) => handleUpdate(row.id, { key: e.target.value })}
              spellCheck={false}
            />
            <input
              className="kv-cell-input"
              type="text"
              value={row.value}
              placeholder={valuePlaceholder}
              onChange={(e) => handleUpdate(row.id, { value: e.target.value })}
              spellCheck={false}
            />
            <button
              type="button"
              className="kv-cell-remove"
              onClick={() => handleRemove(row.id)}
              title="Remove row"
              aria-label="Remove row"
            >
              <Trash2 size={13} strokeWidth={1.6} />
            </button>
          </div>
        ))}
      </div>
      <div className="kv-footer">
        <button type="button" className="btn btn-subtle btn-sm" onClick={handleAdd}>
          <Plus size={13} strokeWidth={1.6} />
          Add row
        </button>
      </div>
    </div>
  );
}

