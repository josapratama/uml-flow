import type { Diagram } from "@uml-editor/shared";

/**
 * Converts a Diagram model back to DSL text.
 * Supports all diagram types: class, sequence, activity, flowchart, erd, state, usecase, component, deployment.
 */
export function diagramToDSL(diagram: Diagram): string {
  let dsl = `@diagram "${diagram.name}" ${diagram.type}\n\n`;

  switch (diagram.type) {
    case "class":
      dsl += generateClassDSL(diagram);
      break;
    case "sequence":
      dsl += generateSequenceDSL(diagram);
      break;
    case "activity":
      dsl += generateActivityDSL(diagram);
      break;
    case "flowchart":
      dsl += generateFlowchartDSL(diagram);
      break;
    case "erd":
      dsl += generateERDDSL(diagram);
      break;
    case "state":
      dsl += generateStateDSL(diagram);
      break;
    case "usecase":
      dsl += generateUseCaseDSL(diagram);
      break;
    case "component":
      dsl += generateComponentDSL(diagram);
      break;
    case "deployment":
      dsl += generateDeploymentDSL(diagram);
      break;
    case "orgchart":
      dsl += generateOrgChartDSL(diagram);
      break;
    default:
      dsl += generateGenericDSL(diagram);
      break;
  }

  return dsl;
}

// ── Class ──────────────────────────────────────────────────────────────────

function generateClassDSL(diagram: Diagram): string {
  let dsl = "";
  for (const node of diagram.nodes) {
    if (
      node.type === "class" ||
      node.type === "interface" ||
      node.type === "abstract" ||
      node.type === "enum" ||
      "attributes" in node ||
      "methods" in node
    ) {
      const cn = node as any;
      const keyword =
        cn.type === "abstract"
          ? "abstract class"
          : cn.type === "interface"
            ? "interface"
            : cn.type === "enum"
              ? "enum"
              : "class";
      dsl += `${keyword} ${cn.name} {\n`;
      for (const attr of cn.attributes || []) {
        dsl += `  ${attr.visibility || ""}${attr.name || ""}${attr.type ? ": " + attr.type : ""}\n`;
      }
      for (const method of cn.methods || []) {
        const params = Array.isArray(method.params)
          ? method.params
              .map((p: any) =>
                typeof p === "string"
                  ? p
                  : `${p.name || ""}${p.type ? ": " + p.type : ""}`,
              )
              .join(", ")
          : typeof method.params === "string"
            ? method.params
            : "";
        dsl += `  ${method.visibility || ""}${method.name || ""}(${params}): ${method.returnType || "void"}\n`;
      }
      dsl += "}\n\n";
    }
  }
  dsl += generateEdgesDSL(diagram);
  return dsl;
}

// ── Sequence ───────────────────────────────────────────────────────────────

function generateSequenceDSL(diagram: Diagram): string {
  let dsl = "";
  const participants = (diagram as any).participants || [];
  const messages = (diagram as any).messages || [];
  const fragments = (diagram as any).fragments || [];

  for (const p of participants) {
    const typeKw = p.type && p.type !== "object" ? ` as ${p.type}` : "";
    dsl += `participant ${p.name}${typeKw}\n`;
  }
  if (participants.length > 0) dsl += "\n";

  // Sort messages by their index
  const sortedMessages = [...messages].sort(
    (a: any, b: any) => (a.order ?? 0) - (b.order ?? 0),
  );

  // Build fragment ranges map for annotation
  const fragMap = new Map<number, string>();
  for (const frag of fragments) {
    fragMap.set(
      frag.startOrder,
      `${frag.type}${frag.label ? ` [${frag.label}]` : ""} {`,
    );
    fragMap.set(frag.endOrder + 1, "}");
  }

  for (let i = 0; i < sortedMessages.length; i++) {
    const fragStart = fragMap.get(i);
    if (fragStart) dsl += `${fragStart}\n`;

    const msg = sortedMessages[i];
    const fromP = participants.find((p: any) => p.id === msg.from);
    const toP = participants.find((p: any) => p.id === msg.to);
    if (fromP && toP) {
      const arrow =
        msg.type === "return" ? "-->>" : msg.type === "async" ? "->>" : "->";
      dsl += `${fromP.name} ${arrow} ${toP.name}: ${msg.label}\n`;
    }

    const fragEnd = fragMap.get(i + 1);
    if (fragEnd) dsl += `${fragEnd}\n`;
  }

  return dsl;
}

