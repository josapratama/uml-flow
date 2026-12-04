import { Hono } from "hono";
import { cors } from "hono/cors";
import { bodyLimit } from "hono/body-limit";
import { serveStatic } from "hono/bun";
import { existsSync, readFileSync } from "fs";
import { resolve } from "path";
import compileRoutes from "./routes/compile";
import diagramRoutes from "./routes/diagrams";
import aiRoutes from "./routes/ai";
import authRoutes from "./routes/auth";
import { rateLimit } from "./middleware/rate-limit";

const app = new Hono();

/**
 * CORS: the SPA is served from the same origin, so cross-origin access is only
 * granted to localhost (dev) and origins listed in CORS_ORIGINS (comma separated,
 * e.g. "https://uml-flow.josapratama.com").
 */
const allowedOrigins = (process.env.CORS_ORIGINS || "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

function isAllowedOrigin(origin: string): boolean {
  if (allowedOrigins.includes(origin)) return true;
  try {
    const { hostname } = new URL(origin);
    return hostname === "localhost" || hostname === "127.0.0.1";
  } catch {
    return false;
  }
}

app.use(
  "/api/*",
  cors({
    origin: (origin) => (origin && isAllowedOrigin(origin) ? origin : ""),
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization", "x-client-id"],
  }),
);

// Abuse protection for the API: payload size cap + per-IP rate limit
app.use(
  "/api/*",
  bodyLimit({
    maxSize: 5 * 1024 * 1024,
    onError: (c) => c.json({ error: "Payload too large (max 5 MB)" }, 413),
  }),
);
app.use("/api/*", rateLimit({ windowMs: 60_000, max: 600 }));
app.use(
  "/api/diagrams/*",
  rateLimit({ windowMs: 60_000, max: 240 }),
);

// Health check endpoints
app.get("/health", (c) =>
  c.json({ status: "ok", service: "uml-editor-api", version: "2.0.0" }),
);
app.get("/api/health", (c) =>
  c.json({ status: "ok", service: "uml-editor-api", version: "2.0.0" }),
);

// API Routes
app.route("/api", compileRoutes);
app.route("/api/diagrams", diagramRoutes);
app.route("/api/ai", aiRoutes);
app.route("/api/auth", authRoutes);

// Static frontend serving (Production SPA)
const candidateDistDirs = [
  resolve(process.cwd(), "packages/frontend/dist"),
  resolve(process.cwd(), "../frontend/dist"),
  resolve(import.meta.dirname, "../../frontend/dist"),
];
const distDir = candidateDistDirs.find(
  (dir) => existsSync(dir) && existsSync(resolve(dir, "index.html")),
);

if (distDir) {
  const indexHtml = readFileSync(resolve(distDir, "index.html"), "utf-8");
  // Serve static assets from build output
  app.use("/*", serveStatic({ root: distDir }));
  // Fallback to index.html for client-side SPA routing
  app.get("*", (c) => c.html(indexHtml));
  console.log(`📦 Serving frontend SPA from ${distDir}`);
} else {
  // Fallback when running backend standalone without frontend build
  app.get("/", (c) =>
    c.json({
      status: "ok",
      service: "uml-editor-api",
      version: "2.0.0",
      note: "Frontend build not found. Run 'bun run build' to generate static assets.",
    }),
  );
}

// Real-time collaboration WebSocket rooms
interface CollabData {
  roomId: string;
  peerId: string;
  name: string;
  color: string;
  selectedNodeId: string | null;
}

const PEER_COLORS = ["#6366f1", "#ec4899", "#10b981", "#f59e0b", "#06b6d4", "#8b5cf6"];
function pickPeerColor(peerId: string): string {
  let sum = 0;
  for (let i = 0; i < peerId.length; i++) sum += peerId.charCodeAt(i);
  return PEER_COLORS[sum % PEER_COLORS.length];
}

const collabRooms = new Map<string, Set<import("bun").ServerWebSocket<CollabData>>>();
const roomLatestCode = new Map<string, string>();
const roomPins = new Map<string, string>();

function getRoomPeers(roomId: string): Array<{ peerId: string; name: string; color: string; selectedNodeId: string | null }> {
  const set = collabRooms.get(roomId);
  if (!set) return [];
  return [...set].map((ws) => ({
    peerId: ws.data.peerId,
    name: ws.data.name,
    color: ws.data.color,
    selectedNodeId: ws.data.selectedNodeId,
  }));
}

function broadcastRoom(
  roomId: string,
  payload: Record<string, unknown>,
  exclude?: import("bun").ServerWebSocket<CollabData>,
): void {
  const set = collabRooms.get(roomId);
  if (!set) return;
  const raw = JSON.stringify(payload);
  for (const client of set) {
    if (client !== exclude && client.readyState === 1) {
      client.send(raw);
    }
  }
}

// Start server
const port = Number(process.env.PORT) || 3001;

export default {
  port,
  fetch(req: Request, server: import("bun").Server<CollabData>) {
    const url = new URL(req.url);
    if (url.pathname === "/ws/collab") {
      const roomId = (url.searchParams.get("room") || "default").slice(0, 64);
      const peerId = (url.searchParams.get("peerId") || Math.random().toString(36).slice(2, 8)).slice(0, 40);
      const name = (url.searchParams.get("name") || "Guest").slice(0, 40);
      const pin = (url.searchParams.get("pin") || "").slice(0, 32);

      const activeSet = collabRooms.get(roomId);
      const existingPin = roomPins.get(roomId);
      if (activeSet && activeSet.size > 0 && existingPin && existingPin !== pin) {
        return new Response("Invalid room PIN", { status: 403 });
      }
      if ((!activeSet || activeSet.size === 0) && pin) {
        roomPins.set(roomId, pin);
      }

      if (
        server.upgrade(req, {
          data: {
            roomId,
            peerId,
            name,
            color: pickPeerColor(peerId),
            selectedNodeId: null,
          },
        })
      ) {
        return undefined;
      }
      return new Response("WebSocket upgrade failed", { status: 400 });
    }
    return app.fetch(req, server);
  },
  websocket: {
    open(ws: import("bun").ServerWebSocket<CollabData>) {
      const { roomId } = ws.data;
      let set = collabRooms.get(roomId);
      if (!set) {
        set = new Set();
        collabRooms.set(roomId, set);
      }
      set.add(ws);
      const peers = getRoomPeers(roomId);
      ws.send(
        JSON.stringify({
          type: "welcome",
          code: roomLatestCode.get(roomId) ?? null,
          hasPin: roomPins.has(roomId),
          peers,
        }),
      );
      broadcastRoom(roomId, { type: "presence", peers }, ws);
      broadcastRoom(
        roomId,
        {
          type: "chat",
          id: `sys_${Date.now()}`,
          senderId: "system",
          senderName: "System",
          color: "#64748b",
          text: `${ws.data.name} bergabung ke room`,
          isSystem: true,
          timestamp: new Date().toISOString(),
        },
        ws,
      );
    },
    message(ws: import("bun").ServerWebSocket<CollabData>, raw: string | Buffer) {
      try {
        const msg = JSON.parse(typeof raw === "string" ? raw : raw.toString()) as {
          type?: string;
          code?: string;
          nodeId?: string | null;
          text?: string;
          x?: number;
          y?: number;
        };
        if (msg.type === "sync" && typeof msg.code === "string") {
          const { roomId, peerId, name } = ws.data;
          roomLatestCode.set(roomId, msg.code);
          broadcastRoom(
            roomId,
            {
              type: "sync",
              code: msg.code,
              senderId: peerId,
              senderName: name,
              peers: getRoomPeers(roomId),
            },
            ws,
          );
        } else if (msg.type === "select") {
          ws.data.selectedNodeId = typeof msg.nodeId === "string" ? msg.nodeId : null;
          broadcastRoom(ws.data.roomId, {
            type: "presence",
            peers: getRoomPeers(ws.data.roomId),
          }, ws);
        } else if (msg.type === "cursor" && typeof msg.x === "number" && typeof msg.y === "number") {
          broadcastRoom(
            ws.data.roomId,
            {
              type: "cursor",
              peerId: ws.data.peerId,
              name: ws.data.name,
              color: ws.data.color,
              x: msg.x,
              y: msg.y,
            },
            ws,
          );
        } else if (msg.type === "chat" && typeof msg.text === "string" && msg.text.trim()) {
          broadcastRoom(ws.data.roomId, {
            type: "chat",
            id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            senderId: ws.data.peerId,
            senderName: ws.data.name,
            color: ws.data.color,
            text: msg.text.trim().slice(0, 500),
            isSystem: false,
            timestamp: new Date().toISOString(),
          });
        }
      } catch {
        // Ignore malformed WS payloads
      }
    },
    close(ws: import("bun").ServerWebSocket<CollabData>) {
      const { roomId } = ws.data;
      const set = collabRooms.get(roomId);
      if (set) {
        set.delete(ws);
        if (set.size === 0) {
          collabRooms.delete(roomId);
          roomLatestCode.delete(roomId);
          roomPins.delete(roomId);
        } else {
          broadcastRoom(roomId, { type: "presence", peers: getRoomPeers(roomId) });
          broadcastRoom(roomId, {
            type: "chat",
            id: `sys_${Date.now()}`,
            senderId: "system",
            senderName: "System",
            color: "#64748b",
            text: `${ws.data.name} meninggalkan room`,
            isSystem: true,
            timestamp: new Date().toISOString(),
          });
        }
      }
    },
  },
};

console.log(`🚀 UML Editor API running on http://localhost:${port}`);
