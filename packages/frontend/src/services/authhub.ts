export interface AuthHubUser {
  id: string;
  email: string;
  name: string;
  role: string;
}

const USER_KEY = "uml_flow_auth_user";
const CLIENT_ID_KEY = "uml_flow_client_id";

export function getAuthHubUser(): AuthHubUser | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as AuthHubUser) : null;
  } catch {
    return null;
  }
}

export function setAuthHubSession(user: AuthHubUser, syncClientId: string): void {
  localStorage.setItem(USER_KEY, JSON.stringify(user));
  localStorage.setItem(CLIENT_ID_KEY, syncClientId);
}

export function clearAuthHubSession(): void {
  localStorage.removeItem(USER_KEY);
  const anon = "client_" + Math.random().toString(36).slice(2) + Date.now().toString(36);
  localStorage.setItem(CLIENT_ID_KEY, anon);
}

export async function startAuthHubLogin(): Promise<void> {
  const res = await fetch("/api/auth/authhub/config");
  if (!res.ok) throw new Error("AuthHub config unavailable");
  const cfg = (await res.json()) as {
    enabled: boolean;
    authorizeUrl: string;
    clientId: string;
  };
  if (!cfg.enabled) throw new Error("AuthHub SSO is not enabled");

  const redirectUri = `${window.location.origin}/auth/callback`;
  const params = new URLSearchParams({
    client_id: cfg.clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    state: "editor",
  });
  window.location.href = `${cfg.authorizeUrl}?${params.toString()}`;
}

export async function exchangeAuthHubCode(code: string): Promise<AuthHubUser> {
  const redirectUri = `${window.location.origin}/auth/callback`;
  const res = await fetch("/api/auth/authhub/callback", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code, redirectUri }),
  });
  const data = (await res.json()) as {
    user?: AuthHubUser;
    clientId?: string;
    error?: string;
  };
  if (!res.ok || !data.user || !data.clientId) {
    throw new Error(data.error || "AuthHub login failed");
  }
  setAuthHubSession(data.user, data.clientId);
  return data.user;
}
