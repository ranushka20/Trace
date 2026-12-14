import { X } from 'lucide-react';

interface ShortcutsModalProps {
  onClose: () => void;
}

const SHORTCUTS = [
  { label: 'Command palette', keys: ['Ctrl', 'K'] },
  { label: 'New API request', keys: ['Ctrl', 'N'] },
  { label: 'Execute active request', keys: ['Ctrl', 'Enter'] },
  { label: 'Toggle explorer drawer', keys: ['Ctrl', 'B'] },
  { label: 'Switch workspace views', keys: ['Alt', '1 – 5'] },
  { label: 'Open shortcuts sheet', keys: ['?'] },
];

export function ShortcutsModal({ onClose }: ShortcutsModalProps) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-panel"
        style={{ maxWidth: 420 }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcuts-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 id="shortcuts-title" className="modal-title">
            Keyboard shortcuts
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

        <div className="modal-body">
          <div className="shortcut-list" style={{ marginTop: 0 }}>
            {SHORTCUTS.map((s) => (
              <div key={s.label} className="shortcut-row">
                <span>{s.label}</span>
                <span className="shortcut-keys">
                  {s.keys.map((k) => (
                    <kbd key={k}>{k}</kbd>
                  ))}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

