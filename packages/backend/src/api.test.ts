import { afterAll, describe, expect, test } from "bun:test";
import { rmSync } from "fs";
import { Hono } from "hono";
import { rateLimit } from "./middleware/rate-limit";

const TEST_DATA_DIR = `${process.cwd()}/.data-test-${Date.now()}`;
process.env.DATA_DIR = TEST_DATA_DIR;
const { default: diagramRoutes, stopSaveTimerForTest } = await import("./routes/diagrams");

afterAll(() => {
  stopSaveTimerForTest();
  rmSync(TEST_DATA_DIR, { recursive: true, force: true });
});

const app = new Hono();
app.route("/api/diagrams", diagramRoutes);

const body = (name: string) =>
  JSON.stringify({ id: `d_${name}`, name, type: "flowchart", nodes: [], edges: [] });
const call = (path: string, init: RequestInit & { client?: string } = {}) => {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (init.client) headers["x-client-id"] = init.client;
  const p = path === "/" ? "" : path;
  return app.request(`/api/diagrams${p}`, { ...init, headers });
};

describe("diagram storage access control", () => {
  test("requests without x-client-id are rejected", async () => {
    expect((await call("/")).status).toBe(400);
    expect((await call("/d_x")).status).toBe(400);
  });

  test("owner can create, read, list; others cannot", async () => {
    expect((await call("/", { method: "POST", client: "alice", body: body("a1") })).status).toBe(201);
    expect((await call("/d_a1", { client: "alice" })).status).toBe(200);
    expect((await call("/d_a1", { client: "bob" })).status).toBe(403);
    const bobList = await (await call("/", { client: "bob" })).json();
    expect(bobList.length).toBe(0);
    const aliceList = await (await call("/", { client: "alice" })).json();
    expect(aliceList.length).toBe(1);
  });

  test("others cannot overwrite, hijack or delete", async () => {
    expect((await call("/d_a1", { method: "PUT", client: "bob", body: body("evil") })).status).toBe(403);
    expect((await call("/", { method: "POST", client: "bob", body: body("a1") })).status).toBe(403);
    expect((await call("/d_a1", { method: "DELETE", client: "bob" })).status).toBe(403);
    expect((await call("/d_a1", { method: "DELETE", client: "alice" })).status).toBe(200);
  });

  test("rejects malformed bodies and ids", async () => {
    expect((await call("/", { method: "POST", client: "alice", body: "[]" })).status).toBe(400);
    expect((await call("/", { method: "POST", client: "alice", body: '{"nodes":1}' })).status).toBe(400);
    expect(
      (await call("/", {
        method: "POST",
        client: "alice",
        body: JSON.stringify({ id: "../etc/passwd", nodes: [], edges: [] }),
      })).status,
    ).toBe(400);
  });

  test("records version snapshots on update and restores prior version", async () => {
    const v1Body = JSON.stringify({
      id: "d_ver",
      name: "V1",
      type: "flowchart",
      nodes: [{ id: "n1", label: "One", type: "process", x: 0, y: 0, width: 100, height: 50 }],
      edges: [],
    });
    expect((await call("/", { method: "POST", client: "alice", body: v1Body })).status).toBe(201);

    const v2Body = JSON.stringify({
      id: "d_ver",
      name: "V2",
      type: "flowchart",
      nodes: [
        { id: "n1", label: "One", type: "process", x: 0, y: 0, width: 100, height: 50 },
        { id: "n2", label: "Two", type: "process", x: 0, y: 80, width: 100, height: 50 },
      ],
      edges: [],
    });
    expect((await call("/d_ver", { method: "PUT", client: "alice", body: v2Body })).status).toBe(200);

    const versRes = await call("/d_ver/versions", { client: "alice" });
    expect(versRes.status).toBe(200);
    const { versions } = (await versRes.json()) as { versions: Array<{ versionId: string; nodeCount: number }> };
    expect(versions.length).toBe(1);
    expect(versions[0].nodeCount).toBe(1);

    const restoreRes = await call(`/d_ver/versions/${versions[0].versionId}/restore`, {
      method: "POST",
      client: "alice",
    });
    expect(restoreRes.status).toBe(200);
    const restored = (await restoreRes.json()) as { name: string; nodes: unknown[] };
    expect(restored.name).toBe("V1");
    expect(restored.nodes.length).toBe(1);
  });
});

describe("rate limiter", () => {
  test("blocks after the limit and reports Retry-After", async () => {
    const limited = new Hono();
    limited.use("*", rateLimit({ windowMs: 60_000, max: 3 }));
    limited.get("/", (c) => c.text("ok"));
    const statuses: number[] = [];
    for (let i = 0; i < 5; i++)
      statuses.push((await limited.request("/", { headers: { "x-forwarded-for": "1.2.3.4" } })).status);
    expect(statuses).toEqual([200, 200, 200, 429, 429]);
    // a different IP has its own bucket
    expect((await limited.request("/", { headers: { "x-forwarded-for": "5.6.7.8" } })).status).toBe(200);
  });
});

