# WorkSphere AI — REST API Reference

Base URL: `/api/v1` · All responses use the envelope:

```jsonc
// success
{ "success": true, "data": { ... }, "meta": { "total": 120, "page": 1, "pageSize": 20, "totalPages": 6 } }
// error
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "...", "details": [ ... ] } }
```

Authentication: `Authorization: Bearer <accessToken>` (API JWT, 15-min TTL). Refresh via `POST /auth/refresh`. Error code `TOKEN_EXPIRED` signals the client to refresh and replay.

Request/response shapes referenced below (e.g. `LoginInput`, `EmployeeDoc`) are defined in `@worksphere/shared` (`packages/shared/src`). Validation uses the same Zod schemas server-side.

Permissions are role-derived; see `packages/shared/src/constants/permissions.ts` for the role → permission matrix.

---

## Auth — `/auth`

Flow: the web client authenticates against **Firebase Auth with the client SDK**
(`signInWithEmailAndPassword` / `createUserWithEmailAndPassword`), then exchanges the Firebase
ID token for the API's own JWT pair. This keeps a live Firebase session on the client for
real-time Firestore notification subscriptions and FCM, while all REST calls use API JWTs.

| Method | Path | Auth | Body / Query | Returns | Notes |
|---|---|---|---|---|---|
| POST | `/auth/register` | — | `RegisterExchangeInput` (`{ idToken, displayName }`) | `AuthSession` | Client already created the Firebase user. Verifies idToken, creates `users` doc (role `employee`), sends verification email via Nodemailer, audit `auth.register`. Strict rate limit. |
| POST | `/auth/session` | — | `SessionExchangeInput` (`{ idToken }`) | `AuthSession` | Login exchange. Verifies idToken, 403 `USER_DISABLED` if `isActive=false`, updates `lastLoginAt`, issues JWT pair. Audit `auth.login`. Strict rate limit. |
| POST | `/auth/refresh` | — | `RefreshTokenInput` | `AuthTokens` | Rotates refresh token (old jti invalidated, reuse detection revokes the family). |
| POST | `/auth/logout` | Bearer | `RefreshTokenInput` | `{ ok: true }` | Revokes the refresh token. Audit `auth.logout`. |
| POST | `/auth/forgot-password` | — | `ForgotPasswordInput` | `{ ok: true }` | Generates a Firebase reset link (Admin SDK) and emails it via Nodemailer. Always 200 (no user enumeration). |
| POST | `/auth/verify-email/resend` | Bearer | — | `{ ok: true }` | Generates a Firebase verification link (Admin SDK) and emails it via Nodemailer. |
| GET | `/auth/me` | Bearer | — | `UserDoc` | Current user profile; re-syncs `emailVerified` from Firebase Auth into the `users` doc. |

## Users (admin) — `/users`

| Method | Path | Permission | Body / Query | Returns |
|---|---|---|---|---|
| GET | `/users` | `user:manage:roles` | `{ search?, page?, pageSize? }` | `UserDoc[]` + meta |
| PATCH | `/users/:id/role` | `user:manage:roles` | `ChangeRoleInput` | `UserDoc` — audit `user.role_changed` (severity `critical`) |
| PATCH | `/users/:id/status` | `user:manage:roles` | `{ isActive: boolean }` | `UserDoc` — audit `user.deactivated` / `user.activated` |

## Employees — `/employees`

