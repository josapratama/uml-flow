import type { DiagramNode, Position } from "@uml-editor/shared";
import {
  getNodeBounds,
  getExitPoint,
  getStubPoint,
  pointInsideBounds,
  lineIntersectsBox,
  getConnectionPoint,
  type Bounds,
} from "./edge-geometry";
import { getVisualSize } from "../nodes/getVisualSize";
import { isContainerOf } from "../utils/anchor-utils";

function getTightObstacleBounds(node: DiagramNode, pad: number = 4): Bounds {
  const size = getVisualSize(node);
  if ((node.type as string) === "actor") {
    const cx = node.position.x + size.width / 2;
    const halfW = Math.min(size.width / 2, 24) + pad;
    return {
      left: cx - halfW,
      right: cx + halfW,
      top: node.position.y + 4 - pad,
      bottom: node.position.y + size.height + pad,
    };
  }
  return getNodeBounds(node, pad);
}

/**
 * Builds a straight-line path between two points.
 * Used for edges without explicit anchors.
 */
export function buildStraightPath(
  source: Position,
  target: Position,
): Position[] {
  return [source, target];
}

/**
 * Builds a path with obstacle avoidance.
 * If the direct line between source and target intersects any intermediate node,
 * it routes around the obstacle(s) cleanly and recalculates exact shape perimeter
 * connection points so endpoints never detach from ellipses, diamonds, or actors.
 */
