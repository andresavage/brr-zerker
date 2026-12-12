export interface Config {
  auth0Domain: string;
  auth0Audience: string;
  databasePath: string;
  port: number;
  allowedOrigins: string[];
}

/** Reads server settings from the environment. Auth0 domain and audience are required; everything else has a local-dev default. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const auth0Domain = env.AUTH0_DOMAIN?.trim().replace(/^https?:\/\//, '').replace(/\/+$/, '');
  const auth0Audience = env.AUTH0_AUDIENCE?.trim();
  if (!auth0Domain || !auth0Audience) {
    throw new Error('AUTH0_DOMAIN and AUTH0_AUDIENCE must be set (see server/.env.example)');
  }
  return {
    auth0Domain,
    auth0Audience,
    databasePath: env.DATABASE_PATH?.trim() || './data/brr-zerker.db',
    port: Number(env.PORT) || 8787,
    allowedOrigins: (env.ALLOWED_ORIGINS ?? 'http://localhost:5173')
      .split(',')
      .map((origin) => origin.trim().replace(/\/+$/, ''))
      .filter(Boolean),
  };
}