| Method | Path | Permission | Body / Query | Returns |
|---|---|---|---|---|
| GET | `/employees` | `employee:read:all` or `employee:read:team` | `EmployeeListQuery` | `EmployeeDoc[]` + meta. Team leaders see only `managerId == self`. Search matches name/email/code (prefix). |
| POST | `/employees` | `employee:create` | `CreateEmployeeInput` | `EmployeeDoc` — generates `employeeCode` (`WS-####`), seeds leave balance, history entry `hired`, audit. |
| GET | `/employees/:id` | read:all, read:team, or self | — | `EmployeeDoc` (salary stripped unless HR+ or self) |
| PATCH | `/employees/:id` | `employee:update` (salary changes additionally require `employee:update:salary`) | `UpdateEmployeeInput` | `EmployeeDoc` — history entries for salary/status/department changes, audit |
| DELETE | `/employees/:id` | `employee:delete` | — | `{ ok: true }` — soft delete: status `terminated`, audit |
| GET | `/employees/:id/history` | same as detail read | — | `EmploymentHistoryEntry[]` |
| GET | `/employees/:id/documents` | same as detail read | — | `EmployeeDocument[]` |
| POST | `/employees/:id/documents` | `employee:document:upload` | multipart: `file` + `UploadDocumentInput` | `EmployeeDocument` — pdf/png/jpg/docx ≤ 10 MB, stored at `employees/{id}/documents/{uuid}` |
| DELETE | `/employees/:id/documents/:docId` | `employee:document:upload` | — | `{ ok: true }` |

## Departments — `/departments`

| Method | Path | Permission | Body | Returns |
|---|---|---|---|---|
| GET | `/departments` | any authenticated | — | `DepartmentDoc[]` |
| POST | `/departments` | `department:manage` | `DepartmentInput` | `DepartmentDoc` |
| PATCH | `/departments/:id` | `department:manage` | `DepartmentInput` | `DepartmentDoc` |
| DELETE | `/departments/:id` | `department:manage` | — | `{ ok: true }` — 409 if employees still assigned |

## Attendance — `/attendance`

| Method | Path | Permission | Body / Query | Returns |
|---|---|---|---|---|
| POST | `/attendance/check-in` | `attendance:check:self` | `CheckInInput` | `AttendanceDoc` — 409 if already checked in; sets `late`/`lateMinutes` from `WORKDAY_START` + grace |
| POST | `/attendance/check-out` | `attendance:check:self` | `CheckOutInput` | `AttendanceDoc` — computes `workedMinutes`, `overtimeMinutes`; 409 if not checked in |
| GET | `/attendance/today` | `attendance:read:self` | — | `AttendanceDoc \| null` for current user |
| GET | `/attendance` | read:self/team/all (scope narrows) | `AttendanceListQuery` | `AttendanceDoc[]` + meta |
| GET | `/attendance/report` | `attendance:report` (or team for leads) | `MonthlyReportQuery` | `AttendanceSummary[]` |
| POST | `/attendance/adjust` | `attendance:adjust` | `AdjustAttendanceInput` | `AttendanceDoc` — audit `attendance.adjusted` (warning) |

## Leave — `/leave`

| Method | Path | Permission | Body / Query | Returns |
|---|---|---|---|---|
| POST | `/leave/requests` | `leave:request:self` | `CreateLeaveRequestInput` | `LeaveRequestDoc` — validates balance, computes business days, marks balance `pending`, notifies approvers |
| GET | `/leave/requests` | read scope narrows by role | `LeaveListQuery` | `LeaveRequestDoc[]` + meta |
| GET | `/leave/requests/:id` | owner or approver scope | — | `LeaveRequestDoc` |
| POST | `/leave/requests/:id/review` | `leave:approve:team` / `leave:approve:all` | `ReviewLeaveInput` | `LeaveRequestDoc` — approve moves pending→used; reject releases; notifies requester (in-app + email); audit |
| POST | `/leave/requests/:id/cancel` | owner, while `pending` | — | `LeaveRequestDoc` — releases pending balance |
| GET | `/leave/balance` | self (or `?employeeId=` with team/all read) | `{ employeeId?, year? }` | `LeaveBalanceDoc` |
| PUT | `/leave/balance` | `leave:balance:manage` | `AdjustBalanceInput` | `LeaveBalanceDoc` — audit `leave.balance_adjusted` |
| GET | `/leave/calendar` | `leave:read:team` / `leave:read:all` | `CalendarQuery` | `TeamCalendarEntry[]` (approved + pending of visible scope) |

## Contracts — `/contracts`

