import React, { useState, useRef } from "react";
import {
  generateDiagramFromDescription,
  improveDiagramDsl,
  explainDiagramDsl,
  generateDiagramFromImage,
  generateSpecFromDsl,
} from "../../services/ai-assistant";
import { useI18n } from "../../i18n";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onGenerate: (dsl: string) => void;
  currentDsl?: string;
}

const DIAGRAM_TYPES = [
  { value: "", label: "Auto-detect" },
  { value: "class", label: "Class Diagram" },
  { value: "sequence", label: "Sequence Diagram" },
  { value: "activity", label: "Activity Diagram" },
  { value: "flowchart", label: "Flowchart" },
  { value: "erd", label: "ERD" },
  { value: "state", label: "State Diagram" },
  { value: "usecase", label: "Use Case" },
  { value: "component", label: "Component Diagram" },
  { value: "deployment", label: "Deployment Diagram" },
  { value: "orgchart", label: "Org Chart" },
];

const EXAMPLES_EN = [
  "A user management system with login, registration, and roles",
  "Online shopping cart with products, orders, and payments",
  "Authentication flow: user enters credentials, server validates, returns token",
  "Blog system with users, posts, categories, and comments",
];

const EXAMPLES_ID = [
  "Sistem autentikasi user dengan login, register, dan role permissions",
  "Toko online dengan keranjang belanja, checkout order, dan pembayaran",
  "Alur verifikasi: user input kredensial, gateway validasi, server kembalikan JWT",
  "Basis data perpustakaan dengan tabel anggota, peminjaman, buku, dan denda",
];