export function routeWithObstacleAvoidance(
  source: Position,
  target: Position,
  sourceNode: DiagramNode,
  targetNode: DiagramNode,
  allNodes: DiagramNode[],
): Position[] {
  const obstacles = allNodes.filter((n) => {
    if (n.id === sourceNode.id || n.id === targetNode.id) return false;
    if ((n.type as string) === "system" || (n.type as string) === "boundary") return false;
    // Don't treat parent container as obstacle for internal transitions
    if (isContainerOf(n, sourceNode) || isContainerOf(n, targetNode)) return false;
    // Don't treat child subnodes of source/target as obstacles
    if (isContainerOf(sourceNode, n) || isContainerOf(targetNode, n)) return false;
    const b = getTightObstacleBounds(n, 4);
    return lineIntersectsBox(source, target, b);
  });

  if (obstacles.length === 0) {
    return [source, target];
  }

  const sSize = getVisualSize(sourceNode);
  const tSize = getVisualSize(targetNode);
  const sCenter: Position = {
    x: sourceNode.position.x + sSize.width / 2,
    y: sourceNode.position.y + sSize.height / 2,
  };
  const tCenter: Position = {
    x: targetNode.position.x + tSize.width / 2,
    y: targetNode.position.y + tSize.height / 2,
  };

  // Obstacle detected! Pick the cleanest detour side and attach flush to node perimeters.
  const isVertical =
    Math.abs(tCenter.y - sCenter.y) >= Math.abs(tCenter.x - sCenter.x);

  if (isVertical) {
    const isClearCorridorX = (candX: number) => {
      const minY = Math.min(sCenter.y, tCenter.y) + 4;
      const maxY = Math.max(sCenter.y, tCenter.y) - 4;
      return !allNodes.some((n) => {
        if (n.id === sourceNode.id || n.id === targetNode.id) return false;
        if ((n.type as string) === "system" || (n.type as string) === "boundary") return false;
        if (isContainerOf(n, sourceNode) || isContainerOf(n, targetNode)) return false;
        const b = getTightObstacleBounds(n, 6);
        return b.left <= candX && b.right >= candX && b.top < maxY && b.bottom > minY;
      });
    };

    const maxRight = Math.max(
      ...obstacles.map((o) => getTightObstacleBounds(o, 16).right),
      getTightObstacleBounds(sourceNode, 12).right,
      getTightObstacleBounds(targetNode, 12).right,
    );
    const minLeft = Math.min(
      ...obstacles.map((o) => getTightObstacleBounds(o, 16).left),
      getTightObstacleBounds(sourceNode, 12).left,
      getTightObstacleBounds(targetNode, 12).left,
    );
    const avgX = (sCenter.x + tCenter.x) / 2;
    let candRight = maxRight + 24;
    let candLeft = minLeft - 24;
    // Nudge out if another column sits at candRight / candLeft
    for (let step = 0; step < 4 && !isClearCorridorX(candRight); step++) candRight += 40;
    for (let step = 0; step < 4 && !isClearCorridorX(candLeft); step++) candLeft -= 40;
    const distRight = Math.abs(candRight - avgX);
    const distLeft = Math.abs(avgX - candLeft);
    const bypassX = distLeft < distRight ? candLeft : candRight;

    const wp1: Position = { x: bypassX, y: sCenter.y };
    const wp2: Position = { x: bypassX, y: tCenter.y };
    const startPt = getConnectionPoint(sourceNode, wp1);
    const endPt = getConnectionPoint(targetNode, wp2);

    return [
      startPt,
      { x: bypassX, y: startPt.y },
      { x: bypassX, y: endPt.y },
      endPt,
    ];
  } else {
    const isClearSegment = (p1: Position, p2: Position) =>
      !allNodes.some((n) => {
        if (n.id === sourceNode.id || n.id === targetNode.id) return false;
        if ((n.type as string) === "system" || (n.type as string) === "boundary") return false;
        if (isContainerOf(n, sourceNode) || isContainerOf(n, targetNode)) return false;
        return lineIntersectsBox(p1, p2, getTightObstacleBounds(n, 6));
      });

    const maxBottom = Math.max(
      ...obstacles.map((o) => getTightObstacleBounds(o, 16).bottom),
      getTightObstacleBounds(sourceNode, 12).bottom,
      getTightObstacleBounds(targetNode, 12).bottom,
    );
    const minTop = Math.min(
      ...obstacles.map((o) => getTightObstacleBounds(o, 16).top),
      getTightObstacleBounds(sourceNode, 12).top,
      getTightObstacleBounds(targetNode, 12).top,
    );
    const avgY = (sCenter.y + tCenter.y) / 2;
    let candBottom = maxBottom + 24;
    let candTop = minTop - 24;
    for (let step = 0; step < 4 && !isClearSegment({ x: sCenter.x, y: candBottom }, { x: tCenter.x, y: candBottom }); step++) {
      candBottom += 36;
    }
    for (let step = 0; step < 4 && !isClearSegment({ x: sCenter.x, y: candTop }, { x: tCenter.x, y: candTop }); step++) {
      candTop -= 36;
    }
    const distBottom = Math.abs(candBottom - avgY);
    const distTop = Math.abs(avgY - candTop);
    const bypassY = distTop < distBottom ? candTop : candBottom;

    // If exiting vertically from sCenter.x hits another actor/node in the same column,
    // step horizontally out into the clear corridor between source and target first.
    const sVertBlocked = !isClearSegment(sCenter, { x: sCenter.x, y: bypassY });
    const tVertBlocked = !isClearSegment({ x: tCenter.x, y: bypassY }, tCenter);
    const dirX = tCenter.x >= sCenter.x ? 1 : -1;
    const sBounds = getTightObstacleBounds(sourceNode, 12);
    const tBounds = getTightObstacleBounds(targetNode, 12);
    const exitX = sVertBlocked
      ? (dirX > 0 ? sBounds.right + 28 : sBounds.left - 28)
      : sCenter.x;
    const entryX = tVertBlocked
      ? (dirX > 0 ? tBounds.left - 28 : tBounds.right + 28)
      : tCenter.x;

    const wp1: Position = { x: exitX, y: sVertBlocked ? sCenter.y : bypassY };
    const wp2: Position = { x: entryX, y: tVertBlocked ? tCenter.y : bypassY };
    const startPt = getConnectionPoint(sourceNode, wp1);
    const endPt = getConnectionPoint(targetNode, wp2);

    const pts: Position[] = [startPt];
    if (sVertBlocked) pts.push({ x: exitX, y: startPt.y });
    pts.push({ x: exitX, y: bypassY });
    pts.push({ x: entryX, y: bypassY });
    if (tVertBlocked) pts.push({ x: entryX, y: endPt.y });
    pts.push(endPt);
    return deduplicatePoints(pts);
  }
}

