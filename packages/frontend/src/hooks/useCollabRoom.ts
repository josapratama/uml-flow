import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import { getAuthHubUser } from "../services/authhub";

export interface CollabPeer {
  peerId: string;
  name: string;
  color: string;
  selectedNodeId?: string | null;
}

export interface CollabCursor {
  peerId: string;
  name: string;
  color: string;
  x: number;
  y: number;
}

export interface CollabChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  color: string;
  text: string;
  isSystem?: boolean;
  timestamp: string;
}

interface UseCollabRoomOptions {
  roomId: string | null;
  pin?: string;
  code: string;
  onRemoteCode: (code: string) => void;
  onAuthError?: () => void;
}

export function useCollabRoom({
  roomId,
  pin = "",
  code,
  onRemoteCode,
  onAuthError,
}: UseCollabRoomOptions) {
  const [connected, setConnected] = useState(false);
  const [peers, setPeers] = useState<CollabPeer[]>([]);
  const [chatMessages, setChatMessages] = useState<CollabChatMessage[]>([]);
  const [remoteCursors, setRemoteCursors] = useState<Record<string, CollabCursor>>({});
  const lastCursorSentRef = useRef(0);
  const wsRef = useRef<WebSocket | null>(null);
  const lastRemoteCodeRef = useRef<string | null>(null);
  const latestCodeRef = useRef(code);
  latestCodeRef.current = code;

  const peerIdRef = useRef(`peer_${Math.random().toString(36).slice(2, 8)}`);

  useEffect(() => {
    if (!roomId) {
      setConnected(false);
      setPeers([]);
      return;
    }

    const user = getAuthHubUser();
    const displayName = user?.name || `Guest-${peerIdRef.current.slice(-4)}`;
    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const pinParam = pin ? `&pin=${encodeURIComponent(pin)}` : "";
    const wsUrl = `${proto}//${window.location.host}/ws/collab?room=${encodeURIComponent(roomId)}&peerId=${encodeURIComponent(peerIdRef.current)}&name=${encodeURIComponent(displayName)}${pinParam}`;

    let disposed = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let attempt = 0;

    const connect = () => {
      if (disposed) return;
      let opened = false;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        opened = true;
        attempt = 0;
        setConnected(true);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data as string) as {
            type?: string;
            code?: string | null;
            peers?: CollabPeer[];
          };
          if (Array.isArray(msg.peers)) {
            setPeers(msg.peers);
            const activeIds = new Set(msg.peers.map((p) => p.peerId));
            setRemoteCursors((prev) => {
              const next: Record<string, CollabCursor> = {};
              for (const [k, v] of Object.entries(prev)) {
                if (activeIds.has(k)) next[k] = v;
              }
              return next;
            });
          }
          if (msg.type === "cursor") {
            const cur = msg as unknown as CollabCursor;
            if (cur.peerId && cur.peerId !== peerIdRef.current) {
              setRemoteCursors((prev) => ({ ...prev, [cur.peerId]: cur }));
            }
          }
          if (msg.type === "welcome") {
            if (typeof msg.code === "string" && msg.code !== latestCodeRef.current) {
              lastRemoteCodeRef.current = msg.code;
              onRemoteCode(msg.code);
            } else if (!msg.code && latestCodeRef.current.trim()) {
              ws.send(JSON.stringify({ type: "sync", code: latestCodeRef.current }));
            }
          } else if (msg.type === "sync" && typeof msg.code === "string") {
            if (msg.code !== latestCodeRef.current) {
              lastRemoteCodeRef.current = msg.code;
              onRemoteCode(msg.code);
            }
          } else if (msg.type === "chat") {
            const chatMsg = msg as unknown as CollabChatMessage;
            setChatMessages((prev) => [...prev.slice(-49), chatMsg]);
          }
        } catch {
          // Ignore malformed WS message
        }
      };

      ws.onclose = () => {
        setConnected(false);
        setPeers([]);
        setRemoteCursors({});
        if (!opened) {
          setChatMessages([]);
          if (onAuthError) onAuthError();
          return;
        }
        if (!disposed) {
          const delay = Math.min(15000, 2000 * Math.pow(2, attempt));
          attempt += 1;
          reconnectTimer = setTimeout(connect, delay);
        }
      };
    };

    connect();

    return () => {
      disposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [roomId, pin, onRemoteCode, onAuthError]);

  const broadcastCode = useCallback((nextCode: string) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    if (lastRemoteCodeRef.current === nextCode) {
      lastRemoteCodeRef.current = null;
      return;
    }
    wsRef.current.send(JSON.stringify({ type: "sync", code: nextCode }));
  }, []);

  const broadcastSelection = useCallback((nodeId: string | null) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(JSON.stringify({ type: "select", nodeId }));
  }, []);

  const sendChat = useCallback((text: string) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(JSON.stringify({ type: "chat", text }));
  }, []);

  const broadcastCursor = useCallback((x: number, y: number) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    const now = Date.now();
    if (now - lastCursorSentRef.current < 80) return;
    lastCursorSentRef.current = now;
    wsRef.current.send(JSON.stringify({ type: "cursor", x: Math.round(x), y: Math.round(y) }));
  }, []);

  const remoteNodeSelections = useMemo(() => {
    const map: Record<string, { name: string; color: string }> = {};
    for (const p of peers) {
      if (p.peerId !== peerIdRef.current && p.selectedNodeId) {
        map[p.selectedNodeId] = { name: p.name, color: p.color };
      }
    }
    return map;
  }, [peers]);

  return {
    connected,
    peers,
    chatMessages,
    remoteNodeSelections,
    remoteCursors,
    broadcastCode,
    broadcastSelection,
    broadcastCursor,
    sendChat,
  };
}
