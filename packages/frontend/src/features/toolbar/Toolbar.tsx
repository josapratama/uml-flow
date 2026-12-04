import React from "react";
import type { CanvasTheme } from "../../hooks/useTheme";
import type { DiagramType } from "@uml-editor/shared";
import type { SavedDiagram } from "../../services/storage";
import { ExportDropdown } from "./ExportDropdown";
import { LayoutDropdown } from "./LayoutDropdown";
import { ProjectMenu } from "./ProjectMenu";
import { CanvasOptionsMenu } from "./CanvasOptionsMenu";
import { SamplesMenu } from "./SamplesMenu";
import { DiagramTypeBadge } from "./DiagramTypeBadge";
import { ToolsMenu } from "./ToolsMenu";
import { useI18n } from "../../i18n";
import {
  clearAuthHubSession,
  getAuthHubUser,
  startAuthHubLogin,
  type AuthHubUser,
} from "../../services/authhub";

type EditorMode = "visual" | "code" | "split";

interface ToolbarProps {
  mode: EditorMode;
  onModeChange: (mode: EditorMode) => void;
  onCompile: () => void;
  onExport: (format: string) => void;
  onLayout: (preset: string) => void;
  onValidate: () => void;
  isCompiling: boolean;
  hasDiagram: boolean;
  diagramName?: string;
  diagramType?: string;
  onSelectDiagramType?: (type: DiagramType, inNewTab?: boolean) => void;
  onSampleChange: (sample: string, inNewTab?: boolean) => void;
  tabs?: SavedDiagram[];
  activeTabId?: string | null;
  onOpenTab?: (d: SavedDiagram) => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  autoCompile: boolean;
  onAutoCompileToggle: () => void;
  autoSyncCanvas?: boolean;
  onAutoSyncCanvasToggle?: () => void;
  snapEnabled: boolean;
  onSnapToggle: () => void;
  edgeRouting: "straight" | "orthogonal" | "curved";
  onEdgeRoutingToggle: () => void;
  canvasTheme: CanvasTheme;
  onThemeToggle: () => void;
  onMonochromeToggle?: () => void;
  isMonochrome?: boolean;
  onImport: () => void;
  onUniversalImport?: () => void;
  onSyncToCode: () => void;
  onShowShortcuts: () => void;
  onShowLibrary?: () => void;
  onShowTemplates?: () => void;
  onShowAI?: () => void;
  onShowHistory?: () => void;
  onPresentationMode?: () => void;
  onShowDiff?: () => void;
  onShowMetrics?: () => void;
  onOpenSimulator?: () => void;
  onOpenAcademicMetadata?: () => void;
  onOpenThesisBundle?: () => void;
  onOpenTestCases?: () => void;
  onOpenMockData?: () => void;
  onOpenDependencyMatrix?: () => void;
  onOpenUseCaseNarrative?: () => void;
  onOpenDataDictionary?: () => void;
  onOpenAcademicA4?: () => void;
  onOpenConverter?: () => void;
  onOpenCrudMatrix?: () => void;
  onOpenWorkspaceBackup?: () => void;
  onOpenNodeHierarchy?: () => void;
  onOpenCommandPalette?: () => void;
  onSaveCurrent?: () => void;
  onShareLink?: () => void;
  onNewDiagram?: () => void;
  onNavigateHome?: () => void;
  onApplyPalette?: (palette: { bg: string; border: string; font: string; name: string }) => void;
  onOpenServerVersions?: () => void;
  collabRoom?: string | null;
  collabPeersCount?: number;
  collabConnected?: boolean;
  onToggleCollab?: () => void;
}