/**
 * Builds an orthogonal path that respects anchor directions and avoids overlapping nodes.
 * Uses the bounding boxes of source and target nodes to route around them.
 *
 * Routing strategy:
 * 1. Exit perpendicular to the anchor face (just outside node boundary)
 * 2. Route with L-shape if possible (no node overlap at corner)
 * 3. Otherwise route with U-shape around both nodes
 */
export function buildAnchorAwarePath(
  source: Position,
  target: Position,
  sourceAnchor?: string,
  targetAnchor?: string,
  sourceNode?: DiagramNode,
  targetNode?: DiagramNode,
  parallelOffset: number = 0,
  allNodes?: DiagramNode[],
  channelOffset: number = 0,
): Position[] {
  const PAD = 20;

  // Apply parallel offset on anchor face so reverse/parallel edges have separated endpoints
  let srcPt = { ...source };
  let tgtPt = { ...target };
  if (parallelOffset !== 0) {
    if (sourceAnchor === "top" || sourceAnchor === "bottom") {
      srcPt.x += parallelOffset;
    } else if (sourceAnchor === "left" || sourceAnchor === "right") {
      srcPt.y += parallelOffset;
    }
    if (targetAnchor === "top" || targetAnchor === "bottom") {
      tgtPt.x += parallelOffset;
    } else if (targetAnchor === "left" || targetAnchor === "right") {
      tgtPt.y += parallelOffset;
    }
  }

  const sBounds = sourceNode ? getNodeBounds(sourceNode, PAD) : null;
  const tBounds = targetNode ? getNodeBounds(targetNode, PAD) : null;

  // Exit/entry points just outside node boundaries
  const sExit = sBounds
    ? getExitPoint(srcPt, sourceAnchor, sBounds)
    : getStubPoint(srcPt, sourceAnchor, 30);
  const tEntry = tBounds
    ? getExitPoint(tgtPt, targetAnchor, tBounds)
    : getStubPoint(tgtPt, targetAnchor, 30);

  const points: Position[] = [srcPt, sExit];

  const sourceIsHoriz = sourceAnchor === "left" || sourceAnchor === "right";
  const targetIsHoriz = targetAnchor === "left" || targetAnchor === "right";

  // Snap near-aligned horizontal or vertical endpoints so same-row / same-col edges
  // render as a clean straight line instead of having a tiny 2-12px orthogonal jog.
  if (sourceIsHoriz && targetIsHoriz && Math.abs(srcPt.y - tgtPt.y) <= 12) {
    const tSize = targetNode ? getVisualSize(targetNode) : null;
    const withinTargetY =
      !targetNode ||
      !tSize ||
      (srcPt.y >= targetNode.position.y + 6 &&
        srcPt.y <= targetNode.position.y + tSize.height - 6);
    if (withinTargetY) {
      tgtPt.y = srcPt.y;
      tEntry.y = sExit.y;
    }
  } else if (!sourceIsHoriz && !targetIsHoriz && Math.abs(srcPt.x - tgtPt.x) <= 12) {
    const tSize = targetNode ? getVisualSize(targetNode) : null;
    const withinTargetX =
      !targetNode ||
      !tSize ||
      (srcPt.x >= targetNode.position.x + 6 &&
        srcPt.x <= targetNode.position.x + tSize.width - 6);
    if (withinTargetX) {
      tgtPt.x = srcPt.x;
      tEntry.x = sExit.x;
    }
  }

  const excludeIds = new Set<string>();
  if (sourceNode) excludeIds.add(sourceNode.id);
  if (targetNode) excludeIds.add(targetNode.id);
  if (allNodes) {
    for (const n of allNodes) {
      if (sourceNode && (isContainerOf(n, sourceNode) || isContainerOf(sourceNode, n))) {
        excludeIds.add(n.id);
      }
      if (targetNode && (isContainerOf(n, targetNode) || isContainerOf(targetNode, n))) {
        excludeIds.add(n.id);
      }
    }
  }

  if (sourceIsHoriz && targetIsHoriz) {
    routeBothHorizontal(
      points,
      sExit,
      tEntry,
      parallelOffset,
      allNodes,
      excludeIds,
      channelOffset,
    );
  } else if (!sourceIsHoriz && !targetIsHoriz) {
    routeBothVertical(
      points,
      sExit,
      tEntry,
      parallelOffset,
      allNodes,
      excludeIds,
      channelOffset,
    );
  } else if (!sourceIsHoriz && targetIsHoriz) {
    routeVerticalToHorizontal(
      points,
      sExit,
      tEntry,
      sourceAnchor,
      sBounds,
      tBounds,
      PAD,
      allNodes,
      excludeIds,
      channelOffset,
    );
  } else {
    routeHorizontalToVertical(
      points,
      sExit,
      tEntry,
      sourceAnchor,
      sBounds,
      tBounds,
      PAD,
      allNodes,
      excludeIds,
      channelOffset,
    );
  }

  points.push(tEntry, tgtPt);
  return deduplicatePoints(points);
}

