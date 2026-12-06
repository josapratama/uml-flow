import { useState, useCallback, useEffect, useRef } from "react";
import type { Diagram, DiagramType } from "@uml-editor/shared";
import { Toolbar } from "./features/toolbar/Toolbar";
import { useHistory } from "./hooks/useHistory";
import { useCollabRoom } from "./hooks/useCollabRoom";
import { ServerVersionsModal } from "./features/ui/ServerVersionsModal";
import { CollabChatPanel } from "./features/ui/CollabChatPanel";
import { ToastContainer, showToast } from "./features/ui/Toast";
import { AppDialogContainer } from "./features/ui/AppDialog";
import { StatusBar } from "./features/ui/StatusBar";
import { useDebounce } from "./hooks/useDebounce";
import { useFileImport } from "./hooks/useFileImport";
import { useTheme } from "./hooks/useTheme";
import { useClipboard } from "./hooks/useClipboard";
import { useDiagramActions } from "./hooks/useDiagramActions";
import { api } from "./services/api";
import { storage } from "./services/storage";
import type { SavedDiagram } from "./services/storage";
import { SAMPLES, RICH_SAMPLES } from "./data/samples";
import { STARTER_DSL, DIAGRAM_TYPES } from "./data/starter-diagrams";
import { createDefaultNode } from "./data/node-factory";
import { getVisualSize } from "./features/canvas/nodes/getVisualSize";
import { DiagramTabs } from "./features/ui/DiagramTabs";
import {
  useAppExport,
  useAppKeyboardShortcuts,
  useCanvasContextMenuItems,
  AppModals,
  AppWorkspace,
} from "./features/app";
import {
  loadTemplates,
  saveTemplate,
  deleteTemplate,
  loadTemplateAsDiagram,
  getTemplateById,
  type DiagramTemplate,
} from "./services/templates";
import { useI18n } from "./i18n";
import { playCompileSuccessSound, playDeleteSound, playConnectSound, playSnapSound } from "./services/sound-fx";
import { repairDiagram } from "./services/diagram-repair";

interface AppProps {
  initialCode?: string;
  onNavigateHome?: () => void;
}

type EditorMode = "visual" | "code" | "split";

