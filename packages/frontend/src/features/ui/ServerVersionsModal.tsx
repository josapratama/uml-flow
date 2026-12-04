import React, { useEffect, useState } from "react";
import type { Diagram } from "@uml-editor/shared";
import { api } from "../../services/api";
import { useI18n } from "../../i18n";

interface VersionMeta {
  versionId: string;
  savedAt: string;
  version: number;
  nodeCount: number;
  edgeCount: number;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  diagram: Diagram | null;
  onRestore: (diagram: Diagram) => void;
}

export function ServerVersionsModal({ isOpen, onClose, diagram, onRestore }: Props) {
  const { locale } = useI18n();
  const isId = locale === "id";
  const [versions, setVersions] = useState<VersionMeta[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadVersions = async () => {
    if (!diagram?.id) return;
    setLoading(true);
    setError(null);
    try {
      const list = await api.getDiagramVersions(diagram.id);
      setVersions(list);
    } catch {
      setVersions([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && diagram?.id) {
      loadVersions();
    }
  }, [isOpen, diagram?.id]);

  if (!isOpen) return null;

  const handleSaveSnapshot = async () => {
    if (!diagram || saving) return;
    setSaving(true);
    setError(null);
    try {
      await api.updateServerDiagram(diagram.id, diagram);
      await loadVersions();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save snapshot");
    } finally {
      setSaving(false);
    }
  };

  const handleRestore = async (versionId: string) => {
    if (!diagram?.id || restoringId) return;
    setRestoringId(versionId);
    setError(null);
    try {
      const restored = await api.restoreDiagramVersion(diagram.id, versionId);
      onRestore(restored);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to restore snapshot");
    } finally {
      setRestoringId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={onClose}>
      <div
        className="bg-surface-2 border border-border rounded-xl shadow-2xl w-[95vw] max-w-[480px] max-h-[85vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-border">
          <div className="flex items-center gap-2">
            <span>🕒</span>
            <h2 className="text-sm font-semibold text-text">
              {isId ? "Riwayat Versi Server" : "Server Version History"}
            </h2>
          </div>
          <button onClick={onClose} className="text-text-muted hover:text-text text-lg leading-none">
            ×
          </button>
        </div>

        <div className="p-4 flex-1 overflow-y-auto space-y-3">
          <div className="flex items-center justify-between gap-2 bg-surface-3 p-3 rounded-lg border border-border">
            <div className="text-xs text-text-muted">
              {diagram ? (
                <span>
                  <strong className="text-text">{diagram.name}</strong> (v{diagram.metadata?.version || 1})
                </span>
              ) : (
                <span>{isId ? "Belum ada diagram aktif" : "No active diagram"}</span>
              )}
            </div>
            <button
              type="button"
              disabled={!diagram || saving}
              onClick={handleSaveSnapshot}
              className="px-3 py-1.5 text-xs font-medium bg-accent hover:bg-accent-hover text-white rounded-md disabled:opacity-40"
            >
              {saving ? "..." : isId ? "+ Simpan Snapshot" : "+ Save Snapshot"}
            </button>
          </div>

          {error && (
            <div className="px-3 py-2 bg-error/10 border border-error/30 rounded text-xs text-error">
              {error}
            </div>
          )}

          {loading ? (
            <div className="py-8 text-center text-xs text-text-muted">
              {isId ? "Memuat riwayat versi..." : "Loading version history..."}
            </div>
          ) : versions.length === 0 ? (
            <div className="py-8 text-center text-xs text-text-muted">
              {isId
                ? "Belum ada snapshot tersimpan di server untuk diagram ini. Klik '+ Simpan Snapshot' untuk membuat versi baru."
                : "No server snapshots yet for this diagram. Click '+ Save Snapshot' to create one."}
            </div>
          ) : (
            <div className="space-y-2">
              {versions.map((v) => (
                <div
                  key={v.versionId}
                  className="flex items-center justify-between p-2.5 rounded-lg bg-surface-3 border border-border"
                >
                  <div>
                    <div className="text-xs font-semibold text-text">
                      v{v.version} • {new Date(v.savedAt).toLocaleString()}
                    </div>
                    <div className="text-[11px] text-text-muted">
                      {v.nodeCount} nodes, {v.edgeCount} edges
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={restoringId === v.versionId}
                    onClick={() => handleRestore(v.versionId)}
                    className="px-2.5 py-1 text-xs font-medium bg-surface hover:bg-accent hover:text-white border border-border rounded transition-colors disabled:opacity-50"
                  >
                    {restoringId === v.versionId ? "..." : isId ? "Pulihkan" : "Restore"}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