// --- Internal routing strategies ---

function routeBothHorizontal(
  points: Position[],
  sExit: Position,
  tEntry: Position,
  parallelOffset: number = 0,
  allNodes?: DiagramNode[],
  excludeIds?: Set<string>,
  channelOffset: number = 0,
) {
  if (Math.abs(sExit.y - tEntry.y) < 3) return; // Same Y — straight
  const effectiveOffset =
    channelOffset !== 0 ? channelOffset : parallelOffset * 0.7;
  let midX = (sExit.x + tEntry.x) / 2 + effectiveOffset;

  // Check obstacle collision on vertical segment
  if (allNodes && allNodes.length > 0) {
    const minY = Math.min(sExit.y, tEntry.y) - 4;
    const maxY = Math.max(sExit.y, tEntry.y) + 4;
    const obstacles = allNodes.filter((n) => {
      if (excludeIds && excludeIds.has(n.id)) return false;
      const b = getNodeBounds(n, 8);
      return b.top < maxY && b.bottom > minY && b.left <= midX && b.right >= midX;
    });

    if (obstacles.length > 0) {
      const obsLeft = Math.min(
        ...obstacles.map((o) => getNodeBounds(o, 16).left),
      );
      const obsRight = Math.max(
        ...obstacles.map((o) => getNodeBounds(o, 16).right),
      );
      const candLeft = obsLeft - 16;
      const candRight = obsRight + 16;
      const distLeft = Math.abs(candLeft - midX);
      const distRight = Math.abs(candRight - midX);
      midX = distLeft <= distRight ? candLeft : candRight;
    }
  }

  points.push({ x: midX, y: sExit.y });
  points.push({ x: midX, y: tEntry.y });
}

function routeBothVertical(
  points: Position[],
  sExit: Position,
  tEntry: Position,
  parallelOffset: number = 0,
  allNodes?: DiagramNode[],
  excludeIds?: Set<string>,
  channelOffset: number = 0,
) {
  if (Math.abs(sExit.x - tEntry.x) < 3) return; // Same X — straight
  const effectiveOffset =
    channelOffset !== 0 ? channelOffset : parallelOffset * 0.7;
  let midY = (sExit.y + tEntry.y) / 2 + effectiveOffset;

  // Check obstacle collision on horizontal segment
  if (allNodes && allNodes.length > 0) {
    const minX = Math.min(sExit.x, tEntry.x) - 4;
    const maxX = Math.max(sExit.x, tEntry.x) + 4;
    const obstacles = allNodes.filter((n) => {
      if (excludeIds && excludeIds.has(n.id)) return false;
      const b = getNodeBounds(n, 8);
      return b.left < maxX && b.right > minX && b.top <= midY && b.bottom >= midY;
    });

    if (obstacles.length > 0) {
      const obsTop = Math.min(
        ...obstacles.map((o) => getNodeBounds(o, 16).top),
      );
      const obsBottom = Math.max(
        ...obstacles.map((o) => getNodeBounds(o, 16).bottom),
      );
      const candTop = obsTop - 16;
      const candBottom = obsBottom + 16;
      const distTop = Math.abs(candTop - midY);
      const distBottom = Math.abs(candBottom - midY);
      midY = distTop <= distBottom ? candTop : candBottom;
    }
  }

  points.push({ x: sExit.x, y: midY });
  points.push({ x: tEntry.x, y: midY });
}

