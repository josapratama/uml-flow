import {
  getInnerTextMaxWidth,
  wrapMultilineText,
  computeSwimlaneMetrics,
  type Diagram,
  type ExportOptions,
} from "@uml-editor/shared";

/**
 * Computes the bounding box of a diagram and returns padded width/height.
 */
function computeBoundingBox(diagram: Diagram): {
  width: number;
  height: number;
  offsetX: number;
  offsetY: number;
} {
  let minX = Infinity,
    minY = Infinity,
    maxX = 0,
    maxY = 0;

  for (const node of diagram.nodes) {
    const { position, size } = node;
    minX = Math.min(minX, position.x);
    minY = Math.min(minY, position.y);
    maxX = Math.max(maxX, position.x + size.width);
    maxY = Math.max(maxY, position.y + size.height);
  }

  // Also include edge points in bounding box
  for (const edge of diagram.edges) {
    if (edge.points) {
      for (const pt of edge.points) {
        minX = Math.min(minX, pt.x);
        minY = Math.min(minY, pt.y);
        maxX = Math.max(maxX, pt.x);
        maxY = Math.max(maxY, pt.y);
      }
    }
  }

  // Also include sequence diagram participants
  if (diagram.participants) {
    for (const p of diagram.participants) {
      minX = Math.min(minX, p.position.x - 60);
      minY = Math.min(minY, p.position.y - 40);
      maxX = Math.max(maxX, p.position.x + 60);
    }
    const msgCount = diagram.messages?.length || 0;
    maxY = Math.max(maxY, 100 + (msgCount + 2) * 50 + 80);
  }

  // Account for usecase system boundary box & title bar
  if (diagram.type === "usecase") {
    const ucNodes = diagram.nodes.filter((n) => n.type === "usecase");
    if (ucNodes.length > 0) {
      for (const n of ucNodes) {
        minX = Math.min(minX, n.position.x - 40);
        minY = Math.min(minY, n.position.y - 56);
        maxX = Math.max(maxX, n.position.x + n.size.width + 40);
        maxY = Math.max(maxY, n.position.y + n.size.height + 36);
      }
    }
  }

  // Account for activity swimlane header & columns
  if (diagram.type === "activity" && (diagram as any).swimlanes?.length) {
    minY = Math.min(minY, minY - 56);
    minX = Math.min(minX, minX - 36);
    maxX = Math.max(maxX, maxX + 36);
    maxY = Math.max(maxY, maxY + 36);
  }

  if (!isFinite(minX)) {
    minX = 0;
    minY = 0;
    maxX = 800;
    maxY = 600;
  }

  const padding = 40;
  return {
    width: maxX - minX + padding * 2,
    height: maxY - minY + padding * 2,
    offsetX: padding - minX,
    offsetY: padding - minY,
  };
}

/**
 * Computes edge points for layouts that don't pre-calculate them.
 * Uses center-to-center routing as a fallback.
 */
function computeEdgePoints(diagram: Diagram): Diagram {
  const nodeMap = new Map(diagram.nodes.map((n) => [n.id, n]));
  const edges = diagram.edges.map((edge) => {
    if (edge.points && edge.points.length >= 2) return edge;
    const src = nodeMap.get(edge.source);
    const tgt = nodeMap.get(edge.target);
    if (!src || !tgt) return edge;

    const srcCX = src.position.x + src.size.width / 2;
    const srcCY = src.position.y + src.size.height / 2;
    const tgtCX = tgt.position.x + tgt.size.width / 2;
    const tgtCY = tgt.position.y + tgt.size.height / 2;

    // Find edge exit/entry points on node borders
    const from = getEdgePoint(
      src.position,
      src.size,
      tgtCX - srcCX,
      tgtCY - srcCY,
    );
    const to = getEdgePoint(
      tgt.position,
      tgt.size,
      srcCX - tgtCX,
      srcCY - tgtCY,
    );

    return { ...edge, points: [from, to] };
  });
  return { ...diagram, edges };
}

function getEdgePoint(
  pos: { x: number; y: number },
  size: { width: number; height: number },
  dx: number,
  dy: number,
): { x: number; y: number } {
  const cx = pos.x + size.width / 2;
  const cy = pos.y + size.height / 2;
  const hw = size.width / 2;
  const hh = size.height / 2;
  const len = Math.max(1, Math.sqrt(dx * dx + dy * dy));
  const nx = dx / len,
    ny = dy / len;

  // Find intersection with rectangle border
  let t = Infinity;
  if (nx > 0) t = Math.min(t, hw / nx);
  else if (nx < 0) t = Math.min(t, -hw / nx);
  if (ny > 0) t = Math.min(t, hh / ny);
  else if (ny < 0) t = Math.min(t, -hh / ny);

  return { x: cx + nx * t, y: cy + ny * t };
}

/**
 * Generates SVG from a Diagram model.
 */