export default function App(props: AppProps = {}) {
  const { t, locale } = useI18n();
  const isId = locale === "id";

  // --- Core state ---
  const [mode, setMode] = useState<EditorMode>("split");
  const [code, setCode] = useState(
    () => props.initialCode || storage.loadCode() || SAMPLES.class
  );
  const diagramHistory = useHistory<Diagram | null>(storage.loadCurrent());
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [selectedEdgeIds, setSelectedEdgeIds] = useState<Set<string>>(new Set());
  const [errors, setErrors] = useState<any[]>([]);
  const [isCompiling, setIsCompiling] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showAcademicA4, setShowAcademicA4] = useState(false);
  const [showConverter, setShowConverter] = useState(false);
  const [showCrudMatrix, setShowCrudMatrix] = useState(false);
  const [canvasSketchMode, setCanvasSketchMode] = useState(false);
  const [showSQLExport, setShowSQLExport] = useState(false);
  const [showStylePanel, setShowStylePanel] = useState<
    "node" | "global" | "edge" | null
  >(null);
  const [globalStyle, setGlobalStyle] = useState<Record<string, any>>({});
  const [autoCompile, setAutoCompile] = useState(true);
  const [autoSyncCanvas, setAutoSyncCanvas] = useState(false);
  const [snapEnabled, setSnapEnabled] = useState(() => {
    try {
      const saved = localStorage.getItem("uml_snap_enabled");
      if (saved !== null) return saved === "true";
    } catch { }
    return true;
  });
  const [edgeRouting, setEdgeRouting] = useState<"straight" | "orthogonal" | "curved">(
    () => {
      try {
        const saved = localStorage.getItem("uml_edge_routing");
        if (saved === "orthogonal" || saved === "straight" || saved === "curved") return saved;
      } catch { }
      return "straight";
    }
  );
  const [activeEdgeTool, setActiveEdgeTool] = useState<string | null>(null);
  const [isMonochrome, setIsMonochrome] = useState(false);
  const [isInteracting, setIsInteracting] = useState(false);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    items: any[];
  } | null>(null);

  const { canvasTheme, toggleCanvasTheme } = useTheme();
  const { copy, paste, hasContent: hasClipboard } = useClipboard();
  const appRef = useRef<HTMLDivElement>(null);

  // --- Multi-diagram tabs ---
  const [tabs, setTabs] = useState<SavedDiagram[]>(() => {
    const openTabs = storage.getOpenTabs();
    if (openTabs.length > 0) return openTabs;
    const initialCode = storage.loadCode() || SAMPLES.class;
    const initialDiagram = storage.loadCurrent();
    const entry: SavedDiagram = {
      id: "diagram_main",
      name: initialDiagram?.name || "Class Diagram",
      code: initialCode,
      diagram: initialDiagram,
      updatedAt: new Date().toISOString(),
    };
    storage.save(entry);
    storage.setOpenTabIds([entry.id]);
    return [entry];
  });
  const [activeTabId, setActiveTabId] = useState<string | null>(() => {
    const openTabs = storage.getOpenTabs();
    return openTabs.length > 0 ? openTabs[0].id : "diagram_main";
  });
  const activeTabIdRef = useRef<string | null>(activeTabId);
  useEffect(() => {
    activeTabIdRef.current = activeTabId;
  }, [activeTabId]);

  const switchActiveTab = useCallback((id: string | null) => {
    activeTabIdRef.current = id;
    setActiveTabId(id);
  }, []);
  const [subDiagramStack, setSubDiagramStack] = useState<Array<{ id: string; name: string }>>([]);

  // --- UI panels ---
  const [showLibrary, setShowLibrary] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [showAI, setShowAI] = useState(false);
  const [showPresentation, setShowPresentation] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showDiff, setShowDiff] = useState(false);
  const [showAcademicCaption, setShowAcademicCaption] = useState(false);
  const [showAcademicMetadata, setShowAcademicMetadata] = useState(false);
  const [showThesisBundle, setShowThesisBundle] = useState(false);
  const [showTestCases, setShowTestCases] = useState(false);
  const [showMockData, setShowMockData] = useState(false);
  const [showDependencyMatrix, setShowDependencyMatrix] = useState(false);
  const [showWorkspaceBackup, setShowWorkspaceBackup] = useState(false);
  const [showNodeHierarchy, setShowNodeHierarchy] = useState(false);
  const [showUseCaseNarrative, setShowUseCaseNarrative] = useState(false);
  const [showDataDictionary, setShowDataDictionary] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showMetrics, setShowMetrics] = useState(false);
  const [showSimulator, setShowSimulator] = useState(false);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [showServerVersions, setShowServerVersions] = useState(false);
  const [collabRoom, setCollabRoom] = useState<string | null>(() => {
    const m = (window.location.search + window.location.hash).match(/collab=([a-zA-Z0-9_-]+)/);
    return m ? m[1] : null;
  });
  const [collabPin, setCollabPin] = useState<string>(() => {
    const m = (window.location.search + window.location.hash).match(/pin=([^&#]+)/);
    return m ? decodeURIComponent(m[1]) : "";
  });
  const [shareUrl, setShareUrl] = useState("");
  const [templates, setTemplates] = useState<DiagramTemplate[]>(() =>
    loadTemplates()
  );

  const diagram = diagramHistory.state;

  // --- Real-Time Collaboration ---
  const handleRemoteCode = useCallback((remoteCode: string) => {
    setCode(remoteCode);
  }, []);

  const handleCollabAuthError = useCallback(() => {
    const entered = window.prompt(
      isId
        ? "Room kolaborasi ini dilindungi PIN. Masukkan PIN room:"
        : "This collaboration room is PIN-protected. Enter room PIN:",
    );
    if (entered !== null && entered.trim()) {
      setCollabPin(entered.trim());
    } else {
      setCollabRoom(null);
      setCollabPin("");
      window.history.replaceState(null, "", "/#editor");
      showToast(isId ? "PIN salah atau dibatalkan" : "Invalid or cancelled PIN", "error");
    }
  }, [isId]);

  const collab = useCollabRoom({
    roomId: collabRoom,
    pin: collabPin,
    code,
    onRemoteCode: handleRemoteCode,
    onAuthError: handleCollabAuthError,
  });

  const handleToggleCollab = useCallback(() => {
    if (collabRoom) {
      setCollabRoom(null);
      setCollabPin("");
      window.history.replaceState(null, "", "/#editor");
      showToast(isId ? "Keluar dari room kolaborasi" : "Left collaboration room", "info");
      return;
    }
    const optionalPin = window.prompt(
      isId
        ? "PIN opsional untuk melindungi room (kosongkan jika tanpa PIN):"
        : "Optional PIN to protect the room (leave blank for public):",
      "",
    );
    if (optionalPin === null) return;
    const cleanPin = optionalPin.trim();
    const newRoom = "room_" + Math.random().toString(36).slice(2, 8);
    setCollabPin(cleanPin);
    setCollabRoom(newRoom);
    const inviteUrl = `${window.location.origin}/?collab=${newRoom}#editor`;
    window.history.replaceState(null, "", `/?collab=${newRoom}#editor`);
    navigator.clipboard?.writeText(inviteUrl).catch(() => {});
    showToast(
      isId
        ? cleanPin
          ? `Room kolaborasi aktif dengan PIN! Link undangan disalin.`
          : "Room kolaborasi aktif! Link undangan disalin ke clipboard."
        : cleanPin
          ? "PIN-protected collab room active! Invite link copied."
          : "Collab room active! Invite link copied to clipboard.",
      "success",
    );
  }, [collabRoom, isId]);

  // --- Diagram actions ---
  const actions = useDiagramActions(diagram, diagramHistory, snapEnabled);

  // --- Persist & Auto-Sync Active Tab Metadata ---
  useEffect(() => {
    storage.saveCode(code);
    if (collabRoom) {
      collab.broadcastCode(code);
    }
  }, [code, collabRoom, collab.broadcastCode]);

  useEffect(() => {
    if (collabRoom) {
      collab.broadcastSelection(selectedNodeId);
    }
  }, [selectedNodeId, collabRoom, collab.broadcastSelection]);
  useEffect(() => {
    storage.saveCurrent(diagram);
    const currentTabId = activeTabIdRef.current;
    if (diagram && currentTabId) {
      const resolvedName =
        diagram.name && diagram.name !== "Untitled"
          ? diagram.name
          : DIAGRAM_TYPES.find((dt) => dt.id === diagram.type)?.label || diagram.name || "Untitled";
      setTabs((prev) =>
        prev.map((t) =>
          t.id === currentTabId && (t.name !== resolvedName || t.diagram?.type !== diagram.type)
            ? { ...t, name: resolvedName, diagram }
            : t
        )
      );
      const currentEntry = storage.list().find((d) => d.id === currentTabId);
      if (currentEntry && (currentEntry.name !== resolvedName || currentEntry.diagram?.type !== diagram.type)) {
        storage.save({
          ...currentEntry,
          name: resolvedName,
          code,
          diagram,
          updatedAt: new Date().toISOString(),
        });
      }
    }
  }, [diagram, code]);

  // --- Tab helpers ---
  // --- Compile ---
  const handleCompile = useCallback(
    async (dslCode?: string, targetTabId?: string) => {
      setIsCompiling(true);
      try {
        const result = await api.compile(dslCode ?? code);
        if (result.success && result.diagram) {
          const newDiagram = result.diagram;
          const old = diagramHistory.state;
          if (old) {
            // Carry styles, locked positions, and sub-diagram links over by alias → unique name → id.
            const used = new Set<string>();
            for (const node of newDiagram.nodes) {
              const free = old.nodes.filter((n) => !used.has(n.id));
              const alias = (node as any).alias;
              const oldNode =
                (alias && free.find((n) => (n as any).alias === alias)) ||
                free.find((n) => n.name === node.name && n.type === node.type) ||
                free.find((n) => n.name === node.name) ||
                free.find((n) => n.id === node.id && n.type === node.type);
              if (oldNode) {
                used.add(oldNode.id);
                if ((oldNode as any).style) (node as any).style = (oldNode as any).style;
                if ((oldNode as any).locked) {
                  (node as any).locked = true;
                  node.position = { ...oldNode.position };
                }
                if ((oldNode as any).linkedDiagramId) {
                  (node as any).linkedDiagramId = (oldNode as any).linkedDiagramId;
                }
              }
            }
            const usedEdges = new Set<string>();
            for (const edge of newDiagram.edges) {
              const oldEdge =
                old.edges.find(
                  (e) =>
                    !usedEdges.has(e.id) &&
                    e.source === edge.source &&
                    e.target === edge.target &&
                    e.type === edge.type
                ) ||
                old.edges.find(
                  (e) =>
                    !usedEdges.has(e.id) &&
                    e.source === edge.source &&
                    e.target === edge.target
                );
              if (oldEdge) {
                usedEdges.add(oldEdge.id);
                if (oldEdge.style) edge.style = oldEdge.style;
                if (oldEdge.waypoints?.length) edge.waypoints = oldEdge.waypoints;
                if (oldEdge.label && (oldEdge.label.offsetX || oldEdge.label.offsetY)) {
                  edge.label = {
                    ...(edge.label || { text: "" }),
                    offsetX: oldEdge.label.offsetX,
                    offsetY: oldEdge.label.offsetY,
                  };
                }
              }
            }
          }
          // Recalculate node sizes using getVisualSize for all node types
          for (const node of newDiagram.nodes) {
            const vs = getVisualSize(node);
            node.size = vs;
          }
          diagramHistory.set(newDiagram);
          setErrors([]);
          playCompileSuccessSound();

          // Automatically sync active tab name from parsed diagram name
          const currentCode = dslCode ?? code;
          const currentTabId = targetTabId ?? activeTabIdRef.current;
          if (newDiagram.name && newDiagram.name !== "Untitled" && currentTabId) {
            setTabs((prev) =>
              prev.map((t) =>
                t.id === currentTabId && t.name !== newDiagram.name
                  ? { ...t, name: newDiagram.name }
                  : t
              )
            );
            const currentEntry = storage.list().find((d) => d.id === currentTabId);
            if (currentEntry && currentEntry.name !== newDiagram.name) {
              storage.save({
                ...currentEntry,
                name: newDiagram.name,
                code: currentCode,
                diagram: newDiagram,
              });
            }
          }
        } else {
          setErrors(result.errors || []);
        }
      } catch {
        setErrors([
          {
            line: 0,
            column: 0,
            message: isId ? "Gagal terhubung ke server" : "Server connection failed",
            severity: "error",
          },
        ]);
      } finally {
        setIsCompiling(false);
      }
    },
    [code, diagramHistory, isId]
  );

  // --- Tab helpers ---
  const refreshTabs = useCallback(() => setTabs(storage.getOpenTabs()), []);

  const handleOpenTab = useCallback(
    async (entry: SavedDiagram) => {
      // Auto-save current active tab before switching so work is not lost
      const currentActiveId = activeTabIdRef.current;
      if (currentActiveId && currentActiveId !== entry.id && (diagram || code)) {
        const current = storage.list().find((d) => d.id === currentActiveId);
        if (current) {
          storage.save({
            ...current,
            code,
            diagram: diagram || null,
            updatedAt: new Date().toISOString(),
          });
        }
      }

      // Ensure opened tab is registered in open tabs list
      storage.openTab(entry.id);

      let currentCode = entry.code;
      if (!currentCode && entry.diagram) {
        try {
          currentCode = await api.exportDiagram(entry.diagram, {
            format: "dsl",
          });
        } catch {
          currentCode = "";
        }
      }
      setCode(currentCode);
      lastCompiledCode.current = currentCode;
      if (entry.diagram) {
        diagramHistory.reset(entry.diagram);
      } else if (currentCode) {
        diagramHistory.reset(null);
        handleCompile(currentCode, entry.id);
      }
      switchActiveTab(entry.id);
      refreshTabs();
      setErrors([]);
      showToast(
        isId
          ? `Beralih ke tab: ${entry.name}`
          : `Switched to tab: ${entry.name}`,
        "info"
      );
    },
    [diagram, code, diagramHistory, handleCompile, isId, refreshTabs, switchActiveTab]
  );

  const handleNewTab = useCallback(() => {
    // Auto-save current active tab before creating new one
    const currentActiveId = activeTabIdRef.current;
    if (currentActiveId && (diagram || code)) {
      const current = storage.list().find((d) => d.id === currentActiveId);
      if (current) {
        storage.save({
          ...current,
          code,
          diagram: diagram || null,
          updatedAt: new Date().toISOString(),
        });
      }
    }
    const newId = `diagram_${Date.now()}`;
    const newCode = SAMPLES.class;
    const newEntry: SavedDiagram = {
      id: newId,
      name: "Class Diagram",
      code: newCode,
      diagram: null,
      updatedAt: new Date().toISOString(),
    };
    storage.save(newEntry);
    storage.openTab(newId);
    refreshTabs();
    switchActiveTab(newId);
    setCode(newCode);
    lastCompiledCode.current = newCode;
    diagramHistory.reset(null);
    setErrors([]);
    handleCompile(newCode, newId);
    showToast(isId ? "Tab diagram baru berhasil dibuat" : "New diagram created", "success");
  }, [diagram, code, diagramHistory, handleCompile, isId, refreshTabs, switchActiveTab]);

  const handleCloseTab = useCallback(
    (id: string) => {
      // Auto-save current tab before closing if active
      if (activeTabIdRef.current === id && (diagram || code)) {
        const current = storage.list().find((d) => d.id === id);
        if (current) {
          storage.save({
            ...current,
            code,
            diagram: diagram || null,
            updatedAt: new Date().toISOString(),
          });
        }
      }
      storage.closeTab(id);
      const remaining = storage.getOpenTabs();
      if (remaining.length === 0) {
        setTabs([]);
        switchActiveTab(null);
        setCode("");
        lastCompiledCode.current = "";
        diagramHistory.reset(null);
        setErrors([]);
        showToast(isId ? "Tab ditutup (tersimpan di Library)" : "Tab closed (saved in Library)", "info");
        return;
      }
      setTabs(remaining);
      if (activeTabIdRef.current === id) {
        handleOpenTab(remaining[0]);
      }
      showToast(isId ? "Tab ditutup (tersimpan di Library)" : "Tab closed (saved in Library)", "info");
    },
    [diagram, code, isId, handleOpenTab, switchActiveTab, diagramHistory]
  );

  const handleApplyConvertedDiagram = useCallback(
    async (newDiagram: Diagram, inNewTab: boolean) => {
      let dsl = "";
      try {
        dsl = await api.exportDiagram(newDiagram, { format: "dsl" });
      } catch {
        dsl = `@diagram "${newDiagram.name}" ${newDiagram.type}\n`;
      }

      if (inNewTab) {
        const newId = `converted_${Date.now()}`;
        const newEntry: SavedDiagram = {
          id: newId,
          name: newDiagram.name,
          code: dsl,
          diagram: newDiagram,
          updatedAt: new Date().toISOString(),
        };
        storage.save(newEntry);
        storage.openTab(newId);
        refreshTabs();
        switchActiveTab(newId);
        setCode(dsl);
        lastCompiledCode.current = dsl;
        diagramHistory.reset(newDiagram);
        setErrors([]);
      } else {
        diagramHistory.set(newDiagram);
        setCode(dsl);
        lastCompiledCode.current = dsl;
      }
    },
    [diagramHistory, refreshTabs, switchActiveTab]
  );

  const handleRenameTab = useCallback(
    (id: string, name: string) => {
      const list = storage.list();
      const entry = list.find((d) => d.id === id);
      if (entry) {
        storage.save({ ...entry, name });
        refreshTabs();
        if (diagram && activeTabId === id) {
          diagramHistory.set({ ...diagram, name });
        }
      }
    },
    [activeTabId, diagram, diagramHistory, refreshTabs]
  );

  const handleSaveCurrent = useCallback(() => {
    if (!diagram && !code) return;
    const entry: SavedDiagram = {
      id: activeTabId || `diagram_${Date.now()}`,
      name: diagram?.name || "Untitled",
      code,
      diagram: diagram || null,
      updatedAt: new Date().toISOString(),
    };
    storage.save(entry);
    setActiveTabId(entry.id);
    refreshTabs();
    showToast(isId ? "Diagram berhasil disimpan ke pustaka" : "Diagram saved to library", "success");
  }, [diagram, code, activeTabId, refreshTabs, isId]);

  const handleSnapToggle = useCallback(() => {
    setSnapEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("uml_snap_enabled", String(next));
      } catch { }
      showToast(
        next
          ? isId
            ? "Snap ke Grid: Aktif (20px)"
            : "Snap to Grid: Enabled (20px)"
          : isId
            ? "Snap ke Grid: Nonaktif (Bebas)"
            : "Snap to Grid: Disabled (Free)",
        "info"
      );
      return next;
    });
  }, [isId]);

  const handleShareLink = useCallback(async () => {
    if (!code) {
      showToast(isId ? "Tidak ada kode diagram untuk dibagikan" : "No diagram code to share", "error");
      return;
    }
    try {
      const { createShareUrl, copyTextToClipboard } = await import("./services/share-link");
      const url = await createShareUrl(code);
      setShareUrl(url);
      setShowShareModal(true);
      await copyTextToClipboard(url);
      showToast(
        isId
          ? "Tautan berbagi berhasil dibuat & disalin ke clipboard!"
          : "Shareable link created & copied to clipboard!",
        "success"
      );
    } catch {
      showToast(isId ? "Gagal membuat tautan berbagi" : "Failed to create share link", "error");
    }
  }, [code, isId]);

  // Sync with backend on startup & check for shared link
  const startupHandled = useRef(false);
  useEffect(() => {
    if (startupHandled.current) return;
    startupHandled.current = true;

    storage.syncFromServer().then(() => {
      refreshTabs();
    });

    if (props.initialCode) {
      setCode(props.initialCode);
      lastCompiledCode.current = props.initialCode;
      handleCompile(props.initialCode);
      showToast(isId ? "Diagram berhasil dimuat" : "Diagram loaded", "success");
      return;
    }

    import("./services/share-link").then(({ getSharedCodeFromLocation }) => {
      getSharedCodeFromLocation().then((sharedCode) => {
        if (sharedCode) {
          const newId = `shared_${Date.now()}`;
          const sharedEntry: SavedDiagram = {
            id: newId,
            name: "Shared Diagram",
            code: sharedCode,
            diagram: null,
            updatedAt: new Date().toISOString(),
          };
          storage.save(sharedEntry);
          storage.openTab(newId);
          refreshTabs();
          switchActiveTab(newId);
          setCode(sharedCode);
          lastCompiledCode.current = sharedCode;
          diagramHistory.reset(null);
          handleCompile(sharedCode, newId);
          showToast(
            isId
              ? "Diagram bersama berhasil dimuat di tab baru"
              : "Shared diagram loaded into a new tab",
            "success"
          );
          try {
            window.history.replaceState(null, "", `${window.location.pathname}#editor`);
          } catch { }
        }
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- Templates ---
  const handleSaveTemplate = useCallback(
    (name: string, description: string) => {
      if (!diagram) {
        showToast(isId ? "Tidak ada diagram untuk disimpan sebagai template" : "No diagram to save as template", "error");
        return;
      }
      saveTemplate(name, description, diagram, code);
      setTemplates(loadTemplates());
      showToast(isId ? `Template "${name}" berhasil disimpan` : `Template "${name}" saved`, "success");
    },
    [diagram, code, isId]
  );

  const handleLoadTemplate = useCallback(
    (id: string) => {
      const tmpl = getTemplateById(id);
      if (!tmpl) {
        showToast(isId ? "Template tidak ditemukan" : "Template not found", "error");
        return;
      }
      const d = structuredClone(tmpl.diagram);
      d.id = `diagram_${Date.now()}`;
      d.metadata = { ...d.metadata, updatedAt: new Date().toISOString() };
      diagramHistory.set(d);
      if (tmpl.dsl) {
        lastCompiledCode.current = tmpl.dsl;
        setCode(tmpl.dsl);
      }
      setErrors([]);
      showToast(isId ? `Template "${tmpl.name}" berhasil dimuat` : `Template "${tmpl.name}" loaded`, "success");
    },
    [diagramHistory, isId]
  );

  const handleDeleteTemplate = useCallback((id: string) => {
    deleteTemplate(id);
    setTemplates(loadTemplates());
  }, []);

  // --- Auto-compile debounce ---
  const lastCompiledCode = useRef(code);
  useDebounce(
    () => {
      if (
        autoCompile &&
        !isInteracting &&
        code.trim().length > 10 &&
        code !== lastCompiledCode.current
      ) {
        lastCompiledCode.current = code;
        handleCompile(code);
      }
    },
    700,
    [code]
  );

  // --- Two-Way Live Auto-Sync (Canvas -> DSL) ---
  const lastSyncedDiagram = useRef<Diagram | null>(null);
  useDebounce(
    async () => {
      if (
        autoSyncCanvas &&
        diagram &&
        !isCompiling &&
        !isInteracting &&
        diagram !== lastSyncedDiagram.current
      ) {
        lastSyncedDiagram.current = diagram;
        try {
          const exportableDiagram = {
            ...diagram,
            nodes: diagram.nodes.filter((n) => (n.type as string) !== "note"),
          };
          const dsl = await api.exportDiagram(exportableDiagram, {
            format: "dsl",
          });
          if (dsl && dsl !== code) {
            lastCompiledCode.current = dsl;
            setCode(dsl);
          }
        } catch { }
      }
    },
    800,
    [diagram, autoSyncCanvas, isInteracting]
  );

  // --- Initial auto-compile ---
  const initialCompiled = useRef(false);
  useEffect(() => {
    if (
      !initialCompiled.current &&
      !diagramHistory.state &&
      code.trim().length > 10
    ) {
      initialCompiled.current = true;
      handleCompile(code);
    }
  }, [code, diagramHistory.state, handleCompile]);

  // --- Drag lifecycle ---
  const handleDragStart = useCallback(() => {
    setIsInteracting(true);
    diagramHistory.snapshot();
  }, [diagramHistory]);

  const handleDragEnd = useCallback(() => {
    setIsInteracting(false);
    diagramHistory.commit();
  }, [diagramHistory]);

  const handleGlobalStyleChange = useCallback(
    (style: any) => {
      actions.globalStyleChange(style, setGlobalStyle);
    },
    [actions]
  );

  // --- Export hook ---
  const { handleExport } = useAppExport({
    diagram,
    onOpenAcademicCaption: () => setShowAcademicCaption(true),
    onOpenAcademicA4: () => setShowAcademicA4(true),
    onOpenThesisBundle: () => setShowThesisBundle(true),
    onOpenTestCases: () => setShowTestCases(true),
    onOpenMockData: () => setShowMockData(true),
    onOpenSQLExport: () => setShowSQLExport(true),
    onOpenUseCaseNarrative: () => setShowUseCaseNarrative(true),
    onOpenDataDictionary: () => setShowDataDictionary(true),
  });

  const handleCopyPNG = useCallback(() => {
    handleExport("clipboard-png");
  }, [handleExport]);

  const handleApplyPalette = useCallback(
    (palette: { bg: string; border: string; font: string; name: string }) => {
      actions.globalStyleChange(
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
          fontColor: palette.font,
        },
        setGlobalStyle
      );
      showToast(isId ? `Tema diterapkan: ${palette.name}` : `Theme applied: ${palette.name}`, "success");
    },
    [actions, isId]
  );

  // --- Layout & Validate ---
  const [layoutDirection, setLayoutDirection] = useState<"TB" | "LR">("TB");

  const handleToggleLayoutDirection = useCallback(async () => {
    const nextDir: "TB" | "LR" = layoutDirection === "TB" ? "LR" : "TB";
    setLayoutDirection(nextDir);
    if (!diagram) return;
    try {
      const r = await api.layout(diagram, { direction: nextDir }, "auto");
      if (r.diagram) {
        diagramHistory.set(r.diagram);
        showToast(
          isId
            ? `Arah tata letak: ${nextDir === "TB" ? "Atas → Bawah (TB)" : "Kiri → Kanan (LR)"}`
            : `Layout direction: ${nextDir}`,
          "success"
        );
      }
    } catch {
      showToast(isId ? "Gagal mengubah arah tata letak" : "Failed to change layout direction", "error");
    }
  }, [diagram, diagramHistory, isId, layoutDirection]);

  const handleLayout = useCallback(
    async (preset: string) => {
      if (!diagram) return;
      try {
        const r = await api.relayout(diagram, preset);
        if (r.diagram) {
          diagramHistory.set(r.diagram);
          showToast(
            isId
              ? `Tata letak diterapkan: ${preset.charAt(0).toUpperCase() + preset.slice(1)}`
              : `Layout applied: ${preset.charAt(0).toUpperCase() + preset.slice(1)}`,
            "success"
          );
        }
      } catch {
        showToast(isId ? "Gagal menghitung tata letak otomatis" : "Layout calculation failed", "error");
      }
    },
    [diagram, diagramHistory, isId]
  );

  const handleValidate = useCallback(async () => {
    if (!diagram) return;
    try {
      const r = await api.validate(diagram);
      setErrors(
        r.issues.length === 0
          ? [
            {
              line: 0,
              column: 0,
              message: isId ? "✓ Valid — tidak ada masalah sintaks/struktur" : "✓ Valid — no issues",
              severity: "info",
            },
          ]
          : r.issues.map((i: any) => ({
            line: 0,
            column: 0,
            message: `[${i.rule}] ${i.message}`,
            severity: i.severity,
          }))
      );
    } catch { }
  }, [diagram, isId]);

  // --- Samples ---
  const handleSampleChange = useCallback(
    (key: string, inNewTab?: boolean) => {
      const sampleItem = RICH_SAMPLES.find((s) => s.id === key);
      const sampleCode = sampleItem?.dsl || SAMPLES[key];
      if (!sampleCode) return;

      const title = sampleItem
        ? `${sampleItem.title}`
        : `Sample: ${key}`;

      // Save current active tab before switching/creating
      const currentActiveId = activeTabIdRef.current;
      if (currentActiveId && (diagram || code)) {
        const current = storage.list().find((d) => d.id === currentActiveId);
        if (current) {
          storage.save({
            ...current,
            code,
            diagram: diagram || null,
            updatedAt: new Date().toISOString(),
          });
        }
      }

      if (inNewTab) {
        const newId = `diagram_${Date.now()}`;
        const entry: SavedDiagram = {
          id: newId,
          name: title,
          code: sampleCode,
          diagram: null,
          updatedAt: new Date().toISOString(),
        };
        storage.save(entry);
        storage.openTab(newId);
        refreshTabs();
        switchActiveTab(newId);
        setCode(sampleCode);
        lastCompiledCode.current = sampleCode;
        diagramHistory.reset(null);
        setErrors([]);
        handleCompile(sampleCode, newId);
        showToast(
          isId
            ? `Contoh "${title}" dibuka di tab baru!`
            : `Sample "${title}" opened in a new tab!`,
          "success"
        );
      } else {
        if (currentActiveId) {
          const current = storage.list().find((d) => d.id === currentActiveId);
          if (current) {
            storage.save({
              ...current,
              name: title,
              code: sampleCode,
              diagram: null,
              updatedAt: new Date().toISOString(),
            });
            refreshTabs();
          }
        }
        setCode(sampleCode);
        lastCompiledCode.current = sampleCode;
        diagramHistory.reset(null);
        setErrors([]);
        handleCompile(sampleCode, currentActiveId || undefined);
        showToast(
          isId
            ? `Memuat contoh diagram: ${title}`
            : `Loaded sample diagram: ${title}`,
          "info"
        );
      }
    },
    [diagram, code, diagramHistory, handleCompile, isId, refreshTabs, switchActiveTab]
  );

  // --- Create Diagram by Type (Direct Visual or DSL) ---
  const handleCreateNewDiagram = useCallback(
    async (type: DiagramType, inNewTab?: boolean) => {
      const dsl = STARTER_DSL[type] || STARTER_DSL.class;
      const typeInfo = DIAGRAM_TYPES.find((t) => t.id === type);
      const name = typeInfo?.label || type;

      // Save current active tab before switching/creating
      const currentActiveId = activeTabIdRef.current;
      if (currentActiveId && (diagram || code)) {
        const current = storage.list().find((d) => d.id === currentActiveId);
        if (current) {
          storage.save({
            ...current,
            code,
            diagram: diagram || null,
            updatedAt: new Date().toISOString(),
          });
        }
      }

      if (inNewTab) {
        const newId = `diagram_${Date.now()}`;
        const entry: SavedDiagram = {
          id: newId,
          name: `${name}`,
          code: dsl,
          diagram: null,
          updatedAt: new Date().toISOString(),
        };
        storage.save(entry);
        storage.openTab(newId);
        refreshTabs();
        switchActiveTab(newId);
        setCode(dsl);
        lastCompiledCode.current = dsl;
        diagramHistory.reset(null);
        setErrors([]);
        await handleCompile(dsl, newId);
        showToast(
          isId
            ? `Diagram ${name} baru dibuka di tab baru!`
            : `New ${name} diagram opened in new tab!`,
          "success"
        );
      } else {
        if (currentActiveId) {
          const current = storage.list().find((d) => d.id === currentActiveId);
          if (current) {
            storage.save({
              ...current,
              name: `${name}`,
              code: dsl,
              diagram: null,
              updatedAt: new Date().toISOString(),
            });
            refreshTabs();
          }
        }
        setCode(dsl);
        lastCompiledCode.current = dsl;
        diagramHistory.reset(null);
        setErrors([]);
        await handleCompile(dsl, currentActiveId || undefined);
        showToast(
          isId
            ? `Diagram ${name} baru siap digunakan!`
            : `New ${name} diagram ready!`,
          "success"
        );
      }
    },
    [diagram, code, diagramHistory, handleCompile, isId, refreshTabs, switchActiveTab]
  );

  const handleEdgeRoutingToggle = useCallback(() => {
    setEdgeRouting((prev) => {
      const next: "straight" | "orthogonal" | "curved" =
        prev === "straight"
          ? "orthogonal"
          : prev === "orthogonal"
            ? "curved"
            : "straight";
      try {
        localStorage.setItem("uml_edge_routing", next);
      } catch { }
      showToast(
        next === "orthogonal"
          ? isId
            ? "Mode Garis Siku (Orthogonal) Aktif"
            : "Orthogonal Routing Enabled"
          : next === "curved"
            ? isId
              ? "Mode Garis Lengkung (Bezier Curve) Aktif"
              : "Curved Bezier Routing Enabled"
            : isId
              ? "Mode Garis Lurus (Straight) Aktif"
              : "Straight Routing Enabled",
        "info"
      );
      return next;
    });
  }, [isId]);

  const handleAddNode = useCallback(
    (nodeType: string) => {
      if (!diagram) return;
      if (diagram.type === "sequence") {
        const participants = diagram.participants || [];
        const spacing = 150;
        const newParticipant = {
          id: `participant_${Date.now()}`,
          name: `New${nodeType.charAt(0).toUpperCase() + nodeType.slice(1)}`,
          type: nodeType as any,
          position: { x: 100 + participants.length * spacing, y: 60 },
        };
        diagramHistory.set({
          ...diagram,
          participants: [...participants, newParticipant],
        });
        return;
      }
      actions.addNode(
        createDefaultNode(nodeType, diagram.type, diagram.nodes.length)
      );
    },
    [diagram, actions, diagramHistory]
  );

  const handleQuickAddNode = useCallback(
    (sourceNodeId: string, direction: "right" | "bottom" | "left" | "top" = "right") => {
      if (!diagram) return;
      const sourceNode = diagram.nodes.find((n) => n.id === sourceNodeId);
      if (!sourceNode) return;

      const sourceWidth = sourceNode.size?.width || 160;
      const sourceHeight = sourceNode.size?.height || 80;
      const targetType =
        sourceNode.type || (diagram.type === "class" ? "class" : "process");
      const newNode = createDefaultNode(
        targetType,
        diagram.type,
        diagram.nodes.length
      );

      const newWidth = newNode.size?.width || 160;
      const newHeight = newNode.size?.height || 80;

      let targetPos = {
        x: sourceNode.position.x + sourceWidth + 80,
        y: sourceNode.position.y,
      };

      if (direction === "bottom") {
        targetPos = {
          x: sourceNode.position.x,
          y: sourceNode.position.y + sourceHeight + 70,
        };
      } else if (direction === "left") {
        targetPos = {
          x: sourceNode.position.x - newWidth - 80,
          y: sourceNode.position.y,
        };
      } else if (direction === "top") {
        targetPos = {
          x: sourceNode.position.x,
          y: sourceNode.position.y - newHeight - 70,
        };
      }

      newNode.position = targetPos;

      const newEdge: any = {
        id: `edge_${Date.now()}`,
        source: sourceNode.id,
        target: newNode.id,
        type:
          diagram.type === "class"
            ? "association"
            : diagram.type === "erd"
              ? "one-to-many"
              : "flow",
      };

      diagramHistory.set({
        ...diagram,
        nodes: [...diagram.nodes, newNode],
        edges: [...diagram.edges, newEdge],
      });
      setSelectedNodeId(newNode.id);
      playConnectSound();
      showToast(
        isId
          ? `Node berhasil ditambahkan (${direction})`
          : `Node added (${direction})`,
        "success"
      );
    },
    [diagram, diagramHistory, isId]
  );

  const handleRepairDiagram = useCallback(() => {
    if (!diagram) return;
    const { repairedDiagram, fixLogs, hasChanges } = repairDiagram(diagram);
    if (!hasChanges) {
      showToast(
        isId
          ? "Diagram dalam kondisi sehat! Tidak ditemukan masalah struktural."
          : "Diagram is healthy! No issues found.",
        "info"
      );
      return;
    }
    diagramHistory.set(repairedDiagram);
    playSnapSound();
    const summary =
      fixLogs.slice(0, 2).join("; ") +
      (fixLogs.length > 2 ? ` (+${fixLogs.length - 2} perbaikan lainnya)` : "");
    showToast(
      isId ? `🩺 Diagram diperbaiki: ${summary}` : `🩺 Diagram repaired: ${summary}`,
      "success"
    );
  }, [diagram, diagramHistory, isId]);

  const handleSyncToCode = useCallback(async () => {
    if (!diagram) return;
    try {
      const exportableDiagram = {
        ...diagram,
        nodes: diagram.nodes.filter((n) => (n.type as string) !== "note"),
      };
      const dsl = await api.exportDiagram(exportableDiagram, { format: "dsl" });
      lastCompiledCode.current = dsl;
      setCode(dsl);
      showToast(isId ? "Diagram berhasil disinkronkan ke kode DSL" : "Diagram synced to code", "success");
    } catch {
      showToast(isId ? "Gagal sinkron — coba kompilasi terlebih dahulu" : "Failed to sync — try compiling first", "error");
    }
  }, [diagram, isId]);

  // --- File import ---
  const { handleDrop, handleDragOver, openFilePicker } = useFileImport({
    onCodeImport: setCode,
    onDiagramImport: (d) => diagramHistory.set(d),
  });

  useEffect(() => {
    const el = appRef.current;
    if (!el) return;
    el.addEventListener("drop", handleDrop);
    el.addEventListener("dragover", handleDragOver);
    return () => {
      el.removeEventListener("drop", handleDrop);
      el.removeEventListener("dragover", handleDragOver);
    };
  }, [handleDrop, handleDragOver]);

  // --- Context menu hook ---
  const { handleCanvasContextMenu } = useCanvasContextMenuItems({
    diagram,
    diagramHistory,
    actions,
    copy,
    paste,
    hasClipboard,
    canvasTheme,
    toggleCanvasTheme,
    snapEnabled,
    setSnapEnabled: handleSnapToggle,
    edgeRouting,
    handleEdgeRoutingToggle,
    handleLayout,
    handleQuickAddNode,
    setSelectedNodeId,
    setSelectedEdgeId,
    setShowStylePanel,
    setContextMenu,
  });

  // --- Keyboard shortcuts hook ---
  useAppKeyboardShortcuts({
    diagram,
    selectedNodeId,
    setSelectedNodeId,
    selectedEdgeId,
    setSelectedEdgeId,
    selectedEdgeIds,
    setSelectedEdgeIds,
    onUndo: diagramHistory.undo,
    onRedo: diagramHistory.redo,
    onDeleteNode: (id) => {
      actions.deleteNode(id);
      playDeleteSound();
    },
    onDeleteEdge: actions.deleteEdge,
    onDeleteMultiEdges: (ids) => {
      if (diagram) {
        diagramHistory.set({
          ...diagram,
          edges: diagram.edges.filter((ed) => !ids.has(ed.id)),
        });
      }
    },
    onDuplicateNode: actions.duplicateNode,
    onNudgeNode: (nodeId, dx, dy) => actions.multiNodeMove([nodeId], dx, dy),
    onToggleLockNode: (nodeId) => {
      const target = diagram?.nodes.find((n) => n.id === nodeId);
      if (target) {
        const nextLocked = !(target as any).locked;
        actions.nodeUpdate(nodeId, { locked: nextLocked });
        showToast(
          nextLocked
            ? isId
              ? "🔒 Posisi node dikunci"
              : "🔒 Node position locked"
            : isId
              ? "🔓 Kunci posisi node dibuka"
              : "🔓 Node position unlocked",
          "info"
        );
      }
    },
    onCopy: copy,
    onPaste: () => {
      const pasted = paste();
      if (pasted && diagram) {
        diagramHistory.set({
          ...diagram,
          nodes: [...diagram.nodes, ...pasted.nodes],
          edges: [...diagram.edges, ...pasted.edges],
        });
      }
      return pasted;
    },
    onNewTab: handleNewTab,
    onSaveCurrent: handleSaveCurrent,
    showPresentation,
    setShowPresentation,
    onToggleShortcuts: () => setShowShortcuts((v) => !v),
    onToggleCommandPalette: () => setShowCommandPalette((v) => !v),
  });

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const selectedNode =
    diagram?.nodes.find((n) => n.id === selectedNodeId) || null;

  const isEmbed = (window.location.search + window.location.hash).includes("embed=1");

  return (
    <div ref={appRef} className="fixed inset-0 flex flex-col w-full h-full overflow-hidden">
      {!isEmbed && (
        <Toolbar
        mode={mode}
        onModeChange={setMode}
        onCompile={() => handleCompile()}
        onExport={handleExport}
        onLayout={handleLayout}
        onValidate={handleValidate}
        isCompiling={isCompiling}
        hasDiagram={!!diagram}
        diagramType={diagram?.type}
        onSelectDiagramType={handleCreateNewDiagram}
        onSampleChange={handleSampleChange}
        onUndo={diagramHistory.undo}
        onRedo={diagramHistory.redo}
        canUndo={diagramHistory.canUndo}
        canRedo={diagramHistory.canRedo}
        autoCompile={autoCompile}
        onAutoCompileToggle={() => setAutoCompile((v) => !v)}
        autoSyncCanvas={autoSyncCanvas}
        onAutoSyncCanvasToggle={() => setAutoSyncCanvas((v) => !v)}
        snapEnabled={snapEnabled}
        onSnapToggle={handleSnapToggle}
        edgeRouting={edgeRouting}
        onEdgeRoutingToggle={handleEdgeRoutingToggle}
        layoutDirection={layoutDirection}
        onToggleLayoutDirection={handleToggleLayoutDirection}
        canvasTheme={canvasTheme}
        onThemeToggle={toggleCanvasTheme}
        onMonochromeToggle={() => {
          const newVal = !isMonochrome;
          setIsMonochrome(newVal);
          if (newVal) {
            actions.globalStyleChange(
              { backgroundColor: "#ffffff" },
              setGlobalStyle
            );
          } else {
            actions.globalStyleChange({}, setGlobalStyle);
          }
        }}
        isMonochrome={isMonochrome}
        onImport={openFilePicker}
        onUniversalImport={() => setShowImportModal(true)}
        onSyncToCode={handleSyncToCode}
        onShowShortcuts={() => setShowShortcuts(true)}
        onShowLibrary={() => setShowLibrary(true)}
        onShowTemplates={() => setShowTemplates(true)}
        onShowAI={() => setShowAI(true)}
        onShowHistory={() => setShowHistory((v) => !v)}
        onPresentationMode={() => setShowPresentation(true)}
        onShowDiff={() => setShowDiff(true)}
        onShowMetrics={() => setShowMetrics(true)}
        onOpenSimulator={() => setShowSimulator(true)}
        onOpenAcademicMetadata={() => setShowAcademicMetadata(true)}
        onOpenAcademicA4={() => setShowAcademicA4(true)}
        onOpenConverter={() => setShowConverter(true)}
        onOpenCrudMatrix={() => setShowCrudMatrix(true)}
        onOpenThesisBundle={() => setShowThesisBundle(true)}
        onOpenTestCases={() => setShowTestCases(true)}
        onOpenMockData={() => setShowMockData(true)}
        onOpenDependencyMatrix={() => setShowDependencyMatrix(true)}
        onOpenWorkspaceBackup={() => setShowWorkspaceBackup(true)}
        onOpenNodeHierarchy={() => setShowNodeHierarchy(true)}
        onOpenUseCaseNarrative={() => setShowUseCaseNarrative(true)}
        onOpenDataDictionary={() => setShowDataDictionary(true)}
        onOpenCommandPalette={() => setShowCommandPalette(true)}
        onSaveCurrent={handleSaveCurrent}
        onShareLink={handleShareLink}
        onNewDiagram={handleNewTab}
        onNavigateHome={props.onNavigateHome}
        onApplyPalette={handleApplyPalette}
        diagramName={diagram?.name || "Untitled"}
        tabs={tabs}
        activeTabId={activeTabId}
        onOpenServerVersions={() => setShowServerVersions(true)}
        collabRoom={collabRoom}
        collabPeersCount={collab.peers.length}
        collabConnected={collab.connected}
        onToggleCollab={handleToggleCollab}
        onOpenTab={handleOpenTab}
      />
      )}

      {/* Diagram Tabs: Always visible so users can seamlessly switch & manage multiple diagrams */}
      {!isEmbed && (
      <DiagramTabs
        tabs={tabs}
        activeId={activeTabId}
        onSelect={(id) => {
          const entry = storage.list().find((d) => d.id === id);
          if (entry) handleOpenTab(entry);
        }}
        onNew={handleNewTab}
        onClose={handleCloseTab}
        onRename={handleRenameTab}
      />
      )}

      <AppWorkspace
        mode={isEmbed ? "visual" : mode}
        showHistory={showHistory}
        onCloseHistory={() => setShowHistory(false)}
        undoCount={diagramHistory.historyLength || 0}
        redoCount={diagramHistory.redoLength || 0}
        onUndo={diagramHistory.undo}
        onRedo={diagramHistory.redo}
        code={code}
        onCodeChange={setCode}
        onCompile={handleCompile}
        errors={errors}
        onSyncToCode={handleSyncToCode}
        diagram={diagram}
        onCreateNewDiagram={handleCreateNewDiagram}
        onAddNode={handleAddNode}
        activeEdgeTool={activeEdgeTool}
        onEdgeToolSelect={setActiveEdgeTool}
        actions={actions}
        selectedNodeId={selectedNodeId}
        remoteNodeSelections={collab.remoteNodeSelections}
        remoteCursors={collab.remoteCursors}
        onCursorMove={collabRoom ? collab.broadcastCursor : undefined}
        onNodeSelect={setSelectedNodeId}
        selectedEdgeId={selectedEdgeId}
        onEdgeSelect={(id) => {
          setSelectedEdgeId(id);
          if (id) setSelectedEdgeIds(new Set());
        }}
        selectedEdgeIds={selectedEdgeIds}
        onEdgeShiftSelect={(edgeId) => {
          setSelectedEdgeIds((prev) => {
            const next = new Set(prev);
            if (next.has(edgeId)) next.delete(edgeId);
            else next.add(edgeId);
            return next;
          });
          setSelectedEdgeId(edgeId);
        }}
        canvasTheme={canvasTheme}
        snapEnabled={snapEnabled}
        edgeRouting={edgeRouting}
        onEdgeRoutingToggle={handleEdgeRoutingToggle}
        layoutDirection={layoutDirection}
        onToggleLayoutDirection={handleToggleLayoutDirection}
        onQuickAddNode={handleQuickAddNode}
        onCanvasContextMenu={handleCanvasContextMenu}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        selectedNode={selectedNode}
        showStylePanel={showStylePanel}
        onOpenStylePanel={setShowStylePanel}
        globalStyle={globalStyle}
        onGlobalStyleChange={handleGlobalStyleChange}
        onCopyPNG={handleCopyPNG}
        onAutoRepair={handleRepairDiagram}
        canvasSketchMode={canvasSketchMode}
        onToggleSketchMode={() => setCanvasSketchMode((v) => !v)}
        onOpenShortcuts={() => setShowShortcuts(true)}
        availableDiagrams={storage
          .list()
          .filter((d) => d.id !== activeTabId)
          .map((d) => ({ id: d.id, name: d.name, type: d.type }))}
        onOpenLinkedDiagram={(diagramId) => {
          const target = storage.get(diagramId);
          if (target) {
            if (activeTabId) {
              setSubDiagramStack((prev) => [
                ...prev.filter((item) => item.id !== activeTabId),
                { id: activeTabId, name: diagram?.name || "Diagram" },
              ]);
            }
            handleOpenTab(target);
          }
        }}
        subDiagramBreadcrumb={subDiagramStack}
        onBreadcrumbBack={(targetId) => {
          const target = storage.get(targetId);
          if (target) {
            setSubDiagramStack((prev) => {
              const idx = prev.findIndex((i) => i.id === targetId);
              return idx >= 0 ? prev.slice(0, idx) : [];
            });
            handleOpenTab(target);
          } else {
            setSubDiagramStack([]);
          }
        }}
      />

      {!isEmbed && (
        <StatusBar
          diagram={diagram}
          undoCount={diagramHistory.historyLength || 0}
          redoCount={diagramHistory.redoLength || 0}
          snapEnabled={snapEnabled}
          onSnapToggle={handleSnapToggle}
          onOpenMetrics={() => setShowMetrics(true)}
        />
      )}

      <AppModals
        showShortcuts={showShortcuts}
        onCloseShortcuts={() => setShowShortcuts(false)}
        showAcademicA4={showAcademicA4}
        onCloseAcademicA4={() => setShowAcademicA4(false)}
        showConverter={showConverter}
        onCloseConverter={() => setShowConverter(false)}
        onApplyConvertedDiagram={handleApplyConvertedDiagram}
        showCrudMatrix={showCrudMatrix}
        onCloseCrudMatrix={() => setShowCrudMatrix(false)}
        contextMenu={contextMenu}
        onCloseContextMenu={() => setContextMenu(null)}
        showLibrary={showLibrary}
        onCloseLibrary={() => setShowLibrary(false)}
        tabs={tabs}
        libraryDiagrams={storage.list()}
        activeTabId={activeTabId}
        onOpenTab={handleOpenTab}
        onDeleteSavedDiagram={(id) => {
          storage.remove(id);
          if (activeTabIdRef.current === id) {
            const remaining = storage.getOpenTabs();
            if (remaining.length > 0) {
              handleOpenTab(remaining[0]);
            } else {
              handleNewTab();
            }
          } else {
            refreshTabs();
          }
        }}
        onSaveCurrent={handleSaveCurrent}
        showTemplates={showTemplates}
        onCloseTemplates={() => setShowTemplates(false)}
        templates={templates}
        onLoadTemplate={handleLoadTemplate}
        onDeleteTemplate={handleDeleteTemplate}
        onSaveTemplate={handleSaveTemplate}
        showAI={showAI}
        onCloseAI={() => setShowAI(false)}
        onAIGenerate={(dsl) => {
          setCode(dsl);
          handleCompile(dsl);
        }}
        currentDsl={code}
        showPresentation={showPresentation}
        onExitPresentation={() => setShowPresentation(false)}
        showDiff={showDiff}
        onCloseDiff={() => setShowDiff(false)}
        diagram={diagram}
        onLoadDiffVersion={(d) => {
          diagramHistory.set(d);
          showToast(isId ? "Versi diagram berhasil dipulihkan" : "Version restored", "success");
        }}
        showAcademicCaption={showAcademicCaption}
        onCloseAcademicCaption={() => setShowAcademicCaption(false)}
        showSQLExport={showSQLExport}
        onCloseSQLExport={() => setShowSQLExport(false)}
        showImportModal={showImportModal}
        onCloseImportModal={() => setShowImportModal(false)}
        onImportDSL={(dsl) => {
          setCode(dsl);
          handleCompile(dsl);
        }}
        showShareModal={showShareModal}
        onCloseShareModal={() => setShowShareModal(false)}
        shareUrl={shareUrl}
        showMetrics={showMetrics}
        onCloseMetrics={() => setShowMetrics(false)}
        showSimulator={showSimulator}
        onCloseSimulator={() => setShowSimulator(false)}
        showAcademicMetadata={showAcademicMetadata}
        onCloseAcademicMetadata={() => setShowAcademicMetadata(false)}
        showThesisBundle={showThesisBundle}
        onCloseThesisBundle={() => setShowThesisBundle(false)}
        showTestCases={showTestCases}
        onCloseTestCases={() => setShowTestCases(false)}
        showMockData={showMockData}
        onCloseMockData={() => setShowMockData(false)}
        showDependencyMatrix={showDependencyMatrix}
        onCloseDependencyMatrix={() => setShowDependencyMatrix(false)}
        onOpenDependencyMatrix={() => setShowDependencyMatrix(true)}
        showWorkspaceBackup={showWorkspaceBackup}
        onCloseWorkspaceBackup={() => setShowWorkspaceBackup(false)}
        onOpenWorkspaceBackup={() => setShowWorkspaceBackup(true)}
        onRestoreSuccess={() => {
          refreshTabs();
          const curr = storage.loadCurrent();
          if (curr) diagramHistory.set(curr);
          const savedCode = storage.loadCode();
          if (savedCode) setCode(savedCode);
          showToast(isId ? "Workspace berhasil dipulihkan & dimuat ulang" : "Workspace restored & reloaded", "success");
        }}
        showNodeHierarchy={showNodeHierarchy}
        onCloseNodeHierarchy={() => setShowNodeHierarchy(false)}
        onOpenNodeHierarchy={() => setShowNodeHierarchy(true)}
        showUseCaseNarrative={showUseCaseNarrative}
        onCloseUseCaseNarrative={() => setShowUseCaseNarrative(false)}
        onOpenUseCaseNarrative={() => setShowUseCaseNarrative(true)}
        showDataDictionary={showDataDictionary}
        onCloseDataDictionary={() => setShowDataDictionary(false)}
        onOpenDataDictionary={() => setShowDataDictionary(true)}
        showCommandPalette={showCommandPalette}
        onCloseCommandPalette={() => setShowCommandPalette(false)}
        onSelectNode={(id) => setSelectedNodeId(id)}
        onFocusNode={(id) => setSelectedNodeId(id)}
        onLayout={handleLayout}
        onExport={handleExport}
        onOpenMetrics={() => setShowMetrics(true)}
        onOpenSimulator={() => setShowSimulator(true)}
        onOpenAcademicMetadata={() => setShowAcademicMetadata(true)}
        onOpenAcademicA4={() => setShowAcademicA4(true)}
        onOpenConverter={() => setShowConverter(true)}
        onOpenCrudMatrix={() => setShowCrudMatrix(true)}
        onOpenThesisBundle={() => setShowThesisBundle(true)}
        onOpenTestCases={() => setShowTestCases(true)}
        onOpenMockData={() => setShowMockData(true)}
        onOpenAI={() => setShowAI(true)}
        onOpenTemplates={() => setShowTemplates(true)}
        onOpenLibrary={() => setShowLibrary(true)}
        onOpenAcademicCaption={() => setShowAcademicCaption(true)}
        onRepairDiagram={handleRepairDiagram}
        onOpenDiff={() => setShowDiff(true)}
        onOpenShortcuts={() => setShowShortcuts(true)}
        onOpenImport={() => setShowImportModal(true)}
        onToggleTheme={toggleCanvasTheme}
        onUndo={diagramHistory.undo}
        onRedo={diagramHistory.redo}
        onNewDiagram={handleNewTab}
        canUndo={diagramHistory.canUndo}
        canRedo={diagramHistory.canRedo}
      />

      <ServerVersionsModal
        isOpen={showServerVersions}
        onClose={() => setShowServerVersions(false)}
        diagram={diagram}
        onRestore={(restored) => {
          diagramHistory.set(restored);
          api.exportDiagram(restored, { format: "dsl" }).then((dsl) => setCode(dsl)).catch(() => {});
          showToast(isId ? "Versi diagram berhasil dipulihkan" : "Diagram version restored", "success");
        }}
      />

      {collabRoom && !isEmbed && (
        <CollabChatPanel
          peers={collab.peers}
          messages={collab.chatMessages}
          onSend={collab.sendChat}
        />
      )}

      {isEmbed && (
        <a
          href={window.location.href.replace(/([?&])embed=1(&|$)/, "$1").replace(/[?&]$/, "")}
          target="_blank"
          rel="noopener noreferrer"
          className="fixed bottom-3 right-3 z-40 px-2.5 py-1 rounded-full bg-surface-2/90 border border-border text-[11px] font-medium text-text-muted hover:text-text shadow-md backdrop-blur-sm"
        >
          ⚡ UML Flow ↗
        </a>
      )}

      <ToastContainer />
      <AppDialogContainer />
    </div>
  );
}
