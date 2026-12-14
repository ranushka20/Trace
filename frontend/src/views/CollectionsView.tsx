import { useState } from 'react';
import { ArrowUpRight, FolderClosed, FolderPlus, Plus, Trash2 } from 'lucide-react';
import type { ApiRequest, Collection } from '../types/trace';
import { REQUEST_TEMPLATES } from '../data/workspaceDefaults';
import { EmptyState } from '../components/ui/EmptyState';
import { MethodBadge } from '../components/ui/MethodBadge';

interface CollectionsViewProps {
  collections: Collection[];
  requests: ApiRequest[];
  onOpenRequest: (requestId: string) => void;
  onCreateCollection: (name: string, baseUrl: string, description: string) => Promise<Collection | null>;
  onDeleteCollection: (collectionId: string) => Promise<void> | void;
  onCreateRequestInCollection: (collectionId: string) => void;
}

export function CollectionsView({
  collections,
  requests,
  onOpenRequest,
  onCreateCollection,
  onDeleteCollection,
  onCreateRequestInCollection,
}: CollectionsViewProps) {
  const [selectedId, setSelectedId] = useState<string>(collections[0]?.id ?? '');
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [description, setDescription] = useState('');

  const activeCollection =
    collections.find((c) => c.id === selectedId) ?? collections[0] ?? null;
  const scopedRequests = activeCollection
    ? requests.filter((r) => r.collectionId === activeCollection.id)
    : [];

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const created = await onCreateCollection(name, baseUrl, description);
    if (created) {
      setSelectedId(created.id);
      setName('');
      setBaseUrl('');
      setDescription('');
      setCreating(false);
    }
  };

  return (
    <div className="page-view">
      <header className="page-header">
        <div>
          <h1 className="page-title">Collections</h1>
          <p className="page-subtitle">
            Group related endpoints, base URLs, and schema baselines.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => setCreating((v) => !v)}
        >
          <FolderPlus size={13} strokeWidth={1.7} />
          New collection
        </button>
      </header>

      <div className="collections-split">
        <aside className="collections-list-pane" aria-label="Collections list">
          {collections.map((col) => {
            const count = requests.filter((r) => r.collectionId === col.id).length;
            const isSelected = activeCollection?.id === col.id;
            return (
              <button
                key={col.id}
                type="button"
                className={`collection-card-row ${isSelected ? 'is-active' : ''}`}
                onClick={() => setSelectedId(col.id)}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                  <span style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--text-primary)' }}>
                    {col.name}
                  </span>
                  <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    {count}
                  </span>
                </div>
                <span
                  className="mono"
                  style={{
                    fontSize: 11,
                    color: 'var(--text-muted)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    width: '100%',
                  }}
                >
                  {col.baseUrl || 'No base URL'}
                </span>
              </button>
            );
          })}
        </aside>

        <section className="collection-detail-pane">
          {creating && (
            <form
              onSubmit={handleCreate}
              className="surface-panel"
              style={{ marginBottom: 20, maxWidth: 520 }}
            >
              <h2 className="surface-panel-title" style={{ marginBottom: 12 }}>
                Create collection
              </h2>
              <div className="form-stack">
                <div className="field-group">
                  <label className="field-label" htmlFor="col-name">
                    Name
                  </label>
                  <input
                    id="col-name"
                    className="field-input"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Payments Service"
                    required
                    autoFocus
                  />
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="col-base">
                    Base URL (optional)
                  </label>
                  <input
                    id="col-base"
                    className="field-input mono"
                    type="text"
                    value={baseUrl}
                    onChange={(e) => setBaseUrl(e.target.value)}
                    placeholder="https://api.internal.dev"
                  />
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="col-desc">
                    Description
                  </label>
                  <input
                    id="col-desc"
                    className="field-input"
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Core endpoints for..."
                  />
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="submit" className="btn btn-primary btn-sm">
                    Create
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setCreating(false)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </form>
          )}

          {activeCollection ? (
            <div style={{ maxWidth: 760 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  gap: 16,
                  paddingBottom: 16,
                  marginBottom: 16,
                  borderBottom: '1px solid var(--border-subtle)',
                }}
              >
                <div>
                  <h2 style={{ margin: 0, fontSize: 16, fontWeight: 500 }}>
                    {activeCollection.name}
                  </h2>
                  <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--text-secondary)' }}>
                    {activeCollection.description || 'No description provided.'}
                  </p>
                  {activeCollection.baseUrl && (
                    <div className="mono" style={{ marginTop: 6, fontSize: 11.5, color: 'var(--text-muted)' }}>
                      Base: {activeCollection.baseUrl}
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => onCreateRequestInCollection(activeCollection.id)}
                  >
                    <Plus size={13} strokeWidth={1.6} />
                    Add request ({REQUEST_TEMPLATES[0].method})
                  </button>
                  <button
                    type="button"
                    className="btn btn-subtle btn-sm"
                    onClick={() => onDeleteCollection(activeCollection.id)}
                    title="Delete collection"
                  >
                    <Trash2 size={13} strokeWidth={1.6} />
                  </button>
                </div>
              </div>

              {scopedRequests.length === 0 ? (
                <EmptyState
                  icon={<FolderClosed size={16} strokeWidth={1.6} />}
                  title="Collection is empty"
                  description="Add an API request to this collection to organize endpoints together."
                  action={
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => onCreateRequestInCollection(activeCollection.id)}
                    >
                      <Plus size={13} strokeWidth={1.6} />
                      Add request
                    </button>
                  }
                />
              ) : (
                <div className="quiet-list">
                  {scopedRequests.map((req) => (
                    <button
                      key={req.id}
                      type="button"
                      className="quiet-row"
                      onClick={() => onOpenRequest(req.id)}
                    >
                      <div className="quiet-row-left">
                        <MethodBadge method={req.method} />
                        <span className="quiet-row-name">{req.name}</span>
                        <span className="quiet-row-url">
                          {req.url || 'No URL configured'}
                        </span>
                      </div>
                      <span className="quiet-row-meta">
                        Edit <ArrowUpRight size={12} style={{ verticalAlign: -2 }} />
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <EmptyState
              icon={<FolderClosed size={16} strokeWidth={1.6} />}
              title="No collections yet"
              description="Create a collection to group related endpoints and schema baselines."
            />
          )}
        </section>
      </div>
    </div>
  );
}

