import { Command, PanelLeft, Plus, X } from 'lucide-react';
import type { ApiRequest, NavSection, ServiceHealth } from '../../types/trace';
import { MethodBadge } from '../ui/MethodBadge';

interface TopBarProps {
  drawerOpen: boolean;
  onToggleDrawer: () => void;
  openTabs: ApiRequest[];
  activeRequestId: string | null;
  activeSection: NavSection;
  health: ServiceHealth;
  onSelectTab: (requestId: string) => void;
  onCloseTab: (requestId: string) => void;
  onNewRequest: () => void;
  onOpenCommandPalette: () => void;
  onGoHome: () => void;
}

export function TopBar({
  drawerOpen,
  onToggleDrawer,
  openTabs,
  activeRequestId,
  activeSection,
  health,
  onSelectTab,
  onCloseTab,
  onNewRequest,
  onOpenCommandPalette,
  onGoHome,
}: TopBarProps) {
  const allReady =
    health.services.backend === 'online' &&
    health.services.database === 'online' &&
    health.services.ml === 'online';

  const partialReady = health.services.backend === 'online' && health.services.database === 'online';

  const dotClass = allReady ? 'is-ok' : partialReady ? 'is-warn' : 'is-err';
  const label = allReady
    ? 'Connected'
    : partialReady
    ? 'DB Ready · ML Offline'
    : 'Backend Offline';

  return (
    <header className="trace-topbar">
      <div className="trace-topbar-left">
        <button
          type="button"
          className="trace-brand"
          onClick={onGoHome}
          title="Trace — Dashboard & Workspace Home"
        >
          <span className="trace-brand-mark">tr</span>
        </button>

        <button
          type="button"
          className="trace-sidebar-toggle"
          onClick={onToggleDrawer}
          aria-pressed={drawerOpen}
          title="Toggle explorer (Ctrl+B)"
        >
          <PanelLeft size={15} strokeWidth={1.6} />
        </button>

        <div className="trace-tabs-strip" role="tablist" aria-label="Open API requests">
          {openTabs.map((tab) => {
            const isActive =
              activeSection === 'request' && activeRequestId === tab.id;
            return (
              <div
                key={tab.id}
                role="tab"
                aria-selected={isActive}
                className={`trace-tab ${isActive ? 'is-active' : ''}`}
                onClick={() => onSelectTab(tab.id)}
                title={`${tab.method} ${tab.url || tab.name}`}
              >
                <MethodBadge method={tab.method} compact />
                <span className="trace-tab-title">{tab.name || 'Untitled'}</span>
                <button
                  type="button"
                  className="trace-tab-close"
                  aria-label={`Close ${tab.name}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseTab(tab.id);
                  }}
                >
                  <X size={12} strokeWidth={1.7} />
                </button>
              </div>
            );
          })}

          <button
            type="button"
            className="trace-tab-new"
            onClick={onNewRequest}
            title="New API request (Ctrl+N)"
            aria-label="New API request"
          >
            <Plus size={14} strokeWidth={1.6} />
          </button>
        </div>
      </div>

      <div className="trace-topbar-right">
        <button
          type="button"
          className="trace-cmd-trigger"
          onClick={onOpenCommandPalette}
          title="Command palette (Ctrl+K)"
        >
          <Command size={12} strokeWidth={1.6} />
          <span>Jump to…</span>
          <kbd>⌘K</kbd>
        </button>

        <div
          className="trace-env-pill"
          title={`Backend: ${health.services.backend} · PostgreSQL: ${health.services.database} · FastAPI ML: ${health.services.ml}`}
        >
          <span className={`trace-dot ${dotClass}`} />
          <span>{label}</span>
        </div>
      </div>
    </header>
  );
}
