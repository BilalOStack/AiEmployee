# Testing Strategy

## Philosophy

- **Unit tests** for pure logic functions (no I/O, no framework)
- **Integration tests** for API routes against a real (emulated) Firestore
- **No mocking of the database** — past incidents showed mock/prod divergence masked broken queries
- **Type safety** as the first layer of defence: all shared types and schemas are validated by TypeScript

---

## Unit tests (`packages/shared` + `*.logic.ts`)

### Shared package

```bash
cd packages/shared
npm test
```

Tests live in `packages/shared/src/__tests__/`.

**Key tests:**

```typescript
// permissions.test.ts
describe('roleHasPermission', () => {
  it('super_admin has all permissions', ...)
  it('employee cannot read all employees', ...)
  it('hr_manager can create employees', ...)
  it('team_leader can approve leave', ...)
})
```

### API logic functions

Each `*.logic.ts` file is unit-testable in isolation:

- `apps/api/src/features/attendance/attendance.logic.ts` — `calculateWorkedMinutes`, `isLate`, `calculateOvertimeMinutes`
- `apps/api/src/features/leave/leave.logic.ts` — `countBusinessDays`, `computeNewBalance`
- `apps/api/src/features/contracts/contract.logic.ts` — `determineContractStatus`, `computeRiskScore`
- `apps/api/src/features/analytics/analytics.logic.ts` — `safeRate`, `lastNDays`, `workdaysElapsedInMonth`

### Frontend utility hooks

- `apps/web/src/hooks/useDebounce.ts`

---

## Running tests

```bash
npm test                    # run all workspace tests
npm test --workspace @worksphere/shared
npm test --workspace @worksphere/api
```

---

## Test tooling

| Layer | Tool |
|-------|------|
| Shared + API logic | Vitest |
| API integration | Vitest + Firebase Emulator Suite |
| Frontend | Vitest + React Testing Library |

### Vitest config (`packages/shared/vitest.config.ts`)

```typescript
import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: { environment: 'node', globals: true },
});
```

---

## Firebase Emulator for integration tests

```bash
firebase emulators:start --only firestore,auth,storage
```

Set `FIRESTORE_EMULATOR_HOST=localhost:8080` before running API tests so the Admin SDK connects to the emulator.

---

## Manual test checklist (pre-release)

### Auth
- [ ] Register new account → email verification flow
- [ ] Login → JWT issued → persisted across page refresh
- [ ] Token refresh (wait 15 min or manually expire in Firestore)
- [ ] Token reuse detection: use old refresh token → session revoked
- [ ] Forgot password email received and link works

### Employees
- [ ] Create employee → employeeCode increments correctly
- [ ] Search by name (prefix search)
- [ ] Upload document → appears in list, downloadable
- [ ] Delete employee with active contracts → blocked

### Attendance
- [ ] Check in → check out → workedMinutes calculated correctly
- [ ] Check in after configured start time → marked as late
- [ ] Cron job marks missed checkouts after 20:00

### Leave
- [ ] Submit request → appears in approver's queue
- [ ] Approve → balance decremented; employee notified
- [ ] Reject with note → employee notified
- [ ] Team calendar shows all approved/pending leaves

### Contracts
- [ ] Create fixed-term contract → status = `active`
- [ ] Cron sweep → status changes to `expiring_soon` within reminder window
- [ ] Renew contract → old contract gets `renewedToId`, new contract created

### AI
- [ ] Chat returns answer grounded in live Firestore data
- [ ] Employee cannot see other employees' salary in AI responses
- [ ] Report generation returns structured sections
