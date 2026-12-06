import React from "react";
import type { CanvasTheme } from "../../hooks/useTheme";
import { useI18n } from "../../i18n";

interface CanvasControlsProps {
  canvasTheme: CanvasTheme;
  scale: number;
  showSearch: boolean;
  onToggleSearch: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomReset: () => void;
  onZoomToFit: () => void;
  edgeRouting?: "straight" | "orthogonal" | "curved";
  onEdgeRoutingToggle?: () => void;
  layoutDirection?: "TB" | "LR";
  onToggleLayoutDirection?: () => void;
  onCopyPNG?: () => void;
  onCopySVG?: () => void;
  onZoomToSelection?: () => void;
  hasSelection?: boolean;
  showWatermark?: boolean;
  onToggleWatermark?: () => void;
  isAnnotating?: boolean;
  onToggleAnnotation?: () => void;
  isSketchMode?: boolean;
  onToggleSketchMode?: () => void;
  isPresentationMode?: boolean;
  onTogglePresentationMode?: () => void;
  onOpenShortcuts?: () => void;
}

export function CanvasControls({
  canvasTheme,
  scale,
  showSearch,
  onToggleSearch,
  onZoomIn,
  onZoomOut,
  onZoomReset,
  onZoomToFit,
  edgeRouting,
  onEdgeRoutingToggle,
  layoutDirection = "TB",
  onToggleLayoutDirection,
  onCopyPNG,
  onCopySVG,
  onZoomToSelection,
  hasSelection,
  showWatermark,
  onToggleWatermark,
  isAnnotating,
  onToggleAnnotation,
  isSketchMode,
  onToggleSketchMode,
  isPresentationMode,
  onTogglePresentationMode,
  onOpenShortcuts,
}: CanvasControlsProps) {
  const { t, locale } = useI18n();
  const isId = locale === "id";

  return (
    <div
      className={`absolute top-3 right-3 max-w-[calc(100%-24px)] overflow-x-auto flex items-center gap-1 rounded-xl px-2 py-1 shadow-lg backdrop-blur-md z-10 border transition-all ${
        canvasTheme === "dark"
          ? "bg-surface-2/90 border-border/80 text-text"
          : "bg-white/90 border-slate-200 text-slate-700"
      }`}
    >
      <button
        onClick={onToggleSearch}
        className={`w-7 h-7 flex items-center justify-center rounded-lg text-xs transition-colors ${
          showSearch
            ? "bg-accent text-white shadow-xs"
            : canvasTheme === "dark"
            ? "hover:bg-surface-3 text-text"
            : "hover:bg-slate-100 text-slate-700"
        }`}
        title={`${t("canvas.search")} (Ctrl+F)`}
      >
        🔍
      </button>

      {/* Freehand Annotation Pencil Toggle */}
      {onToggleAnnotation && (
        <button
          onClick={onToggleAnnotation}
          className={`w-7 h-7 flex items-center justify-center rounded-lg text-xs transition-colors ${
            isAnnotating
              ? "bg-accent text-white shadow-xs"
              : canvasTheme === "dark"
              ? "hover:bg-surface-3 text-text"
              : "hover:bg-slate-100 text-slate-700"
          }`}
          title={isId ? "Mode Coretan & Anotasi Bebas (Pen & Stabilo)" : "Freehand Annotation Mode"}
        >
          ✏️
        </button>
      )}

      {/* Presentation / Walkthrough Mode Toggle */}
      {onTogglePresentationMode && (
        <button
          onClick={onTogglePresentationMode}
          className={`w-7 h-7 flex items-center justify-center rounded-lg text-xs transition-colors ${
            isPresentationMode
              ? "bg-accent text-white shadow-xs"
              : canvasTheme === "dark"
              ? "hover:bg-surface-3 text-text"
              : "hover:bg-slate-100 text-slate-700"
          }`}
          title={isId ? "Mode Presentasi / Walkthrough Interaktif" : "Interactive Presentation / Walkthrough Mode"}
        >
          🎯
        </button>
      )}

      <div className="w-px h-4 bg-border/60 mx-0.5" />

      <button
        onClick={onZoomIn}
        className={`w-7 h-7 flex items-center justify-center rounded-lg font-medium transition-colors ${
          canvasTheme === "dark"
            ? "hover:bg-surface-3 text-text"
            : "hover:bg-slate-100 text-slate-700"
        }`}
        title={`${t("canvas.zoomIn")} (+)`}
      >
        +
      </button>

      <span className="text-[11px] font-mono min-w-[36px] text-center opacity-80">
        {Math.round(scale * 100)}%
      </span>

      <button
        onClick={onZoomOut}
        className={`w-7 h-7 flex items-center justify-center rounded-lg font-medium transition-colors ${
          canvasTheme === "dark"
            ? "hover:bg-surface-3 text-text"
            : "hover:bg-slate-100 text-slate-700"
        }`}
        title={`${t("canvas.zoomOut")} (-)`}
      >
        −
      </button>

      <button
        onClick={onZoomReset}
        className={`w-7 h-7 flex items-center justify-center rounded-lg text-xs transition-colors ${
          canvasTheme === "dark"
            ? "hover:bg-surface-3 text-text"
            : "hover:bg-slate-100 text-slate-700"
        }`}
        title={`${t("canvas.zoomReset")} (100%)`}
      >
        ⟲
      </button>

      <button
        onClick={onZoomToFit}
        className={`w-7 h-7 flex items-center justify-center rounded-lg text-xs transition-colors ${
          canvasTheme === "dark"
            ? "hover:bg-surface-3 text-text"
            : "hover:bg-slate-100 text-slate-700"
        }`}
        title={t("canvas.zoomFit")}
      >
        ⊡
      </button>

      {hasSelection && onZoomToSelection && (
        <button
          onClick={onZoomToSelection}
          className={`w-7 h-7 flex items-center justify-center rounded-lg text-xs font-bold transition-colors bg-accent/15 text-accent border border-accent/30`}
          title={isId ? "Fokus ke Area Seleksi (Shift+F)" : "Focus to Selection (Shift+F)"}
        >
          ⤢
        </button>
      )}

      {onEdgeRoutingToggle && (
        <>
          <div className="w-px h-4 bg-border/60 mx-0.5" />
          <button
            onClick={onEdgeRoutingToggle}
            className={`h-7 px-2 flex items-center justify-center gap-1 rounded-lg text-xs font-medium transition-all ${
              edgeRouting === "orthogonal" || edgeRouting === "curved"
                ? "bg-accent text-white shadow-xs font-semibold"
                : canvasTheme === "dark"
                ? "hover:bg-surface-3 text-text opacity-70 hover:opacity-100"
                : "hover:bg-slate-100 text-slate-700 opacity-70 hover:opacity-100"
            }`}
            title={
              edgeRouting === "orthogonal"
                ? t("toolbar.orthogonalTooltip")
                : edgeRouting === "curved"
                ? isId
                  ? "Mode Garis Lengkung (Bezier) Aktif - Klik untuk ubah ke Garis Lurus"
                  : "Curved Bezier Routing Active - Click to switch to Straight"
                : t("toolbar.straightTooltip")
            }
          >
            <span>{edgeRouting === "orthogonal" ? "⌐" : edgeRouting === "curved" ? "〰️" : "↗"}</span>
            <span className="text-[10px] hidden lg:inline">
              {edgeRouting === "orthogonal"
                ? t("canvas.modeSiku")
                : edgeRouting === "curved"
                ? isId
                  ? "Lengkung"
                  : "Curved"
                : t("canvas.modeLurus")}
            </span>
          </button>
        </>
      )}

      {onToggleLayoutDirection && (
        <button
          onClick={onToggleLayoutDirection}
          className={`h-7 px-2 flex items-center justify-center gap-1 rounded-lg text-xs font-medium transition-all ${
            canvasTheme === "dark"
              ? "hover:bg-surface-3 text-text"
              : "hover:bg-slate-100 text-slate-700"
          }`}
          title={
            isId
              ? `Arah Tata Letak: ${layoutDirection === "TB" ? "Atas → Bawah (TB)" : "Kiri → Kanan (LR)"} — Klik untuk ubah`
              : `Layout Direction: ${layoutDirection} — Click to toggle`
          }
        >
          <span>{layoutDirection === "TB" ? "↕" : "↔"}</span>
          <span className="text-[10px] hidden lg:inline">{layoutDirection}</span>
        </button>
      )}

      {onCopyPNG && (
        <div className="hidden sm:flex items-center gap-1">
          <div className="w-px h-4 bg-border/60 mx-0.5" />
          <button
            onClick={onCopyPNG}
            className={`h-7 px-2 flex items-center justify-center gap-1 rounded-lg text-xs font-medium transition-all ${
              canvasTheme === "dark"
                ? "hover:bg-surface-3 text-text"
                : "hover:bg-slate-100 text-slate-700"
            }`}
            title={isId ? "Salin Gambar PNG ke Clipboard (1-Klik)" : "Copy PNG to Clipboard (1-Click)"}
          >
            <span>📋</span>
            <span className="text-[10px] hidden sm:inline">PNG</span>
          </button>
        </div>
      )}

      {onCopySVG && (
        <button
          onClick={onCopySVG}
          className={`hidden sm:flex h-7 px-2 items-center justify-center gap-1 rounded-lg text-xs font-medium transition-all ${
            canvasTheme === "dark"
              ? "hover:bg-surface-3 text-text"
              : "hover:bg-slate-100 text-slate-700"
          }`}
          title={isId ? "Salin Vektor SVG ke Clipboard (1-Klik untuk Figma/Notion/GitHub)" : "Copy SVG Vector to Clipboard (1-Click)"}
        >
          <span>✨</span>
          <span className="text-[10px] hidden sm:inline">SVG</span>
        </button>
      )}

      {onToggleWatermark && (
        <button
          onClick={onToggleWatermark}
          className={`hidden md:flex h-7 px-2 items-center justify-center gap-1 rounded-lg text-xs font-medium transition-all ${
            showWatermark
              ? "bg-accent/20 text-accent font-semibold border border-accent/40 shadow-2xs"
              : canvasTheme === "dark"
              ? "hover:bg-surface-3 text-text opacity-70 hover:opacity-100"
              : "hover:bg-slate-100 text-slate-700 opacity-70 hover:opacity-100"
          }`}
          title={isId ? "Tampilkan/Sembunyikan Info Judul Diagram di Kanvas" : "Toggle Diagram Title Info on Canvas"}
        >
          <span>🏷️</span>
          <span className="text-[10px] hidden md:inline">{isId ? "Info" : "Title"}</span>
        </button>
      )}

      {onToggleSketchMode && (
        <button
          onClick={onToggleSketchMode}
          className={`h-7 px-2 flex items-center justify-center gap-1 rounded-lg text-xs font-medium transition-all ${
            isSketchMode
              ? "bg-amber-500/20 text-amber-400 font-semibold border border-amber-500/40 shadow-2xs"
              : canvasTheme === "dark"
              ? "hover:bg-surface-3 text-text opacity-70 hover:opacity-100"
              : "hover:bg-slate-100 text-slate-700 opacity-70 hover:opacity-100"
          }`}
          title={isId ? "Gaya Sketsa / Hand-Drawn Organik (Excalidraw Mode)" : "Hand-Drawn / Sketch Style Mode"}
        >
          <span>✏️</span>
          <span className="text-[10px] hidden md:inline">{isId ? "Sketsa" : "Sketch"}</span>
        </button>
      )}

      {onOpenShortcuts && (
        <button
          onClick={onOpenShortcuts}
          className={`hidden sm:flex w-7 h-7 items-center justify-center rounded-lg text-xs font-mono transition-colors ${
            canvasTheme === "dark"
              ? "hover:bg-surface-3 text-text opacity-70 hover:opacity-100"
              : "hover:bg-slate-100 text-slate-700 opacity-70 hover:opacity-100"
          }`}
          title={isId ? "Pintasan Keyboard (?)" : "Keyboard Shortcuts (?)"}
        >
          ?
        </button>
      )}
    </div>
  );
}