export function generateSVG(diagram: Diagram, options: ExportOptions): string {
  // Compute edge points for layouts that don't set them
  const diagramWithEdges = computeEdgePoints(diagram);

  // Auto-size based on content
  const bbox = computeBoundingBox(diagramWithEdges);
  const width = options.width || bbox.width;
  const height = options.height || bbox.height;
  const offsetX = options.width ? 0 : bbox.offsetX;
  const offsetY = options.height ? 0 : bbox.offsetY;
  const bg = options.background || "#ffffff";

  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`;
  svg += `<rect width="100%" height="100%" fill="${bg}"/>`;
  svg += `<style>
    .node-rect { fill: #fff; stroke: #333; stroke-width: 1.5; }
    .node-title { font: bold 14px sans-serif; fill: #333; }
    .node-member { font: 12px monospace; fill: #555; }
    .edge-line { stroke: #666; stroke-width: 1.5; fill: none; }
    .edge-label { font: 11px sans-serif; fill: #444; }
    .separator { stroke: #ccc; stroke-width: 1; }
  </style>`;

  // Arrow markers
  svg += `<defs>
    <marker id="arrow" markerWidth="10" markerHeight="10" refX="9" refY="5" orient="auto">
      <path d="M 0 0 L 10 5 L 0 10" fill="none" stroke="#666" stroke-width="1.5"/>
    </marker>
    <marker id="arrow-filled" markerWidth="10" markerHeight="10" refX="9" refY="5" orient="auto">
      <path d="M 0 0 L 10 5 L 0 10 Z" fill="#666"/>
    </marker>
    <marker id="arrow-hollow" markerWidth="12" markerHeight="12" refX="11" refY="6" orient="auto">
      <path d="M 0 0 L 12 6 L 0 12 Z" fill="white" stroke="#666" stroke-width="1"/>
    </marker>
    <marker id="diamond-hollow" markerWidth="12" markerHeight="8" refX="12" refY="4" orient="auto">
      <polygon points="0,4 6,0 12,4 6,8" fill="white" stroke="#666" stroke-width="1"/>
    </marker>
    <marker id="diamond-filled" markerWidth="12" markerHeight="8" refX="12" refY="4" orient="auto">
      <polygon points="0,4 6,0 12,4 6,8" fill="#666"/>
    </marker>
    <marker id="arrow-open" markerWidth="12" markerHeight="12" refX="10" refY="6" orient="auto">
      <path d="M 2 2 L 10 6 L 2 10" fill="none" stroke="#666" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
    </marker>
    <!-- ERD Crow's Foot markers (Martin Notation) -->
    <marker id="arrow-one-to-one" markerWidth="18" markerHeight="16" refX="16" refY="8" orient="auto-start-reverse">
      <line x1="6" y1="3" x2="6" y2="13" stroke="#666" stroke-width="2" stroke-linecap="round"/>
      <line x1="12" y1="3" x2="12" y2="13" stroke="#666" stroke-width="2" stroke-linecap="round"/>
    </marker>
    <marker id="arrow-one-to-many" markerWidth="20" markerHeight="16" refX="18" refY="8" orient="auto">
      <line x1="5" y1="3" x2="5" y2="13" stroke="#666" stroke-width="2" stroke-linecap="round"/>
      <path d="M 18 8 L 6 2 M 18 8 L 6 14 M 18 8 L 5 8" fill="none" stroke="#666" stroke-width="1.5" stroke-linecap="round"/>
    </marker>
    <marker id="arrow-many-to-many" markerWidth="22" markerHeight="16" refX="20" refY="8" orient="auto">
      <circle cx="5" cy="8" r="3.5" fill="white" stroke="#666" stroke-width="1.5"/>
      <path d="M 20 8 L 10 2 M 20 8 L 10 14 M 20 8 L 9 8" fill="none" stroke="#666" stroke-width="1.5" stroke-linecap="round"/>
    </marker>
  </defs>`;

  // Render with offset transform to normalize coordinates
  svg += `<g transform="translate(${offsetX}, ${offsetY})">`;

  // Render sequence diagrams specially
  if (diagram.type === "sequence") {
    svg += renderSequenceDiagram(diagramWithEdges);
  } else {
    // Render UML 2.5 Use Case System Boundary frame
    if (diagram.type === "usecase") {
      const ucNodes = diagramWithEdges.nodes.filter((n) => n.type === "usecase");
      if (ucNodes.length > 0) {
        let bMinX = Infinity, bMinY = Infinity, bMaxX = -Infinity, bMaxY = -Infinity;
        for (const n of ucNodes) {
          bMinX = Math.min(bMinX, n.position.x);
          bMinY = Math.min(bMinY, n.position.y);
          bMaxX = Math.max(bMaxX, n.position.x + n.size.width);
          bMaxY = Math.max(bMaxY, n.position.y + n.size.height);
        }
        const padX = 36;
        const padTop = 52;
        const padBottom = 32;
        const bx = bMinX - padX;
        const by = bMinY - padTop;
        const bw = Math.max(240, bMaxX - bMinX + padX * 2);
        const bh = Math.max(160, bMaxY - bMinY + padTop + padBottom);
        const rawTitle = diagram.name && diagram.name !== "Untitled" ? diagram.name : "System Boundary";
        svg += `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="10" fill="rgba(241, 245, 249, 0.55)" stroke="#94a3b8" stroke-width="1.75" stroke-dasharray="6,4"/>`;
        svg += `<rect x="${bx}" y="${by}" width="${bw}" height="32" rx="10" fill="rgba(226, 232, 240, 0.7)"/>`;
        svg += `<line x1="${bx}" y1="${by + 32}" x2="${bx + bw}" y2="${by + 32}" stroke="#cbd5e1" stroke-width="1"/>`;
        svg += `<text x="${bx + bw / 2}" y="${by + 20}" text-anchor="middle" font-size="12.5" font-weight="bold" font-family="sans-serif" fill="#1e293b">${escapeXml(rawTitle)}</text>`;
      }
    }

    // Render UML 2.5 Activity Diagram Swimlane Columns & Header
    if (diagram.type === "activity" && (diagram as any).swimlanes?.length) {
      const swimlanes = (diagram as any).swimlanes as string[];
      const { startX, startY, colWidth: laneWidth, totalHeight, headerHeight } = computeSwimlaneMetrics(
        diagramWithEdges.nodes,
        swimlanes,
      );

      for (let i = 0; i < swimlanes.length; i++) {
        const lane = swimlanes[i];
        const lx = startX + i * laneWidth;
        const bgFill = i % 2 === 0 ? "rgba(99, 102, 241, 0.03)" : "rgba(99, 102, 241, 0.07)";
        svg += `<g class="swimlane-col">`;
        svg += `<rect x="${lx}" y="${startY}" width="${laneWidth}" height="${totalHeight}" fill="${bgFill}" stroke="rgba(148, 163, 184, 0.4)" stroke-width="1" stroke-dasharray="4,4"/>`;
        svg += `<rect x="${lx}" y="${startY}" width="${laneWidth}" height="${headerHeight}" fill="rgba(99, 102, 241, 0.15)" stroke="rgba(148, 163, 184, 0.6)" stroke-width="1"/>`;
        svg += `<rect x="${lx}" y="${startY}" width="${laneWidth}" height="3" fill="#6366f1"/>`;
        svg += `<text x="${lx + laneWidth / 2}" y="${startY + headerHeight / 2 + 5}" text-anchor="middle" font-size="12" font-weight="bold" font-family="sans-serif" fill="#6366f1">${escapeXml(lane)}</text>`;
        svg += `</g>`;
      }
    }

    for (const node of diagramWithEdges.nodes) {
      svg += renderNode(node);
    }
    for (const edge of diagramWithEdges.edges) {
      svg += renderEdge(edge);
    }
  }

  svg += "</g>";
  svg += "</svg>";
  return svg;
}

import { FLOW_NODE_TYPES, renderFlowNode } from "./flow-shapes";

function renderNode(node: any): string {
  if (FLOW_NODE_TYPES.has(node.type) && !("attributes" in node) && !("methods" in node)) {
    return renderFlowNode(node);
  }
  const { position, size, name } = node;
  let svg = "";

  if (
    node.type === "class" ||
    node.type === "interface" ||
    node.type === "abstract" ||
    node.type === "enum" ||
    "attributes" in node ||
    "methods" in node
  ) {
    // Class / interface / abstract / enum node
    const headerColor =
      node.type === "interface"
        ? "#E8F4FD"
        : node.type === "abstract"
          ? "#FFF3E0"
          : node.type === "enum"
            ? "#F3E5F5"
            : "#E8F5E9";
    svg += `<rect x="${position.x}" y="${position.y}" width="${size.width}" height="${size.height}" fill="white" stroke="#333" stroke-width="1.5" rx="3"/>`;
    svg += `<rect x="${position.x}" y="${position.y}" width="${size.width}" height="28" fill="${headerColor}" stroke="#333" stroke-width="1.5" rx="3"/>`;
    svg += `<rect x="${position.x}" y="${position.y + 16}" width="${size.width}" height="12" fill="${headerColor}"/>`;
    if (node.type === "interface") {
      svg += `<text x="${position.x + size.width / 2}" y="${position.y + 11}" text-anchor="middle" font-size="9" fill="#555" font-style="italic">«interface»</text>`;
      svg += `<text x="${position.x + size.width / 2}" y="${position.y + 23}" text-anchor="middle" font-size="12" font-weight="bold" fill="#333">${escapeXml(name)}</text>`;
    } else if (node.type === "abstract") {
      svg += `<text x="${position.x + size.width / 2}" y="${position.y + 11}" text-anchor="middle" font-size="9" fill="#555" font-style="italic">«abstract»</text>`;
      svg += `<text x="${position.x + size.width / 2}" y="${position.y + 23}" text-anchor="middle" font-size="12" font-weight="bold" fill="#333" font-style="italic">${escapeXml(name)}</text>`;
    } else if (node.type === "enum") {
      svg += `<text x="${position.x + size.width / 2}" y="${position.y + 11}" text-anchor="middle" font-size="9" fill="#555" font-style="italic">«enum»</text>`;
      svg += `<text x="${position.x + size.width / 2}" y="${position.y + 23}" text-anchor="middle" font-size="12" font-weight="bold" fill="#333">${escapeXml(name)}</text>`;
    } else {
      svg += `<text x="${position.x + size.width / 2}" y="${position.y + 19}" text-anchor="middle" font-size="13" font-weight="bold" fill="#333">${escapeXml(name)}</text>`;
    }
    const sepY = position.y + 30;
    svg += `<line x1="${position.x}" y1="${sepY}" x2="${position.x + size.width}" y2="${sepY}" stroke="#ccc" stroke-width="1"/>`;
    let y = sepY + 15;
    for (const attr of node.attributes || []) {
      const vis = attr.visibility || "";
      const attrName = attr.name || "";
      const attrType = attr.type ? ": " + attr.type : "";
      svg += `<text x="${position.x + 8}" y="${y}" font-size="11" font-family="monospace" fill="#555">${escapeXml(vis + attrName + attrType)}</text>`;
      y += 17;
    }
    if (node.methods && node.methods.length > 0) {
      svg += `<line x1="${position.x}" y1="${y - 2}" x2="${position.x + size.width}" y2="${y - 2}" stroke="#ccc" stroke-width="1"/>`;
      y += 8;
      for (const m of node.methods) {
        const params = Array.isArray(m.params)
          ? m.params
              .map((p: any) =>
                typeof p === "string"
                  ? p
                  : `${p.name || ""}${p.type ? ": " + p.type : ""}`,
              )
              .join(", ")
          : typeof m.params === "string"
            ? m.params
            : "";
        svg += `<text x="${position.x + 8}" y="${y}" font-size="11" font-family="monospace" fill="#555">${escapeXml(`${m.visibility || ""}${m.name || ""}(${params}): ${m.returnType || "void"}`)}</text>`;
        y += 17;
      }
    }
  } else if (
    node.type === "entity" ||
    (node.type === "weak-entity" || ("attributes" in node && !("methods" in node)))
  ) {
    // ERD entity
    svg += `<rect x="${position.x}" y="${position.y}" width="${size.width}" height="${size.height}" fill="white" stroke="#333" stroke-width="1.5" rx="3"/>`;
    svg += `<rect x="${position.x}" y="${position.y}" width="${size.width}" height="28" fill="#FFF3E0" stroke="#333" stroke-width="1.5" rx="3"/>`;
    svg += `<rect x="${position.x}" y="${position.y + 16}" width="${size.width}" height="12" fill="#FFF3E0"/>`;
    svg += `<text x="${position.x + size.width / 2}" y="${position.y + 19}" text-anchor="middle" font-size="13" font-weight="bold" fill="#333">${escapeXml(name)}</text>`;
    svg += `<line x1="${position.x}" y1="${position.y + 30}" x2="${position.x + size.width}" y2="${position.y + 30}" stroke="#ccc" stroke-width="1"/>`;
    let y = position.y + 45;
    const cols = node.attributes || node.columns || [];
    for (const col of cols) {
      const isPk = col.isPrimaryKey ?? col.isPrimary ?? false;
      const isFk = col.isForeignKey ?? col.isFk ?? false;
      const icon = isPk ? "🔑" : isFk ? "🔗" : "  ";
      svg += `<text x="${position.x + 8}" y="${y}" font-size="11" font-family="monospace" fill="#555">${icon} ${escapeXml(col.name)}: ${escapeXml(col.type)}</text>`;
      y += 17;
    }
  } else if (
    ((node.type === "actor" ||
      node.type === "usecase" ||
      node.type === "system") &&
      "system" in node) ||
    node.type === "actor" ||
    node.type === "usecase"
  ) {
    // Use case nodes
    if (node.type === "actor") {
      const cx = position.x + size.width / 2;
      const cy = position.y + 15;
      svg += `<circle cx="${cx}" cy="${cy}" r="10" fill="none" stroke="#333" stroke-width="1.5"/>`;
      svg += `<line x1="${cx}" y1="${cy + 10}" x2="${cx}" y2="${cy + 30}" stroke="#333" stroke-width="1.5"/>`;
      svg += `<line x1="${cx - 12}" y1="${cy + 18}" x2="${cx + 12}" y2="${cy + 18}" stroke="#333" stroke-width="1.5"/>`;
      svg += `<line x1="${cx}" y1="${cy + 30}" x2="${cx - 8}" y2="${cy + 42}" stroke="#333" stroke-width="1.5"/>`;
      svg += `<line x1="${cx}" y1="${cy + 30}" x2="${cx + 8}" y2="${cy + 42}" stroke="#333" stroke-width="1.5"/>`;
      svg += `<text x="${cx}" y="${position.y + 62}" text-anchor="middle" font-size="12" fill="#333">${escapeXml(name)}</text>`;
    } else if (node.type === "usecase") {
      svg += `<ellipse cx="${position.x + size.width / 2}" cy="${position.y + size.height / 2}" rx="${size.width / 2}" ry="${size.height / 2}" fill="#E3F2FD" stroke="#333" stroke-width="1.5"/>`;
      svg += `<text x="${position.x + size.width / 2}" y="${position.y + size.height / 2 + 4}" text-anchor="middle" font-size="12" fill="#333">${escapeXml(name)}</text>`;
    } else {
      svg += `<rect x="${position.x}" y="${position.y}" width="${size.width}" height="${size.height}" fill="none" stroke="#333" stroke-width="2" stroke-dasharray="8,4" rx="2"/>`;
      svg += `<text x="${position.x + 8}" y="${position.y + 16}" font-size="11" fill="#555">«system»</text>`;
      svg += `<text x="${position.x + size.width / 2}" y="${position.y + size.height / 2 + 4}" text-anchor="middle" font-size="13" font-weight="bold" fill="#333">${escapeXml(name)}</text>`;
    }
  } else if (
    node.type === "state" ||
    node.type === "initial" ||
    node.type === "final" ||
    node.type === "history" ||
    node.type === "deepHistory" ||
    node.type === "choice" ||
    node.type === "composite"
  ) {
    // UML 2.5 State diagram nodes & pseudostates
    const cx = position.x + size.width / 2,
      cy = position.y + size.height / 2;
    if (node.type === "initial") {
      svg += `<circle cx="${cx}" cy="${cy}" r="12" fill="#333"/>`;
    } else if (node.type === "final") {
      svg += `<circle cx="${cx}" cy="${cy}" r="14" fill="none" stroke="#333" stroke-width="2"/>`;
      svg += `<circle cx="${cx}" cy="${cy}" r="9" fill="#333"/>`;
    } else if (node.type === "history") {
      svg += `<circle cx="${cx}" cy="${cy}" r="14" fill="#EEF2FF" stroke="#4f46e5" stroke-width="1.75"/>`;
      svg += `<text x="${cx}" y="${cy + 4.5}" text-anchor="middle" font-size="13" font-weight="bold" font-family="sans-serif" fill="#4f46e5">H</text>`;
    } else if (node.type === "deepHistory") {
      svg += `<circle cx="${cx}" cy="${cy}" r="14" fill="#EEF2FF" stroke="#4f46e5" stroke-width="1.75"/>`;
      svg += `<text x="${cx}" y="${cy + 4.5}" text-anchor="middle" font-size="12" font-weight="bold" font-family="sans-serif" fill="#4f46e5">H*</text>`;
    } else if (node.type === "choice") {
      svg += `<polygon points="${cx},${position.y} ${position.x + size.width},${cy} ${cx},${position.y + size.height} ${position.x},${cy}" fill="#FFF9C4" stroke="#ca8a04" stroke-width="1.5"/>`;
      svg += `<text x="${cx}" y="${cy + 4}" text-anchor="middle" font-size="11" font-weight="500" fill="#713f12">${escapeXml(name)}</text>`;
    } else if (node.type === "composite") {
      const headerH = 28;
      svg += `<rect x="${position.x}" y="${position.y}" width="${size.width}" height="${size.height}" rx="12" fill="#F8FAFC" stroke="#64748b" stroke-width="1.5"/>`;
      svg += `<rect x="${position.x}" y="${position.y}" width="${size.width}" height="${headerH}" rx="12" fill="#E2E8F0"/>`;
      svg += `<rect x="${position.x}" y="${position.y + 16}" width="${size.width}" height="${headerH - 16}" fill="#E2E8F0"/>`;
      svg += `<line x1="${position.x}" y1="${position.y + headerH}" x2="${position.x + size.width}" y2="${position.y + headerH}" stroke="#94a3b8" stroke-width="1"/>`;
      svg += `<text x="${cx}" y="${position.y + 19}" text-anchor="middle" font-size="12" font-weight="bold" fill="#1e293b">${escapeXml(name)}</text>`;
    } else {
      const hasActions = node.entry || node.do || node.exit;
      if (hasActions) {
        const headerH = 26;
        svg += `<rect x="${position.x}" y="${position.y}" width="${size.width}" height="${size.height}" rx="10" fill="#ffffff" stroke="#6366f1" stroke-width="1.5"/>`;
        svg += `<rect x="${position.x}" y="${position.y}" width="${size.width}" height="${headerH}" rx="10" fill="#EEF2FF"/>`;
        svg += `<rect x="${position.x}" y="${position.y + 14}" width="${size.width}" height="${headerH - 14}" fill="#EEF2FF"/>`;
        svg += `<line x1="${position.x}" y1="${position.y + headerH}" x2="${position.x + size.width}" y2="${position.y + headerH}" stroke="#c7d2fe" stroke-width="1"/>`;
        svg += `<text x="${cx}" y="${position.y + 17}" text-anchor="middle" font-size="12" font-weight="bold" fill="#1e1b4b">${escapeXml(name)}</text>`;
        let ay = position.y + headerH + 16;
        if (node.entry) {
          svg += `<text x="${position.x + 8}" y="${ay}" font-size="10.5" font-family="monospace" fill="#4338ca"><tspan font-weight="bold">entry /</tspan> ${escapeXml(node.entry)}</text>`;
          ay += 15;
        }
        if (node.do) {
          svg += `<text x="${position.x + 8}" y="${ay}" font-size="10.5" font-family="monospace" fill="#4338ca"><tspan font-weight="bold">do /</tspan> ${escapeXml(node.do)}</text>`;
          ay += 15;
        }
        if (node.exit) {
          svg += `<text x="${position.x + 8}" y="${ay}" font-size="10.5" font-family="monospace" fill="#4338ca"><tspan font-weight="bold">exit /</tspan> ${escapeXml(node.exit)}</text>`;
        }
      } else {
        svg += `<rect x="${position.x}" y="${position.y}" width="${size.width}" height="${size.height}" fill="#E8EAF6" stroke="#333" stroke-width="1.5" rx="10"/>`;
        svg += `<text x="${cx}" y="${cy + 4}" text-anchor="middle" font-size="12" fill="#333">${escapeXml(name)}</text>`;
      }
    }
  } else if (
    node.type === "component" ||
    node.type === "interface-provided" ||
    node.type === "interface-required"
  ) {
    // Component diagram
    if (node.type === "component") {
      svg += `<rect x="${position.x}" y="${position.y}" width="${size.width}" height="${size.height}" fill="#E8F4FD" stroke="#333" stroke-width="1.5" rx="3"/>`;
      svg += `<rect x="${position.x + size.width - 20}" y="${position.y + 8}" width="14" height="10" fill="white" stroke="#333" stroke-width="1"/>`;
      svg += `<rect x="${position.x + size.width - 18}" y="${position.y + 11}" width="4" height="4" fill="white" stroke="#333" stroke-width="1"/>`;
      if ((node as any).stereotype) {
        svg += `<text x="${position.x + (size.width - 10) / 2}" y="${position.y + 20}" text-anchor="middle" font-size="10" fill="#666" font-style="italic">&lt;&lt;${escapeXml((node as any).stereotype)}&gt;&gt;</text>`;
        svg += `<text x="${position.x + (size.width - 10) / 2}" y="${position.y + size.height / 2 + 10}" text-anchor="middle" font-size="12" fill="#333">${escapeXml(name)}</text>`;
      } else {
        svg += `<text x="${position.x + (size.width - 10) / 2}" y="${position.y + size.height / 2 + 4}" text-anchor="middle" font-size="12" fill="#333">${escapeXml(name)}</text>`;
      }
    } else {
      svg += `<circle cx="${position.x + size.width / 2}" cy="${position.y + size.height / 2}" r="${Math.min(size.width, size.height) / 2}" fill="none" stroke="#333" stroke-width="1.5"/>`;
      svg += `<text x="${position.x + size.width / 2}" y="${position.y + size.height + 14}" text-anchor="middle" font-size="11" fill="#333">${escapeXml(name)}</text>`;
    }
  } else if (
    node.type === "node" ||
    node.type === "device" ||
    node.type === "artifact"
  ) {
    // Deployment diagram
    const d3offset = 8;
    if (node.type === "node" || node.type === "device") {
      svg += `<rect x="${position.x}" y="${position.y}" width="${size.width}" height="${size.height}" fill="#FFF8E1" stroke="#333" stroke-width="1.5"/>`;
      svg += `<polygon points="${position.x},${position.y} ${position.x + d3offset},${position.y - d3offset} ${position.x + size.width + d3offset},${position.y - d3offset} ${position.x + size.width},${position.y}" fill="#FFECB3" stroke="#333" stroke-width="1.5"/>`;
      svg += `<polygon points="${position.x + size.width},${position.y} ${position.x + size.width + d3offset},${position.y - d3offset} ${position.x + size.width + d3offset},${position.y + size.height - d3offset} ${position.x + size.width},${position.y + size.height}" fill="#FFE082" stroke="#333" stroke-width="1.5"/>`;
      svg += `<text x="${position.x + size.width / 2}" y="${position.y + 16}" text-anchor="middle" font-size="9" fill="#555" font-style="italic">«${node.type}»</text>`;
      svg += `<text x="${position.x + size.width / 2}" y="${position.y + size.height / 2 + 8}" text-anchor="middle" font-size="12" font-weight="bold" fill="#333">${escapeXml(name)}</text>`;
    } else {
      // artifact
      svg += `<rect x="${position.x}" y="${position.y}" width="${size.width}" height="${size.height}" fill="white" stroke="#333" stroke-width="1.5" rx="3"/>`;
      svg += `<text x="${position.x + size.width / 2}" y="${position.y + 14}" text-anchor="middle" font-size="9" fill="#555" font-style="italic">«artifact»</text>`;
      svg += `<text x="${position.x + size.width / 2}" y="${position.y + size.height / 2 + 8}" text-anchor="middle" font-size="12" fill="#333">${escapeXml(name)}</text>`;
    }
  } else if (
    node.type === "leader" ||
    node.type === "manager" ||
    node.type === "staff" ||
    node.type === "unit" ||
    node.type === "assistant"
  ) {
    // OrgChart hierarchy card
    const accentColors: Record<string, { bg: string; bar: string; badge: string; text: string }> = {
      leader: { bg: "#EFF6FF", bar: "#2563EB", badge: "#DBEAFE", text: "#1E40AF" },
      manager: { bg: "#ECFDF5", bar: "#059669", badge: "#D1FAE5", text: "#065F46" },
      staff: { bg: "#F8FAFC", bar: "#64748B", badge: "#E2E8F0", text: "#334155" },
      assistant: { bg: "#FFFBEB", bar: "#D97706", badge: "#FEF3C7", text: "#92400E" },
      unit: { bg: "#F5F3FF", bar: "#7C3AED", badge: "#EDE9FE", text: "#5B21B6" },
    };
    const c = accentColors[node.type] || accentColors.staff;
    const isAssistant = node.type === "assistant";
    const dash = isAssistant ? 'stroke-dasharray="4,3"' : "";

    svg += `<rect x="${position.x}" y="${position.y}" width="${size.width}" height="${size.height}" fill="${c.bg}" stroke="${c.bar}" stroke-width="1.5" rx="6" ${dash}/>`;
    // Top accent bar
    svg += `<path d="M ${position.x + 1} ${position.y + 6} A 5 5 0 0 1 ${position.x + 6} ${position.y + 1} L ${position.x + size.width - 6} ${position.y + 1} A 5 5 0 0 1 ${position.x + size.width - 1} ${position.y + 6} L ${position.x + size.width - 1} ${position.y + 6} L ${position.x + 1} ${position.y + 6} Z" fill="${c.bar}"/>`;

    // Title / Jabatan
    svg += `<text x="${position.x + size.width / 2}" y="${position.y + 24}" text-anchor="middle" font-size="12" font-weight="bold" fill="#0f172a">${escapeXml(name)}</text>`;

    // Divider
    svg += `<line x1="${position.x + 10}" y1="${position.y + 32}" x2="${position.x + size.width - 10}" y2="${position.y + 32}" stroke="${c.bar}" stroke-opacity="0.3" stroke-width="0.75"/>`;

    // Person name
    if (node.person) {
      svg += `<text x="${position.x + size.width / 2}" y="${position.y + 49}" text-anchor="middle" font-size="11" font-weight="600" fill="#334155">${escapeXml(node.person)}</text>`;
    }

    // Department or role
    const sub = node.department || node.role;
    if (sub) {
      svg += `<text x="${position.x + size.width / 2}" y="${position.y + 66}" text-anchor="middle" font-size="10" fill="#64748b">${escapeXml(sub)}</text>`;
    }
  } else {
    // Generic / activity / flowchart nodes
    const isCircleTerminal =
      (node.type === "start" || node.type === "end") &&
      size.width <= 36 &&
      size.height <= 36;
    if (isCircleTerminal && node.type === "start") {
      svg += `<circle cx="${position.x + size.width / 2}" cy="${position.y + size.height / 2}" r="12" fill="#333"/>`;
    } else if (isCircleTerminal && node.type === "end") {
      const cx = position.x + size.width / 2,
        cy = position.y + size.height / 2;
      svg += `<circle cx="${cx}" cy="${cy}" r="14" fill="none" stroke="#333" stroke-width="2"/>`;
      svg += `<circle cx="${cx}" cy="${cy}" r="9" fill="#333"/>`;
    } else if (node.type === "fork" || node.type === "join") {
      svg += `<rect x="${position.x}" y="${position.y + size.height / 2 - 3}" width="${size.width}" height="6" rx="3" fill="#333"/>`;
    } else {
      const cx = position.x + size.width / 2;
      const cy = position.y + size.height / 2;
      const fillColor =
        node.type === "decision"
          ? "#FFF9C4"
          : node.type === "start"
            ? "#C8E6C9"
            : node.type === "end"
              ? "#FFCDD2"
              : node.type === "process"
                ? "#E3F2FD"
                : "#ffffff";
      if (node.type === "decision") {
        svg += `<polygon points="${cx},${position.y} ${position.x + size.width},${cy} ${cx},${position.y + size.height} ${position.x},${cy}" fill="${fillColor}" stroke="#333" stroke-width="1.5"/>`;
      } else if (node.type === "start" || node.type === "end") {
        const pillRx = Math.min(size.width / 2, size.height / 2, 28);
        svg += `<rect x="${position.x}" y="${position.y}" width="${size.width}" height="${size.height}" rx="${pillRx}" fill="${fillColor}" stroke="#333" stroke-width="1.5"/>`;
      } else {
        const rx = node.type === "action" ? 10 : 6;
        svg += `<rect x="${position.x}" y="${position.y}" width="${size.width}" height="${size.height}" rx="${rx}" fill="${fillColor}" stroke="#333" stroke-width="1.5"/>`;
      }
      svg += renderWrappedSvgText(name, cx, cy, node.type, size.width);
    }
  }

  return svg;
}

function renderEdge(edge: any): string {
  if (!edge.points || edge.points.length < 2) return "";
  const points = edge.points;
  let d = `M ${points[0].x} ${points[0].y}`;
  if (points.length === 4 && edge.style?.curved) {
    d += ` C ${points[1].x} ${points[1].y}, ${points[2].x} ${points[2].y}, ${points[3].x} ${points[3].y}`;
  } else {
    for (let i = 1; i < points.length; i++)
      d += ` L ${points[i].x} ${points[i].y}`;
  }

  const dash = ["dependency", "realization", "include", "extend"].includes(edge.type)
    ? ' stroke-dasharray="5,5"'
    : "";

  let markerEnd = "url(#arrow)";
  let markerStart = "";
  if (edge.type === "inheritance") markerEnd = "url(#arrow-hollow)";
  else if (edge.type === "realization") markerEnd = "url(#arrow-hollow)";
  else if (edge.type === "composition") {
    markerEnd = "url(#arrow)";
    markerStart = "url(#diamond-filled)";
  } else if (edge.type === "aggregation") {
    markerEnd = "url(#arrow)";
    markerStart = "url(#diamond-hollow)";
  } else if (edge.type === "one-to-one") {
    markerEnd = "url(#arrow-one-to-one)";
    markerStart = "url(#arrow-one-to-one)";
  } else if (edge.type === "one-to-many") {
    markerEnd = "url(#arrow-one-to-many)";
    markerStart = "url(#arrow-one-to-one)";
  } else if (edge.type === "many-to-many") {
    markerEnd = "url(#arrow-many-to-many)";
    markerStart = "url(#arrow-one-to-many)";
  }

  let svg = `<path d="${d}" fill="none" stroke="#666" stroke-width="1.5"${dash} marker-end="${markerEnd}"${markerStart ? ` marker-start="${markerStart}"` : ""}/>`;

  const mid = getPathMidpoint(points);
  const first = points[0];
  const last = points[points.length - 1];
  const dx = last.x - first.x;
  const dy = last.y - first.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const ox = typeof edge.label === "object" ? (edge.label?.offsetX || 0) : 0;
  const oy = typeof edge.label === "object" ? (edge.label?.offsetY || 0) : 0;

  if (edge.type === "include" || edge.type === "extend") {
    const isMostlyVertical = Math.abs(nx) > Math.abs(ny);
    const bx = mid.x + (isMostlyVertical ? (nx >= 0 ? 44 : -44) : 0) + ox;
    const by = mid.y + (isMostlyVertical ? 0 : -18) + oy;
    const isInc = edge.type === "include";
    const fill = isInc ? "#e0e7ff" : "#fef3c7";
    const stroke = isInc ? "#6366f1" : "#d97706";
    const textFill = isInc ? "#4338ca" : "#b45309";
    const badgeText = isInc ? "«include»" : "«extend»";
    svg += `<rect x="${bx - 34}" y="${by - 9}" width="68" height="18" rx="9" fill="${fill}" stroke="${stroke}" stroke-width="1"/>`;
    svg += `<text x="${bx}" y="${by + 3.5}" font-size="10" font-weight="700" font-family="sans-serif" fill="${textFill}" text-anchor="middle">${badgeText}</text>`;
  }

  const labelText =
    typeof edge.label === "string"
      ? edge.label
      : edge.label?.text || edge.condition || "";
  if (labelText && labelText.trim()) {
    svg += `<text x="${mid.x + ox}" y="${mid.y - 8 + oy}" font-size="11" font-family="sans-serif" fill="#444" text-anchor="middle">${escapeXml(labelText)}</text>`;
  }
  return svg;
}

function getPathMidpoint(points: Array<{ x: number; y: number }>): { x: number; y: number } {
  if (!points || points.length === 0) return { x: 0, y: 0 };
  if (points.length === 1) return points[0];
  if (points.length === 2) {
    return {
      x: (points[0].x + points[1].x) / 2,
      y: (points[0].y + points[1].y) / 2,
    };
  }
  let bestMidpoint = {
    x: (points[0].x + points[1].x) / 2,
    y: (points[0].y + points[1].y) / 2,
  };
  let bestScore = -1;
  for (let i = 0; i < points.length - 1; i++) {
    const p1 = points[i];
    const p2 = points[i + 1];
    const len = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const isInner = points.length > 3 && i > 0 && i < points.length - 2;
    const score = len * (isInner ? 1.4 : 1.0);
    if (score > bestScore) {
      bestScore = score;
      bestMidpoint = {
        x: (p1.x + p2.x) / 2,
        y: (p1.y + p2.y) / 2,
      };
    }
  }
  return bestMidpoint;
}

function renderWrappedSvgText(
  text: string,
  cx: number,
  cy: number,
  nodeType: string,
  boxWidth: number,
): string {
  if (!text) return "";
  const fontSize = 13;
  const lineHeight = 17;
  const approxCharWidth = fontSize * 0.58;
  const innerW = getInnerTextMaxWidth(nodeType, boxWidth);
  const maxChars = Math.max(12, Math.floor((innerW - 16) / approxCharWidth));
  const { lines, isHeaderLine } = wrapMultilineText(text, maxChars);
  if (lines.length === 0) return "";

  const totalHeight = lines.length * lineHeight;
  const startY = cy - totalHeight / 2 + lineHeight * 0.72;
  const baseWeight =
    nodeType === "start" || nodeType === "end" ? ' font-weight="600"' : "";

  let out = `<text x="${cx}" y="${startY.toFixed(1)}" text-anchor="middle" font-size="${fontSize}" font-family="sans-serif" fill="#1e293b"${baseWeight}>`;
  lines.forEach((line, i) => {
    const dy = i === 0 ? 0 : lineHeight;
    const fw = isHeaderLine[i] ? ' font-weight="600"' : "";
    out += `<tspan x="${cx}" dy="${dy}"${fw}>${escapeXml(line)}</tspan>`;
  });
  out += `</text>`;
  return out;
}

function escapeXml(str: string | undefined | null): string {
  if (str == null) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function renderSequenceDiagram(diagram: any): string {
  const participants = diagram.participants || [];
  const messages = diagram.messages || [];
  const msgSpacing = 50;
  const startY = 100;
  const lifelineEnd = startY + (messages.length + 2) * msgSpacing + 40;
  let svg = "";

  // Check destroyed participants and their destruction Y coordinates (UML 2.5 Destruction Occurrence)
  const destructionMap = new Map<string, number>();
  for (let i = 0; i < messages.length; i++) {
    const msg = messages[i];
    if (msg.type === "destroy" || (msg.label && msg.label.toLowerCase().includes("destroy"))) {
      const targetP = participants.find(
        (p: any) => p.id === msg.to || p.name === String(msg.to).replace(/^participant_/, ""),
      );
      if (targetP && !destructionMap.has(targetP.id)) {
        destructionMap.set(targetP.id, startY + i * msgSpacing);
      }
    }
  }

  // Participants (top)
  for (const p of participants) {
    const boxW = Math.max(80, p.name.length * 8 + 20);
    if (p.type === "actor") {
      const cx = p.position.x,
        cy = p.position.y || 50;
      svg += `<circle cx="${cx}" cy="${cy - 15}" r="10" fill="none" stroke="#444" stroke-width="1.5"/>`;
      svg += `<line x1="${cx}" y1="${cy - 5}" x2="${cx}" y2="${cy + 15}" stroke="#444" stroke-width="1.5"/>`;
      svg += `<line x1="${cx - 12}" y1="${cy + 3}" x2="${cx + 12}" y2="${cy + 3}" stroke="#444" stroke-width="1.5"/>`;
      svg += `<line x1="${cx}" y1="${cy + 15}" x2="${cx - 8}" y2="${cy + 27}" stroke="#444" stroke-width="1.5"/>`;
      svg += `<line x1="${cx}" y1="${cy + 15}" x2="${cx + 8}" y2="${cy + 27}" stroke="#444" stroke-width="1.5"/>`;
      svg += `<text x="${cx}" y="${cy + 42}" text-anchor="middle" font-size="11" fill="#333">${escapeXml(p.name)}</text>`;
    } else {
      svg += `<rect x="${p.position.x - boxW / 2}" y="${(p.position.y || 60) - 15}" width="${boxW}" height="30" rx="3" fill="#E3F2FD" stroke="#444" stroke-width="1.5"/>`;
      svg += `<text x="${p.position.x}" y="${(p.position.y || 60) + 4}" text-anchor="middle" font-size="12" fill="#333">${escapeXml(p.name)}</text>`;
    }
    // Lifeline & Destruction Cross
    const destY = destructionMap.get(p.id);
    const endY = destY !== undefined ? destY : lifelineEnd;
    svg += `<line x1="${p.position.x}" y1="${startY - 10}" x2="${p.position.x}" y2="${endY}" stroke="#999" stroke-width="1" stroke-dasharray="4,4"/>`;
    if (destY !== undefined) {
      svg += `<line x1="${p.position.x - 9}" y1="${destY - 9}" x2="${p.position.x + 9}" y2="${destY + 9}" stroke="#ef4444" stroke-width="3" stroke-linecap="round"/>`;
      svg += `<line x1="${p.position.x + 9}" y1="${destY - 9}" x2="${p.position.x - 9}" y2="${destY + 9}" stroke="#ef4444" stroke-width="3" stroke-linecap="round"/>`;
    }
  }

  // UML 2.5 Execution Specification (Activation Bars with Nested Offsets) on Lifelines
  const participantBars = new Map<string, Array<{ startY: number; endY: number }>>();
  for (let i = 0; i < messages.length; i++) {
    const msg = messages[i];
    if (msg.type === "return") continue;
    const toP = participants.find((p: any) => p.id === msg.to);
    if (!toP) continue;
    const y = startY + i * msgSpacing;
    let actEndY = y + 36;
    for (let k = i + 1; k < messages.length; k++) {
      const nextMsg = messages[k];
      if (nextMsg.from === toP.id && (nextMsg.type === "return" || nextMsg.to === msg.from)) {
        actEndY = startY + k * msgSpacing + 6;
        break;
      }
    }

    if (!participantBars.has(toP.id)) participantBars.set(toP.id, []);
    const activeList = participantBars.get(toP.id)!;
    const nesting = activeList.filter((b) => b.startY <= y && b.endY > y).length;
    activeList.push({ startY: y, endY: actEndY });

    const offsetX = toP.position.x - 6 + nesting * 6;
    svg += `<rect x="${offsetX}" y="${y - 4}" width="12" height="${Math.max(24, actEndY - y + 4)}" fill="#ffffff" stroke="#6366f1" stroke-width="1.5" rx="1"/>`;
  }

  // Messages with UML 2.5 chronological numbering & open return arrows
  for (let i = 0; i < messages.length; i++) {
    const msg = messages[i];
    const fromP = participants.find((p: any) => p.id === msg.from);
    const toP = participants.find((p: any) => p.id === msg.to);
    if (!fromP || !toP) continue;
    const y = startY + i * msgSpacing;
    const x1 = fromP.position.x,
      x2 = toP.position.x;
    const dir = x2 > x1 ? 1 : -1;
    const midX = (x1 + x2) / 2;
    const isReturn = msg.type === "return";
    const isAsync = msg.type === "async";
    const dash = isReturn || isAsync ? ' stroke-dasharray="5,3"' : "";
    const marker = isReturn || isAsync ? "url(#arrow-open)" : "url(#arrow-filled)";
    const rawLabel = msg.label || "";
    const labelText = /^\d+[\.:\s]/.test(rawLabel) ? rawLabel : `${i + 1}. ${rawLabel}`;
    // Arrow lands on outer boundary of activation box
    const startLineX = x1 + dir * 6;
    const endLineX = x2 - dir * 14;
    svg += `<line x1="${startLineX}" y1="${y}" x2="${endLineX}" y2="${y}" stroke="#475569" stroke-width="1.5"${dash} marker-end="${marker}"/>`;
    svg += `<text x="${midX}" y="${y - 8}" text-anchor="middle" font-size="11" font-weight="500" fill="#334155">${escapeXml(labelText)}</text>`;
  }

  // Participants (bottom) - only for participants that are NOT destroyed
  for (const p of participants) {
    if (destructionMap.has(p.id)) continue;
    const boxW = Math.max(80, p.name.length * 8 + 20);
    if (p.type === "actor") {
      const cx = p.position.x,
        cy = lifelineEnd;
      svg += `<circle cx="${cx}" cy="${cy - 15}" r="10" fill="none" stroke="#444" stroke-width="1.5"/>`;
      svg += `<line x1="${cx}" y1="${cy - 5}" x2="${cx}" y2="${cy + 15}" stroke="#444" stroke-width="1.5"/>`;
      svg += `<line x1="${cx - 12}" y1="${cy + 3}" x2="${cx + 12}" y2="${cy + 3}" stroke="#444" stroke-width="1.5"/>`;
      svg += `<line x1="${cx}" y1="${cy + 15}" x2="${cx - 8}" y2="${cy + 27}" stroke="#444" stroke-width="1.5"/>`;
      svg += `<line x1="${cx}" y1="${cy + 15}" x2="${cx + 8}" y2="${cy + 27}" stroke="#444" stroke-width="1.5"/>`;
      svg += `<text x="${cx}" y="${cy + 42}" text-anchor="middle" font-size="11" fill="#333">${escapeXml(p.name)}</text>`;
    } else {
      svg += `<rect x="${p.position.x - boxW / 2}" y="${lifelineEnd - 15}" width="${boxW}" height="30" rx="3" fill="#E3F2FD" stroke="#444" stroke-width="1.5"/>`;
      svg += `<text x="${p.position.x}" y="${lifelineEnd + 4}" text-anchor="middle" font-size="12" fill="#333">${escapeXml(p.name)}</text>`;
    }
  }

  return svg;
}
