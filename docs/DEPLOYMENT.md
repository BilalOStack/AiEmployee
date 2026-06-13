# Deployment Guide

## Prerequisites

- Node.js 20 LTS
- Firebase project with Firestore, Authentication, Storage, and Cloud Messaging enabled
- OpenAI API key
- A domain/host for the API (Railway, Render, Fly.io, GCP Cloud Run)
- A CDN/static host for the web app (Vercel, Netlify, Firebase Hosting)

---

## 1. Firebase setup

### Firestore

1. Create a Firebase project at https://console.firebase.google.com
2. Enable Firestore in **Native** mode
3. Enable Firebase Authentication → Email/Password provider
4. Enable Firebase Storage
5. Enable Firebase Cloud Messaging

### Service account (API)

1. Firebase Console → Project Settings → Service Accounts → Generate new private key
2. Save as `apps/api/service-account.json` (never commit this file)
3. Set `GOOGLE_APPLICATION_CREDENTIALS=./service-account.json` OR copy JSON fields to env vars

### Firestore indexes

Deploy the indexes file:

```bash
firebase deploy --only firestore:indexes
```

The `firestore.indexes.json` file defines all composite indexes required by the app.

---

## 2. Environment variables

### API (`apps/api/.env`)

```bash
NODE_ENV=production
PORT=4000

# Firebase Admin (use service account JSON path or individual vars)
GOOGLE_APPLICATION_CREDENTIALS=./service-account.json
FIREBASE_PROJECT_ID=your-project-id

# JWT
JWT_ACCESS_SECRET=<random 64-char hex>
JWT_REFRESH_SECRET=<random 64-char hex>
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=30d

# Email (Nodemailer)
SMTP_HOST=smtp.sendgrid.net
SMTP_PORT=587
SMTP_USER=apikey
SMTP_PASS=<sendgrid-api-key>
EMAIL_FROM=noreply@yourdomain.com

# OpenAI
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o

# App
FRONTEND_URL=https://app.yourdomain.com
```

### Web (`apps/web/.env`)

```bash
VITE_API_URL=https://api.yourdomain.com/api/v1

VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
VITE_FIREBASE_VAPID_KEY=...
```

---

## 3. Build

```bash
npm install
npm run build:shared   # Must build shared first
npm run build          # Builds api (dist/) and web (dist/)
```

---

## 4. Deploy API

### Railway (recommended for simplicity)

1. Connect GitHub repo to Railway
2. Set root directory to `apps/api`
3. Add all API env vars in Railway dashboard
4. Railway auto-detects Node + runs `npm start`

### Docker (manual)

```dockerfile
FROM node:20-alpine AS base
WORKDIR /app
COPY package*.json ./
COPY packages/shared/package*.json packages/shared/
COPY apps/api/package*.json apps/api/
RUN npm ci --workspace @worksphere/api --workspace @worksphere/shared

FROM base AS build
COPY packages/shared packages/shared
COPY apps/api apps/api
RUN npm run build:shared && npm run build --workspace @worksphere/api

FROM node:20-alpine
WORKDIR /app
COPY --from=build /app/node_modules node_modules
COPY --from=build /app/packages/shared/dist packages/shared/dist
COPY --from=build /app/apps/api/dist apps/api/dist
COPY --from=build /app/apps/api/package.json apps/api/
ENV NODE_ENV=production
EXPOSE 4000
CMD ["node", "apps/api/dist/server.js"]
```

---

## 5. Deploy web

### Vercel

```bash
cd apps/web
npx vercel --prod
```

Set `VITE_*` env vars in Vercel project settings. Set `Output Directory` to `dist` and `Build Command` to `npm run build`.

### Firebase Hosting

```bash
npm run build          # builds web to apps/web/dist
firebase deploy --only hosting
```

---

## 6. CI/CD

GitHub Actions workflows are in `.github/workflows/`:

- **`ci.yml`** — runs on every push/PR: typecheck, lint, unit tests
- **`deploy.yml`** — runs on push to `main`: build → deploy API → deploy web

Configure these secrets in your GitHub repo settings:

```
RAILWAY_TOKEN
FIREBASE_SERVICE_ACCOUNT_JSON
VITE_FIREBASE_API_KEY
VITE_FIREBASE_AUTH_DOMAIN
... (all VITE_ vars)
```

---

## 7. Post-deployment checklist

- [ ] Verify Firebase Auth callback URLs include production domain
- [ ] Configure CORS in `apps/api/src/app.ts` → `ALLOWED_ORIGINS`
- [ ] Set `FRONTEND_URL` env var to production domain
- [ ] Ensure Firestore security rules are deployed (`firebase deploy --only firestore:rules`)
- [ ] Test FCM push notifications with a real browser
- [ ] Create the first Super Admin user manually (Firebase Auth + set role via Firestore)
