import { serve } from '@hono/node-server';
import { createApp } from './app.ts';
import { auth0Verifier } from './auth.ts';
import { loadConfig } from './config.ts';
import { openDatabase, Store } from './db.ts';

const config = loadConfig();
const db = openDatabase(config.databasePath);
const app = createApp({
  store: new Store(db),
  verify: auth0Verifier(config.auth0Domain, config.auth0Audience),
  allowedOrigins: config.allowedOrigins,
});

const server = serve({ fetch: app.fetch, port: config.port }, ({ port }) => {
  console.log(`brr-zerker-api listening on :${port} (db: ${config.databasePath}, origins: ${config.allowedOrigins.join(', ')})`);
});

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
