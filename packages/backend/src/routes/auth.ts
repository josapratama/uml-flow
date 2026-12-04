import { Hono } from "hono";

const authRoutes = new Hono();

const AUTHHUB_URL = (process.env.AUTHHUB_URL || "https://auth.josapratama.com").replace(/\/+$/, "");
const AUTHHUB_INTERNAL_URL = (process.env.AUTHHUB_INTERNAL_URL || "http://vps-035f2226-auth:4100").replace(/\/+$/, "");
const AUTHHUB_CLIENT_ID = process.env.AUTHHUB_CLIENT_ID || "ah_client_umlflow_7b8c9d";
const AUTHHUB_CLIENT_SECRET = process.env.AUTHHUB_CLIENT_SECRET || "ah_secret_umlflow_5f6e7d8c9b0a1f2e3d4c5b";

authRoutes.get("/authhub/config", (c) => {
  return c.json({
    enabled: Boolean(AUTHHUB_CLIENT_ID && AUTHHUB_CLIENT_SECRET),
    authorizeUrl: `${AUTHHUB_URL}/oauth/authorize`,
    clientId: AUTHHUB_CLIENT_ID,
  });
});

authRoutes.post("/authhub/callback", async (c) => {
  const body = await c.req.json<{ code?: string; redirectUri?: string }>().catch(() => ({}));
  const code = body.code?.trim();
  if (!code) {
    return c.json({ error: "Authorization code is required" }, 400);
  }

  try {
    const tokenRes = await fetch(`${AUTHHUB_INTERNAL_URL}/api/v1/auth/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        grantType: "authorization_code",
        code,
        clientId: AUTHHUB_CLIENT_ID,
        clientSecret: AUTHHUB_CLIENT_SECRET,
        redirectUri: body.redirectUri?.trim() || "",
      }),
      signal: AbortSignal.timeout(15_000),
    });

    if (!tokenRes.ok) {
      const errText = await tokenRes.text().catch(() => "");
      return c.json({ error: "AuthHub SSO verification failed", details: errText.slice(0, 200) }, 401);
    }

    const data = (await tokenRes.json()) as {
      user?: { id?: string; email?: string; name?: string; appRole?: string; globalRole?: string };
    };

    if (!data.user?.id || !data.user?.email) {
      return c.json({ error: "Invalid user profile returned by AuthHub" }, 502);
    }

    const syncClientId = `authhub_${data.user.id.replace(/[^a-zA-Z0-9_-]/g, "_")}`;

    return c.json({
      user: {
        id: data.user.id,
        email: data.user.email,
        name: data.user.name || data.user.email.split("@")[0],
        role: data.user.appRole || data.user.globalRole || "user",
      },
      clientId: syncClientId,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to reach AuthHub";
    return c.json({ error: msg }, 502);
  }
});

export default authRoutes;
