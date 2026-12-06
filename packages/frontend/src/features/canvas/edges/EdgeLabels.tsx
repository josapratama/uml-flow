import React from "react";
import type { Edge, DiagramNode, Position } from "@uml-editor/shared";
import { getMidpoint, getPathPointAndNormal } from "./edge-geometry";
import { isContainerOf } from "../utils/anchor-utils";

export interface LabelBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface EdgeLabelsProps {
  edge: Edge;
  allPoints: Position[];
  style: any;
  labelRatio?: number;
  labelShift?: number;
  labelOffset?: number;
  nodes?: DiagramNode[];
  isBezier?: boolean;
  viewScale?: number;
  occupiedBoxes?: LabelBox[];
  onLabelMove?: (edgeId: string, offsetX: number, offsetY: number) => void;
}

function boxesOverlap(a: LabelBox, b: LabelBox, pad = 4): boolean {
  return (
    a.x - a.w / 2 - pad < b.x + b.w / 2 &&
    a.x + a.w / 2 + pad > b.x - b.w / 2 &&
    a.y - a.h / 2 - pad < b.y + b.h / 2 &&
    a.y + a.h / 2 + pad > b.y - b.h / 2
  );
}

function resolveLabelPosition(
  initX: number,
  initY: number,
  w: number,
  h: number,
  hasManualOffset: boolean,
  nodes: DiagramNode[],
  sourceId: string,
  targetId: string,
  occupiedBoxes?: LabelBox[],
): { x: number; y: number } {
  let x = initX;
  let y = initY;

  if (!hasManualOffset && nodes.length > 0) {
    const sNode = nodes.find((n) => n.id === sourceId);
    const tNode = nodes.find((n) => n.id === targetId);

    for (const n of nodes) {
      if (n.id === sourceId || n.id === targetId) continue;
      if (isContainerOf(n, sNode) || isContainerOf(n, tNode)) continue;
      if (isContainerOf(sNode, n) || isContainerOf(tNode, n)) continue;

      const pad = 6;
      if (
        x + w / 2 >= n.position.x - pad &&
        x - w / 2 <= n.position.x + n.size.width + pad &&
        y + h / 2 >= n.position.y - pad &&
        y - h / 2 <= n.position.y + n.size.height + pad
      ) {
        const nCenterY = n.position.y + n.size.height / 2;
        y = y < nCenterY ? n.position.y - h / 2 - 6 : n.position.y + n.size.height + h / 2 + 6;
        break;
      }
    }
  }

  if (!hasManualOffset && occupiedBoxes && occupiedBoxes.length > 0) {
    for (let attempt = 0; attempt < 6; attempt++) {
      const candidate: LabelBox = { x, y, w, h };
      if (!occupiedBoxes.some((b) => boxesOverlap(candidate, b))) break;
      const step = (Math.floor(attempt / 2) + 1) * (h + 6);
      y = initY + (attempt % 2 === 0 ? -step : step);
    }
  }

  occupiedBoxes?.push({ x, y, w, h });
  return { x, y };
}

