# syntax=docker/dockerfile:1
# WorkSphere AI — web client image (static build served by nginx).
# Build from the REPO ROOT so the npm workspace layout is available:
#   docker build -f apps/web/Dockerfile -t worksphere-web \
#     --build-arg VITE_FIREBASE_API_KEY=... --build-arg VITE_FIREBASE_PROJECT_ID=... .
#
# Vite inlines VITE_* variables at BUILD time — they must be passed as
# build args (they end up in the public JS bundle, so never pass secrets
# that must stay private; the Firebase web config is public by design).

# ────────────────────────────────────────────────────────────────────────────
# 1. build — install workspace deps, compile @worksphere/shared, vite build.
# ────────────────────────────────────────────────────────────────────────────
FROM node:22-alpine AS build
WORKDIR /app

# Root + every workspace manifest (the lock file spans all workspaces, so all
# package.json files must be present for `npm ci` to validate it). Copying
# manifests first keeps this layer cached until a dependency changes.
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/

RUN npm ci --workspace @worksphere/shared --workspace @worksphere/web

COPY packages/shared ./packages/shared
COPY apps/web ./apps/web

# Vite build-time configuration (see apps/web/.env.example).
ARG VITE_API_URL
ARG VITE_FIREBASE_API_KEY
ARG VITE_FIREBASE_AUTH_DOMAIN
ARG VITE_FIREBASE_PROJECT_ID
ARG VITE_FIREBASE_STORAGE_BUCKET
ARG VITE_FIREBASE_MESSAGING_SENDER_ID
ARG VITE_FIREBASE_APP_ID
ARG VITE_FIREBASE_VAPID_KEY

ENV VITE_API_URL=$VITE_API_URL \
    VITE_FIREBASE_API_KEY=$VITE_FIREBASE_API_KEY \
    VITE_FIREBASE_AUTH_DOMAIN=$VITE_FIREBASE_AUTH_DOMAIN \
    VITE_FIREBASE_PROJECT_ID=$VITE_FIREBASE_PROJECT_ID \
    VITE_FIREBASE_STORAGE_BUCKET=$VITE_FIREBASE_STORAGE_BUCKET \
    VITE_FIREBASE_MESSAGING_SENDER_ID=$VITE_FIREBASE_MESSAGING_SENDER_ID \
    VITE_FIREBASE_APP_ID=$VITE_FIREBASE_APP_ID \
    VITE_FIREBASE_VAPID_KEY=$VITE_FIREBASE_VAPID_KEY

# shared must be compiled before the web build can resolve @worksphere/shared.
RUN npm run build --workspace @worksphere/shared \
 && npm run build --workspace @worksphere/web

# ────────────────────────────────────────────────────────────────────────────
# 2. runtime — nginx serving the static bundle (runs as nginx's own
#    unprivileged worker processes; see apps/web/nginx.conf for SPA fallback,
#    caching and security headers).
# ────────────────────────────────────────────────────────────────────────────
FROM nginx:1.27-alpine AS runtime

COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/web/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget -q --spider http://127.0.0.1:80/ || exit 1

CMD ["nginx", "-g", "daemon off;"]
