import { useMemo, useState } from 'react';
import {
  Activity,
  Clock3,
  FolderClosed,
  Home,
  Play,
  Plus,
  Search,
  TerminalSquare,
} from 'lucide-react';
import type { ApiRequest, NavSection } from '../../types/trace';
import { MethodBadge } from '../ui/MethodBadge';

interface CommandPaletteProps {
  requests: ApiRequest[];
  hasActiveRequest: boolean;
  onClose: () => void;
  onNavigate: (section: NavSection) => void;
  onSelectRequest: (requestId: string) => void;
  onNewRequest: () => void;
  onExecuteActive: () => void;
}

export function CommandPalette({
  requests,
  hasActiveRequest,
  onClose,
  onNavigate,
  onSelectRequest,
  onNewRequest,
  onExecuteActive,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();

    const navCommands = [
      {
        id: 'act_new',
        label: 'New API request',
        group: 'Action',
        icon: <Plus size={14} strokeWidth={1.6} />,
        run: () => {
          onClose();
          onNewRequest();
        },
      },
      ...(hasActiveRequest
        ? [
            {
              id: 'act_send',
              label: 'Execute active HTTP request',
              group: 'Action',
              icon: <Play size={14} strokeWidth={1.6} />,
              run: () => {
                onClose();
                onExecuteActive();
              },
            },
          ]
        : []),
      {
        id: 'nav_home',
        label: 'Go to Workspace Home',
        group: 'View',
        icon: <Home size={14} strokeWidth={1.6} />,
        run: () => {
          onNavigate('home');
          onClose();
        },
      },
      {
        id: 'nav_req',
        label: 'Go to Request Editor',
        group: 'View',
        icon: <TerminalSquare size={14} strokeWidth={1.6} />,
        run: () => {
          onNavigate('request');
          onClose();
        },
      },
      {
        id: 'nav_intel',
        label: 'Go to Trace Intelligence',
        group: 'View',
        icon: <Activity size={14} strokeWidth={1.6} />,
        run: () => {
          onNavigate('intelligence');
          onClose();
        },
      },
      {
        id: 'nav_hist',
        label: 'Go to Request History',
        group: 'View',
        icon: <Clock3 size={14} strokeWidth={1.6} />,
        run: () => {
          onNavigate('history');
          onClose();
        },
      },
      {
        id: 'nav_col',
        label: 'Go to Collections',
        group: 'View',
        icon: <FolderClosed size={14} strokeWidth={1.6} />,
        run: () => {
          onNavigate('collections');
          onClose();
        },
      },
    ];

    const requestCommands = requests.map((req) => ({
      id: `req_${req.id}`,
      label: `${req.name}${req.url ? ` — ${req.url}` : ''}`,
      group: 'Request',
      icon: <MethodBadge method={req.method} compact />,
      run: () => {
        onSelectRequest(req.id);
        onClose();
      },
    }));

    const all = [...navCommands, ...requestCommands];
    if (!q) return all;
    return all.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q)
    );
  }, [
    query,
    requests,
    hasActiveRequest,
    onClose,
    onNewRequest,
    onExecuteActive,
    onNavigate,
    onSelectRequest,
  ]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="cmd-input-wrap">
          <Search size={15} strokeWidth={1.6} style={{ color: 'var(--text-muted)' }} />
          <input
            className="cmd-input"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to endpoint, view, or action…"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === 'Enter' && items[0]) {
                e.preventDefault();
                items[0].run();
              }
            }}
          />
          <kbd>Esc</kbd>
        </div>

        <div className="cmd-list">
          {items.length > 0 ? (
            items.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                className={`cmd-item ${idx === 0 ? 'is-active' : ''}`}
                onClick={item.run}
              >
                <span className="cmd-item-left">
                  {item.icon}
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {item.label}
                  </span>
                </span>
                <span className="cmd-item-group">{item.group}</span>
              </button>
            ))
          ) : (
            <div style={{ padding: '18px 12px', color: 'var(--text-muted)', fontSize: 12 }}>
              No matching commands or endpoints.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