export function EdgeLabels({
  edge,
  allPoints,
  style,
  labelRatio = 0.5,
  labelShift,
  labelOffset = 0,
  nodes = [],
  isBezier = false,
  viewScale = 1,
  occupiedBoxes,
  onLabelMove,
}: EdgeLabelsProps) {
  const mid = getMidpoint(allPoints);
  // Compute point and normal vector along path at designated ratio (avoiding corners/siku, exact for Bezier)
  const { point, normal } = getPathPointAndNormal(allPoints, labelRatio, isBezier);
  const shiftDist =
    labelShift !== undefined
      ? labelShift
      : labelOffset !== 0
        ? labelOffset > 0
          ? 14
          : -14
        : -10;

  const hasManualOffset = Boolean(edge.label?.offsetX || edge.label?.offsetY);
  const labelText = edge.label?.text?.trim() || "";
  const boxW = Math.max(32, (labelText.length || 4) * 7.2 + 16);
  const boxH = 20;

  const rawLabelX = point.x + normal.x * shiftDist + (edge.label?.offsetX || 0);
  const rawLabelY = point.y + normal.y * shiftDist + (edge.label?.offsetY || 0);
  const resolvedLabel = labelText
    ? resolveLabelPosition(
        rawLabelX,
        rawLabelY,
        boxW,
        boxH,
        hasManualOffset,
        nodes,
        edge.source,
        edge.target,
        occupiedBoxes,
      )
    : { x: rawLabelX, y: rawLabelY };
  const labelX = resolvedLabel.x;
  const labelY = resolvedLabel.y;

  // Position stereotype badges («include» / «extend») cleanly beside the edge line
  // (above horizontal lines, to the side of vertical/diagonal lines) without covering the line.
  const isMostlyVerticalEdge = Math.abs(normal.x) > Math.abs(normal.y);
  const rawBadgeX =
    point.x +
    (isMostlyVerticalEdge ? (normal.x >= 0 ? 44 : -44) : 0) +
    (edge.label?.offsetX || 0);
  const rawBadgeY =
    point.y +
    (isMostlyVerticalEdge ? 0 : -18) +
    (edge.label?.offsetY || 0);
  const isStereotype = edge.type === "include" || edge.type === "extend";
  const resolvedBadge = isStereotype
    ? resolveLabelPosition(
        rawBadgeX,
        rawBadgeY,
        68,
        18,
        hasManualOffset,
        nodes,
        edge.source,
        edge.target,
        occupiedBoxes,
      )
    : { x: rawBadgeX, y: rawBadgeY };
  const badgeX = resolvedBadge.x;
  const badgeY = resolvedBadge.y;

  const condW = edge.condition ? Math.max(44, edge.condition.length * 6.5 + 14) : 44;
  const resolvedCond = edge.condition
    ? resolveLabelPosition(
        mid.x + (edge.label?.offsetX || 0),
        mid.y - 11 + (edge.label?.offsetY || 0),
        condW,
        18,
        hasManualOffset,
        nodes,
        edge.source,
        edge.target,
        occupiedBoxes,
      )
    : { x: mid.x, y: mid.y - 11 };

  const startDrag = (e: React.MouseEvent) => {
    if (!onLabelMove) return;
    e.stopPropagation();
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const initOX = edge.label?.offsetX || 0;
    const initOY = edge.label?.offsetY || 0;
    const scale = Math.max(0.1, viewScale || 1);

    const onMove = (ev: MouseEvent) => {
      const dx = (ev.clientX - startX) / scale;
      const dy = (ev.clientY - startY) / scale;
      onLabelMove(edge.id, Math.round(initOX + dx), Math.round(initOY + dy));
    };
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  return (
    <>
      {labelText && (
        <g
          onMouseDown={startDrag}
          style={{ cursor: onLabelMove ? "move" : "default" }}
        >
          <rect
            x={labelX - boxW / 2}
            y={labelY - boxH / 2}
            width={boxW}
            height={boxH}
            fill="#ffffff"
            stroke="#94a3b8"
            strokeWidth="1"
            rx="6"
            opacity="0.96"
            style={{ filter: "drop-shadow(0 1.5px 3px rgba(0,0,0,0.12))" }}
          />
          <text
            x={labelX}
            y={labelY + 4}
            textAnchor="middle"
            fontSize={style.fontSize || 11}
            fontFamily={style.fontFamily || "Inter, system-ui, sans-serif"}
            fontWeight="600"
            fill="#1e293b"
          >
            {labelText}
          </text>
        </g>
      )}
      {edge.condition && (
        <g
          onMouseDown={startDrag}
          style={{ cursor: onLabelMove ? "move" : "default" }}
        >
          <rect
            x={resolvedCond.x - condW / 2}
            y={resolvedCond.y - 9}
            width={condW}
            height={18}
            rx="5"
            fill="#f0fdf4"
            stroke="#16a34a"
            strokeWidth="1"
            opacity="0.95"
            style={{ filter: "drop-shadow(0 1px 2px rgba(0,0,0,0.06))" }}
          />
          <text
            x={resolvedCond.x}
            y={resolvedCond.y + 4}
            textAnchor="middle"
            fontSize="10"
            fontWeight="bold"
            fontStyle="italic"
            fontFamily={style?.fontFamily || "Inter, system-ui, sans-serif"}
            fill="#15803d"
          >
            [{edge.condition}]
          </text>
        </g>
      )}
      {edge.type === "include" && (
        <g
          onMouseDown={startDrag}
          style={{ cursor: onLabelMove ? "move" : "default" }}
        >
          <rect
            x={badgeX - 34}
            y={badgeY - 9}
            width={68}
            height={18}
            rx="9"
            fill="#e0e7ff"
            stroke="#6366f1"
            strokeWidth="1"
            opacity="0.96"
            style={{ filter: "drop-shadow(0 1.5px 3px rgba(99,102,241,0.18))" }}
          />
          <text
            x={badgeX}
            y={badgeY + 3.5}
            textAnchor="middle"
            fontSize="10"
            fontWeight="700"
            fontFamily={style?.fontFamily || "Inter, system-ui, sans-serif"}
            fill="#4338ca"
          >
            «include»
          </text>
        </g>
      )}
      {edge.type === "extend" && (
        <g
          onMouseDown={startDrag}
          style={{ cursor: onLabelMove ? "move" : "default" }}
        >
          <rect
            x={badgeX - 34}
            y={badgeY - 9}
            width={68}
            height={18}
            rx="9"
            fill="#fef3c7"
            stroke="#d97706"
            strokeWidth="1"
            opacity="0.96"
            style={{ filter: "drop-shadow(0 1.5px 3px rgba(217,119,6,0.18))" }}
          />
          <text
            x={badgeX}
            y={badgeY + 3.5}
            textAnchor="middle"
            fontSize="10"
            fontWeight="700"
            fontFamily={style?.fontFamily || "Inter, system-ui, sans-serif"}
            fill="#b45309"
          >
            «extend»
          </text>
        </g>
      )}
      {edge.sourceLabel && (
        <g style={{ pointerEvents: "none" }}>
          <rect
            x={allPoints[0].x + 4}
            y={allPoints[0].y - 18}
            width={Math.max(20, edge.sourceLabel.length * 7 + 8)}
            height={16}
            rx="3"
            fill="#ffffff"
            stroke="#cbd5e1"
            strokeWidth="0.8"
            opacity="0.92"
          />
          <text
            x={allPoints[0].x + 4 + Math.max(20, edge.sourceLabel.length * 7 + 8) / 2}
            y={allPoints[0].y - 6}
            textAnchor="middle"
            fontSize="10"
            fontWeight="600"
            fontFamily={style?.fontFamily || "Inter, system-ui, sans-serif"}
            fill="#475569"
          >
            {edge.sourceLabel}
          </text>
        </g>
      )}
      {edge.targetLabel && (
        <g style={{ pointerEvents: "none" }}>
          <rect
            x={allPoints[allPoints.length - 1].x + 4}
            y={allPoints[allPoints.length - 1].y - 18}
            width={Math.max(20, edge.targetLabel.length * 7 + 8)}
            height={16}
            rx="3"
            fill="#ffffff"
            stroke="#cbd5e1"
            strokeWidth="0.8"
            opacity="0.92"
          />
          <text
            x={allPoints[allPoints.length - 1].x + 4 + Math.max(20, edge.targetLabel.length * 7 + 8) / 2}
            y={allPoints[allPoints.length - 1].y - 6}
            textAnchor="middle"
            fontSize="10"
            fontWeight="600"
            fontFamily={style?.fontFamily || "Inter, system-ui, sans-serif"}
            fill="#475569"
          >
            {edge.targetLabel}
          </text>
        </g>
      )}
    </>
  );
}