// ── Activity ───────────────────────────────────────────────────────────────

function generateActivityDSL(diagram: Diagram): string {
  let dsl = "";
  const nodeMap = new Map(diagram.nodes.map((n) => [n.id, n]));

  // Write swimlanes if present or inferred from nodes
  const declaredSwimlanes = (diagram as any).swimlanes || [];
  const allLanes = new Set<string>(declaredSwimlanes);
  for (const n of diagram.nodes) {
    if ((n as any).swimlane) allLanes.add((n as any).swimlane);
  }
  const effectiveSwimlanes = Array.from(allLanes);
  if (effectiveSwimlanes.length > 0) {
    for (const lane of effectiveSwimlanes) {
      dsl += `swimlane "${escapeDslString(lane)}"\n`;
    }
    dsl += "\n";
  }

  // Determine traversal order via edges (BFS from start)
  const adj = new Map<string, string[]>();
  for (const n of diagram.nodes) adj.set(n.id, []);
  for (const e of diagram.edges) adj.get(e.source)?.push(e.target);

  const startNodes = diagram.nodes.filter((n) => n.type === "start");
  const visited = new Set<string>();
  const ordered: string[] = [];
  const queue = startNodes.map((n) => n.id);

  while (queue.length > 0) {
    const id = queue.shift()!;
    if (visited.has(id)) continue;
    visited.add(id);
    ordered.push(id);
    for (const next of adj.get(id) || []) queue.push(next);
  }
  // Add any unvisited nodes
  for (const n of diagram.nodes) {
    if (!visited.has(n.id)) ordered.push(n.id);
  }

  const writtenEdges = new Set<string>();

  for (const nodeId of ordered) {
    const node = nodeMap.get(nodeId) as any;
    if (!node) continue;
    const laneTag = node.swimlane ? ` [${node.swimlane}]` : "";
    if (node.type === "start") {
      dsl += `[start]${laneTag}\n`;
    } else if (node.type === "end") {
      dsl += `[end]${laneTag}\n`;
    } else if (node.type === "decision") {
      dsl += `decision "${escapeDslString(node.name)}"${laneTag}\n`;
    } else if (node.type === "fork") {
      dsl += `fork${laneTag}\n`;
    } else if (node.type === "join") {
      dsl += `join${laneTag}\n`;
    } else if (node.type === "merge") {
      dsl += `merge${laneTag}\n`;
    } else {
      dsl += `action "${escapeDslString(node.name)}"${laneTag}\n`;
    }
  }

  // Write explicit edges (skip auto-sequential ones)
  dsl += "\n";
  for (const edge of diagram.edges) {
    const key = `${edge.source}-->${edge.target}`;
    if (writtenEdges.has(key)) continue;
    writtenEdges.add(key);
    const src = nodeMap.get(edge.source);
    const tgt = nodeMap.get(edge.target);
    if (src && tgt) {
      const cond = (edge as any).condition
        ? ` [${(edge as any).condition}]`
        : "";
      const label = edge.label ? ` : ${edge.label.text}` : "";
      const srcName =
        src.type === "start"
          ? "[start]"
          : src.type === "end"
            ? "[end]"
            : formatName(src.name);
      const tgtName =
        tgt.type === "start"
          ? "[start]"
          : tgt.type === "end"
            ? "[end]"
            : formatName(tgt.name);
      dsl += `${srcName} --> ${tgtName}${cond}${label}\n`;
    }
  }

  return dsl;
}

// ── Flowchart ──────────────────────────────────────────────────────────────

function escapeDslString(str: string): string {
  return (str || "")
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\r?\n/g, "\\n");
}

