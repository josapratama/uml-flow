import React, {
  useRef,
  useCallback,
  useMemo,
  useState,
  useEffect,
} from "react";
import { highlightCode } from "./syntax-highlight";
import { improveDiagramDsl } from "../../services/ai-assistant";

interface DSLEditorProps {
  code: string;
  onChange: (code: string) => void;
  onCompile: (code: string) => void;
  errors: any[];
  onSyncToCode?: () => void;
  selectedNodeName?: string;
}

import { useI18n } from "../../i18n";

export function DSLEditor({
  code,
  onChange,
  onCompile,
  errors,
  onSyncToCode,
  selectedNodeName,
}: DSLEditorProps) {
  const { t } = useI18n();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const highlightRef = useRef<HTMLDivElement>(null);
  const lineNumbersRef = useRef<HTMLDivElement>(null);
  const [showSearch, setShowSearch] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [replaceWith, setReplaceWith] = useState("");
  const [aiFixing, setAiFixing] = useState(false);

  const handleAiFix = useCallback(async () => {
    if (aiFixing || !code.trim()) return;
    setAiFixing(true);
    try {
      const errMsg = errors
        .slice(0, 5)
        .map((e) => `Line ${e.line}: ${e.message}`)
        .join("; ");
      const apiKey = localStorage.getItem("ai-api-key") || undefined;
      const endpoint = localStorage.getItem("ai-endpoint") || undefined;
      const model = localStorage.getItem("ai-model") || undefined;
      const fixed = await improveDiagramDsl(
        code,
        `Fix these syntax errors: ${errMsg}`,
        apiKey,
        apiKey && endpoint ? endpoint : undefined,
        model,
      );
      onChange(fixed);
      onCompile(fixed);
    } catch (e) {
      console.error("[AI Fix]", e);
    } finally {
      setAiFixing(false);
    }
  }, [aiFixing, code, errors, onChange, onCompile]);
  const searchRef = useRef<HTMLInputElement>(null);

  // Search match count
  const matchCount = useMemo(() => {
    if (!searchTerm) return 0;
    try {
      return (
        code.match(
          new RegExp(searchTerm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"),
        ) || []
      ).length;
    } catch {
      return 0;
    }
  }, [code, searchTerm]);

  const handleReplace = useCallback(() => {
    if (!searchTerm) return;
    const escaped = searchTerm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    onChange(code.replace(new RegExp(escaped, "i"), replaceWith));
  }, [code, searchTerm, replaceWith, onChange]);

  const handleReplaceAll = useCallback(() => {
    if (!searchTerm) return;
    const escaped = searchTerm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    onChange(code.replace(new RegExp(escaped, "gi"), replaceWith));
    setShowSearch(false);
  }, [code, searchTerm, replaceWith, onChange]);

  // Bidirectional focus: scroll to node definition in DSL code when node is selected
  useEffect(() => {
    if (!selectedNodeName || !textareaRef.current) return;
    const lines = code.split("\n");
    const clean = selectedNodeName.trim();
    if (!clean) return;

    let targetLineIdx = -1;
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      if (
        l.includes(`"${clean}"`) ||
        new RegExp(`\\b${clean.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(l)
      ) {
        targetLineIdx = i;
        break;
      }
    }

    if (targetLineIdx !== -1) {
      let charPos = 0;
      for (let i = 0; i < targetLineIdx; i++) {
        charPos += lines[i].length + 1;
      }
      const lineLen = lines[targetLineIdx].length;

      textareaRef.current.setSelectionRange(charPos, charPos + lineLen);
      const lineHeight = 21;
      const targetScroll = Math.max(0, targetLineIdx * lineHeight - 120);
      textareaRef.current.scrollTo({ top: targetScroll, behavior: "smooth" });
    }
  }, [selectedNodeName, code]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.ctrlKey && e.key === "Enter") {
        e.preventDefault();
        onCompile(code);
        return;
      }
      if (e.ctrlKey && e.key === "f") {
        e.preventDefault();
        setShowSearch(true);
        setTimeout(() => searchRef.current?.focus(), 50);
        return;
      }
      if (e.key === "Tab") {
        e.preventDefault();
        const ta = e.currentTarget;
        const start = ta.selectionStart,
          end = ta.selectionEnd;
        onChange(code.substring(0, start) + "  " + code.substring(end));
        setTimeout(() => {
          ta.selectionStart = ta.selectionEnd = start + 2;
        }, 0);
      }
    },
    [code, onChange, onCompile],
  );

  const handleScroll = useCallback(() => {
    if (textareaRef.current && highlightRef.current && lineNumbersRef.current) {
      highlightRef.current.scrollTop = textareaRef.current.scrollTop;
      highlightRef.current.scrollLeft = textareaRef.current.scrollLeft;
      lineNumbersRef.current.scrollTop = textareaRef.current.scrollTop;
    }
  }, []);

  const highlighted = useMemo(() => highlightCode(code), [code]);
  const lineCount = code.split("\n").length;
  const errorLines = new Set(errors.map((e) => e.line));

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex justify-between items-center px-3 py-1.5 bg-surface-2 border-b border-border select-none h-8 gap-2">
        <div className="flex items-center gap-2 whitespace-nowrap min-w-0">
          <span className="w-2 h-2 rounded-full bg-accent shrink-0" />
          <span className="text-xs text-text font-semibold truncate">{t("editor.dslSource")}</span>
          <span className="hidden sm:inline text-[10px] text-text-muted/60 font-mono">
            ({lineCount} {t("editor.lines")})
          </span>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 whitespace-nowrap">
          {onSyncToCode && (
            <button
              onClick={onSyncToCode}
              title={t("editor.syncFromCanvasTooltip")}
              className="px-2 py-0.5 text-[10px] font-medium rounded bg-surface-3 hover:bg-surface-4 text-text-muted hover:text-text border border-border transition-colors flex items-center gap-1 active:scale-95 whitespace-nowrap"
            >
              <span>⟳</span>
              <span className="hidden sm:inline">{t("editor.syncFromCanvas")}</span>
              <span className="sm:hidden">Sinkron</span>
            </button>
          )}
          {errors.length > 0 && (
            <>
              <span className="text-[10px] font-semibold text-error bg-error/15 px-1.5 py-0.5 rounded border border-error/30 whitespace-nowrap">
                {errors.length} {errors.length === 1 ? t("editor.errorSingle") : t("editor.errors")}
              </span>
              <button
                type="button"
                onClick={handleAiFix}
                disabled={aiFixing}
                title="Perbaiki syntax error DSL dengan AI Hub"
                className="px-2 py-0.5 text-[10px] font-semibold rounded bg-accent/15 hover:bg-accent/25 text-accent border border-accent/30 transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                {aiFixing ? "⏳..." : "✨ Perbaiki AI"}
              </button>
            </>
          )}
          <span className="hidden sm:inline text-[10px] font-mono px-1.5 py-0.5 rounded bg-surface-3 text-text-muted border border-border/50">
            Ctrl+Enter
          </span>
        </div>
      </div>

      {/* Search bar */}
      {showSearch && (
        <div className="flex items-center gap-2 px-3 py-1.5 bg-surface-3 border-b border-border">
          <input
            ref={searchRef}
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={t("editor.findPlaceholder")}
            className="flex-1 px-2 py-1 text-xs bg-surface border border-border rounded outline-none text-text"
            onKeyDown={(e) => {
              if (e.key === "Escape") setShowSearch(false);
              if (e.key === "Enter") e.preventDefault();
            }}
          />
          <input
            type="text"
            value={replaceWith}
            onChange={(e) => setReplaceWith(e.target.value)}
            placeholder={t("editor.replacePlaceholder")}
            className="flex-1 px-2 py-1 text-xs bg-surface border border-border rounded outline-none text-text"
            onKeyDown={(e) => {
              if (e.key === "Escape") setShowSearch(false);
            }}
          />
          <span className="text-[10px] text-text-muted min-w-[30px]">
            {matchCount}
          </span>
          <button
            onClick={handleReplace}
            className="px-2 py-0.5 text-[10px] bg-surface-4 border border-border rounded text-text-muted hover:text-text"
          >
            {t("editor.replace")}
          </button>
          <button
            onClick={handleReplaceAll}
            className="px-2 py-0.5 text-[10px] bg-surface-4 border border-border rounded text-text-muted hover:text-text"
          >
            {t("editor.replaceAll")}
          </button>
          <button
            onClick={() => setShowSearch(false)}
            className="text-text-muted hover:text-text text-sm"
          >
            ×
          </button>
        </div>
      )}

      {/* Body */}
      <div className="flex flex-1 overflow-hidden">
        {/* Line numbers */}
        <div
          ref={lineNumbersRef}
          className="py-3 px-2 bg-surface-2 text-text-muted/50 font-mono text-[13px] leading-[1.6] text-right select-none overflow-hidden min-w-[40px]"
        >
          {Array.from({ length: lineCount }, (_, i) => (
            <div
              key={i + 1}
              className={errorLines.has(i + 1) ? "text-error font-bold" : ""}
            >
              {i + 1}
            </div>
          ))}
        </div>

        {/* Code area with overlay */}
        <div className="code-area">
          <div
            className="code-highlight"
            ref={highlightRef}
            dangerouslySetInnerHTML={{ __html: highlighted + "\n" }}
            aria-hidden="true"
          />
          <textarea
            ref={textareaRef}
            className="code-textarea"
            value={code}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            onScroll={handleScroll}
            spellCheck={false}
            autoComplete="off"
          />
        </div>
      </div>
    </div>
  );
}
