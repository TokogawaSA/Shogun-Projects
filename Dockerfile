# ==============================================================================
# Shogun Projects - Unified Single-Service HOSTAFRICA HCode Dockerfile
# Serves: React 19 Vite SPA + Express REST API + Socket.io + Bounded BullMQ Workers
# Pinned Timezone: Africa/Johannesburg (SAST, UTC+2) | POPIA Compliant
# ==============================================================================

# ------------------------------------------------------------------------------
# Stage 1: Build Frontend SPA & Compile Backend Server (`builder`)
# ------------------------------------------------------------------------------
FROM node:20-alpine AS builder
RUN apk add --no-cache openssl ca-certificates

WORKDIR /app

# Install frontend and backend dependencies
COPY package.json package-lock.json* ./
COPY server/package.json server/package-lock.json* ./server/
RUN npm ci && npm ci --prefix server

# Generate Prisma Client
COPY server/prisma ./server/prisma
RUN cd server && npx prisma generate

# Build React 19 Vite frontend into /app/dist
COPY index.html tsconfig.json vite.config.ts tailwind.config.js postcss.config.js ./
COPY public ./public
COPY src ./src
RUN npm run build

# Compile Express/Socket.io/BullMQ TypeScript server into /app/server/dist
COPY server/tsconfig.json ./server/tsconfig.json
COPY server/src ./server/src
RUN npm run build --prefix server

# ------------------------------------------------------------------------------
# Stage 1b: Dedicated Migration Runner (`migrator`)
# Retains full devDependencies (pinned Prisma CLI) for zero-download migrations
# ------------------------------------------------------------------------------
FROM builder AS migrator
WORKDIR /app/server
USER node
CMD ["./node_modules/.bin/prisma", "migrate", "deploy"]

# ------------------------------------------------------------------------------
# Stage 1c: Prune Server Dev Dependencies (`pruner`)
# Preserves generated .prisma artifacts while stripping devDependencies for runner
# ------------------------------------------------------------------------------
FROM builder AS pruner
RUN cp -r server/node_modules/.prisma /tmp/.prisma && \
    npm prune --omit=dev --prefix server && \
    cp -r /tmp/.prisma server/node_modules/.prisma && \
    rm -rf /tmp/.prisma

# ------------------------------------------------------------------------------
# Stage 2: Minimal Production Runtime (`runner`)
# ------------------------------------------------------------------------------
FROM node:20-alpine AS runner
ARG APP_VERSION=1.0.0
ARG GIT_SHA=unknown

RUN apk add --no-cache tzdata openssl ca-certificates && \
    cp /usr/share/zoneinfo/Africa/Johannesburg /etc/localtime && \
    echo "Africa/Johannesburg" > /etc/timezone

ENV NODE_ENV=production \
    APP_VERSION=${APP_VERSION} \
    GIT_SHA=${GIT_SHA} \
    TZ=Africa/Johannesburg \
    DEFAULT_TIMEZONE=Africa/Johannesburg \
    DATA_RESIDENCY_REGION=za-jhb \
    ENFORCE_LOCAL_RESIDENCY=true \
    RUN_WORKERS_IN_PROCESS=true \
    WORKER_CONCURRENCY=2 \
    CLIENT_DIST_PATH=/app/dist \
    PORT=5000

WORKDIR /app/server

COPY --from=builder --chown=node:node /app/dist /app/dist
COPY --from=builder --chown=node:node /app/server/package.json ./package.json
COPY --from=pruner --chown=node:node /app/server/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/server/prisma ./prisma
COPY --from=builder --chown=node:node /app/server/dist ./dist

USER node
EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:${PORT}/api/v1/health/residency || exit 1

CMD ["node", "--max-old-space-size=1024", "dist/index.js"]
