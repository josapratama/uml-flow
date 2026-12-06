import React, { useCallback, useState, useEffect, useRef } from "react";
import type { Diagram, DiagramNode, Position, DiagramType } from "@uml-editor/shared";
import type { CanvasTheme } from "../../hooks/useTheme";
import { type ResizeHandle, calculateResize } from "./nodes/ResizeHandles";
import { ArrowDefs } from "./edges/ArrowDefs";
import { Minimap } from "./Minimap";
import { AlignToolbar } from "./AlignToolbar";
import { CanvasSearchBar } from "./CanvasSearchBar";
import { CanvasControls } from "./CanvasControls";
import { CanvasEmptyState } from "./CanvasEmptyState";
import { AnnotationToolbar, type AnnotationTool } from "./AnnotationToolbar";
import { AnnotationLayer, type AnnotationStroke } from "./AnnotationLayer";
import { getAcademicMetadata } from "../../services/academic-metadata";
import { CanvasLayers } from "./CanvasLayers";
import { getVisualSize } from "./nodes/getVisualSize";
import { computeEdgeRoutingLayout } from "./utils/edgeRoutingLayout";
import { DIAGRAM_TYPES } from "../../data/starter-diagrams";
import { useCanvasState } from "./hooks/useCanvasState";
import { useCanvasHandlers } from "./hooks/useCanvasHandlers";
import { useCanvasZoom } from "./hooks/useCanvasZoom";
import { showToast } from "../ui/Toast";

interface CanvasProps {
  diagram: Diagram | null;
  onNodeMove: (nodeId: string, x: number, y: number) => void;
  onNodeResize?: (
    nodeId: string,
    x: number,
    y: number,
    width: number,
    height: number
  ) => void;
  onNodeSelect: (nodeId: string | null) => void;
  onEdgeSelect: (edgeId: string | null) => void;
  onEdgeShiftSelect?: (edgeId: string) => void;
  onEdgeWaypointMove: (
    edgeId: string,
    idx: number,
    x: number,
    y: number
  ) => void;
  onEdgeWaypointAdd: (edgeId: string, afterIdx: number, pt: Position) => void;
  onEdgeWaypointDelete?: (edgeId: string, waypointIndex: number) => void;
  onEdgeEndpointDrag?: (
    edgeId: string,
    end: "source" | "target",
    anchor: string
  ) => void;
  onEdgeReconnect?: (
    edgeId: string,
    end: "source" | "target",
    newNodeId: string,
    anchorSide?: string
  ) => void;
  onAddEdge: (
    sourceId: string,
    targetId: string,
    type: string,
    sourceAnchor?: string,
    targetAnchor?: string
  ) => void;
  onMultiNodeMove?: (nodeIds: string[], dx: number, dy: number) => void;
  onDragStart?: () => void;
  onDragEnd?: () => void;
  onNodeRename: (nodeId: string, newName: string) => void;
  onNodeLiveRename?: (nodeId: string, newName: string) => void;
  onParticipantMove?: (id: string, x: number) => void;
  onParticipantRename?: (id: string, name: string) => void;
  onSwimlaneRename?: (index: number, newName: string) => void;
  onSwimlaneAdd?: (name?: string) => void;
  onSwimlaneDelete?: (index: number) => void;
  onMessageEdit?: (id: string, label: string) => void;
  onMessageDelete?: (id: string) => void;
  onMessageReorder?: (id: string, newOrder: number) => void;
  onAddMessage?: (
    from: string,
    to: string,
    label: string,
    type: string
  ) => void;
  onEdgeLabelEdit?: (edgeId: string, label: string) => void;
  onEdgeLabelMove?: (edgeId: string, offsetX: number, offsetY: number) => void;
  onAlignNodes?: (
    nodeIds: string[],
    alignment: "left" | "center" | "right" | "top" | "middle" | "bottom"
  ) => void;
  onDistributeNodes?: (
    nodeIds: string[],
    direction: "horizontal" | "vertical"
  ) => void;
  selectedNodeId: string | null;
  remoteNodeSelections?: Record<string, { name: string; color: string }>;
  remoteCursors?: Record<string, { peerId: string; name: string; color: string; x: number; y: number }>;
  onCursorMove?: (x: number, y: number) => void;
  selectedEdgeId: string | null;
  selectedEdgeIds?: Set<string>;
  canvasTheme: CanvasTheme;
  snapEnabled: boolean;
  edgeRouting?: "straight" | "orthogonal" | "curved";
  onEdgeRoutingToggle?: () => void;
  layoutDirection?: "TB" | "LR";
  onToggleLayoutDirection?: () => void;
  activeEdgeTool?: string | null;
  onQuickAddNode?: (
    sourceNodeId: string,
    direction?: "right" | "bottom" | "left" | "top"
  ) => void;
  onCreateNewDiagram?: (type: DiagramType) => void;
  onCopyPNG?: () => void;
  onAutoRepair?: () => void;
  onDeleteNode?: (nodeId: string) => void;
  onDeleteEdge?: (edgeId: string) => void;
  onDuplicateNode?: (nodeId: string) => string | null;
  onDuplicateNodes?: (nodeIds: string[]) => string[];
  canvasSketchMode?: boolean;
  onToggleSketchMode?: () => void;
  onOpenShortcuts?: () => void;
  onOpenLinkedDiagram?: (diagramId: string) => void;
  subDiagramBreadcrumb?: Array<{ id: string; name: string }>;
  onBreadcrumbBack?: (diagramId: string) => void;
  onContextMenu?: (
    e: React.MouseEvent,
    target: {
      type: "canvas" | "node" | "edge";
      id?: string;
      worldPos: Position;
      multiNodeIds?: string[];
    }
  ) => void;
}

