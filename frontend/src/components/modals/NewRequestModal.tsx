import { useState } from 'react';
import { X } from 'lucide-react';
import type { Collection, HttpMethod, RequestTemplate } from '../../types/trace';
import { HTTP_METHODS, REQUEST_TEMPLATES } from '../../data/workspaceDefaults';
import { MethodBadge } from '../ui/MethodBadge';

interface NewRequestModalProps {
  collections: Collection[];
  onClose: () => void;
  onCreate: (
    template: RequestTemplate,
    overrides: {
      name: string;
      url: string;
      method: HttpMethod;
      collectionId: string | null;
    }
  ) => void;
}

export function NewRequestModal({
  collections,
  onClose,
  onCreate,
}: NewRequestModalProps) {
  const [selectedTpl, setSelectedTpl] = useState<RequestTemplate>(REQUEST_TEMPLATES[0]);
  const [name, setName] = useState(REQUEST_TEMPLATES[0].defaultName);
  const [method, setMethod] = useState<HttpMethod>(REQUEST_TEMPLATES[0].method);
  const [url, setUrl] = useState(REQUEST_TEMPLATES[0].defaultUrl);
  const [collectionId, setCollectionId] = useState<string>(collections[0]?.id ?? '');

  const handleSelectTemplate = (tpl: RequestTemplate) => {
    setSelectedTpl(tpl);
    setName(tpl.defaultName);
    setMethod(tpl.method);
    setUrl(tpl.defaultUrl);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreate(selectedTpl, {
      name: name.trim() || 'Untitled request',
      url: url.trim(),
      method,
      collectionId: collectionId || null,
    });
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-req-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 id="new-req-title" className="modal-title">
            New API request
          </h2>
          <button
            type="button"
            className="trace-icon-btn"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={15} strokeWidth={1.6} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="field-group">
              <span className="field-label">Starting template</span>
              <div className="template-grid">
                {REQUEST_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    className={`template-option ${
                      selectedTpl.id === tpl.id ? 'is-selected' : ''
                    }`}
                    onClick={() => handleSelectTemplate(tpl)}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <MethodBadge method={tpl.method} compact />
                      <span style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--text-primary)' }}>
                        {tpl.label}
                      </span>
                    </div>
                    <span style={{ fontSize: 11.5, color: 'var(--text-muted)', lineHeight: 1.4 }}>
                      {tpl.summary}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="new-req-name">
                Request name
              </label>
              <input
                id="new-req-name"
                className="field-input"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Fetch user profile"
                autoFocus
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="new-req-url">
                Method & target URL
              </label>
              <div className="url-bar" style={{ height: 34 }}>
                <select
                  className={`url-method-select method-${method}`}
                  value={method}
                  onChange={(e) => setMethod(e.target.value as HttpMethod)}
                  aria-label="HTTP method"
                >
                  {HTTP_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
                <input
                  id="new-req-url"
                  className="url-input"
                  type="text"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://api.example.com/v1/resource"
                />
              </div>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="new-req-collection">
                Collection
              </label>
              <select
                id="new-req-collection"
                className="field-select"
                value={collectionId}
                onChange={(e) => setCollectionId(e.target.value)}
              >
                <option value="">Scratchpad (no collection)</option>
                {collections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Open in editor
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

