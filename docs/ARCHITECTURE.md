# Architecture

## Overview

WorkSphere AI is a monorepo containing three packages:

- **`@worksphere/shared`** — TypeScript types, Zod validation schemas, RBAC permission matrix. Single source of truth consumed by both API and web.
- **`@worksphere/api`** — Express.js REST API, feature-based folder structure.
- **`@worksphere/web`** — React 19 SPA with lazy-loaded routes and role-based UI gating.

---

## Auth flow

```
Browser (Firebase SDK)
  → signInWithEmailAndPassword
  → getIdToken()  (Firebase ID token)
  → POST /auth/session { idToken }
  → API verifies with Firebase Admin SDK
  → Returns { user: UserDoc, tokens: { accessToken, refreshToken } }
  → Frontend stores in Zustand (persisted to localStorage)
```

- **Access tokens** — 15 minutes, HS256 JWT, contain `{ sub, email, role, employeeId }`
- **Refresh tokens** — 30 days, stored in Firestore `refreshTokens` collection with `jti`, support reuse detection (entire family revoked on replay)
- **Single-flight refresh** — axios interceptor serialises concurrent 401s into one refresh request

---

## Feature architecture (API)

Each feature slice follows the same four-file pattern:

```
features/<feature>/
  <feature>.logic.ts       # Pure functions, no I/O (unit testable)
  <feature>.repository.ts  # Firestore queries only
  <feature>.service.ts     # Business logic, calls repo + other services
  <feature>.controller.ts  # Thin HTTP handlers (validate → service → respond)
  <feature>.routes.ts      # Express Router, applies middleware
```

Services never touch Firestore directly — always through a repository.
Controllers never contain business logic.

---

## Firestore data model

All Firestore interactions go through `BaseRepository<T>`:

```typescript
class BaseRepository<T extends BaseDocument> {
  protected collection: CollectionReference<T>
  async findById(id: string): Promise<T | null>
  async create(id: string, data: Omit<T, 'id' | 'createdAt' | 'updatedAt'>): Promise<T>
  async update(id: string, data: Partial<T>): Promise<T>
  async delete(id: string): Promise<void>
  protected async runQuery(query: Query): Promise<T[]>
}
```

---

## Frontend architecture

```
apps/web/src/
  app/
    router.tsx          # Lazy-loaded routes + RequireAuth / RequirePermission guards
  components/
    ui/                 # shadcn/ui primitives
    layout/             # DashboardLayout, AuthLayout, Sidebar, NotificationBell…
    common/             # Shared page components (EmptyState, Pagination…)
  features/
    <feature>/
      api.ts            # TanStack Query hooks (useQuery + useMutation)
      pages/            # Page components (lazy-loaded default exports)
      components/       # Feature-specific components (dialogs, forms)
  stores/
    auth-store.ts       # Zustand persist; user + tokens + initialized flag
    theme-store.ts      # Zustand persist; light / dark / system
  lib/
    api-client.ts       # Axios instance; token injection; single-flight refresh
    firebase.ts         # Firebase app initialisation
    query-client.ts     # TanStack QueryClient + centralised queryKeys factory
  hooks/
    useDebounce.ts      # Generic debounce hook
```

---

## RBAC

Permissions are defined in `packages/shared/src/constants/permissions.ts`.

```typescript
roleHasPermission(role: Role, permission: Permission): boolean
```

Used in:
- **API** — `authorize(PERMISSIONS.X)` middleware before every handler
- **Frontend** — `usePermissions().can(PERMISSIONS.X)` to show/hide UI elements; `RequirePermission` route guard

---

## Scheduled jobs (API)

`apps/api/src/scheduler.ts` runs three cron jobs via `node-cron`:

| Job | Schedule | Purpose |
|-----|----------|---------|
| Contract expiry sweep | Daily 07:00 | Marks expiring contracts, sends notifications |
| Attendance reminder | Mon–Fri 09:15 | Reminds employees who haven't checked in |
| Missed checkout | Mon–Fri 20:00 | Marks employees who forgot to check out |
