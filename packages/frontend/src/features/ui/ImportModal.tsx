import React, { useState } from "react";
import { isSQLDDL, parseSQLToERD } from "../../services/sql-importer";
import { isMermaidCode, parseMermaidToDSL } from "../../services/mermaid-importer";
import { isPlantUMLCode, parsePlantUMLToDSL } from "../../services/plantuml-importer";
import { isTypeScriptCode, parseTypeScriptToDSL } from "../../services/typescript-importer";
import { isPrismaCode, parsePrismaToDSL } from "../../services/prisma-importer";
import { isJSONPayload, parseJSONToDSL } from "../../services/json-importer";
import { showToast } from "./Toast";
import { useI18n } from "../../i18n";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onImportDSL: (dsl: string) => void;
}

type ImportSource = "auto" | "sql" | "prisma" | "json" | "mermaid" | "plantuml" | "typescript";

const SAMPLES = {
  prisma: `// Contoh Prisma Schema
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model User {
  id        Int      @id @default(autoincrement())
  email     String   @unique
  name      String?
  role      Role     @default(USER)
  posts     Post[]
  createdAt DateTime @default(now())
}

model Post {
  id        Int      @id @default(autoincrement())
  title     String
  content   String?
  published Boolean  @default(false)
  authorId  Int
  author    User     @relation(fields: [authorId], references: [id])
}

enum Role {
  USER
  ADMIN
}`,

  json: `{
  "id": 101,
  "title": "MacBook Pro M3",
  "price": 1999.99,
  "inStock": true,
  "category": {
    "id": 5,
    "name": "Electronics"
  },
  "tags": ["laptop", "apple", "hardware"],
  "createdAt": "2026-11-14T10:00:00Z"
}`,

  sql: `-- Contoh SQL DDL untuk ERD Skripsi
CREATE TABLE users (
  id INT PRIMARY KEY AUTO_INCREMENT,
  username VARCHAR(50) NOT NULL UNIQUE,
  email VARCHAR(100) NOT NULL,
  created_at TIMESTAMP
);

CREATE TABLE categories (
  id INT PRIMARY KEY,
  name VARCHAR(50) NOT NULL
);

CREATE TABLE posts (
  id INT PRIMARY KEY,
  user_id INT NOT NULL,
  category_id INT,
  title VARCHAR(200) NOT NULL,
  content TEXT,
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (category_id) REFERENCES categories(id)
);`,

  typescript: `// Contoh TypeScript Interfaces & Types
export interface User {
  id: number;
  username: string;
  email?: string;
  isActive: boolean;
  login(password: string): boolean;
}

export enum UserRole {
  ADMIN = "ADMIN",
  MEMBER = "MEMBER",
  GUEST = "GUEST"
}

export interface AdminUser extends User {
  role: UserRole;
  permissions: string[];
  banUser(userId: number): boolean;
}`,

  mermaid: `%% Contoh Mermaid Class Diagram
classDiagram
  class Student {
    +String nim
    +String name
    +submitThesis()
  }
  class Advisor {
    +String nip
    +approveProposal()
  }
  Student --> Advisor : guided by`,

  plantuml: `' Contoh PlantUML
@startuml
class User {
  +id: int
  +name: string
  +login(): boolean
}
class Role {
  +id: int
  +name: string
}
User --> Role : has
@enduml`,
};