export function Toolbar(props: ToolbarProps) {
  const {
    mode,
    onModeChange,
    onCompile,
    onExport,
    onLayout,
    onValidate,
    isCompiling,
    hasDiagram,
    diagramType,
    onSelectDiagramType,
    onSampleChange,
    tabs,
    activeTabId,
    onOpenTab,
    onUndo,
    onRedo,
    canUndo,
    canRedo,
    autoCompile,
    onAutoCompileToggle,
    autoSyncCanvas,
    onAutoSyncCanvasToggle,
    snapEnabled,
    onSnapToggle,
    edgeRouting,
    onEdgeRoutingToggle,
    canvasTheme,
    onThemeToggle,
    onMonochromeToggle,
    isMonochrome,
    onImport,
    onUniversalImport,
    onSyncToCode,
    onShowShortcuts,
    onShowLibrary,
    onShowTemplates,
    onShowAI,
    onShowHistory,
    onPresentationMode,
    onShowDiff,
    onShowMetrics,
    onOpenSimulator,
    onOpenAcademicMetadata,
    onOpenThesisBundle,
    onOpenTestCases,
    onOpenMockData,
    onOpenDependencyMatrix,
    onOpenWorkspaceBackup,
    onOpenNodeHierarchy,
    onOpenCommandPalette,
    onSaveCurrent,
    onShareLink,
    onNewDiagram,
    onNavigateHome,
    onApplyPalette,
    onOpenServerVersions,
    collabRoom,
    collabPeersCount = 0,
    collabConnected = false,
    onToggleCollab,
  } = props;
  const { t, locale } = useI18n();
  const [authUser, setAuthUser] = React.useState<AuthHubUser | null>(() =>
    getAuthHubUser(),
  );
  const [ssoLoading, setSsoLoading] = React.useState(false);

  const handleAuthHubClick = async () => {
    if (authUser) {
      clearAuthHubSession();
      setAuthUser(null);
      window.location.reload();
      return;
    }
    setSsoLoading(true);
    try {
      await startAuthHubLogin();
    } catch {
      setSsoLoading(false);
    }
  };

  const handleGoHome = (e: React.MouseEvent) => {
    e.preventDefault();
    if (onNavigateHome) onNavigateHome();
    else window.location.hash = "";
  };

  return (
    <header className="flex items-center justify-between px-2 sm:px-3 h-12 bg-surface-2 border-b border-border shrink-0 gap-1.5 sm:gap-2 z-50 relative select-none w-full min-w-0">
      {/* --- Left Zone: Brand & Document Management --- */}
      <div className="flex items-center gap-1 sm:gap-1.5 md:gap-2 shrink-0 min-w-0">
        {/* Brand / Logo */}
        <button
          onClick={handleGoHome}
          className="flex items-center gap-1.5 sm:gap-2 group text-left transition-transform active:scale-95 shrink-0 pr-0.5 sm:pr-1"
          title={t("nav.home")}
        >
          <div className="w-7 h-7 rounded-lg bg-linear-to-tr from-accent via-indigo-500 to-purple-500 flex items-center justify-center text-white shadow-xs group-hover:shadow-accent/40 transition-shadow">
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
            >
              <rect x="3" y="3" width="7" height="7" rx="1.5" />
              <rect x="14" y="3" width="7" height="7" rx="1.5" />
              <rect x="8" y="14" width="7" height="7" rx="1.5" />
            </svg>
          </div>
          <span className="font-bold text-xs tracking-tight text-text group-hover:text-accent transition-colors hidden lg:inline">
            UML Flow
          </span>
        </button>

        <div className="w-px h-5 bg-border/60 mx-0.5 hidden lg:block" />

        {/* Project File Menu */}
        <ProjectMenu
          onShowLibrary={onShowLibrary}
          onShowTemplates={onShowTemplates}
          onUniversalImport={onUniversalImport}
          onImport={onImport}
          onSaveCurrent={onSaveCurrent}
          onShareLink={onShareLink}
          onShowDiff={onShowDiff}
          onOpenAcademicMetadata={onOpenAcademicMetadata}
          onOpenWorkspaceBackup={onOpenWorkspaceBackup}
          onNewDiagram={onNewDiagram}
          hasDiagram={hasDiagram}
        />

        {/* Active Diagram Type Badge */}
        <DiagramTypeBadge
          currentType={diagramType}
          onSelectType={onSelectDiagramType || (() => { })}
          tabs={tabs}
          activeTabId={activeTabId}
          onOpenTab={onOpenTab}
        />

        {/* Samples Custom Dropdown (Visible on xl and above) */}
        <div className="hidden xl:block">
          <SamplesMenu onSampleChange={onSampleChange} />
        </div>

        {/* Undo / Redo */}
        <div className="hidden sm:flex items-center gap-0.5 bg-surface-3 border border-border rounded-lg p-0.5 shadow-2xs">
          <button
            onClick={onUndo}
            disabled={!canUndo}
            className="w-7 h-7 flex items-center justify-center rounded text-text-muted hover:text-text hover:bg-surface-4 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
            title={`${t("toolbar.undo")} (Ctrl+Z)`}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 14L4 9l5-5" />
              <path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5v0a5.5 5.5 0 0 1-5.5 5.5H11" />
            </svg>
          </button>
          <button
            onClick={onRedo}
            disabled={!canRedo}
            className="w-7 h-7 flex items-center justify-center rounded text-text-muted hover:text-text hover:bg-surface-4 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
            title={`${t("toolbar.redo")} (Ctrl+Y)`}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 14l5-5-5-5" />
              <path d="M20 9H9.5A5.5 5.5 0 0 0 4 14.5v0A5.5 5.5 0 0 0 9.5 20H13" />
            </svg>
          </button>
        </div>
      </div>

      {/* --- Center Zone: View Mode Segmented Control --- */}
      <div className="flex items-center justify-center shrink-0">
        <div className="flex items-center h-8 bg-surface-3 border border-border rounded-lg p-0.5 shadow-2xs">
          <button
            className={`h-7 px-2 sm:px-2.5 md:px-3 text-xs font-medium rounded-md transition-all flex items-center gap-1 sm:gap-1.5 ${mode === "code"
              ? "bg-accent text-white shadow-xs font-semibold"
              : "text-text-muted hover:text-text hover:bg-surface-4"
              }`}
            onClick={() => onModeChange("code")}
            title={t("toolbar.codeMode")}
          >
            <span>📝</span>
            <span className="hidden md:inline">{t("toolbar.codeMode")}</span>
          </button>
          <button
            className={`h-7 px-2 sm:px-2 md:px-2.5 text-xs font-medium rounded-md transition-all flex items-center gap-1 sm:gap-1.5 ${mode === "split"
              ? "bg-accent text-white shadow-xs font-semibold"
              : "text-text-muted hover:text-text hover:bg-surface-4"
              }`}
            onClick={() => onModeChange("split")}
            title={t("toolbar.splitMode")}
          >
            <span>◫</span>
            <span className="hidden md:inline">{t("toolbar.splitMode")}</span>
          </button>
          <button
            className={`h-7 px-2 sm:px-2 md:px-2.5 text-xs font-medium rounded-md transition-all flex items-center gap-1 sm:gap-1.5 ${mode === "visual"
              ? "bg-accent text-white shadow-xs font-semibold"
              : "text-text-muted hover:text-text hover:bg-surface-4"
              }`}
            onClick={() => onModeChange("visual")}
            title={t("toolbar.visualMode")}
          >
            <span>🎨</span>
            <span className="hidden md:inline">{t("toolbar.visualMode")}</span>
          </button>
        </div>
      </div>

      {/* --- Right Zone: Tools, AI, Export, Options & Primary CTA --- */}
      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
        {/* Tools Dropdown: Groups Simulator, Metrics, Validator, Thesis Bundle, Test Cases, Mock Data, DSM, Share & Command Palette */}
        <ToolsMenu
          hasDiagram={hasDiagram}
          onValidate={onValidate}
          onShowMetrics={onShowMetrics}
          onOpenSimulator={onOpenSimulator}
          onOpenCommandPalette={onOpenCommandPalette}
          onShareLink={onShareLink}
          onOpenThesisBundle={onOpenThesisBundle}
          onOpenTestCases={onOpenTestCases}
          onOpenMockData={onOpenMockData}
          onOpenDependencyMatrix={onOpenDependencyMatrix}
          onOpenUseCaseNarrative={props.onOpenUseCaseNarrative}
          onOpenDataDictionary={props.onOpenDataDictionary}
          onOpenAcademicA4={props.onOpenAcademicA4}
          onOpenConverter={props.onOpenConverter}
          onOpenCrudMatrix={props.onOpenCrudMatrix}
          onOpenShortcuts={onShowShortcuts}
        />

        {/* AI Assistant Button - Compact Stylish Pill */}
        {onShowAI && (
          <button
            onClick={onShowAI}
            title={t("nav.aiAssistant")}
            className="h-8 px-2 sm:px-2.5 text-xs font-medium rounded-lg border border-purple-500/40 bg-purple-500/10 hover:bg-purple-500/20 text-purple-300 transition-all flex items-center gap-1 sm:gap-1.5 whitespace-nowrap shadow-xs active:scale-95"
          >
            <span>✨</span>
            <span className="hidden sm:inline font-semibold">AI</span>
          </button>
        )}

        {/* Auto Layout Dropdown: Visible on larger screens (>= 1280px) */}
        <div className="hidden xl:block">
          <LayoutDropdown onLayout={onLayout} disabled={!hasDiagram} />
        </div>

        {/* Export Dropdown - ALWAYS VISIBLE */}
        <ExportDropdown
          onExport={onExport}
          disabled={!hasDiagram}
          diagramType={diagramType}
        />

        {/* Canvas & Workspace Options Menu - ALWAYS VISIBLE */}
        <CanvasOptionsMenu
          autoCompile={autoCompile}
          onAutoCompileToggle={onAutoCompileToggle}
          autoSyncCanvas={autoSyncCanvas}
          onAutoSyncCanvasToggle={onAutoSyncCanvasToggle}
          snapEnabled={snapEnabled}
          onSnapToggle={onSnapToggle}
          edgeRouting={edgeRouting}
          onEdgeRoutingToggle={onEdgeRoutingToggle}
          canvasTheme={canvasTheme}
          onThemeToggle={onThemeToggle}
          isMonochrome={isMonochrome}
          onMonochromeToggle={onMonochromeToggle}
          onPresentationMode={onPresentationMode}
          onShowHistory={onShowHistory}
          onApplyPalette={onApplyPalette}
          hasDiagram={hasDiagram}
        />

        {/* Server Version History */}
        {onOpenServerVersions && (
          <button
            type="button"
            onClick={onOpenServerVersions}
            disabled={!hasDiagram}
            title={locale === "id" ? "Riwayat Versi Server" : "Server Version History"}
            className="h-8 px-2 rounded-lg border bg-surface-3 border-border text-text-muted hover:text-text hover:bg-surface text-xs transition-colors disabled:opacity-40 shrink-0"
          >
            🕒
          </button>
        )}

        {/* Real-Time Collab Room */}
        {onToggleCollab && (
          <button
            type="button"
            onClick={onToggleCollab}
            title={
              collabRoom
                ? locale === "id"
                  ? `Room Collab aktif (${collabPeersCount} online) — Klik untuk keluar`
                  : `Collab room active (${collabPeersCount} online) — Click to leave`
                : locale === "id"
                  ? "Mulai Kolaborasi Real-Time (salin link room)"
                  : "Start Real-Time Collaboration (copy room link)"
            }
            className={`h-8 px-2.5 rounded-lg border text-xs font-medium transition-colors flex items-center gap-1 shrink-0 ${
              collabRoom
                ? collabConnected
                  ? "bg-indigo-500/15 border-indigo-500/40 text-indigo-300 hover:bg-indigo-500/25"
                  : "bg-amber-500/15 border-amber-500/40 text-amber-300"
                : "bg-surface-3 border-border text-text-muted hover:text-text hover:bg-surface"
            }`}
          >
            <span>🤝</span>
            <span className="hidden xl:inline">
              {collabRoom ? `${collabPeersCount} online` : "Collab"}
            </span>
          </button>
        )}

        {/* AuthHub Cloud Sync */}
        <button
          type="button"
          onClick={handleAuthHubClick}
          disabled={ssoLoading}
          title={
            authUser
              ? `${authUser.name} (${authUser.email}) — Klik untuk logout`
              : locale === "id"
                ? "Sinkronkan diagram dengan AuthHub SSO"
                : "Sync diagrams with AuthHub SSO"
          }
          className={`h-8 px-2.5 rounded-lg border text-xs font-medium transition-colors flex items-center gap-1.5 shrink-0 ${
            authUser
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20"
              : "bg-surface-3 border-border text-text-muted hover:text-text hover:bg-surface"
          }`}
        >
          <span className="text-xs">{authUser ? "☁" : "🔐"}</span>
          <span className="hidden lg:inline">
            {authUser ? authUser.name.split(" ")[0] : "SSO Sync"}
          </span>
        </button>

        {/* Primary Action Button (Compile in Code/Split; Sync in Visual) - ALWAYS VISIBLE */}
        {mode === "visual" ? (
          onSyncToCode && (
            <button
              onClick={onSyncToCode}
              disabled={!hasDiagram}
              title={`${t("toolbar.syncFromCanvas")} - Sinkronkan perubahan kanvas ke kode`}
              className="h-8 px-2.5 sm:px-3 bg-linear-to-r from-accent to-indigo-500 hover:from-accent-hover hover:to-indigo-400 text-white text-xs font-semibold rounded-lg transition-all shadow-xs hover:shadow-accent/25 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5 shrink-0"
            >
              <span className="text-sm">⟳</span>
              <span className="hidden sm:inline">{locale === "id" ? "Sinkron" : "Sync"}</span>
            </button>
          )
        ) : (
          <button
            className="h-8 px-2.5 sm:px-3.5 bg-linear-to-r from-accent to-indigo-500 hover:from-accent-hover hover:to-indigo-400 text-white text-xs font-semibold rounded-lg transition-all shadow-xs hover:shadow-accent/25 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5 shrink-0"
            onClick={onCompile}
            disabled={isCompiling}
            title={`${t("toolbar.compile")} (Ctrl+Enter)`}
          >
            {isCompiling ? (
              <svg className="animate-spin w-3 h-3" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
            ) : (
              <span>▶</span>
            )}
            <span className="hidden sm:inline">{t("toolbar.compile")}</span>
          </button>
        )}
      </div>
    </header>
  );
}