export function AIAssistant({ isOpen, onClose, onGenerate, currentDsl }: Props) {
  const { t, locale } = useI18n();
  const isId = locale === "id";
  const [mode, setMode] = useState<"create" | "improve" | "explain" | "image" | "spec">("create");
  const [description, setDescription] = useState("");
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [diagramType, setDiagramType] = useState("");
  const [apiKey, setApiKey] = useState(
    () => localStorage.getItem("ai-api-key") || "",
  );
  const [endpoint, setEndpoint] = useState(
    () =>
      localStorage.getItem("ai-endpoint") ||
      "https://api.openai.com/v1/chat/completions",
  );
  const [model, setModel] = useState(
    () => localStorage.getItem("ai-model") || "gpt-4o-mini",
  );
  const [showSettings, setShowSettings] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [previousDsl, setPreviousDsl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  if (!isOpen) return null;

  const handleImageFile = (file?: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setImageDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleGenerate = async () => {
    if (mode === "create" && !description.trim()) return;
    if (mode === "image" && !imageDataUrl) return;
    setIsGenerating(true);
    setError(null);
    setPreview(null);
    try {
      const dsl =
        mode === "spec" && currentDsl?.trim()
          ? await generateSpecFromDsl(currentDsl, isId ? "id" : "en")
          : mode === "image" && imageDataUrl
            ? await generateDiagramFromImage(
              imageDataUrl,
              diagramType || undefined,
              description.trim() || undefined,
            )
            : mode === "explain" && currentDsl?.trim()
              ? await explainDiagramDsl(
                currentDsl,
                isId ? "id" : "en",
                apiKey || undefined,
                apiKey && endpoint ? endpoint : undefined,
                model || undefined,
              )
              : mode === "improve" && currentDsl?.trim()
                ? await improveDiagramDsl(
                  currentDsl,
                  description.trim() ||
                  (isId
                    ? "Perbaiki sintaks dan lengkapi relasi diagram ini"
                    : "Fix syntax errors and complete missing relationships"),
                  apiKey || undefined,
                  apiKey && endpoint ? endpoint : undefined,
                  model || undefined,
                )
                : await generateDiagramFromDescription(
                  description,
                  diagramType || undefined,
                  apiKey || undefined,
                  apiKey && endpoint ? endpoint : undefined,
                  model || undefined,
                );
      setPreview(dsl);
    } catch (e) {
      setError(e instanceof Error ? e.message : isId ? "Gagal memproses permintaan AI" : "AI request failed");
    }
    setIsGenerating(false);
  };

  const handleApply = () => {
    if (preview) {
      if (currentDsl?.trim()) setPreviousDsl(currentDsl);
      onGenerate(preview);
      onClose();
    }
  };

  const handleRevert = () => {
    if (previousDsl) {
      onGenerate(previousDsl);
      setPreviousDsl(null);
      onClose();
    }
  };

  const saveSettings = () => {
    localStorage.setItem("ai-api-key", apiKey);
    localStorage.setItem("ai-endpoint", endpoint);
    localStorage.setItem("ai-model", model);
    setShowSettings(false);
  };

  const examples = isId ? EXAMPLES_ID : EXAMPLES_EN;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
      onClick={onClose}
    >
      <div
        className="bg-surface-2 border border-border rounded-xl shadow-2xl w-[95vw] max-w-[540px] max-h-[85vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border">
          <div className="flex items-center gap-2">
            <span className="text-base">✨</span>
            <h2 className="text-sm font-semibold text-text">
              {t("modals.aiTitle")}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowSettings(!showSettings)}
              className="text-[11px] text-text-muted hover:text-text px-2 py-0.5 rounded hover:bg-surface-3"
              title={t("nav.settings")}
            >
              ⚙ {t("nav.settings")}
            </button>
            <button
              onClick={onClose}
              className="text-text-muted hover:text-text text-lg leading-none"
            >
              ×
            </button>
          </div>
        </div>

        {/* Settings panel */}
        {showSettings && (
          <div className="px-4 py-3 border-b border-border bg-surface-3 space-y-2">
            <div className="text-[10px] text-text-muted uppercase tracking-wider mb-1">
              {isId ? "Pengaturan OpenAI API" : "OpenAI API Settings"}
            </div>
            <div>
              <label className="text-[10px] text-text-muted block mb-1">
                API Key
              </label>
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="sk-..."
                className="w-full px-3 py-1.5 text-xs bg-surface border border-border rounded text-text outline-none focus:border-accent font-mono"
              />
            </div>
            <div>
              <label className="text-[10px] text-text-muted block mb-1">
                Endpoint URL
              </label>
              <input
                type="text"
                value={endpoint}
                onChange={(e) => setEndpoint(e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-surface border border-border rounded text-text outline-none focus:border-accent font-mono"
              />
            </div>
            <div>
              <label className="text-[10px] text-text-muted block mb-1">
                {isId ? "Model LLM (mis. gpt-4o-mini, gpt-4o, claude-3-5-sonnet, gemini-1.5-flash)" : "LLM Model (e.g. gpt-4o-mini, gpt-4o, gemini-1.5-flash)"}
              </label>
              <input
                type="text"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="gpt-4o-mini"
                className="w-full px-3 py-1.5 text-xs bg-surface border border-border rounded text-text outline-none focus:border-accent font-mono"
              />
            </div>
            <div className="text-[10px] text-text-muted/70">
              {isId
                ? "Tanpa API key, otomatis menggunakan AI Hub bawaan server (custom key bersifat opsional)."
                : "Without an API key, automatically uses the built-in AI Hub (custom key is optional)."}
            </div>
            <button
              onClick={saveSettings}
              className="px-3 py-1 text-xs bg-accent text-white rounded hover:bg-accent-hover"
            >
              {isId ? "Simpan Pengaturan" : "Save Settings"}
            </button>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {/* Mode switcher */}
          <div className="flex items-center gap-1.5 bg-surface-3 p-1 rounded-lg border border-border">
            <button
              type="button"
              onClick={() => {
                setMode("create");
                setPreview(null);
              }}
              className={`flex-1 py-1 text-xs font-medium rounded-md transition-colors ${mode === "create"
                ? "bg-accent text-white"
                : "text-text-muted hover:text-text"
                }`}
            >
              {isId ? "Buat Baru" : "Create New"}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("image");
                setPreview(null);
              }}
              className={`flex-1 py-1 text-xs font-medium rounded-md transition-colors ${mode === "image"
                ? "bg-accent text-white"
                : "text-text-muted hover:text-text"
                }`}
            >
              {isId ? "Dari Gambar" : "From Image"}
            </button>
            <button
              type="button"
              disabled={!currentDsl?.trim()}
              onClick={() => {
                setMode("improve");
                setPreview(null);
              }}
              className={`flex-1 py-1 text-xs font-medium rounded-md transition-colors disabled:opacity-40 ${mode === "improve"
                ? "bg-accent text-white"
                : "text-text-muted hover:text-text"
                }`}
            >
              {isId ? "Perbaiki DSL" : "Improve DSL"}
            </button>
            <button
              type="button"
              disabled={!currentDsl?.trim()}
              onClick={() => {
                setMode("explain");
                setPreview(null);
              }}
              className={`flex-1 py-1 text-xs font-medium rounded-md transition-colors disabled:opacity-40 ${mode === "explain"
                ? "bg-accent text-white"
                : "text-text-muted hover:text-text"
                }`}
            >
              {isId ? "Jelaskan" : "Explain"}
            </button>
            <button
              type="button"
              disabled={!currentDsl?.trim()}
              onClick={() => {
                setMode("spec");
                setPreview(null);
              }}
              className={`flex-1 py-1 text-xs font-medium rounded-md transition-colors disabled:opacity-40 ${mode === "spec"
                ? "bg-accent text-white"
                : "text-text-muted hover:text-text"
                }`}
            >
              {isId ? "Spec / Prompt" : "Spec"}
            </button>
          </div>

          {/* Diagram type selector */}
          {(mode === "create" || mode === "image") && (
            <div className="flex gap-2">
              <select
                value={diagramType}
                onChange={(e) => setDiagramType(e.target.value)}
                className="px-2 py-1.5 text-xs bg-surface-3 border border-border rounded text-text outline-none focus:border-accent"
              >
                {DIAGRAM_TYPES.map((dType) => (
                  <option key={dType.value} value={dType.value}>
                    {dType.label}
                  </option>
                ))}
              </select>
              <span className="text-[11px] text-text-muted self-center">
                {isId ? "tipe diagram" : "diagram type"}
              </span>
            </div>
          )}

          {/* Image Upload for Image-to-Diagram (Click, Paste Ctrl+V, or Drag-and-Drop) */}
          {mode === "image" && (
            <div
              className="space-y-2"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files?.[0];
                if (file && file.type.startsWith("image/")) handleImageFile(file);
              }}
              onPaste={(e) => {
                const items = e.clipboardData?.items;
                if (!items) return;
                for (const item of items) {
                  if (item.type.startsWith("image/")) {
                    handleImageFile(item.getAsFile());
                    break;
                  }
                }
              }}
              tabIndex={0}
            >
              <label className="block border-2 border-dashed border-border hover:border-accent rounded-lg p-3 text-center cursor-pointer bg-surface-3 transition-colors">
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleImageFile(e.target.files?.[0])}
                />
                {imageDataUrl ? (
                  <img
                    src={imageDataUrl}
                    alt="Preview"
                    className="max-h-36 mx-auto rounded border border-border object-contain"
                  />
                ) : (
                  <div className="text-xs text-text-muted py-2">
                    {isId
                      ? "📷 Klik, drag-drop, atau Paste (Ctrl+V) foto sketsa / screenshot diagram"
                      : "📷 Click, drag-drop, or Paste (Ctrl+V) a diagram sketch or screenshot"}
                  </div>
                )}
              </label>
            </div>
          )}

          {/* Description / instruction input */}
          {mode !== "explain" && mode !== "spec" ? (
            <div>
              <label className="text-[10px] text-text-muted block mb-1">
                {mode === "improve"
                  ? isId
                    ? "Instruksi perbaikan atau penambahan pada DSL saat ini"
                    : "Instructions to improve or fix the current DSL"
                  : isId
                    ? "Deskripsikan diagram yang ingin dibuat"
                    : "Describe your diagram"}
              </label>
              <textarea
                ref={textareaRef}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                onKeyDown={(e) => {
                  if (e.ctrlKey && e.key === "Enter") handleGenerate();
                }}
                placeholder={
                  mode === "improve"
                    ? isId
                      ? "Mis. Tambahkan relasi ke Payment, rapikan penamaan, atau perbaiki syntax error..."
                      : "e.g. Add Payment entity, fix syntax errors, or complete missing relations..."
                    : isId
                      ? "Deskripsikan alur sistem atau struktur database yang ingin Anda rancang..."
                      : "Describe what diagram you want to generate…"
                }
                rows={4}
                className="w-full px-3 py-2 text-xs bg-surface-3 border border-border rounded text-text outline-none focus:border-accent resize-none"
                autoFocus
              />
              <div className="text-[10px] text-text-muted/60 mt-1">
                {isId ? "Tekan Ctrl+Enter untuk memproses" : "Ctrl+Enter to run"}
              </div>
            </div>
          ) : (
            <div className="px-3 py-2.5 bg-surface-3 border border-border rounded-lg text-xs text-text-muted">
              {mode === "spec"
                ? isId
                  ? "AI akan mengubah diagram aktif di editor menjadi spesifikasi teknis terstruktur (Entitas, Endpoint/Alur, dan Prompt siap pakai untuk AI Coding Agent)."
                  : "AI will convert the active diagram into a structured technical specification and ready-to-use AI coding prompt."
                : isId
                  ? "AI akan membaca kode DSL yang sedang terbuka di editor dan merangkum arsitektur, komponen utama, serta alurnya dalam Bahasa Indonesia."
                  : "AI will analyze the active DSL in your editor and summarize its architecture, main components, and flows."}
            </div>
          )}

          {/* Examples */}
          {mode === "create" && (
            <div>
              <div className="text-[10px] text-text-muted mb-1.5">{isId ? "Contoh Prompt:" : "Examples:"}</div>
              <div className="flex flex-wrap gap-1.5">
                {examples.map((ex) => (
                  <button
                    key={ex}
                    onClick={() => {
                      setDescription(ex);
                      textareaRef.current?.focus();
                    }}
                    className="px-2 py-1 text-[10px] bg-surface-3 border border-border rounded text-text-muted hover:text-text hover:border-accent transition-colors text-left"
                  >
                    {ex}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="px-3 py-2 bg-error/10 border border-error/30 rounded text-xs text-error">
              {error}
            </div>
          )}

          {/* Preview */}
          {preview && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <div className="text-[10px] text-text-muted uppercase tracking-wider">
                  {isId ? "Pratinjau Kode DSL Hasil Generate" : "Generated DSL Preview"}
                </div>
                <button
                  onClick={() => setPreview(null)}
                  className="text-[10px] text-text-muted hover:text-text"
                >
                  {isId ? "Bersihkan" : "Clear"}
                </button>
              </div>
              {mode === "improve" && currentDsl?.trim() && (() => {
                const oldLines = new Set(currentDsl.split("\n").map((l) => l.trim()).filter(Boolean));
                const newLines = new Set(preview.split("\n").map((l) => l.trim()).filter(Boolean));
                let added = 0;
                let removed = 0;
                newLines.forEach((l) => { if (!oldLines.has(l)) added++; });
                oldLines.forEach((l) => { if (!newLines.has(l)) removed++; });
                return (
                  <div className="mb-1.5 flex items-center gap-2 text-[10px]">
                    <span className="px-1.5 py-0.5 rounded bg-green-500/15 text-green-600 font-semibold">
                      +{added} {isId ? "baris baru" : "added"}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-red-500/15 text-red-500 font-semibold">
                      -{removed} {isId ? "baris diubah/dihapus" : "removed"}
                    </span>
                  </div>
                );
              })()}
              <pre className="px-3 py-2 bg-surface text-[11px] font-mono text-text rounded border border-border overflow-auto max-h-40 whitespace-pre-wrap">
                {preview}
              </pre>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center gap-2 px-4 py-3 border-t border-border">
          <button
            onClick={handleGenerate}
            disabled={
              isGenerating ||
              (mode === "create" && !description.trim()) ||
              (mode === "image" && !imageDataUrl)
            }
            className="flex-1 py-2 text-xs font-medium bg-accent hover:bg-accent-hover text-white rounded transition-colors disabled:opacity-40 flex items-center justify-center gap-1.5"
          >
            {isGenerating ? (
              <>{isId ? "⏳ Memproses…" : "⏳ Processing…"}</>
            ) : mode === "spec" ? (
              <>{isId ? "✨ Buat Spec / Prompt" : "✨ Generate Spec"}</>
            ) : mode === "explain" ? (
              <>{isId ? "✨ Jelaskan Diagram" : "✨ Explain Diagram"}</>
            ) : mode === "improve" ? (
              <>{isId ? "✨ Perbaiki DSL" : "✨ Improve DSL"}</>
            ) : (
              <>{isId ? "✨ Generate Diagram" : "✨ Generate Diagram"}</>
            )}
          </button>
          {preview && mode !== "explain" && mode !== "spec" && (
            <button
              onClick={handleApply}
              className="flex-1 py-2 text-xs font-medium bg-green-600 hover:bg-green-700 text-white rounded transition-colors"
            >
              {isId ? "▶ Terapkan & Kompilasi" : "▶ Apply & Compile"}
            </button>
          )}
          {preview && (mode === "explain" || mode === "spec") && (
            <>
              <button
                onClick={() => navigator.clipboard?.writeText(preview)}
                className="flex-1 py-2 text-xs font-medium bg-green-600 hover:bg-green-700 text-white rounded transition-colors"
              >
                {isId ? "📋 Salin Hasil" : "📋 Copy Result"}
              </button>
              <button
                onClick={() => {
                  const blob = new Blob([preview], { type: "text/markdown;charset=utf-8" });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = mode === "spec" ? "ARCHITECTURE_SPEC.md" : "DIAGRAM_EXPLANATION.md";
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="px-3 py-2 text-xs font-medium bg-surface-3 border border-border hover:border-accent text-text rounded transition-colors"
              >
                ⬇ .md
              </button>
            </>
          )}
          {previousDsl && (
            <button
              onClick={handleRevert}
              className="px-3 py-2 text-xs font-medium bg-amber-500/15 border border-amber-500/40 text-amber-600 hover:bg-amber-500/25 rounded transition-colors"
              title={isId ? "Kembalikan ke DSL sebelum AI Apply" : "Revert to previous DSL"}
            >
              ↩ {isId ? "Revert" : "Revert"}
            </button>
          )}
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs text-text-muted bg-surface-3 border border-border rounded hover:text-text"
          >
            {t("common.cancel")}
          </button>
        </div>
      </div>
    </div>
  );
}