export function Canvas({
  diagram,
  onNodeMove,
  onNodeResize,
  onNodeSelect,
  onEdgeSelect,
  onEdgeShiftSelect,
  onEdgeWaypointMove,
  onEdgeWaypointAdd: _onEdgeWaypointAdd,
  onEdgeWaypointDelete,
  onEdgeEndpointDrag,
  onEdgeReconnect,
  onMultiNodeMove,
  onDragStart,
  onDragEnd,
  onNodeRename,
  onNodeLiveRename,
  onParticipantMove,
  onParticipantRename,
  onSwimlaneRename,
  onSwimlaneAdd,
  onSwimlaneDelete,
  onMessageEdit,
  onMessageDelete,
  onMessageReorder,
  onAddMessage,
  onAddEdge,
  onEdgeLabelEdit,
  onEdgeLabelMove,
  onAlignNodes,
  onDistributeNodes,
  selectedNodeId,
  remoteNodeSelections,
  remoteCursors,
  onCursorMove,
  selectedEdgeId,
  selectedEdgeIds,
  canvasTheme,
  snapEnabled,
  edgeRouting,
  onEdgeRoutingToggle,
  layoutDirection,
  onToggleLayoutDirection,
  activeEdgeTool,
  onQuickAddNode,
  onCreateNewDiagram,
  onCopyPNG,
  onAutoRepair,
  onDeleteNode,
  onDeleteEdge,
  onDuplicateNode,
  onDuplicateNodes,
  canvasSketchMode = false,
  onToggleSketchMode,
  onOpenShortcuts,
  onOpenLinkedDiagram,
  subDiagramBreadcrumb,
  onBreadcrumbBack,
  onContextMenu,
}: CanvasProps) {
  const [isPresentationMode, setIsPresentationMode] = useState(false);
  const [followingPeerId, setFollowingPeerId] = useState<string | null>(null);
  // --- Watermark State ---
  const [showWatermark, setShowWatermark] = useState<boolean>(() => {
    try {
      return localStorage.getItem("uml_canvas_watermark") === "true";
    } catch {
      return false;
    }
  });

  const handleToggleWatermark = useCallback(() => {
    setShowWatermark((v) => {
      const next = !v;
      try {
        localStorage.setItem("uml_canvas_watermark", String(next));
      } catch { }
      return next;
    });
  }, []);

  // --- State ---
  const state = useCanvasState();
  const {
    svgRef,
    view,
    setView,
    drag: _drag,
    setDrag,
    pan,
    setPan,
    editingNodeId,
    setEditingNodeId,
    editingEdgeId,
    setEditingEdgeId,
    editingEdgePos,
    setEditingEdgePos,
    alignmentGuides,
    setAlignmentGuides,
    connecting,
    setConnecting,
    reconnecting,
    setReconnecting,
    multiSelected,
    setMultiSelected,
    prevDx,
    prevDy,
    marquee,
    setMarquee,
    hoveredNodeId,
    setHoveredNodeId,
  } = state;

  useEffect(() => {
    if (!followingPeerId || !remoteCursors) return;
    const cur = remoteCursors[followingPeerId];
    if (!cur || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    setView((prev) => ({
      ...prev,
      offsetX: rect.width / 2 - cur.x * prev.scale,
      offsetY: rect.height / 2 - cur.y * prev.scale,
    }));
  }, [followingPeerId, remoteCursors, svgRef, setView]);

  const screenToWorld = useCallback(
    (clientX: number, clientY: number): Position => {
      const rect = svgRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      return {
        x: Math.round((clientX - rect.left - view.offsetX) / view.scale),
        y: Math.round((clientY - rect.top - view.offsetY) / view.scale),
      };
    },
    [svgRef, view]
  );

  // --- Handlers ---
  const { handleMouseDown, handleMouseMove, handleMouseUp, handleWheel } =
    useCanvasHandlers({
      svgRef,
      view,
      setView,
      drag: _drag,
      setDrag,
      setAlignmentGuides,
      pan,
      setPan,
      connecting,
      setConnecting,
      reconnecting,
      setReconnecting,
      marquee,
      setMarquee,
      multiSelected,
      setMultiSelected,
      prevDx,
      prevDy,
      setEditingNodeId,
      diagram,
      snapEnabled,
      onNodeMove,
      onNodeSelect,
      onEdgeSelect,
      onEdgeWaypointMove,
      onMultiNodeMove,
      onDragStart,
      onDragEnd,
      onAddEdge,
      onEdgeReconnect,
      activeEdgeTool,
    });

  // --- Touch Gesture State (Pinch-to-zoom & Touch-pan) ---
  const touchStateRef = useRef<{
    lastDist: number;
    lastCenter: { x: number; y: number };
  } | null>(null);

  const handleTouchStart = useCallback((e: React.TouchEvent<SVGSVGElement>) => {
    if (e.touches.length === 2) {
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
      const center = {
        x: (t1.clientX + t2.clientX) / 2,
        y: (t1.clientY + t2.clientY) / 2,
      };
      touchStateRef.current = { lastDist: dist, lastCenter: center };
    } else {
      touchStateRef.current = null;
    }
  }, []);

  const handleTouchMove = useCallback(
    (e: React.TouchEvent<SVGSVGElement>) => {
      if (e.touches.length === 2 && touchStateRef.current) {
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        const dist = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
        const center = {
          x: (t1.clientX + t2.clientX) / 2,
          y: (t1.clientY + t2.clientY) / 2,
        };

        const scaleFactor = dist / (touchStateRef.current.lastDist || dist);
        const dx = center.x - touchStateRef.current.lastCenter.x;
        const dy = center.y - touchStateRef.current.lastCenter.y;

        const svgEl = svgRef.current;
        if (svgEl) {
          const rect = svgEl.getBoundingClientRect();
          const cursorX = center.x - rect.left;
          const cursorY = center.y - rect.top;

          setView((prev) => {
            const nextScale = Math.min(3, Math.max(0.2, prev.scale * scaleFactor));
            const actualFactor = nextScale / prev.scale;
            return {
              scale: nextScale,
              offsetX: cursorX - (cursorX - prev.offsetX) * actualFactor + dx,
              offsetY: cursorY - (cursorY - prev.offsetY) * actualFactor + dy,
            };
          });
        }

        touchStateRef.current = { lastDist: dist, lastCenter: center };
      }
    },
    [svgRef, setView]
  );

  const handleTouchEnd = useCallback(() => {
    touchStateRef.current = null;
  }, []);

  // --- Zoom ---
  const { zoomIn, zoomOut, zoomReset, zoomToFit, zoomToSelection } = useCanvasZoom(
    svgRef,
    view,
    setView,
    diagram
  );

  // --- Search state & Ctrl+F shortcut ---
  const [showSearch, setShowSearch] = useState(false);

  // --- Freehand Annotation Layer state ---
  const [isAnnotating, setIsAnnotating] = useState(false);
  const [annotationTool, setAnnotationTool] = useState<AnnotationTool>("pen");
  const [annotationColor, setAnnotationColor] = useState("#ef4444");
  const [strokes, setStrokes] = useState<AnnotationStroke[]>([]);

  // --- Clipboard for Canvas Nodes ---
  const nodeClipboardRef = useRef<string[]>([]);

  // 1-Click Copy SVG Vector to Clipboard
  const handleCopySVG = useCallback(async () => {
    if (!svgRef.current) return;
    try {
      const { getFullDiagramSVG } = await import("../../services/export-png");
      const svgString = getFullDiagramSVG(svgRef.current);
      await navigator.clipboard.writeText(svgString);
      showToast("Vektor SVG disalin ke clipboard! Siap di-paste ke Figma/Notion/GitHub", "success");
    } catch {
      showToast("Gagal menyalin SVG ke clipboard", "error");
    }
  }, [svgRef]);

  // Focus / Zoom to Selection
  const handleZoomToSelection = useCallback(() => {
    const targetIds =
      multiSelected.size > 0
        ? Array.from(multiSelected)
        : selectedNodeId
        ? [selectedNodeId]
        : [];
    if (targetIds.length > 0) {
      zoomToSelection(targetIds);
    }
  }, [multiSelected, selectedNodeId, zoomToSelection]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement;
      const isInput =
        activeEl &&
        (activeEl.tagName === "INPUT" ||
          activeEl.tagName === "TEXTAREA" ||
          (activeEl as HTMLElement).isContentEditable);

      if (isInput) return;

      const isMac = navigator.platform?.toUpperCase().indexOf("MAC") >= 0;
      const mod = isMac ? e.metaKey : e.ctrlKey;

      // Ctrl+Shift+C: 1-Click Copy PNG image to clipboard
      if (mod && e.shiftKey && e.key.toLowerCase() === "c") {
        e.preventDefault();
        onCopyPNG?.();
        return;
      }

      // ?: Open Keyboard Shortcuts cheat sheet modal
      if (e.key === "?" || (e.shiftKey && e.key === "/")) {
        e.preventDefault();
        onOpenShortcuts?.();
        return;
      }

      // Ctrl+F: Search Bar
      if (mod && e.key.toLowerCase() === "f") {
        e.preventDefault();
        setShowSearch((v) => !v);
        return;
      }

      // Ctrl+A: Select All Nodes
      if (mod && e.key.toLowerCase() === "a") {
        if (diagram && diagram.nodes && diagram.nodes.length > 0) {
          e.preventDefault();
          setMultiSelected(new Set(diagram.nodes.map((n) => n.id)));
          return;
        }
      }

      // Ctrl+C: Copy Selected Node(s)
      if (mod && e.key.toLowerCase() === "c") {
        const toCopy: string[] = [];
        if (multiSelected.size > 0) {
          toCopy.push(...Array.from(multiSelected));
        } else if (selectedNodeId) {
          toCopy.push(selectedNodeId);
        }
        if (toCopy.length > 0) {
          e.preventDefault();
          nodeClipboardRef.current = toCopy;
          showToast(
            toCopy.length === 1
              ? "1 node disalin ke clipboard"
              : `${toCopy.length} node disalin ke clipboard`,
            "info"
          );
          return;
        }
      }

      // Shift+F: Zoom to Selection
      if (e.key.toLowerCase() === "f" && e.shiftKey) {
        const targetIds =
          multiSelected.size > 0
            ? Array.from(multiSelected)
            : selectedNodeId
            ? [selectedNodeId]
            : [];
        if (targetIds.length > 0) {
          e.preventDefault();
          zoomToSelection(targetIds);
          showToast("Fokus ke area seleksi (Shift+F)", "info");
          return;
        }
      }

      // Arrow keys: Nudge selected node(s) (1px default, 10px with Shift)
      if (
        (e.key === "ArrowUp" ||
          e.key === "ArrowDown" ||
          e.key === "ArrowLeft" ||
          e.key === "ArrowRight")
      ) {
        const step = e.shiftKey ? 10 : 1;
        let dx = 0;
        let dy = 0;
        if (e.key === "ArrowUp") dy = -step;
        if (e.key === "ArrowDown") dy = step;
        if (e.key === "ArrowLeft") dx = -step;
        if (e.key === "ArrowRight") dx = step;

        if (multiSelected.size > 0 && onMultiNodeMove) {
          e.preventDefault();
          onMultiNodeMove(Array.from(multiSelected), dx, dy);
          return;
        } else if (selectedNodeId && onMultiNodeMove) {
          e.preventDefault();
          onMultiNodeMove([selectedNodeId], dx, dy);
          return;
        }
      }

      // Ctrl+V: Paste Copied Node(s)
      if (mod && e.key.toLowerCase() === "v") {
        if (nodeClipboardRef.current.length > 0 && (onDuplicateNodes || onDuplicateNode)) {
          e.preventDefault();
          let newIds: string[] = [];
          if (onDuplicateNodes && nodeClipboardRef.current.length > 1) {
            newIds = onDuplicateNodes(nodeClipboardRef.current);
          } else if (onDuplicateNode) {
            for (const id of nodeClipboardRef.current) {
              const newId = onDuplicateNode(id);
              if (newId) newIds.push(newId);
            }
          }
          if (newIds.length === 1) {
            onNodeSelect(newIds[0]);
            setMultiSelected(new Set());
          } else if (newIds.length > 1) {
            setMultiSelected(new Set(newIds));
            onNodeSelect(null);
          }
          showToast(
            newIds.length === 1
              ? "Node berhasil ditempel (Ctrl+V)"
              : `${newIds.length} node berhasil ditempel (Ctrl+V)`,
            "success"
          );
          return;
        }
      }

      // Ctrl+D: Instant Duplicate Selected Node(s)
      if (mod && e.key.toLowerCase() === "d") {
        const toDup: string[] = [];
        if (multiSelected.size > 0) {
          toDup.push(...Array.from(multiSelected));
        } else if (selectedNodeId) {
          toDup.push(selectedNodeId);
        }
        if (toDup.length > 0 && (onDuplicateNodes || onDuplicateNode)) {
          e.preventDefault();
          let newIds: string[] = [];
          if (onDuplicateNodes && toDup.length > 1) {
            newIds = onDuplicateNodes(toDup);
          } else if (onDuplicateNode) {
            for (const id of toDup) {
              const newId = onDuplicateNode(id);
              if (newId) newIds.push(newId);
            }
          }
          if (newIds.length === 1) {
            onNodeSelect(newIds[0]);
            setMultiSelected(new Set());
          } else if (newIds.length > 1) {
            setMultiSelected(new Set(newIds));
            onNodeSelect(null);
          }
          showToast(
            newIds.length === 1
              ? "Node diduplikasi (Ctrl+D)"
              : `${newIds.length} node diduplikasi (Ctrl+D)`,
            "success"
          );
          return;
        }
      }

      // Delete / Backspace: Delete selected node(s) or edge(s)
      if (e.key === "Delete" || e.key === "Backspace") {
        if (multiSelected.size > 0 && onDeleteNode) {
          e.preventDefault();
          const count = multiSelected.size;
          multiSelected.forEach((id) => onDeleteNode(id));
          setMultiSelected(new Set());
          onNodeSelect(null);
          showToast(`${count} node dihapus`, "info");
          return;
        } else if (selectedNodeId && onDeleteNode) {
          e.preventDefault();
          onDeleteNode(selectedNodeId);
          onNodeSelect(null);
          showToast("Node dihapus", "info");
          return;
        } else if (selectedEdgeId && onDeleteEdge) {
          e.preventDefault();
          onDeleteEdge(selectedEdgeId);
          onEdgeSelect(null);
          showToast("Relasi garis dihapus", "info");
          return;
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    diagram,
    multiSelected,
    selectedNodeId,
    selectedEdgeId,
    onDeleteNode,
    onDeleteEdge,
    onDuplicateNode,
    onDuplicateNodes,
    onMultiNodeMove,
    zoomToSelection,
    onNodeSelect,
    onEdgeSelect,
    setMultiSelected,
  ]);

  // Auto-fit diagram to canvas viewport when a diagram is loaded or changes
  const prevDiagramKey = useRef<string>("");
  useEffect(() => {
    if (!diagram) return;
    const key = `${diagram.name}_${diagram.type}_${diagram.nodes.length}_${diagram.participants?.length || 0}`;
    if (prevDiagramKey.current !== key) {
      prevDiagramKey.current = key;
      const t = setTimeout(() => {
        zoomToFit();
      }, 80);
      return () => clearTimeout(t);
    }
  }, [diagram, zoomToFit]);

  // --- Node interactions ---
  const startNodeDrag = useCallback(
    (nodeId: string, e: React.MouseEvent) => {
      e.stopPropagation();
      const node = diagram?.nodes.find((n) => n.id === nodeId);
      if (!node) return;
      if (e.shiftKey) {
        setMultiSelected((prev) => {
          const next = new Set(prev);
          if (next.has(nodeId)) next.delete(nodeId);
          else next.add(nodeId);
          return next;
        });
        return;
      }
      if (multiSelected.size > 0 && !multiSelected.has(nodeId)) {
        setMultiSelected(new Set());
      }
      setDrag({
        type: "node",
        id: nodeId,
        sx: e.clientX,
        sy: e.clientY,
        px: node.position.x,
        py: node.position.y,
      });
      onDragStart?.();
      onNodeSelect(nodeId);
      onEdgeSelect(null);
    },
    [diagram, onNodeSelect, onEdgeSelect, multiSelected, onDragStart, setDrag, setMultiSelected]
  );

  const handleAnchorMouseDown = useCallback(
    (nodeId: string, anchor: Position, side: string, e: React.MouseEvent) => {
      e.stopPropagation();
      setConnecting({
        sourceId: nodeId,
        sourceAnchorSide: side,
        from: anchor,
        to: anchor,
        modifiers: { shift: e.shiftKey, alt: e.altKey, ctrl: e.ctrlKey },
      });
    },
    [setConnecting]
  );

  // --- Resize ---
  const resizeRef = useRef<{
    nodeId: string;
    handle: ResizeHandle;
    startX: number;
    startY: number;
    origPos: Position;
    origSize: { width: number; height: number };
  } | null>(null);

  const handleResizeStart = useCallback(
    (nodeId: string, handle: ResizeHandle, e: React.MouseEvent) => {
      e.stopPropagation();
      const node = diagram?.nodes.find((n) => n.id === nodeId);
      if (!node) return;
      onDragStart?.();
      resizeRef.current = {
        nodeId,
        handle,
        startX: e.clientX,
        startY: e.clientY,
        origPos: { ...node.position },
        origSize: { ...node.size },
      };
      const onMove = (ev: MouseEvent) => {
        if (!resizeRef.current || !onNodeResize) return;
        const dx = (ev.clientX - resizeRef.current.startX) / view.scale;
        const dy = (ev.clientY - resizeRef.current.startY) / view.scale;
        const result = calculateResize(
          resizeRef.current.handle,
          resizeRef.current.origPos,
          resizeRef.current.origSize,
          dx,
          dy
        );
        onNodeResize(
          resizeRef.current.nodeId,
          result.position.x,
          result.position.y,
          result.size.width,
          result.size.height
        );
      };
      const onUp = () => {
        resizeRef.current = null;
        onDragEnd?.();
        window.removeEventListener("mousemove", onMove);
        window.removeEventListener("mouseup", onUp);
      };
      window.addEventListener("mousemove", onMove);
      window.addEventListener("mouseup", onUp);
    },
    [diagram, view.scale, onNodeResize, onDragStart, onDragEnd]
  );

  const startWpDrag = useCallback(
    (edgeId: string, idx: number, pt: Position, e: React.MouseEvent) => {
      e.stopPropagation();
      onDragStart?.();
      setDrag({
        type: "waypoint",
        id: edgeId,
        wpIdx: idx,
        sx: e.clientX,
        sy: e.clientY,
        px: pt.x,
        py: pt.y,
      });
    },
    [onDragStart, setDrag]
  );

  // --- Empty state ---
  if (!diagram) {
    return (
      <CanvasEmptyState
        canvasTheme={canvasTheme}
        onCreateNewDiagram={onCreateNewDiagram}
      />
    );
  }

  const isOrthogonal = (edgeRouting || "straight") === "orthogonal";
  const edgeLayout = computeEdgeRoutingLayout(
    diagram.edges,
    diagram.nodes,
    isOrthogonal
  );


  return (
    <div className="w-full h-full relative">
      {/* Zoom, Copy, Search & Watermark controls */}
      <CanvasControls
        canvasTheme={canvasTheme}
        scale={view.scale}
        showSearch={showSearch}
        onToggleSearch={() => setShowSearch((v) => !v)}
        onZoomIn={zoomIn}
        onZoomOut={zoomOut}
        onZoomReset={zoomReset}
        onZoomToFit={zoomToFit}
        edgeRouting={edgeRouting}
        onEdgeRoutingToggle={onEdgeRoutingToggle}
        layoutDirection={layoutDirection}
        onToggleLayoutDirection={onToggleLayoutDirection}
        onCopyPNG={onCopyPNG}
        onCopySVG={handleCopySVG}
        onZoomToSelection={handleZoomToSelection}
        hasSelection={multiSelected.size > 0 || !!selectedNodeId}
        showWatermark={showWatermark}
        onToggleWatermark={handleToggleWatermark}
        isAnnotating={isAnnotating}
        onToggleAnnotation={() => setIsAnnotating((v) => !v)}
        isSketchMode={canvasSketchMode}
        onToggleSketchMode={onToggleSketchMode}
        isPresentationMode={isPresentationMode}
        onTogglePresentationMode={() => setIsPresentationMode((v) => !v)}
        onOpenShortcuts={onOpenShortcuts}
      />

      {/* Floating Sub-Diagram Breadcrumb Bar */}
      {subDiagramBreadcrumb && subDiagramBreadcrumb.length > 0 && onBreadcrumbBack && (
        <div
          className={`absolute top-3 left-3 flex items-center gap-1.5 rounded-xl px-3 py-1.5 shadow-lg backdrop-blur-md z-10 border text-xs ${
            canvasTheme === "dark"
              ? "bg-surface-2/90 border-border/80 text-text"
              : "bg-white/90 border-slate-200 text-slate-700"
          }`}
        >
          <button
            type="button"
            onClick={() =>
              onBreadcrumbBack(subDiagramBreadcrumb[subDiagramBreadcrumb.length - 1].id)
            }
            className="px-2 py-0.5 rounded bg-accent/15 text-accent font-semibold hover:bg-accent/25 transition-colors"
          >
            ← Kembali
          </button>
          <div className="flex items-center gap-1 text-[11px] text-text-muted max-w-[260px] truncate">
            {subDiagramBreadcrumb.map((item) => (
              <React.Fragment key={item.id}>
                <button
                  type="button"
                  onClick={() => onBreadcrumbBack(item.id)}
                  className="hover:text-accent truncate"
                >
                  {item.name}
                </button>
                <span>›</span>
              </React.Fragment>
            ))}
            <span className="font-semibold text-text truncate">{diagram.name}</span>
          </div>
        </div>
      )}

      {/* Live Collaboration Peer Follow Bar */}
      {remoteCursors && Object.keys(remoteCursors).length > 0 && (
        <div
          className={`absolute top-14 right-3 flex items-center gap-1.5 rounded-xl px-2.5 py-1 shadow-lg backdrop-blur-md z-10 border text-[11px] ${
            canvasTheme === "dark"
              ? "bg-surface-2/90 border-border/80 text-text"
              : "bg-white/90 border-slate-200 text-slate-700"
          }`}
        >
          <span className="text-[10px] text-text-muted">👥</span>
          {Object.values(remoteCursors).map((cur) => {
            const isFollowing = followingPeerId === cur.peerId;
            return (
              <button
                key={cur.peerId}
                type="button"
                onClick={() => setFollowingPeerId(isFollowing ? null : cur.peerId)}
                className={`px-2 py-0.5 rounded-full font-medium transition-all flex items-center gap-1 ${
                  isFollowing ? "ring-2 ring-accent text-white" : "opacity-85 hover:opacity-100 text-white"
                }`}
                style={{ backgroundColor: cur.color }}
                title={isFollowing ? "Berhenti mengikuti" : `Ikuti viewport ${cur.name}`}
              >
                <span>{isFollowing ? "👁️" : ""}</span>
                <span>{cur.name}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Quick button to add first swimlane on empty Activity Diagrams */}
      {diagram.type === "activity" &&
        (!diagram.swimlanes || diagram.swimlanes.length === 0) &&
        onSwimlaneAdd && (
          <button
            type="button"
            onClick={() => onSwimlaneAdd("Swimlane 1")}
            className={`absolute top-3 left-3 z-10 px-3 py-1.5 rounded-xl text-xs font-medium shadow-lg backdrop-blur-md border transition-colors ${
              canvasTheme === "dark"
                ? "bg-surface-2/90 border-border text-text hover:border-accent hover:text-accent"
                : "bg-white/90 border-slate-200 text-slate-700 hover:border-accent hover:text-accent"
            }`}
          >
            + Tambah Swimlane
          </button>
        )}

      {/* Interactive Presentation / Walkthrough Card */}
      {isPresentationMode && (
        <div
          className={`absolute bottom-3 left-3 max-w-sm rounded-xl p-3.5 shadow-xl backdrop-blur-md z-20 border transition-all ${
            canvasTheme === "dark"
              ? "bg-surface-2/95 border-border text-text"
              : "bg-white/95 border-slate-200 text-slate-800"
          }`}
        >
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-accent">
              🎯 Walkthrough Presentasi
            </span>
            <button
              type="button"
              onClick={() => setIsPresentationMode(false)}
              className="text-xs text-text-muted hover:text-text"
            >
              ✕
            </button>
          </div>
          {(() => {
            const activeNode = diagram.nodes.find((n) => n.id === selectedNodeId);
            if (!activeNode) {
              return (
                <p className="text-xs text-text-muted">
                  Klik salah satu Actor, Use Case, atau Node di kanvas untuk menyorot alur relasinya.
                </p>
              );
            }
            const connectedEdges = diagram.edges.filter(
              (e) => e.source === activeNode.id || e.target === activeNode.id,
            );
            const getNodeName = (id: string) =>
              diagram.nodes.find((n) => n.id === id)?.name || id;
            const linkedId = (activeNode as any).linkedDiagramId;
            return (
              <div className="space-y-2">
                <div>
                  <div className="text-[10px] text-text-muted uppercase">
                    {activeNode.type}
                  </div>
                  <div className="text-sm font-bold leading-snug">
                    {activeNode.name}
                  </div>
                </div>
                {connectedEdges.length > 0 && (
                  <div className="max-h-36 overflow-y-auto space-y-1 text-[11px] border-t border-border/60 pt-1.5">
                    {connectedEdges.map((e) => {
                      const isOut = e.source === activeNode.id;
                      const otherId = isOut ? e.target : e.source;
                      const badge =
                        e.type === "include"
                          ? "«include»"
                          : e.type === "extend"
                            ? "«extend»"
                            : e.label?.text || e.type;
                      return (
                        <button
                          key={e.id}
                          type="button"
                          onClick={() => {
                            onNodeSelect(otherId);
                            zoomToSelection([otherId]);
                          }}
                          className="w-full text-left px-2 py-1 rounded hover:bg-surface-3/70 flex items-center justify-between gap-2 transition-colors"
                        >
                          <span className="truncate">
                            {isOut ? "→" : "←"}{" "}
                            <span className="font-medium">
                              {getNodeName(otherId)}
                            </span>
                          </span>
                          <span className="text-[10px] text-accent shrink-0">
                            {badge}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
                <div className="flex items-center gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => zoomToSelection([activeNode.id])}
                    className="flex-1 py-1 text-[11px] rounded border border-border hover:border-accent hover:text-accent transition-colors"
                  >
                    🔍 Fokus Node
                  </button>
                  {linkedId && onOpenLinkedDiagram && (
                    <button
                      type="button"
                      onClick={() => onOpenLinkedDiagram(linkedId)}
                      className="flex-1 py-1 text-[11px] rounded bg-accent text-white hover:opacity-90 transition-opacity"
                    >
                      ↗ Buka Sub-Diagram
                    </button>
                  )}
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* Floating Freehand Annotation Toolbar */}
      {isAnnotating && (
        <AnnotationToolbar
          activeTool={annotationTool}
          onChangeTool={setAnnotationTool}
          activeColor={annotationColor}
          onChangeColor={setAnnotationColor}
          strokeCount={strokes.length}
          onUndoStroke={() => setStrokes((prev) => prev.slice(0, -1))}
          onClearAll={() => setStrokes([])}
          onClose={() => setIsAnnotating(false)}
        />
      )}

      {/* Canvas Info / Watermark Badge */}
      {showWatermark && (
        <div
          className={`absolute bottom-3 left-3 flex items-center gap-2 rounded-xl px-3 py-1.5 shadow-lg backdrop-blur-md z-10 border transition-all ${canvasTheme === "dark"
            ? "bg-surface-2/90 border-border/80 text-text"
            : "bg-white/90 border-slate-200 text-slate-800"
            }`}
        >
          <span className="text-base">
            {getAcademicMetadata().enabled ? "🎓" : DIAGRAM_TYPES.find((d) => d.id === diagram.type)?.icon || "📐"}
          </span>
          <div className="flex flex-col min-w-0">
            <div className="text-xs font-bold truncate max-w-[260px]">
              {getAcademicMetadata().enabled && getAcademicMetadata().authorName
                ? `${getAcademicMetadata().documentChapter || "BAB III"} · ${getAcademicMetadata().authorName} (${getAcademicMetadata().studentId || "NIM"})`
                : diagram.name || "Diagram"}
            </div>
            <div className="text-[10px] text-text-muted flex items-center gap-1">
              <span>
                {getAcademicMetadata().enabled && getAcademicMetadata().institution
                  ? `${getAcademicMetadata().programStudy} · ${getAcademicMetadata().institution}`
                  : DIAGRAM_TYPES.find((d) => d.id === diagram.type)?.label || diagram.type}
              </span>
              <span>·</span>
              <span className="font-semibold text-accent">UML Flow</span>
            </div>
          </div>
        </div>
      )}

      {/* Floating Canvas Search Bar */}
      <CanvasSearchBar
        isOpen={showSearch}
        onClose={() => setShowSearch(false)}
        diagram={diagram}
        onSelectNode={onNodeSelect}
        onFocusNode={(id) => zoomToSelection([id])}
      />

      {/* Minimap */}
      {(diagram.nodes.length > 3 ||
        (diagram.participants?.length ?? 0) > 2) && (
          <div className="hidden md:block">
            <Minimap
              diagram={diagram}
              viewOffsetX={view.offsetX}
              viewOffsetY={view.offsetY}
              viewScale={view.scale}
              containerWidth={svgRef.current?.clientWidth || 800}
              containerHeight={svgRef.current?.clientHeight || 600}
              theme={canvasTheme}
              onPanTo={(worldX, worldY) => {
                const w = svgRef.current?.clientWidth || 800;
                const h = svgRef.current?.clientHeight || 600;
                setView((v) => ({
                  ...v,
                  offsetX: w / 2 - worldX * v.scale,
                  offsetY: h / 2 - worldY * v.scale,
                }));
              }}
              onZoomToFit={zoomToFit}
            />
          </div>
        )}

      {/* Align toolbar for multi-select */}
      {multiSelected.size >= 2 && onAlignNodes && onDistributeNodes && (
        <AlignToolbar
          nodeCount={multiSelected.size}
          onAlign={(a) => onAlignNodes([...multiSelected], a)}
          onDistribute={(d) => onDistributeNodes([...multiSelected], d)}
        />
      )}

      <svg
        ref={svgRef}
        className="w-full h-full canvas-svg-element"
        style={{
          backgroundColor: canvasTheme === "dark" ? "#12121f" : "#f8fafc",
          touchAction: "none",
        }}
        onMouseDown={handleMouseDown}
        onMouseMove={(e) => {
          handleMouseMove(e);
          if (onCursorMove) {
            const pt = screenToWorld(e.clientX, e.clientY);
            onCursorMove(pt.x, pt.y);
          }
        }}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        onContextMenu={(e) => {
          e.preventDefault();
          const pt = screenToWorld(e.clientX, e.clientY);
          onContextMenu?.(e, {
            type: "canvas",
            worldPos: pt,
          });
        }}
      >
        <defs>
          <pattern
            id="canvas-grid"
            width="20"
            height="20"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 20 0 L 0 0 0 20"
              fill="none"
              stroke={
                canvasTheme === "dark"
                  ? snapEnabled
                    ? "#282846"
                    : "#1c1c2e"
                  : snapEnabled
                    ? "#cbd5e1"
                    : "#e9edf3"
              }
              strokeWidth={snapEnabled ? "0.6" : "0.35"}
            />
            {snapEnabled && (
              <circle
                cx="0"
                cy="0"
                r="1"
                fill={canvasTheme === "dark" ? "#6366f1" : "#94a3b8"}
                opacity="0.6"
              />
            )}
          </pattern>
          <ArrowDefs theme={canvasTheme} />
          <filter id="sketch-filter" x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="3" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.5" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>

        <g
          transform={`translate(${view.offsetX},${view.offsetY}) scale(${view.scale})`}
          filter={canvasSketchMode ? "url(#sketch-filter)" : undefined}
          style={canvasSketchMode ? { fontFamily: "'Comic Neue', 'Caveat', 'Comic Sans MS', cursive, sans-serif" } : undefined}
        >
          {/* World Grid Layer - Aligned 100% pixel-perfect to world coordinates */}
          <rect
            x={-100000}
            y={-100000}
            width={200000}
            height={200000}
            fill="url(#canvas-grid)"
            pointerEvents="none"
          />

          {/* Marquee Selection Rectangle in World Coordinates */}
          {marquee && Math.abs(marquee.endX - marquee.startX) > 2 && (
            <rect
              x={Math.min(marquee.startX, marquee.endX)}
              y={Math.min(marquee.startY, marquee.endY)}
              width={Math.abs(marquee.endX - marquee.startX)}
              height={Math.abs(marquee.endY - marquee.startY)}
              fill="rgba(99, 102, 241, 0.08)"
              stroke="#6366f1"
              strokeWidth={1 / view.scale}
              strokeDasharray={`${4 / view.scale},${3 / view.scale}`}
              rx={2 / view.scale}
              pointerEvents="none"
            />
          )}

          {/* Magnetic Snap Guidelines during Node Drag */}
          {snapEnabled && _drag && _drag.type === "node" && (() => {
            const draggedNode = diagram?.nodes.find((n) => n.id === _drag.id);
            if (!draggedNode) return null;
            const vs = getVisualSize(draggedNode);
            const nx = draggedNode.position.x;
            const ny = draggedNode.position.y;
            return (
              <g className="pointer-events-none" opacity="0.85">
                {/* Horizontal Guide across snapped Y */}
                <line
                  x1={nx - 2000}
                  y1={ny}
                  x2={nx + vs.width + 2000}
                  y2={ny}
                  stroke="#6366f1"
                  strokeWidth={1 / view.scale}
                  strokeDasharray={`${4 / view.scale},${3 / view.scale}`}
                />
                {/* Vertical Guide across snapped X */}
                <line
                  x1={nx}
                  y1={ny - 2000}
                  x2={nx}
                  y2={ny + vs.height + 2000}
                  stroke="#6366f1"
                  strokeWidth={1 / view.scale}
                  strokeDasharray={`${4 / view.scale},${3 / view.scale}`}
                />
                {/* Snapped Coordinate Badge */}
                <g transform={`translate(${nx}, ${ny - 18 / view.scale}) scale(${1 / view.scale})`}>
                  <rect
                    x={0}
                    y={-12}
                    width={112}
                    height={16}
                    rx={4}
                    fill={canvasTheme === "dark" ? "#1e1e38" : "#ffffff"}
                    stroke="#6366f1"
                    strokeWidth={1}
                  />
                  <text
                    x={6}
                    y={-1}
                    fill={canvasTheme === "dark" ? "#a5b4fc" : "#4338ca"}
                    fontSize={9}
                    fontFamily="monospace"
                    fontWeight="bold"
                  >
                    X:{nx} Y:{ny} ⊞ 20
                  </text>
                </g>
              </g>
            );
          })()}
          <CanvasLayers
            diagram={diagram}
            canvasTheme={canvasTheme}
            view={view}
            remoteNodeSelections={remoteNodeSelections}
            remoteCursors={remoteCursors}
            selectedNodeId={selectedNodeId}
            selectedEdgeId={selectedEdgeId}
            selectedEdgeIds={selectedEdgeIds}
            multiSelected={multiSelected}
            hoveredNodeId={hoveredNodeId}
            setHoveredNodeId={setHoveredNodeId}
            connecting={connecting}
            reconnecting={reconnecting}
            setReconnecting={setReconnecting}
            editingNodeId={editingNodeId}
            setEditingNodeId={setEditingNodeId}
            editingEdgeId={editingEdgeId}
            setEditingEdgeId={setEditingEdgeId}
            editingEdgePos={editingEdgePos}
            setEditingEdgePos={setEditingEdgePos}
            edgeRouting={edgeRouting}
            edgeLayout={edgeLayout}
            startNodeDrag={startNodeDrag}
            handleAnchorMouseDown={handleAnchorMouseDown}
            handleResizeStart={handleResizeStart}
            startWpDrag={startWpDrag}
            screenToWorld={screenToWorld}
            onNodeSelect={onNodeSelect}
            onEdgeSelect={onEdgeSelect}
            onEdgeShiftSelect={onEdgeShiftSelect}
            onEdgeWaypointDelete={onEdgeWaypointDelete}
            onEdgeEndpointDrag={onEdgeEndpointDrag}
            onEdgeLabelEdit={onEdgeLabelEdit}
            onEdgeLabelMove={onEdgeLabelMove}
            onNodeRename={onNodeRename}
            onNodeLiveRename={onNodeLiveRename}
            onParticipantMove={onParticipantMove}
            onParticipantRename={onParticipantRename}
            onSwimlaneRename={onSwimlaneRename}
            onSwimlaneAdd={onSwimlaneAdd}
            onSwimlaneDelete={onSwimlaneDelete}
            onMessageEdit={onMessageEdit}
            onMessageDelete={onMessageDelete}
            onMessageReorder={onMessageReorder}
            onAddMessage={onAddMessage}
            onQuickAddNode={onQuickAddNode}
            onContextMenu={onContextMenu}
            onDragStart={onDragStart}
            onDragEnd={onDragEnd}
            onAutoRepair={onAutoRepair}
            onOpenLinkedDiagram={onOpenLinkedDiagram}
            setMultiSelected={setMultiSelected}
          />

          {/* Smart Alignment Guides (Snap lines during drag) */}
          {alignmentGuides && alignmentGuides.length > 0 && (
            <g className="pointer-events-none select-none">
              {alignmentGuides.map((g, i) => (
                <line
                  key={i}
                  x1={g.type === "x" ? g.pos : g.start}
                  y1={g.type === "x" ? g.start : g.pos}
                  x2={g.type === "x" ? g.pos : g.end}
                  y2={g.type === "x" ? g.end : g.pos}
                  stroke="#38bdf8"
                  strokeWidth={1.5 / view.scale}
                  strokeDasharray={`${4 / view.scale} ${3 / view.scale}`}
                  opacity="0.9"
                />
              ))}
            </g>
          )}

          {/* Freehand Annotation & Review Layer */}
          <AnnotationLayer
            strokes={strokes}
            isAnnotating={isAnnotating}
            activeTool={annotationTool}
            activeColor={annotationColor}
            onAddStroke={(s) => setStrokes((prev) => [...prev, s])}
            viewScale={view.scale}
            viewOffsetX={view.offsetX}
            viewOffsetY={view.offsetY}
            svgRef={svgRef}
          />
        </g>
      </svg>

      {/* Contextual Multi-Select Alignment & Distribution Floating Bar */}
      {multiSelected.size >= 2 && (onAlignNodes || onDistributeNodes) && (
        <div
          className={`absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 px-3 py-1.5 rounded-xl shadow-xl border backdrop-blur-md transition-all ${
            canvasTheme === "dark"
              ? "bg-surface-2/95 border-border text-text"
              : "bg-white/95 border-slate-200 text-slate-800"
          }`}
        >
          <span className="text-[11px] font-semibold text-accent mr-1.5 whitespace-nowrap">
            {multiSelected.size} Node
          </span>
          {onAlignNodes && (
            <>
              <button
                onClick={() => onAlignNodes([...multiSelected], "left")}
                className="w-7 h-7 flex items-center justify-center rounded-lg text-xs hover:bg-accent/15 hover:text-accent transition-colors"
                title="Rata Kiri (Align Left)"
              >
                ⫷
              </button>
              <button
                onClick={() => onAlignNodes([...multiSelected], "center")}
                className="w-7 h-7 flex items-center justify-center rounded-lg text-xs hover:bg-accent/15 hover:text-accent transition-colors"
                title="Rata Tengah Horizontal (Align Center)"
              >
                ⫿
              </button>
              <button
                onClick={() => onAlignNodes([...multiSelected], "right")}
                className="w-7 h-7 flex items-center justify-center rounded-lg text-xs hover:bg-accent/15 hover:text-accent transition-colors"
                title="Rata Kanan (Align Right)"
              >
                ⫸
              </button>
              <div className="w-px h-4 bg-border/60 mx-0.5" />
              <button
                onClick={() => onAlignNodes([...multiSelected], "top")}
                className="w-7 h-7 flex items-center justify-center rounded-lg text-xs hover:bg-accent/15 hover:text-accent transition-colors"
                title="Rata Atas (Align Top)"
              >
                ⊤
              </button>
              <button
                onClick={() => onAlignNodes([...multiSelected], "middle")}
                className="w-7 h-7 flex items-center justify-center rounded-lg text-xs hover:bg-accent/15 hover:text-accent transition-colors"
                title="Rata Tengah Vertikal (Align Middle)"
              >
                ⊶
              </button>
              <button
                onClick={() => onAlignNodes([...multiSelected], "bottom")}
                className="w-7 h-7 flex items-center justify-center rounded-lg text-xs hover:bg-accent/15 hover:text-accent transition-colors"
                title="Rata Bawah (Align Bottom)"
              >
                ⊥
              </button>
            </>
          )}
          {onDistributeNodes && multiSelected.size >= 3 && (
            <>
              <div className="w-px h-4 bg-border/60 mx-0.5" />
              <button
                onClick={() => onDistributeNodes([...multiSelected], "horizontal")}
                className="px-2 h-7 flex items-center justify-center gap-1 rounded-lg text-[11px] font-medium hover:bg-accent/15 hover:text-accent transition-colors"
                title="Bagi Rata Jarak Horizontal (Distribute Horizontally)"
              >
                ⇔
              </button>
              <button
                onClick={() => onDistributeNodes([...multiSelected], "vertical")}
                className="px-2 h-7 flex items-center justify-center gap-1 rounded-lg text-[11px] font-medium hover:bg-accent/15 hover:text-accent transition-colors"
                title="Bagi Rata Jarak Vertikal (Distribute Vertically)"
              >
                ⇕
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
