# WorkSphere AI

AI-powered HR & Workforce Management SaaS — production-ready monorepo.

## Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19 + TypeScript, Vite, React Router, TanStack Query, Zustand, Tailwind CSS, shadcn/ui |
| Backend | Node.js + Express.js + TypeScript |
| Database | Firebase Firestore |
| Auth | Firebase Authentication + API JWT pair (15-min access / 30-day refresh) |
| Storage | Firebase Storage |
| Push | Firebase Cloud Messaging |
| Email | Nodemailer |
| AI | OpenAI API (gpt-4o) |

## Monorepo layout

```
worksphere/
├── packages/
│   └── shared/          # Types, Zod schemas, RBAC permissions (shared by api + web)
├── apps/
│   ├── api/             # Express REST API
│   └── web/             # React SPA
└── docs/                # Architecture, database, deployment, testing docs
```

## Quick start

### Prerequisites

- Node.js 20+
- npm 10+
- Firebase project (Firestore, Auth, Storage, FCM enabled)
- OpenAI API key

### Environment

Copy the env examples and fill in your values:

```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
```

### Install & run

```bash
npm install            # install all workspace dependencies
npm run build:shared   # build shared package first
npm run dev            # start api (port 4000) + web (port 5173) concurrently
```

### Build for production

```bash
npm run build          # build all workspaces
```

## Features

- **Authentication** — email/password via Firebase Auth + server-side JWT session, email verification, password reset
- **RBAC** — 4 roles: Super Admin, HR Manager, Team Leader, Employee; permission-based guards on every route and UI element
- **Employee management** — profiles, departments, employment history, salary, document uploads
- **Attendance** — daily check-in/check-out, overtime tracking, monthly reports, manual adjustments
- **Leave management** — multi-type requests, approval workflow, leave balance tracking, team calendar
- **Contracts** — full lifecycle management, AI risk scoring, automatic expiration alerts via cron
- **AI assistant** — conversational HR chatbot with live data grounding; role-scoped context
- **Analytics** — headcount trends, attendance analytics, leave distribution, department metrics
- **Notifications** — real-time in-app + Firebase Cloud Messaging push notifications
- **Audit log** — immutable append-only trail of all system actions
- **Dark mode** — full light/dark/system theme support

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Database schema](docs/DATABASE.md)
- [Deployment guide](docs/DEPLOYMENT.md)
- [Testing strategy](docs/TESTING.md)
- [API reference](docs/API.md)

## License

UNLICENSED — private codebase.