function generateFlowchartDSL(rawDiagram: Diagram): string {
  // Give every node whose name is not unique (or empty) a stable alias so that
  // edges can reference exactly the right node after a round-trip.
  const nameCount = new Map<string, number>();
  for (const n of rawDiagram.nodes as any[])
    nameCount.set(n.name, (nameCount.get(n.name) || 0) + 1);
  const diagram: Diagram = {
    ...rawDiagram,
    nodes: (rawDiagram.nodes as any[]).map((n, i) =>
      n.alias || (nameCount.get(n.name) || 0) <= 1
        ? n
        : { ...n, alias: `n${i + 1}` },
    ),
  };
  let dsl = "";
  for (const node of diagram.nodes as any[]) {
    const keyword =
      node.type === "start"
        ? "start"
        : node.type === "end"
          ? "end"
          : node.type === "decision"
            ? "decision"
            : node.type === "io"
              ? "io"
              : node.type === "document"
                ? "document"
                : node.type === "database"
                  ? "database"
                  : node.type === "subroutine"
                    ? "subroutine"
                    : node.type === "connector"
                      ? "connector"
                      : node.type === "preparation"
                        ? "preparation"
                        : "process";
    const aliasStr = node.alias ? ` as ${node.alias}` : "";
    dsl += `${keyword} "${escapeDslString(node.name)}"${aliasStr}\n`;
  }
  dsl += "\n";
  dsl += generateEdgesDSL(diagram);
  return dsl;
}

// ── ERD ────────────────────────────────────────────────────────────────────

function generateERDDSL(diagram: Diagram): string {
  let dsl = "";
  for (const node of diagram.nodes as any[]) {
    if (node.type !== "entity" && !("attributes" in node && !("methods" in node)))
      continue;
    dsl += `entity ${node.name} {\n`;
    const cols = node.attributes || node.columns || [];
    for (const col of cols) {
      const isPk = col.isPrimaryKey ?? col.isPrimary ?? false;
      const pk = isPk ? "*" : "";
      const tags: string[] = [];
      if (col.isForeignKey) tags.push("fk");
      if (col.isUnique) tags.push("unique");
      if (col.isNullable) tags.push("nullable");
      const tagStr = tags.length ? ` [${tags.join(", ")}]` : "";
      dsl += `  ${pk}${col.name}: ${col.type || "varchar"}${tagStr}\n`;
    }
    dsl += "}\n\n";
  }
  dsl += generateEdgesDSL(diagram);
  return dsl;
}

// ── State ──────────────────────────────────────────────────────────────────

function generateStateDSL(diagram: Diagram): string {
  let dsl = "";
  // Track which node IDs are substates (should not be emitted at top level)
  const subStateIds = new Set<string>();
  for (const node of diagram.nodes as any[]) {
    if (node.type === "composite" && node.substates) {
      for (const sub of node.substates) subStateIds.add(sub.id);
    }
  }

  for (const node of diagram.nodes as any[]) {
    if (subStateIds.has(node.id)) continue; // skip substates at top level
    if (node.type === "initial") {
      dsl += `[initial]\n`;
    } else if (node.type === "final") {
      dsl += `[final]\n`;
    } else if (node.type === "composite") {
      dsl += `state "${node.name}" {\n`;
      const subs: any[] = node.substates || [];
      for (const sub of subs) {
        if (sub.type === "initial") dsl += `  [initial]\n`;
        else if (sub.type === "final") dsl += `  [final]\n`;
        else dsl += `  state ${formatName(sub.name)}\n`;
      }
      // Write internal edges
      const subIds = new Set(subs.map((s: any) => s.id));
      for (const edge of diagram.edges) {
        if (subIds.has(edge.source) && subIds.has(edge.target)) {
          const srcN = subs.find((s: any) => s.id === edge.source);
          const tgtN = subs.find((s: any) => s.id === edge.target);
          if (srcN && tgtN) {
            const srcName =
              srcN.type === "initial"
                ? "[initial]"
                : srcN.type === "final"
                  ? "[final]"
                  : formatName(srcN.name);
            const tgtName =
              tgtN.type === "initial"
                ? "[initial]"
                : tgtN.type === "final"
                  ? "[final]"
                  : formatName(tgtN.name);
            const label = edge.label ? ` : ${edge.label.text}` : "";
            dsl += `  ${srcName} --> ${tgtName}${label}\n`;
          }
        }
      }
      dsl += `}\n\n`;
    } else {
      dsl += `state ${formatName(node.name)}\n`;
    }
  }
  dsl += "\n";

  const compositeSubIds = new Set<string>();
  for (const node of diagram.nodes as any[]) {
    if (node.type === "composite") {
      for (const sub of node.substates || []) compositeSubIds.add(sub.id);
    }
  }

  const nodeMap = new Map(diagram.nodes.map((n) => [n.id, n]));
  for (const edge of diagram.edges) {
    // Skip purely internal composite edges
    if (compositeSubIds.has(edge.source) && compositeSubIds.has(edge.target))
      continue;
    const src = nodeMap.get(edge.source) as any;
    const tgt = nodeMap.get(edge.target) as any;
    if (src && tgt) {
      const srcName =
        src.type === "initial"
          ? "[initial]"
          : src.type === "final"
            ? "[final]"
            : formatName(src.name);
      const tgtName =
        tgt.type === "initial"
          ? "[initial]"
          : tgt.type === "final"
            ? "[final]"
            : formatName(tgt.name);
      const label = edge.label ? ` : ${edge.label.text}` : "";
      dsl += `${srcName} --> ${tgtName}${label}\n`;
    }
  }
  return dsl;
}

