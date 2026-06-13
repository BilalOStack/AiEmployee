# syntax=docker/dockerfile:1
# WorkSphere AI — API server image.
# Build from the REPO ROOT so the npm workspace layout is available:
#   docker build -f apps/api/Dockerfile -t worksphere-api .

# ────────────────────────────────────────────────────────────────────────────
# 1. deps — install the full workspace dependency tree (incl. devDependencies,
#    needed to compile TypeScript). Only package manifests are copied so this
#    layer is cached until a dependency actually changes.
# ────────────────────────────────────────────────────────────────────────────
FROM node:22-alpine AS deps
WORKDIR /app

# Root + every workspace manifest (the lock file spans all workspaces, so all
# package.json files must be present for `npm ci` to validate it).
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/

RUN npm ci --workspace @worksphere/shared --workspace @worksphere/api

# ────────────────────────────────────────────────────────────────────────────
# 2. build — compile @worksphere/shared first, then the API.
# ────────────────────────────────────────────────────────────────────────────
FROM node:22-alpine AS build
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY package.json package-lock.json ./
COPY packages/shared ./packages/shared
COPY apps/api ./apps/api

RUN npm run build --workspace @worksphere/shared \
 && npm run build --workspace @worksphere/api

# ────────────────────────────────────────────────────────────────────────────
# 3. prod-deps — production-only node_modules for the api workspace
#    (+ the @worksphere/shared workspace symlink).
# ────────────────────────────────────────────────────────────────────────────
FROM node:22-alpine AS prod-deps
WORKDIR /app

COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/

RUN npm ci --omit=dev --workspace @worksphere/api

# ────────────────────────────────────────────────────────────────────────────
# 4. runtime — minimal image, non-root user.
#    Keeps the /app/{packages,apps} layout so the node_modules workspace
#    symlink (@worksphere/shared -> ../../packages/shared) resolves.
# ────────────────────────────────────────────────────────────────────────────
FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app

COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node package.json ./
COPY --from=build --chown=node:node /app/packages/shared/package.json ./packages/shared/package.json
COPY --from=build --chown=node:node /app/packages/shared/dist ./packages/shared/dist
COPY --from=build --chown=node:node /app/apps/api/package.json ./apps/api/package.json
COPY --from=build --chown=node:node /app/apps/api/dist ./apps/api/dist

# node:22-alpine ships a non-root `node` user (uid 1000).
USER node
WORKDIR /app/apps/api

EXPOSE 4000

# Alpine's busybox wget probes the unauthenticated /health endpoint.
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -q --spider "http://127.0.0.1:${PORT:-4000}/health" || exit 1

CMD ["node", "dist/server.js"]
