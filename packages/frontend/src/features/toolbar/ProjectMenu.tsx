import React, { useState, useRef, useEffect } from "react";
import { useI18n } from "../../i18n";

interface Props {
  onShowLibrary?: () => void;
  onShowTemplates?: () => void;
  onUniversalImport?: () => void;
  onImport: () => void;
  onSaveCurrent?: () => void;
  onShareLink?: () => void;
  onShowDiff?: () => void;
  onOpenAcademicMetadata?: () => void;
  onOpenWorkspaceBackup?: () => void;
  onOpenServerVersions?: () => void;
  onNewDiagram?: () => void;
  hasDiagram: boolean;
}

export function ProjectMenu({
  onShowLibrary,
  onShowTemplates,
  onUniversalImport,
  onImport,
  onSaveCurrent,
  onShareLink,
  onShowDiff,
  onOpenAcademicMetadata,
  onOpenWorkspaceBackup,
  onOpenServerVersions,
  onNewDiagram,
  hasDiagram,
}: Props) {
  const { t, locale } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        className={`h-7 w-7 sm:h-8 sm:w-auto sm:px-2.5 text-xs font-medium rounded-lg border transition-all flex items-center justify-center gap-1.5 ${
          open
            ? "bg-surface-4 text-text border-accent shadow-xs"
            : "bg-surface-3 text-text-muted hover:text-text hover:bg-surface-4 border-border"
        }`}
        title={t("toolbar.projectMenuDesc")}
      >
        <span className="text-sm">📁</span>
        <span className="hidden sm:inline">{t("toolbar.projectMenu")}</span>
        <svg
          width="8"
          height="8"
          viewBox="0 0 10 10"
          className={`hidden sm:block transition-transform opacity-60 ${open ? "rotate-180" : ""}`}
        >
          <path
            d="M2 3.5 L5 6.5 L8 3.5"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </svg>
      </button>

      {open && (
        <div className="absolute left-0 top-full mt-1.5 w-64 max-h-[min(500px,calc(100vh-80px))] overflow-y-auto custom-scrollbar bg-surface-2/95 backdrop-blur-xl border border-border rounded-xl shadow-2xl py-1.5 z-50 animate-in fade-in slide-in-from-top-1 duration-150">
          <div className="px-3 py-1.5 text-[10px] uppercase tracking-wider text-text-muted font-semibold border-b border-border/50">
            {t("toolbar.projectMenuDesc")}
          </div>

          {onSaveCurrent && (
            <button
              onClick={() => {
                onSaveCurrent();
                setOpen(false);
              }}
              disabled={!hasDiagram}
              className="w-full flex items-center justify-between px-3 py-2 text-xs text-text hover:bg-surface-3 transition-colors disabled:opacity-40 disabled:cursor-not-allowed group text-left"
            >
              <div className="flex items-center gap-2.5">
                <span className="text-base">💾</span>
                <div>
                  <div className="font-medium">{t("toolbar.saveToLibrary")}</div>
                  <div className="text-[10px] text-text-muted">{t("toolbar.saveToLibraryDesc")}</div>
                </div>
              </div>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-surface-3 text-text-muted border border-border/50">
                Ctrl+S
              </span>
            </button>
          )}

          {onNewDiagram && (
            <button
              onClick={() => {
                onNewDiagram();
                setOpen(false);
              }}
              className="w-full flex items-center justify-between px-3 py-2 text-xs text-text hover:bg-surface-3 transition-colors text-left"
            >
              <div className="flex items-center gap-2.5">
                <span className="text-base">📄</span>
                <div>
                  <div className="font-medium">{t("toolbar.newDiagramTab")}</div>
                  <div className="text-[10px] text-text-muted">{t("toolbar.newDiagramTabDesc")}</div>
                </div>
              </div>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-surface-3 text-text-muted border border-border/50">
                Ctrl+N
              </span>
            </button>
          )}

          {onShareLink && (
            <button
              onClick={() => {
                onShareLink();
                setOpen(false);
              }}
              disabled={!hasDiagram}
              className="w-full flex items-center justify-between px-3 py-2 text-xs text-text hover:bg-surface-3 transition-colors disabled:opacity-40 disabled:cursor-not-allowed group text-left"
            >
              <div className="flex items-center gap-2.5">
                <span className="text-base">🔗</span>
                <div>
                  <div className="font-medium">{t("toolbar.shareDiagramLink")}</div>
                  <div className="text-[10px] text-text-muted">{t("toolbar.shareDiagramLinkDesc")}</div>
                </div>
              </div>
            </button>
          )}

          <div className="h-px bg-border/50 my-1" />

          {onShowLibrary && (
            <button
              onClick={() => {
                onShowLibrary();
                setOpen(false);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-text hover:bg-surface-3 transition-colors text-left"
            >
              <span className="text-base">🗂️</span>
              <div>
                <div className="font-medium">{t("toolbar.diagramLibraryMenu")}</div>
                <div className="text-[10px] text-text-muted">{t("toolbar.diagramLibraryMenuDesc")}</div>
              </div>
            </button>
          )}

          {onShowTemplates && (
            <button
              onClick={() => {
                onShowTemplates();
                setOpen(false);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-text hover:bg-surface-3 transition-colors text-left"
            >
              <span className="text-base">📋</span>
              <div>
                <div className="font-medium">{t("toolbar.templatesGallery")}</div>
                <div className="text-[10px] text-text-muted">{t("toolbar.templatesGalleryDesc")}</div>
              </div>
            </button>
          )}

          {onUniversalImport && (
            <button
              onClick={() => {
                onUniversalImport();
                setOpen(false);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-text hover:bg-surface-3 transition-colors text-left"
            >
              <span className="text-base">⚡</span>
              <div>
                <div className="font-medium text-accent">{t("toolbar.universalImport")}</div>
                <div className="text-[10px] text-text-muted">{t("toolbar.universalImportDesc")}</div>
              </div>
            </button>
          )}

          <button
            onClick={() => {
              onImport();
              setOpen(false);
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-text hover:bg-surface-3 transition-colors text-left"
          >
            <span className="text-base">📂</span>
            <div>
              <div className="font-medium">{t("toolbar.importFile")}</div>
              <div className="text-[10px] text-text-muted">{t("toolbar.importFileDesc")}</div>
            </div>
          </button>

          {onShowDiff && (
            <button
              onClick={() => {
                onShowDiff();
                setOpen(false);
              }}
              disabled={!hasDiagram}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-text hover:bg-surface-3 transition-colors disabled:opacity-40 disabled:cursor-not-allowed text-left"
            >
              <span className="text-base">🔀</span>
              <div>
                <div className="font-medium">{t("toolbar.compareDiff")}</div>
                <div className="text-[10px] text-text-muted">{t("toolbar.compareDiffDesc")}</div>
              </div>
            </button>
          )}

          {onOpenServerVersions && (
            <button
              onClick={() => {
                onOpenServerVersions();
                setOpen(false);
              }}
              disabled={!hasDiagram}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-text hover:bg-surface-3 transition-colors disabled:opacity-40 disabled:cursor-not-allowed text-left"
            >
              <span className="text-base">🕒</span>
              <div>
                <div className="font-medium">
                  {locale === "id" ? "Riwayat Versi Server" : "Server Version History"}
                </div>
                <div className="text-[10px] text-text-muted">
                  {locale === "id"
                    ? "Simpan & pulihkan snapshot cloud"
                    : "Save & restore cloud snapshots"}
                </div>
              </div>
            </button>
          )}

          <div className="h-px bg-border/50 my-1" />

          {onOpenWorkspaceBackup && (
            <button
              onClick={() => {
                onOpenWorkspaceBackup();
                setOpen(false);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-text hover:bg-surface-3 transition-colors text-left"
            >
              <span className="text-base">💾</span>
              <div>
                <div className="font-medium">Cadangkan & Pulihkan Workspace</div>
                <div className="text-[10px] text-text-muted">Backup snapshot JSON seluruh diagram</div>
              </div>
            </button>
          )}

          {onOpenAcademicMetadata && (
            <button
              onClick={() => {
                onOpenAcademicMetadata();
                setOpen(false);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-text hover:bg-surface-3 transition-colors text-left"
            >
              <span className="text-base">🎓</span>
              <div>
                <div className="font-medium">Kop Akademis & Watermark Skripsi</div>
                <div className="text-[10px] text-text-muted">Atur metadata penulis, NIM & watermark</div>
              </div>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