// ── Use Case ───────────────────────────────────────────────────────────────

function escapeUseCaseText(text: string): string {
  return String(text || "")
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\r?\n/g, "\\n");
}

function generateUseCaseDSL(diagram: Diagram): string {
  let dsl = "";
  const actors = (diagram.nodes as any[]).filter((n) => n.type === "actor");
  const systems = (diagram.nodes as any[]).filter((n) => n.type === "system");
  const usecases = (diagram.nodes as any[]).filter((n) => n.type === "usecase");

  for (const node of actors) {
    const aliasStr = node.alias ? ` as ${node.alias}` : "";
    dsl += `actor ${formatName(node.name)}${aliasStr}\n`;
  }
  if (actors.length > 0) dsl += "\n";

  if (systems.length > 0) {
    const sys = systems[0];
    dsl += `system "${escapeUseCaseText(sys.name)}" {\n`;
    for (const uc of usecases) {
      const aliasStr = uc.alias ? ` as ${uc.alias}` : "";
      dsl += `  usecase "${escapeUseCaseText(uc.name)}"${aliasStr}\n`;
    }
    dsl += "}\n";
  } else {
    for (const uc of usecases) {
      const aliasStr = uc.alias ? ` as ${uc.alias}` : "";
      dsl += `usecase "${escapeUseCaseText(uc.name)}"${aliasStr}\n`;
    }
  }
  dsl += "\n";
  const nodeMap = new Map(diagram.nodes.map((n) => [n.id, n]));
  for (const edge of diagram.edges) {
    const src = nodeMap.get(edge.source) as any;
    const tgt = nodeMap.get(edge.target) as any;
    if (src && tgt) {
      const srcName =
        src.alias ||
        (src.type === "usecase" ? `"${escapeUseCaseText(src.name)}"` : formatName(src.name));
      const tgtName =
        tgt.alias ||
        (tgt.type === "usecase" ? `"${escapeUseCaseText(tgt.name)}"` : formatName(tgt.name));
      const labelSuffix = edge.label?.text?.trim() ? ` : ${edge.label.text.trim()}` : "";
      if (edge.type === "include") {
        dsl += `${srcName} <<include>> ${tgtName}${labelSuffix}\n`;
      } else if (edge.type === "extend") {
        dsl += `${srcName} <<extend>> ${tgtName}${labelSuffix}\n`;
      } else {
        dsl += `${srcName} --> ${tgtName}${labelSuffix}\n`;
      }
    }
  }
  return dsl;
}

// ── Component ──────────────────────────────────────────────────────────────

function generateComponentDSL(diagram: Diagram): string {
  let dsl = "";
  for (const node of diagram.nodes as any[]) {
    const aliasStr = node.alias ? ` as ${node.alias}` : "";
    if (node.type === "component") {
      dsl += `component "${node.name}"`;
      if (node.stereotype) dsl += ` <<${node.stereotype}>>`;
      dsl += `${aliasStr}\n`;
    } else if (node.type === "interface-provided") {
      dsl += `interface "${node.name}" provided${aliasStr}\n`;
    } else if (node.type === "interface-required") {
      dsl += `interface "${node.name}" required${aliasStr}\n`;
    }
  }
  dsl += "\n";
  const nodeMap = new Map(diagram.nodes.map((n) => [n.id, n]));
  for (const edge of diagram.edges) {
    const source = nodeMap.get(edge.source) as any;
    const target = nodeMap.get(edge.target) as any;
    if (source && target) {
      const srcName = source.alias || formatName(source.name);
      const tgtName = target.alias || formatName(target.name);
      const symbol = getRelationSymbol(edge.type);
      dsl += `${srcName} ${symbol} ${tgtName}`;
      if (edge.label) dsl += ` : ${edge.label.text}`;
      dsl += "\n";
    }
  }
  return dsl;
}

