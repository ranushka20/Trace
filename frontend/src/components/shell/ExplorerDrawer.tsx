import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, FolderPlus, Plus, Search } from 'lucide-react';
import type { ApiRequest, Collection } from '../../types/trace';
import { MethodBadge } from '../ui/MethodBadge';

interface ExplorerDrawerProps {
  collections: Collection[];
  requests: ApiRequest[];
  activeRequestId: string | null;
  onSelectRequest: (requestId: string) => void;
  onNewRequest: () => void;
  onOpenCollections: () => void;
}

export function ExplorerDrawer({
  collections,
  requests,
  activeRequestId,
  onSelectRequest,
  onNewRequest,
  onOpenCollections,
}: ExplorerDrawerProps) {
  const [query, setQuery] = useState('');
  const [collapsedIds, setCollapsedIds] = useState<Record<string, boolean>>({});

  const normalized = query.trim().toLowerCase();

  const filteredRequests = useMemo(() => {
    if (!normalized) return requests;
    return requests.filter(
      (r) =>
        r.name.toLowerCase().includes(normalized) ||
        r.url.toLowerCase().includes(normalized) ||
        r.method.toLowerCase().includes(normalized)
    );
  }, [requests, normalized]);

  const ungrouped = useMemo(
    () => filteredRequests.filter((r) => !r.collectionId),
    [filteredRequests]
  );

  const toggleFolder = (id: string) => {
    setCollapsedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <aside className="trace-drawer" aria-label="Workspace explorer">
      <div className="trace-drawer-header">
        <span className="trace-drawer-title">Explorer</span>
        <div className="trace-drawer-actions">
          <button
            type="button"
            className="trace-icon-btn"
            onClick={onOpenCollections}
            title="Manage collections"
            aria-label="Manage collections"
          >
            <FolderPlus size={14} strokeWidth={1.6} />
          </button>
          <button
            type="button"
            className="trace-icon-btn"
            onClick={onNewRequest}
            title="New API request"
            aria-label="New API request"
          >
            <Plus size={14} strokeWidth={1.6} />
          </button>
        </div>
      </div>

      <div className="trace-drawer-search">
        <div className="trace-search-box">
          <Search size={13} strokeWidth={1.6} />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter endpoints…"
            aria-label="Filter endpoints"
          />
        </div>
      </div>

      <div className="trace-drawer-scroll">
        {collections.map((col) => {
          const items = filteredRequests.filter((r) => r.collectionId === col.id);
          const isCollapsed = Boolean(collapsedIds[col.id]) && !normalized;
          return (
            <div key={col.id} className="trace-tree-group">
              <button
                type="button"
                className="trace-tree-folder"
                onClick={() => toggleFolder(col.id)}
              >
                <span className="trace-tree-folder-left">
                  {isCollapsed ? (
                    <ChevronRight size={13} strokeWidth={1.6} />
                  ) : (
                    <ChevronDown size={13} strokeWidth={1.6} />
                  )}
                  <span className="trace-tree-item-label">{col.name}</span>
                </span>
                <span className="trace-tree-count">{items.length}</span>
              </button>

              {!isCollapsed &&
                items.map((req) => (
                  <button
                    key={req.id}
                    type="button"
                    className={`trace-tree-item ${
                      activeRequestId === req.id ? 'is-selected' : ''
                    }`}
                    onClick={() => onSelectRequest(req.id)}
                  >
                    <MethodBadge method={req.method} compact />
                    <span className="trace-tree-item-label">
                      {req.name || 'Untitled'}
                    </span>
                  </button>
                ))}
            </div>
          );
        })}

        {ungrouped.length > 0 && (
          <div className="trace-tree-group">
            <div className="trace-tree-folder" style={{ cursor: 'default' }}>
              <span className="trace-tree-folder-left">
                <span className="trace-tree-item-label" style={{ color: 'var(--text-muted)' }}>
                  Scratchpad
                </span>
              </span>
              <span className="trace-tree-count">{ungrouped.length}</span>
            </div>
            {ungrouped.map((req) => (
              <button
                key={req.id}
                type="button"
                className={`trace-tree-item ${
                  activeRequestId === req.id ? 'is-selected' : ''
                }`}
                onClick={() => onSelectRequest(req.id)}
              >
                <MethodBadge method={req.method} compact />
                <span className="trace-tree-item-label">
                  {req.name || 'Untitled'}
                </span>
              </button>
            ))}
          </div>
        )}

        {filteredRequests.length === 0 && (
          <div style={{ padding: '16px 12px', color: 'var(--text-muted)', fontSize: 12 }}>
            No matching requests.
          </div>
        )}
      </div>
    </aside>
  );
}

