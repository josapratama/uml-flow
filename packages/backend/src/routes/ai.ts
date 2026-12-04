import { Hono } from "hono";

const aiRoutes = new Hono();

const AI_HUB_URL = (process.env.AI_HUB_URL || "http://vps-035f2226-ai-hub:4000").replace(/\/+$/, "");
const AI_HUB_API_KEY = process.env.AI_HUB_API_KEY || "aih_live_default_key_2026";
const AI_MODEL = process.env.AI_HUB_MODEL || "gemini-2.5-flash";

const SYSTEM_GUIDE = `You are an expert UML Flow DSL generator.
Supported @diagram types: class, sequence, activity, flowchart, erd, state, usecase, component, deployment, orgchart.

Examples:
- Class: @diagram "Name" class -> class User { +id: string } ... User --> Role : has
- Sequence: @diagram "Name" sequence -> participant Client as actor ... Client -> Server: request
- Activity: @diagram "Name" activity -> [start] -> action "Step" -> decision "Valid?" -> [yes] action "OK" -> [end]
- Flowchart: @diagram "Name" flowchart -> start "Start" -> process "Work" -> decision "OK?" -> end "Done"
- ERD: @diagram "Name" erd -> entity User { *id: int; email: varchar } -> User ||--o{ Order : places
- State: @diagram "Name" state -> [*] -> Idle -> Active : start -> [*]
- UseCase: @diagram "Name" usecase -> actor User; usecase "Login" as UC1; User --> UC1
- Component: @diagram "Name" component -> component API; database DB; API --> DB
- Deployment: @diagram "Name" deployment -> node Server { artifact App }
- OrgChart: @diagram "Name" orgchart -> role CEO "Chief Executive"; role CTO "Tech Lead" under CEO

RULES:
1. Always start with @diagram "Title" <type>.
2. Output ONLY raw UML Flow DSL without explanations, markdown fences, or backticks.`;

function stripFences(raw: string): string {
  let cleaned = raw.trim();
  const fence = cleaned.match(/^```(?:[a-zA-Z0-9_-]+)?\s*([\s\S]*?)\s*```$/);
  if (fence) cleaned = fence[1].trim();
  const idx = cleaned.indexOf("@diagram");
  if (idx > 0) cleaned = cleaned.slice(idx).trim();
  return cleaned;
}

async function callAiHub(systemPrompt: string, userPrompt: string): Promise<string> {
  const res = await fetch(`${AI_HUB_URL}/v1/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${AI_HUB_API_KEY}`,
    },
    body: JSON.stringify({
      model: AI_MODEL,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      temperature: 0.5,
      max_tokens: 1800,
    }),
    signal: AbortSignal.timeout(30_000),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`AI Hub error (${res.status}): ${text.slice(0, 200)}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("AI Hub returned empty response");
  }
  return stripFences(content);
}

aiRoutes.post("/generate", async (c) => {
  const body = await c.req.json<{ description?: string; diagramType?: string }>().catch(() => ({}));
  const description = body.description?.trim();
  if (!description) {
    return c.json({ error: "description is required" }, 400);
  }
  const typeHint = body.diagramType?.trim()
    ? `Create a ${body.diagramType.trim()} diagram for: ${description}`
    : `Choose the most appropriate diagram type and create a diagram for: ${description}`;

  try {
    const dsl = await callAiHub(SYSTEM_GUIDE, typeHint);
    return c.json({ dsl });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "AI generation failed";
    return c.json({ error: msg }, 502);
  }
});

aiRoutes.post("/improve", async (c) => {
  const body = await c.req.json<{ dsl?: string; instruction?: string }>().catch(() => ({}));
  const dsl = body.dsl?.trim();
  if (!dsl) {
    return c.json({ error: "dsl is required" }, 400);
  }
  const instruction = body.instruction?.trim() || "Fix any syntax errors, improve clarity, and complete missing relationships.";

  try {
    const improved = await callAiHub(
      SYSTEM_GUIDE,
      `Improve or fix the following UML Flow DSL according to this instruction: "${instruction}"\n\nCurrent DSL:\n${dsl}`,
    );
    return c.json({ dsl: improved });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "AI improvement failed";
    return c.json({ error: msg }, 502);
  }
});

export default aiRoutes;
