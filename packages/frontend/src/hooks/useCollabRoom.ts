import { useEffect, useRef, useState, useCallback } from "react";
import { getAuthHubUser } from "../services/authhub";

export interface CollabPeer {
  peerId: string;
  name: string;
}

interface UseCollabRoomOptions {
  roomId: string | null;
  code: string;
  onRemoteCode: (code: string) => void;
}

export function useCollabRoom({ roomId, code, onRemoteCode }: UseCollabRoomOptions) {
  const [connected, setConnected] = useState(false);
  const [peers, setPeers] = useState<CollabPeer[]>([]);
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
    const wsUrl = `${proto}//${window.location.host}/ws/collab?room=${encodeURIComponent(roomId)}&peerId=${encodeURIComponent(peerIdRef.current)}&name=${encodeURIComponent(displayName)}`;

    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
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
        }
      } catch {
        // Ignore malformed WS message
      }
    };

    ws.onclose = () => {
      setConnected(false);
      setPeers([]);
    };

    return () => {
      ws.close();
      wsRef.current = null;
    };
  }, [roomId, onRemoteCode]);

  const broadcastCode = useCallback((nextCode: string) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    if (lastRemoteCodeRef.current === nextCode) {
      lastRemoteCodeRef.current = null;
      return;
    }
    wsRef.current.send(JSON.stringify({ type: "sync", code: nextCode }));
  }, []);

  return { connected, peers, broadcastCode };
}
