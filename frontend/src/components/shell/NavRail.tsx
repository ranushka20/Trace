import {
  Activity,
  Clock3,
  FolderClosed,
  Home,
  Keyboard,
  TerminalSquare,
} from 'lucide-react';
import type { NavSection } from '../../types/trace';

interface NavRailProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  onOpenShortcuts: () => void;
}

const NAV_ITEMS: { id: NavSection; label: string; shortcut: string; Icon: typeof Home }[] = [
  { id: 'home', label: 'Workspace Home', shortcut: '1', Icon: Home },
  { id: 'request', label: 'Request Editor', shortcut: '2', Icon: TerminalSquare },
  { id: 'intelligence', label: 'Trace Intelligence', shortcut: '3', Icon: Activity },
  { id: 'history', label: 'Request History', shortcut: '4', Icon: Clock3 },
  { id: 'collections', label: 'Collections', shortcut: '5', Icon: FolderClosed },
];

export function NavRail({
  activeSection,
  onSelectSection,
  onOpenShortcuts,
}: NavRailProps) {
  return (
    <nav className="trace-rail" aria-label="Primary navigation">
      <div className="trace-rail-group">
        {NAV_ITEMS.map(({ id, label, shortcut, Icon }) => (
          <button
            key={id}
            type="button"
            className={`trace-rail-btn ${activeSection === id ? 'is-active' : ''}`}
            onClick={() => onSelectSection(id)}
            title={`${label} (Alt+${shortcut})`}
            aria-label={label}
            aria-current={activeSection === id ? 'page' : undefined}
          >
            <Icon size={16} strokeWidth={1.6} />
          </button>
        ))}
      </div>

      <div className="trace-rail-group">
        <button
          type="button"
          className="trace-rail-btn"
          onClick={onOpenShortcuts}
          title="Keyboard shortcuts (?)"
          aria-label="Keyboard shortcuts"
        >
          <Keyboard size={16} strokeWidth={1.6} />
        </button>
      </div>
    </nav>
  );
}