// ── Deployment ─────────────────────────────────────────────────────────────

function generateDeploymentDSL(diagram: Diagram): string {
  let dsl = "";
  for (const node of diagram.nodes as any[]) {
    if (node.type === "node") {
      dsl += `node "${node.name}"`;
      if (node.stereotype) dsl += ` <<${node.stereotype}>>`;
      dsl += "\n";
    } else if (node.type === "device") {
      dsl += `device "${node.name}"\n`;
    } else if (node.type === "artifact") {
      dsl += `artifact "${node.name}"\n`;
    } else if (node.type === "component") {
      dsl += `component "${node.name}"\n`;
    }
  }
  dsl += "\n";
  dsl += generateEdgesDSL(diagram);
  return dsl;
}

// ── OrgChart ─────────────────────────────────────────────────────────────

function generateOrgChartDSL(diagram: Diagram): string {
  let dsl = "";
  for (const node of diagram.nodes as any[]) {
    const type = node.type || "staff";
    const name = formatName(node.name || "Node");
    const alias = node.id ? ` as ${node.id.replace(/^node_/, "")}` : "";
    const hasProps = Boolean(node.person || node.department || node.role);

    if (hasProps) {
      dsl += `${type} ${name}${alias} {\n`;
      if (node.person) dsl += `  person: "${escapeDslString(node.person)}"\n`;
      if (node.department) dsl += `  department: "${escapeDslString(node.department)}"\n`;
      if (node.role) dsl += `  role: "${escapeDslString(node.role)}"\n`;
      dsl += `}\n\n`;
    } else {
      dsl += `${type} ${name}${alias}\n`;
    }
  }
  dsl += "\n";
  dsl += generateEdgesDSL(diagram);
  return dsl;
}

// ── Generic fallback ───────────────────────────────────────────────────────

function generateGenericDSL(diagram: Diagram): string {
  let dsl = "";
  for (const node of diagram.nodes as any[]) {
    dsl += `node "${node.name}" ${node.type}\n`;
  }
  dsl += "\n";
  dsl += generateEdgesDSL(diagram);
  return dsl;
}

// ── Shared edge writer ─────────────────────────────────────────────────────

function formatName(name: string): string {
  if (!name) return '""';
  if (name.startsWith("[") && name.endsWith("]")) return name;
  if (name.includes(" ") || /[^a-zA-Z0-9_]/.test(name)) {
    return `"${escapeDslString(name)}"`;
  }
  return name;
}

function generateEdgesDSL(diagram: Diagram): string {
  let dsl = "";
  const nodeMap = new Map(diagram.nodes.map((n) => [n.id, n]));
  for (const edge of diagram.edges) {
    const source = nodeMap.get(edge.source) as any;
    const target = nodeMap.get(edge.target) as any;
    if (source && target) {
      const symbol = getRelationSymbol(edge.type);
      const srcRef = source.alias || formatName(source.name);
      const tgtRef = target.alias || formatName(target.name);
      dsl += `${srcRef} ${symbol} ${tgtRef}`;
      if (edge.label) dsl += ` : ${edge.label.text}`;
      dsl += "\n";
    }
  }
  return dsl;
}

function getRelationSymbol(type: string): string {
  const map: Record<string, string> = {
    inheritance: "--|>",
    realization: "..|>",
    association: "-->",
    dependency: "..>",
    aggregation: "o--",
    composition: "*--",
    flow: "-->",
    include: "..>",
    extend: "..>",
    deploy: "-->",
    manifest: "..>",
    "one-to-one": "||--||",
    "one-to-many": "||--o{",
    "many-to-many": "}o--o{",
  };
  return map[type] || "-->";
}
