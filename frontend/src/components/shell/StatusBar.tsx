import type {
  ApiRequest,
  Collection,
  NavSection,
  ServiceHealth,
} from '../../types/trace';

interface StatusBarProps {
  activeSection: NavSection;
  activeRequest: ApiRequest | null;
  collections: Collection[];
  health: ServiceHealth;
}

const SECTION_LABELS: Record<NavSection, string> = {
  home: 'Dashboard',
  request: 'Request Editor',
  intelligence: 'Trace Intelligence',
  history: 'History',
  collections: 'Collections',
};

export function StatusBar({
  activeSection,
  activeRequest,
  collections,
  health,
}: StatusBarProps) {
  const collectionName = activeRequest?.collectionId
    ? collections.find((c) => c.id === activeRequest.collectionId)?.name ?? 'Scratchpad'
    : 'Scratchpad';

  const dbOnline = health.services.database === 'online';
  const mlOnline = health.services.ml === 'online';

  return (
    <footer className="trace-statusbar">
      <div className="trace-statusbar-group">
        <span className="trace-status-item">
          <span className={`trace-dot ${dbOnline ? 'is-ok' : 'is-err'}`} />
          <span>PostgreSQL: {dbOnline ? 'Online' : 'Offline'}</span>
        </span>
        <span className="trace-status-item">
          <span className={`trace-dot ${mlOnline ? 'is-ok' : 'is-warn'}`} />
          <span>ML Service: {mlOnline ? 'IsolationForest' : 'Offline'}</span>
        </span>
        <span className="trace-status-item" style={{ color: 'var(--text-secondary)' }}>
          {SECTION_LABELS[activeSection]}
          {activeSection === 'request' && activeRequest
            ? ` · ${collectionName} / ${activeRequest.name}`
            : ''}
        </span>
      </div>

      <div className="trace-statusbar-group mono">
        <span className="trace-status-item">Ctrl+Enter Send</span>
        <span className="trace-status-item">Ctrl+N New</span>
        <span className="trace-status-item">Ctrl+K Palette</span>
      </div>
    </footer>
  );
}
