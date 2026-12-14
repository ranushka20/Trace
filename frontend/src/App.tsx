import { useEffect } from 'react';
import { REQUEST_TEMPLATES } from './data/workspaceDefaults';
import { useTraceWorkspace } from './hooks/useTraceWorkspace';
import { TopBar } from './components/shell/TopBar';
import { NavRail } from './components/shell/NavRail';
import { ExplorerDrawer } from './components/shell/ExplorerDrawer';
import { StatusBar } from './components/shell/StatusBar';
import { NewRequestModal } from './components/modals/NewRequestModal';
import { CommandPalette } from './components/modals/CommandPalette';
import { ShortcutsModal } from './components/modals/ShortcutsModal';
import { WorkspaceHomeView } from './views/WorkspaceHomeView';
import { RequestWorkbenchView } from './views/RequestWorkbenchView';
import { TraceIntelligenceView } from './views/TraceIntelligenceView';
import { RequestHistoryView } from './views/RequestHistoryView';
import { CollectionsView } from './views/CollectionsView';
import type { NavSection } from './types/trace';

const SECTION_HOTKEYS: Record<string, NavSection> = {
  '1': 'home',
  '2': 'request',
  '3': 'intelligence',
  '4': 'history',
  '5': 'collections',
};

export function App() {
  const ws = useTraceWorkspace();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT';

      if (e.key === 'Escape') {
        ws.setCommandPaletteOpen(false);
        ws.setNewRequestModalOpen(false);
        ws.setShortcutsModalOpen(false);
        return;
      }

      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        ws.setCommandPaletteOpen((open) => !open);
        return;
      }

      if (mod && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        ws.setNewRequestModalOpen(true);
        return;
      }

      if (mod && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        ws.setDrawerOpen((open) => !open);
        return;
      }

      if (mod && e.key === 'Enter' && ws.activeSection === 'request' && ws.activeRequest) {
        e.preventDefault();
        ws.executeActiveRequest();
        return;
      }

      if (e.altKey && SECTION_HOTKEYS[e.key]) {
        e.preventDefault();
        ws.setActiveSection(SECTION_HOTKEYS[e.key]);
        return;
      }

      if (!isTyping && e.key === '?') {
        e.preventDefault();
        ws.setShortcutsModalOpen((open) => !open);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [ws]);

  return (
    <div className="trace-shell">
      <TopBar
        drawerOpen={ws.drawerOpen}
        onToggleDrawer={() => ws.setDrawerOpen((v) => !v)}
        openTabs={ws.openTabs}
        activeRequestId={ws.activeRequestId}
        activeSection={ws.activeSection}
        health={ws.health}
        onSelectTab={ws.openRequest}
        onCloseTab={ws.closeTab}
        onNewRequest={() => ws.setNewRequestModalOpen(true)}
        onOpenCommandPalette={() => ws.setCommandPaletteOpen(true)}
        onGoHome={() => ws.setActiveSection('home')}
      />

      <div className="trace-body">
        <NavRail
          activeSection={ws.activeSection}
          onSelectSection={ws.setActiveSection}
          onOpenShortcuts={() => ws.setShortcutsModalOpen(true)}
        />

        {ws.drawerOpen && (
          <ExplorerDrawer
            collections={ws.collections}
            requests={ws.requests}
            activeRequestId={ws.activeRequestId}
            onSelectRequest={ws.openRequest}
            onNewRequest={() => ws.setNewRequestModalOpen(true)}
            onOpenCollections={() => ws.setActiveSection('collections')}
          />
        )}

        <main className="trace-workspace">
          {ws.workspaceError && (
            <div style={{ padding: '12px 20px 0' }}>
              <div className="notice-banner is-warn" style={{ marginBottom: 0 }}>
                <div>
                  <p className="notice-title">Backend connection error</p>
                  <p className="notice-desc">{ws.workspaceError}</p>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={ws.loadWorkspace}
                >
                  Retry
                </button>
              </div>
            </div>
          )}

          {ws.activeSection === 'home' && (
            <WorkspaceHomeView
              requests={ws.requests}
              collections={ws.collections}
              onNewRequest={() => ws.setNewRequestModalOpen(true)}
              onOpenRequest={ws.openRequest}
              onNavigate={ws.setActiveSection}
            />
          )}

          {ws.activeSection === 'request' && (
            <RequestWorkbenchView
              request={ws.activeRequest}
              collections={ws.collections}
              executionStatus={ws.executionStatus}
              executionError={ws.executionError}
              executionResult={ws.activeExecutionResult}
              onUpdateRequest={ws.updateRequest}
              onExecute={ws.executeActiveRequest}
              onDuplicate={ws.duplicateRequest}
              onDelete={ws.deleteRequest}
              onNewRequest={() => ws.setNewRequestModalOpen(true)}
              onNavigate={ws.setActiveSection}
            />
          )}

          {ws.activeSection === 'intelligence' && (
            <TraceIntelligenceView
              requests={ws.requests}
              activeRequestId={ws.activeRequestId}
              onNavigate={ws.setActiveSection}
              onOpenRequest={ws.openRequest}
            />
          )}

          {ws.activeSection === 'history' && (
            <RequestHistoryView
              history={ws.history}
              onOpenRequest={ws.openRequest}
              onDeleteRecord={ws.deleteHistoryItem}
              onClearHistory={ws.clearHistory}
              onNavigate={ws.setActiveSection}
            />
          )}

          {ws.activeSection === 'collections' && (
            <CollectionsView
              collections={ws.collections}
              requests={ws.requests}
              onOpenRequest={ws.openRequest}
              onCreateCollection={ws.createCollection}
              onDeleteCollection={ws.deleteCollection}
              onCreateRequestInCollection={(collectionId) => {
                const col = ws.collections.find((c) => c.id === collectionId);
                void ws.createRequest(REQUEST_TEMPLATES[0], {
                  collectionId,
                  url: col?.baseUrl ? `${col.baseUrl}/` : '',
                });
              }}
            />
          )}
        </main>
      </div>

      <StatusBar
        activeSection={ws.activeSection}
        activeRequest={ws.activeRequest}
        collections={ws.collections}
        health={ws.health}
      />

      {ws.newRequestModalOpen && (
        <NewRequestModal
          collections={ws.collections}
          onClose={() => ws.setNewRequestModalOpen(false)}
          onCreate={(template, overrides) => {
            void ws.createRequest(template, overrides);
          }}
        />
      )}

      {ws.commandPaletteOpen && (
        <CommandPalette
          requests={ws.requests}
          hasActiveRequest={Boolean(ws.activeRequest)}
          onClose={() => ws.setCommandPaletteOpen(false)}
          onNavigate={ws.setActiveSection}
          onSelectRequest={ws.openRequest}
          onNewRequest={() => ws.setNewRequestModalOpen(true)}
          onExecuteActive={() => {
            ws.setActiveSection('request');
            void ws.executeActiveRequest();
          }}
        />
      )}

      {ws.shortcutsModalOpen && (
        <ShortcutsModal onClose={() => ws.setShortcutsModalOpen(false)} />
      )}
    </div>
  );
}

export default App;
