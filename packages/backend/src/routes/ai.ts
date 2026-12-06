import { Hono } from "hono";
import { Parser } from "../parser/parser";

const aiRoutes = new Hono();

const AI_HUB_URL = (process.env.AI_HUB_URL || "http://vps-035f2226-ai-hub:4000").replace(/\/+$/, "");
const AI_HUB_API_KEY = process.env.AI_HUB_API_KEY || "aih_live_default_key_2026";
const AI_MODEL = process.env.AI_HUB_MODEL || "gemini-2.5-flash";

const SYSTEM_GUIDE = `You are an expert UML Flow DSL generator.
Supported @diagram types: class, sequence, activity, flowchart, erd, state, usecase, component, deployment, orgchart.

IMPORTANT SYNTAX RULES:
1. ALWAYS output multi-line DSL (each statement on its own line). NEVER join statements with ";" or "->" on the @diagram line.
2. Always start line 1 with: @diagram "Title" <type>
3. Output ONLY raw UML Flow DSL without explanations, markdown fences, or backticks.

Valid Multi-line Examples:

[class]
@diagram "Auth System" class
class User {
  +id: string
  +login(): boolean
}
class Role {
  +name: string
}
User --> Role : has

[sequence]
@diagram "Auth Flow" sequence
participant Client as actor
participant Server as object
Client -> Server: login()
Server -->> Client: token

[activity]
@diagram "Order Process" activity
[start]
action "Receive Order"
decision "Valid?"
[yes] action "Process Payment"
[no] action "Reject"
[end]

[flowchart]
@diagram "Login Flow" flowchart
start "Start"
process "Input Data"
decision "Valid?"
process "Success"
end "Done"

[erd]
@diagram "Shop DB" erd
entity User {
  *id: int
  email: varchar [unique]
}
entity Order {
  *id: int
  user_id: int [fk]
}
User ||--o{ Order : places

[state]
@diagram "Order State" state
[*] --> Pending
Pending --> Paid : pay
Paid --> [*]

[usecase]
@diagram "System Use Cases" usecase
actor User
usecase "Login" as UC1
User --> UC1

[component]
@diagram "Microservices" component
component API
database DB
API --> DB

[deployment]
@diagram "Cloud Infra" deployment
node "Server" {
  component "Web API"
}
node "Database" {
  component "PostgreSQL"
}
"Web API" --> "PostgreSQL"

[orgchart]
@diagram "Organization Chart" orgchart
leader "CEO" as ceo {
  person: "Budi"
  department: "Executive"
}
manager "CTO" as cto {
  person: "Siti"
  department: "Technology"
}
staff "Engineering Manager" as eng {
  department: "Engineering"
}
ceo --> cto : oversees
cto --> eng : leads`;

function stripFences(raw: string): string {
  let cleaned = raw.trim();
  const fence = cleaned.match(/^```(?:[a-zA-Z0-9_-]+)?\s*([\s\S]*?)\s*```$/);
  if (fence) cleaned = fence[1].trim();
  const idx = cleaned.indexOf("@diagram");
  if (idx > 0) cleaned = cleaned.slice(idx).trim();
  return cleaned;
}

async function callAiHub(
  systemPrompt: string,
  userContent: string | Array<Record<string, unknown>>,
  strip = true,
): Promise<string> {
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
        { role: "user", content: userContent },
      ],
      temperature: 0.4,
      max_tokens: 4096,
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
  return strip ? stripFences(content) : content.trim();
}

/** Validate generated DSL with the real UML Flow parser, performing 1 self-repair attempt if empty or invalid. */
async function ensureValidDsl(dsl: string): Promise<string> {
  const parser = new Parser();
  const parsed = parser.parse(dsl);
  const hasNodes = Boolean(parsed.diagram && parsed.diagram.nodes.length > 0);
  const fatalErrors = (parsed.errors || []).filter((e) => e.severity === "error");

  if (parsed.success && hasNodes && fatalErrors.length === 0) {
    return dsl;
  }

  const errSummary = fatalErrors.map((e) => `Line ${e.line}: ${e.message}`).join("; ");
  const repairPrompt = `The previous UML Flow DSL produced ${!hasNodes ? "0 nodes" : "syntax errors"
    } (${errSummary || "invalid structure"}). Rewrite it as valid MULTI-LINE UML Flow DSL (no ";" separators, each statement on a new line, use valid keywords like leader/manager/staff for orgchart):\n\n${dsl}`;

  try {
    const repaired = await callAiHub(SYSTEM_GUIDE, repairPrompt);
    const reParsed = new Parser().parse(repaired);
    if (reParsed.diagram && reParsed.diagram.nodes.length > 0) {
      return repaired;
    }
  } catch {
    // Return original if repair call fails
  }
  return dsl;
}