export function ImportModal({ isOpen, onClose, onImportDSL }: Props) {
  const { t, locale } = useI18n();
  const isId = locale === "id";
  const [source, setSource] = useState<ImportSource>("auto");
  const [inputText, setInputText] = useState("");
  const [diagramName, setDiagramName] = useState(isId ? "Diagram Hasil Impor" : "Imported Diagram");

  if (!isOpen) return null;

  const handleConvert = () => {
    const trimmed = inputText.trim();
    if (!trimmed) {
      showToast(isId ? "Silakan masukkan teks kode terlebih dahulu" : "Please enter code text first", "error");
      return;
    }

    try {
      let resultDSL = "";
      let detectedType = source;

      if (source === "auto") {
        if (isSQLDDL(trimmed)) detectedType = "sql";
        else if (isPrismaCode(trimmed)) detectedType = "prisma";
        else if (isJSONPayload(trimmed)) detectedType = "json";
        else if (isTypeScriptCode(trimmed)) detectedType = "typescript";
        else if (isMermaidCode(trimmed)) detectedType = "mermaid";
        else if (isPlantUMLCode(trimmed)) detectedType = "plantuml";
        else {
          // Assume raw UML Flow DSL
          resultDSL = trimmed;
        }
      }

      if (detectedType === "sql") {
        resultDSL = parseSQLToERD(trimmed, diagramName);
        showToast(isId ? "SQL DDL berhasil dikonversi ke ERD!" : "SQL DDL successfully converted to ERD!", "success");
      } else if (detectedType === "prisma") {
        resultDSL = parsePrismaToDSL(trimmed);
        showToast(isId ? "Prisma Schema berhasil dikonversi ke ERD!" : "Prisma Schema successfully converted to ERD!", "success");
      } else if (detectedType === "json") {
        resultDSL = parseJSONToDSL(trimmed, "erd");
        showToast(isId ? "JSON Payload berhasil dikonversi ke Diagram!" : "JSON Payload successfully converted to Diagram!", "success");
      } else if (detectedType === "typescript") {
        resultDSL = parseTypeScriptToDSL(trimmed);
        showToast(isId ? "TypeScript berhasil dikonversi ke Class Diagram!" : "TypeScript successfully converted to Class Diagram!", "success");
      } else if (detectedType === "mermaid") {
        resultDSL = parseMermaidToDSL(trimmed, diagramName);
        showToast(isId ? "Mermaid berhasil dikonversi ke UML Flow!" : "Mermaid successfully converted to UML Flow!", "success");
      } else if (detectedType === "plantuml") {
        resultDSL = parsePlantUMLToDSL(trimmed, diagramName);
        showToast(isId ? "PlantUML berhasil dikonversi ke UML Flow!" : "PlantUML successfully converted to UML Flow!", "success");
      }

      onImportDSL(resultDSL);
      onClose();
    } catch (err) {
      showToast(
        isId
          ? `Gagal mengonversi: ${err instanceof Error ? err.message : "Sintaks tidak valid"}`
          : `Conversion failed: ${err instanceof Error ? err.message : "Invalid syntax"}`,
        "error",
      );
    }
  };

  const loadSample = (type: "sql" | "prisma" | "json" | "typescript" | "mermaid" | "plantuml") => {
    setSource(type);
    setInputText(SAMPLES[type]);
    if (type === "sql") setDiagramName("Database Schema ERD");
    else if (type === "prisma") setDiagramName("Prisma Schema ERD");
    else if (type === "json") setDiagramName("API Response Model");
    else if (type === "typescript") setDiagramName("TypeScript Class Model");
    else if (type === "mermaid") setDiagramName("Mermaid Flow");
    else setDiagramName("PlantUML Class");
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="bg-surface-2 border border-border rounded-2xl shadow-2xl w-[600px] max-h-[85vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-border bg-surface-2/80">
          <div className="flex items-center gap-2">
            <span className="text-lg">📥</span>
            <div>
              <h2 className="text-sm font-semibold text-text tracking-tight">
                {t("modals.importTitle")}
              </h2>
              <div className="text-[10px] text-text-muted">
                {isId
                  ? "Konversi SQL DDL, Mermaid, atau PlantUML ke UML Flow DSL secara otomatis"
                  : "Auto-convert SQL DDL, Mermaid, or PlantUML into UML Flow DSL"}
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 flex items-center justify-center rounded-lg text-text-muted hover:text-text hover:bg-surface-3 transition-colors text-base"
          >
            ×
          </button>
        </div>

        {/* Source Selector & Options */}
        <div className="px-5 py-3 border-b border-border bg-surface-3/30 flex items-center justify-between gap-3">
          <div className="flex items-center gap-1 bg-surface-3 p-1 rounded-lg border border-border/60">
            {[
              { id: "auto", label: "Auto-Detect" },
              { id: "prisma", label: "Prisma" },
              { id: "json", label: "JSON" },
              { id: "typescript", label: "TypeScript" },
              { id: "sql", label: "SQL" },
              { id: "mermaid", label: "Mermaid" },
              { id: "plantuml", label: "PlantUML" },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setSource(tab.id as ImportSource)}
                className={`px-2 py-1 text-xs font-medium rounded-md transition-all ${
                  source === tab.id
                    ? "bg-accent text-white shadow-xs"
                    : "text-text-muted hover:text-text"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 text-xs text-text-muted">
            <span>{isId ? "Contoh:" : "Sample:"}</span>
            <button
              onClick={() => loadSample("prisma")}
              className="px-1.5 py-0.5 rounded bg-surface border border-border hover:border-accent text-[11px]"
            >
              Prisma
            </button>
            <button
              onClick={() => loadSample("json")}
              className="px-1.5 py-0.5 rounded bg-surface border border-border hover:border-accent text-[11px]"
            >
              JSON
            </button>
            <button
              onClick={() => loadSample("typescript")}
              className="px-1.5 py-0.5 rounded bg-surface border border-border hover:border-accent text-[11px]"
            >
              TS
            </button>
            <button
              onClick={() => loadSample("sql")}
              className="px-1.5 py-0.5 rounded bg-surface border border-border hover:border-accent text-[11px]"
            >
              SQL
            </button>
            <button
              onClick={() => loadSample("mermaid")}
              className="px-2 py-0.5 rounded bg-surface border border-border hover:border-accent text-[11px]"
            >
              Mermaid
            </button>
            <button
              onClick={() => loadSample("plantuml")}
              className="px-2 py-0.5 rounded bg-surface border border-border hover:border-accent text-[11px]"
            >
              PlantUML
            </button>
            <input
              type="file"
              multiple
              {...({ webkitdirectory: "", directory: "" } as any)}
              className="hidden"
              id="uml-folder-import"
              onChange={async (e) => {
                const files = Array.from(e.target.files || []).filter((f) => {
                  const p = (f as any).webkitRelativePath || f.name;
                  if (/node_modules|\.git|dist|build|vendor/.test(p)) return false;
                  return /\.(sql|prisma|ts|tsx|mmd|puml)$/i.test(f.name);
                }).slice(0, 40);
                if (files.length === 0) {
                  showToast(isId ? "Tidak ada file .sql/.prisma/.ts/.mmd/.puml di folder" : "No supported schema/code files found in folder", "error");
                  return;
                }
                const byExt = (ext: RegExp) => files.filter((f) => ext.test(f.name));
                const prismaFiles = byExt(/\.prisma$/i);
                const sqlFiles = byExt(/\.sql$/i);
                const tsFiles = byExt(/\.tsx?$/i);
                const picked =
                  prismaFiles.length > 0
                    ? { list: prismaFiles, type: "prisma" as ImportSource }
                    : sqlFiles.length > 0
                      ? { list: sqlFiles, type: "sql" as ImportSource }
                      : tsFiles.length > 0
                        ? { list: tsFiles, type: "typescript" as ImportSource }
                        : { list: files, type: "auto" as ImportSource };
                const contents = await Promise.all(picked.list.map((f) => f.text()));
                setSource(picked.type);
                setInputText(contents.join("\n\n"));
                const rootFolder = ((files[0] as any).webkitRelativePath || "").split("/")[0];
                if (rootFolder) setDiagramName(rootFolder);
                showToast(
                  isId
                    ? `Berhasil memuat ${picked.list.length} file (${picked.type}) dari folder`
                    : `Loaded ${picked.list.length} ${picked.type} files from folder`,
                  "success",
                );
                e.target.value = "";
              }}
            />
            <label
              htmlFor="uml-folder-import"
              className="px-2 py-0.5 rounded bg-accent/15 border border-accent/40 text-accent hover:bg-accent/25 text-[11px] font-medium cursor-pointer"
              title={isId ? "Scan folder proyek (.prisma, .sql, .ts)" : "Scan project folder (.prisma, .sql, .ts)"}
            >
              📁 {isId ? "Folder" : "Folder"}
            </label>
          </div>
        </div>

        {/* Input Area */}
        <div className="p-5 flex-1 flex flex-col gap-3 overflow-hidden">
          <div>
            <label className="block text-[11px] font-medium text-text-muted mb-1">
              {isId ? "Nama Diagram Hasil Konversi" : "Converted Diagram Name"}
            </label>
            <input
              type="text"
              value={diagramName}
              onChange={(e) => setDiagramName(e.target.value)}
              className="w-full px-3 py-1.5 text-xs bg-surface border border-border rounded-lg text-text outline-none focus:border-accent"
              placeholder="Database Schema..."
            />
          </div>

          <div className="flex-1 flex flex-col min-h-[220px]">
            <label className="block text-[11px] font-medium text-text-muted mb-1 flex justify-between">
              <span>{isId ? "Paste Kode di Bawah:" : "Paste Code Below:"}</span>
              <span className="text-[10px] text-accent">
                {source === "sql"
                  ? "Format: CREATE TABLE tableName (...);"
                  : source === "mermaid"
                  ? "Format: classDiagram, erDiagram, sequenceDiagram, etc."
                  : source === "plantuml"
                  ? "Format: @startuml ... @enduml"
                  : isId
                  ? "Mendukung SQL DDL, Mermaid, PlantUML, & UML Flow"
                  : "Supports SQL DDL, Mermaid, PlantUML, & UML Flow"}
              </span>
            </label>
            <textarea
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={
                isId
                  ? "Tempelkan kode SQL DDL, Mermaid, atau PlantUML Anda di sini..."
                  : "Paste your SQL DDL, Mermaid, or PlantUML code here..."
              }
              className="flex-1 w-full p-3 font-mono text-xs bg-surface border border-border rounded-xl text-text outline-none focus:border-accent resize-none leading-relaxed placeholder:text-text-muted/40"
              autoFocus
            />
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-border bg-surface-2/80 flex items-center justify-end gap-2.5">
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs bg-surface-3 text-text-muted hover:text-text rounded-lg transition-colors"
          >
            {t("common.cancel")}
          </button>
          <button
            onClick={handleConvert}
            disabled={!inputText.trim()}
            className="px-5 py-1.5 text-xs font-medium bg-accent hover:bg-accent-hover text-white rounded-lg transition-all shadow-xs disabled:opacity-40 active:scale-95 flex items-center gap-1.5"
          >
            <span>✨</span>
            <span>{isId ? "Konversi & Tampilkan" : "Convert & Display"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
