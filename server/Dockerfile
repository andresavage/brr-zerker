# Brr-zerker accounts + coins API. Node 24 runs the TypeScript sources directly (type stripping) and ships node:sqlite,
# so there is no build step and no native module.
FROM node:24-slim

ENV NODE_ENV=production \
    PORT=8787 \
    DATABASE_PATH=/data/brr-zerker.db

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY src ./src

# The SQLite file lives on a volume; the image's /data is owned by the unprivileged "node" user (uid 1000)
RUN mkdir -p /data && chown node:node /data
VOLUME ["/data"]
USER node

EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || 8787) + '/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]

CMD ["node", "src/index.ts"]