| Method | Path | Permission | Body / Query | Returns |
|---|---|---|---|---|
| GET | `/contracts` | `contract:read:all`; employees see own via `contract:read:self` | `ContractListQuery` | `ContractDoc[]` + meta |
| POST | `/contracts` | `contract:create` | `CreateContractInput` | `ContractDoc` — number `CT-YYYY-####`; marks previous active contract `renewed` if any |
| GET | `/contracts/:id` | read:all or owner | — | `ContractDoc` |
| PATCH | `/contracts/:id` | `contract:update` | `UpdateContractInput` | `ContractDoc` |
| POST | `/contracts/:id/renew` | `contract:update` | `RenewContractInput` | `ContractDoc` (the new one) — links `renewedFromId`/`renewedToId`, audit `contract.renewed` |
| DELETE | `/contracts/:id` | `contract:delete` | — | `{ ok: true }` (draft only; otherwise 409) |
| GET | `/contracts/insights/risk` | `ai:insights:all` | — | `ContractRiskAssessment[]` — OpenAI-scored expiry/renewal risk |

Daily job `contract-expiration`: recomputes statuses (`active → expiring_soon → expired`), sends one-time alerts (in-app + email to HR + employee), audit as system.

## Notifications — `/notifications`

| Method | Path | Permission | Body / Query | Returns |
|---|---|---|---|---|
| GET | `/notifications` | self | `{ page?, pageSize?, unreadOnly? }` | `NotificationDoc[]` + meta |
| GET | `/notifications/unread-count` | self | — | `{ count: number }` |
| POST | `/notifications/:id/read` | self (owner) | — | `NotificationDoc` |
| POST | `/notifications/read-all` | self | — | `{ ok: true }` |
| POST | `/notifications/tokens` | self | `RegisterFcmTokenInput` | `{ ok: true }` — registers FCM device token |
| POST | `/notifications/broadcast` | `notification:broadcast` | `BroadcastInput` | `{ delivered: number }` — audit |

Real-time delivery: clients subscribe to `notifications` where `userId == uid` via Firestore `onSnapshot` (read-only security rule), plus FCM push.

## AI — `/ai`

| Method | Path | Permission | Body / Query | Returns |
|---|---|---|---|---|
| POST | `/ai/chat` | `ai:chat` | `AiChatInput` | `AiChatResponse` — HR chatbot grounded with live workforce context scoped to the caller's role; persists conversation; audit `ai.chat` |
| GET | `/ai/conversations` | self | — | `AiConversationDoc[]` |
| GET | `/ai/conversations/:id/messages` | self (owner) | — | `AiMessageDoc[]` |
| DELETE | `/ai/conversations/:id` | self (owner) | — | `{ ok: true }` |
| POST | `/ai/reports` | `ai:insights:team` / `ai:insights:all` | `AiReportInput` | `AiInsightReport` — natural-language report over aggregated data; audit `ai.report_generated` |

The AI service NEVER receives raw salary data for non-HR callers and refuses questions outside the caller's permission scope (scope is enforced when building context, not by the model).

## Analytics — `/analytics`

| Method | Path | Permission | Query | Returns |
|---|---|---|---|---|
| GET | `/analytics/overview` | `analytics:view:team` / `analytics:view:all` | `{ months?, departmentId? }` | `AnalyticsOverview` — team leads get data filtered to their team |

## Audit — `/audit`

| Method | Path | Permission | Query | Returns |
|---|---|---|---|---|
| GET | `/audit` | `audit:read` | `AuditListQuery` | `AuditLogDoc[]` + meta (newest first) |

---

## Error codes

`BAD_REQUEST` 400 · `UNAUTHORIZED` / `TOKEN_EXPIRED` 401 · `FORBIDDEN` 403 · `NOT_FOUND` 404 · `CONFLICT` 409 · `VALIDATION_ERROR` 422 · `RATE_LIMITED` 429 · `INTERNAL_ERROR` 500 · `EXTERNAL_SERVICE_ERROR` 502