function routeVerticalToHorizontal(
  points: Position[],
  sExit: Position,
  tEntry: Position,
  sourceAnchor: string | undefined,
  sBounds: ReturnType<typeof getNodeBounds> | null,
  tBounds: ReturnType<typeof getNodeBounds> | null,
  pad: number,
  allNodes?: DiagramNode[],
  excludeIds?: Set<string>,
  channelOffset: number = 0,
) {
  const goingDown = sourceAnchor === "bottom";
  const cornerL: Position = { x: sExit.x, y: tEntry.y };
  const canL = goingDown ? tEntry.y >= sExit.y : tEntry.y <= sExit.y;
  let cornerClear =
    (!sBounds || !pointInsideBounds(cornerL, sBounds)) &&
    (!tBounds || !pointInsideBounds(cornerL, tBounds));

  if (cornerClear && allNodes && allNodes.length > 0) {
    for (const n of allNodes) {
      if (excludeIds && excludeIds.has(n.id)) continue;
      const b = getNodeBounds(n, 8);
      if (lineIntersectsBox(sExit, cornerL, b) || lineIntersectsBox(cornerL, tEntry, b)) {
        cornerClear = false;
        break;
      }
    }
  }

  if (canL && cornerClear) {
    points.push(cornerL);
  } else {
    const extendY =
      (goingDown
        ? Math.max(sBounds?.bottom ?? sExit.y, tBounds?.bottom ?? tEntry.y) + pad
        : Math.min(sBounds?.top ?? sExit.y, tBounds?.top ?? tEntry.y) - pad) +
      channelOffset;
    points.push({ x: sExit.x, y: extendY });
    points.push({ x: tEntry.x, y: extendY });
  }
}

function routeHorizontalToVertical(
  points: Position[],
  sExit: Position,
  tEntry: Position,
  sourceAnchor: string | undefined,
  sBounds: ReturnType<typeof getNodeBounds> | null,
  tBounds: ReturnType<typeof getNodeBounds> | null,
  pad: number,
  allNodes?: DiagramNode[],
  excludeIds?: Set<string>,
  channelOffset: number = 0,
) {
  const goingRight = sourceAnchor === "right";
  const cornerL: Position = { x: tEntry.x, y: sExit.y };
  const canL = goingRight ? tEntry.x >= sExit.x : tEntry.x <= sExit.x;
  let cornerClear =
    (!sBounds || !pointInsideBounds(cornerL, sBounds)) &&
    (!tBounds || !pointInsideBounds(cornerL, tBounds));

  if (cornerClear && allNodes && allNodes.length > 0) {
    for (const n of allNodes) {
      if (excludeIds && excludeIds.has(n.id)) continue;
      const b = getNodeBounds(n, 8);
      if (lineIntersectsBox(sExit, cornerL, b) || lineIntersectsBox(cornerL, tEntry, b)) {
        cornerClear = false;
        break;
      }
    }
  }

  if (canL && cornerClear) {
    points.push(cornerL);
  } else {
    const extendX =
      (goingRight
        ? Math.max(sBounds?.right ?? sExit.x, tBounds?.right ?? tEntry.x) + pad
        : Math.min(sBounds?.left ?? sExit.x, tBounds?.left ?? tEntry.x) - pad) +
      channelOffset;
    points.push({ x: extendX, y: sExit.y });
    points.push({ x: extendX, y: tEntry.y });
  }
}

/** Remove consecutive near-duplicate points from a path. */
function deduplicatePoints(points: Position[]): Position[] {
  if (points.length < 2) return points;
  const cleaned: Position[] = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const prev = cleaned[cleaned.length - 1];
    if (
      Math.abs(points[i].x - prev.x) > 1 ||
      Math.abs(points[i].y - prev.y) > 1
    ) {
      cleaned.push(points[i]);
    }
  }
  return cleaned.length >= 2 ? cleaned : [points[0], points[points.length - 1]];
}
