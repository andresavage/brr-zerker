export interface AccountConfig {
  domain: string;
  clientId: string;
  audience: string;
  apiUrl: string;
}

/** Login is optional: returns null (and the login UI stays hidden) unless every account variable is set. */
export function readAccountConfig(env: ImportMetaEnv = import.meta.env): AccountConfig | null {
  const domain = env.VITE_AUTH0_DOMAIN?.trim().replace(/^https?:\/\//, '').replace(/\/+$/, '');
  const clientId = env.VITE_AUTH0_CLIENT_ID?.trim();
  const audience = env.VITE_AUTH0_AUDIENCE?.trim();
  const apiUrl = env.VITE_API_URL?.trim().replace(/\/+$/, '');
  if (!domain || !clientId || !audience || !apiUrl) return null;
  return { domain, clientId, audience, apiUrl };
}
