import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  ApiRequest,
  Collection,
  ExecuteApiResponse,
  ExecutionRecord,
  ExecutionStatus,
  NavSection,
  RequestTemplate,
  ServiceHealth,
} from '../types/trace';
import {
  REQUEST_TEMPLATES,
  createKeyValueRow,
  createRequestFromTemplate,
} from '../data/workspaceDefaults';
import { traceApi } from '../lib/api';

export function useTraceWorkspace() {
  const [activeSection, setActiveSection] = useState<NavSection>('home');
  const [drawerOpen, setDrawerOpen] = useState<boolean>(true);

  const [collections, setCollections] = useState<Collection[]>([]);
  const [requests, setRequests] = useState<ApiRequest[]>([]);
  const [openTabIds, setOpenTabIds] = useState<string[]>([]);
  const [activeRequestId, setActiveRequestId] = useState<string | null>(null);
  const [history, setHistory] = useState<ExecutionRecord[]>([]);
  const [loadingWorkspace, setLoadingWorkspace] = useState<boolean>(true);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);

  const [health, setHealth] = useState<ServiceHealth>({
    status: 'checking',
    services: { backend: 'offline', database: 'offline', ml: 'offline' },
    mlModel: null,
  });

  // Per-request execution state and results from actual backend execution
  const [executionStatus, setExecutionStatus] = useState<ExecutionStatus>('idle');
  const [executionError, setExecutionError] = useState<string | null>(null);
  const [executionResultsByReqId, setExecutionResultsByReqId] = useState<
    Record<string, ExecuteApiResponse>
  >({});

  // Modals
  const [newRequestModalOpen, setNewRequestModalOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [shortcutsModalOpen, setShortcutsModalOpen] = useState(false);

  const patchTimersRef = useRef<Record<string, number>>({});

  const refreshHealth = useCallback(async () => {
    try {
      const h = await traceApi.getHealth();
      setHealth(h);
    } catch {
      setHealth({
        status: 'offline',
        services: { backend: 'offline', database: 'offline', ml: 'offline' },
        mlModel: null,
      });
    }
  }, []);

  const refreshHistory = useCallback(async () => {
    try {
      const rows = await traceApi.getHistory();
      setHistory(rows);
    } catch {
      // Surface via health/workspace state
    }
  }, []);

  const loadWorkspace = useCallback(async () => {
    setLoadingWorkspace(true);
    setWorkspaceError(null);
    try {
      const [cols, reqs, hist] = await Promise.all([
        traceApi.getCollections(),
        traceApi.getRequests(),
        traceApi.getHistory(),
      ]);
      setCollections(cols);
      setRequests(reqs);
      setHistory(hist);
      setOpenTabIds((prev) => {
        const valid = prev.filter((id) => reqs.some((r) => r.id === id));
        if (valid.length > 0) return valid;
        return reqs.slice(0, 2).map((r) => r.id);
      });
      setActiveRequestId((prev) =>
        prev && reqs.some((r) => r.id === prev) ? prev : reqs[0]?.id ?? null
      );
    } catch (err) {
      setWorkspaceError(
        err instanceof Error ? err.message : 'Unable to reach Trace backend API.'
      );
    } finally {
      setLoadingWorkspace(false);
    }
  }, []);

  useEffect(() => {
    loadWorkspace();
    refreshHealth();
    const interval = window.setInterval(refreshHealth, 15000);
    return () => window.clearInterval(interval);
  }, [loadWorkspace, refreshHealth]);

  const activeRequest = useMemo(
    () => requests.find((r) => r.id === activeRequestId) ?? null,
    [requests, activeRequestId]
  );

  const openTabs = useMemo(
    () =>
      openTabIds
        .map((id) => requests.find((r) => r.id === id))
        .filter((r): r is ApiRequest => Boolean(r)),
    [openTabIds, requests]
  );

  const activeExecutionResult = activeRequestId
    ? executionResultsByReqId[activeRequestId] ?? null
    : null;

  const openRequest = useCallback((requestId: string) => {
    setOpenTabIds((prev) => (prev.includes(requestId) ? prev : [...prev, requestId]));
    setActiveRequestId(requestId);
    setActiveSection('request');
    setExecutionError(null);
    setExecutionStatus('idle');
  }, []);

  const closeTab = useCallback(
    (requestId: string) => {
      setOpenTabIds((prev) => {
        const idx = prev.indexOf(requestId);
        const next = prev.filter((id) => id !== requestId);
        if (activeRequestId === requestId) {
          const fallback = next[idx] ?? next[idx - 1] ?? null;
          setActiveRequestId(fallback);
        }
        return next;
      });
    },
    [activeRequestId]
  );

  const updateRequest = useCallback((requestId: string, patch: Partial<ApiRequest>) => {
    setRequests((prev) =>
      prev.map((req) =>
        req.id === requestId
          ? { ...req, ...patch, updatedAt: new Date().toISOString() }
          : req
      )
    );

    if (patchTimersRef.current[requestId]) {
      window.clearTimeout(patchTimersRef.current[requestId]);
    }
    patchTimersRef.current[requestId] = window.setTimeout(() => {
      traceApi.updateRequest(requestId, patch).catch(() => {
        // Silent retry on next edit if temporarily offline
      });
    }, 350);
  }, []);

  const createRequest = useCallback(
    async (
      template: RequestTemplate = REQUEST_TEMPLATES[0],
      overrides?: Partial<Pick<ApiRequest, 'name' | 'url' | 'method' | 'collectionId'>>
    ) => {
      const draft = createRequestFromTemplate(template, overrides);
      const created = await traceApi.createRequest({
        name: draft.name,
        method: draft.method,
        url: draft.url,
        collectionId: draft.collectionId,
        params: draft.params,
        headers: draft.headers,
        bodyMode: draft.bodyMode,
        bodyText: draft.bodyText,
        auth: draft.auth,
        timeoutMs: draft.timeoutMs,
        followRedirects: draft.followRedirects,
        trackSchemaBaseline: draft.trackSchemaBaseline,
      });

      setRequests((prev) => [created, ...prev]);
      setOpenTabIds((prev) => [...prev, created.id]);
      setActiveRequestId(created.id);
      setActiveSection('request');
      setExecutionStatus('idle');
      setExecutionError(null);
      setNewRequestModalOpen(false);
      return created;
    },
    []
  );

  const duplicateRequest = useCallback(
    async (requestId: string) => {
      const source = requests.find((r) => r.id === requestId);
      if (!source) return;
      const created = await traceApi.createRequest({
        name: `${source.name} (copy)`,
        method: source.method,
        url: source.url,
        collectionId: source.collectionId,
        params: source.params.map((p) => createKeyValueRow(p.key, p.value, p.enabled)),
        headers: source.headers.map((h) => createKeyValueRow(h.key, h.value, h.enabled)),
        bodyMode: source.bodyMode,
        bodyText: source.bodyText,
        auth: { ...source.auth },
        timeoutMs: source.timeoutMs,
        followRedirects: source.followRedirects,
        trackSchemaBaseline: source.trackSchemaBaseline,
      });
      setRequests((prev) => [created, ...prev]);
      setOpenTabIds((prev) => [...prev, created.id]);
      setActiveRequestId(created.id);
      setActiveSection('request');
    },
    [requests]
  );

  const deleteRequest = useCallback(
    async (requestId: string) => {
      await traceApi.deleteRequest(requestId);
      setRequests((prev) => prev.filter((r) => r.id !== requestId));
      closeTab(requestId);
    },
    [closeTab]
  );

  const createCollection = useCallback(
    async (name: string, baseUrl = '', description = '') => {
      const trimmed = name.trim();
      if (!trimmed) return null;
      const created = await traceApi.createCollection({
        name: trimmed,
        baseUrl: baseUrl.trim(),
        description: description.trim(),
      });
      setCollections((prev) => [...prev, created]);
      return created;
    },
    []
  );

  const deleteCollection = useCallback(async (collectionId: string) => {
    await traceApi.deleteCollection(collectionId);
    setCollections((prev) => prev.filter((c) => c.id !== collectionId));
    setRequests((prev) =>
      prev.map((r) => (r.collectionId === collectionId ? { ...r, collectionId: null } : r))
    );
  }, []);

  const deleteHistoryItem = useCallback(async (id: string) => {
    await traceApi.deleteHistoryRecord(id);
    setHistory((prev) => prev.filter((h) => h.id !== id));
  }, []);

  const clearHistory = useCallback(async () => {
    await traceApi.clearHistory();
    setHistory([]);
  }, []);

  const executeActiveRequest = useCallback(async () => {
    if (!activeRequest) return;
    const targetUrl = activeRequest.url.trim();
    if (!targetUrl) {
      setExecutionStatus('error');
      setExecutionError('Enter a target URL (http:// or https://) before sending.');
      return;
    }

    setExecutionStatus('executing');
    setExecutionError(null);

    try {
      // Ensure latest unsaved edits are persisted first
      await traceApi.updateRequest(activeRequest.id, {
        name: activeRequest.name,
        method: activeRequest.method,
        url: targetUrl,
        collectionId: activeRequest.collectionId,
        params: activeRequest.params,
        headers: activeRequest.headers,
        bodyMode: activeRequest.bodyMode,
        bodyText: activeRequest.bodyText,
        auth: activeRequest.auth,
        timeoutMs: activeRequest.timeoutMs,
        followRedirects: activeRequest.followRedirects,
        trackSchemaBaseline: activeRequest.trackSchemaBaseline,
      });

      const response = await traceApi.executeRequest({
        requestId: activeRequest.id,
        name: activeRequest.name,
        method: activeRequest.method,
        url: targetUrl,
        params: activeRequest.params,
        headers: activeRequest.headers,
        bodyMode: activeRequest.bodyMode,
        bodyText: activeRequest.bodyText,
        auth: activeRequest.auth,
        timeoutMs: activeRequest.timeoutMs,
        followRedirects: activeRequest.followRedirects,
        trackSchemaBaseline: activeRequest.trackSchemaBaseline,
      });

      setExecutionResultsByReqId((prev) => ({
        ...prev,
        [activeRequest.id]: response,
      }));
      setExecutionStatus(response.execution.errorMessage ? 'error' : 'completed');
      if (response.execution.errorMessage) {
        setExecutionError(response.execution.errorMessage);
      }
      refreshHistory();
      refreshHealth();
    } catch (err) {
      setExecutionStatus('error');
      setExecutionError(
        err instanceof Error ? err.message : 'Failed to execute HTTP request.'
      );
    }
  }, [activeRequest, refreshHealth, refreshHistory]);

  return {
    activeSection,
    setActiveSection,
    drawerOpen,
    setDrawerOpen,
    collections,
    requests,
    openTabs,
    activeRequest,
    activeRequestId,
    history,
    loadingWorkspace,
    workspaceError,
    health,
    executionStatus,
    executionError,
    activeExecutionResult,
    newRequestModalOpen,
    setNewRequestModalOpen,
    commandPaletteOpen,
    setCommandPaletteOpen,
    shortcutsModalOpen,
    setShortcutsModalOpen,
    loadWorkspace,
    refreshHistory,
    openRequest,
    closeTab,
    updateRequest,
    createRequest,
    duplicateRequest,
    deleteRequest,
    createCollection,
    deleteCollection,
    deleteHistoryItem,
    clearHistory,
    executeActiveRequest,
  };
}