aiRoutes.post("/generate", async (c) => {
  const body = await c.req.json<{ description?: string; diagramType?: string }>().catch(() => ({}));
  const description = body.description?.trim();
  if (!description) {
    return c.json({ error: "description is required" }, 400);
  }
  const typeHint = body.diagramType?.trim()
    ? `Create a multi-line ${body.diagramType.trim()} diagram for: ${description}`
    : `Choose the most appropriate diagram type and create a multi-line diagram for: ${description}`;

  try {
    const rawDsl = await callAiHub(SYSTEM_GUIDE, typeHint);
    const dsl = await ensureValidDsl(rawDsl);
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
    const rawImproved = await callAiHub(
      SYSTEM_GUIDE,
      `Improve or fix the following UML Flow DSL according to this instruction: "${instruction}"\n\nCurrent DSL:\n${dsl}`,
    );
    const improved = await ensureValidDsl(rawImproved);
    return c.json({ dsl: improved });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "AI improvement failed";
    return c.json({ error: msg }, 502);
  }
});

aiRoutes.post("/explain", async (c) => {
  const body = await c.req.json<{ dsl?: string; language?: string }>().catch(() => ({}));
  const dsl = body.dsl?.trim();
  if (!dsl) {
    return c.json({ error: "dsl is required" }, 400);
  }
  const lang = body.language === "en" ? "English" : "Indonesian";
  const systemPrompt = `You are a software architect. Explain the given UML Flow DSL diagram clearly and concisely in ${lang} (overview, main components/actors/entities, and key relationships/flows).`;

  try {
    const explanation = await callAiHub(systemPrompt, dsl, false);
    return c.json({ explanation });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "AI explanation failed";
    return c.json({ error: msg }, 502);
  }
});

aiRoutes.post("/from-image", async (c) => {
  const body = await c.req
    .json<{ imageDataUrl?: string; diagramType?: string; note?: string }>()
    .catch(() => ({}));
  const imageDataUrl = body.imageDataUrl?.trim();
  if (!imageDataUrl || !imageDataUrl.startsWith("data:image/")) {
    return c.json({ error: "Valid imageDataUrl (data:image/...) is required" }, 400);
  }

  const typeHint = body.diagramType?.trim()
    ? `Convert this diagram sketch/image into a valid multi-line ${body.diagramType.trim()} UML Flow DSL.`
    : "Analyze this diagram sketch/image, pick the best matching UML Flow diagram type, and convert it into valid multi-line UML Flow DSL.";
  const extra = body.note?.trim() ? `\nAdditional note: ${body.note.trim()}` : "";

  try {
    const rawDsl = await callAiHub(SYSTEM_GUIDE, [
      { type: "text", text: `${typeHint}${extra}` },
      { type: "image_url", image_url: { url: imageDataUrl } },
    ]);
    const dsl = await ensureValidDsl(rawDsl);
    return c.json({ dsl });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "AI image conversion failed";
    return c.json({ error: msg }, 502);
  }
});

aiRoutes.post("/spec", async (c) => {
  const body = await c.req.json<{ dsl?: string; language?: string }>().catch(() => ({}));
  const dsl = body.dsl?.trim();
  if (!dsl) {
    return c.json({ error: "dsl is required" }, 400);
  }
  const lang = body.language === "en" ? "English" : "Indonesian";
  const systemPrompt = `You are a Principal Software Architect. Convert the given UML Flow DSL into a structured technical implementation specification and ready-to-use AI coding prompt in ${lang} Markdown with sections:
1. Architecture Overview
2. Data Models / Entities & Key Fields
3. Core Flows / API Endpoints
4. Ready-to-Use Implementation Prompt (for an AI coding agent)`;

  try {
    const spec = await callAiHub(systemPrompt, dsl, false);
    return c.json({ spec });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "AI spec generation failed";
    return c.json({ error: msg }, 502);
  }
});

export default aiRoutes;
