# Database Schema

Firebase Firestore — document-based NoSQL.

## Collections

### `users/{userId}`
Identity document, mirrored from Firebase Auth.

| Field | Type | Notes |
|-------|------|-------|
| email | string | |
| displayName | string | |
| photoURL | string \| null | |
| role | `super_admin\|hr_manager\|team_leader\|employee` | |
| employeeId | string \| null | Link to `employees/{id}` |
| emailVerified | boolean | |
| isActive | boolean | |
| lastLoginAt | ISO string \| null | |

---

### `employees/{employeeId}`
HR profile record.

| Field | Type | Notes |
|-------|------|-------|
| userId | string \| null | |
| employeeCode | string | e.g. WS-0042 |
| firstName, lastName | string | |
| email, phone | string | |
| avatarUrl | string \| null | Firebase Storage URL |
| jobTitle | string | |
| departmentId | string \| null | FK → `departments` |
| managerId | string \| null | FK → `users` |
| employmentType | `full_time\|part_time\|contract\|intern` | |
| status | `active\|on_leave\|suspended\|terminated` | |
| hireDate, terminationDate | YYYY-MM-DD | |
| salary | `{ amount, currency, period, effectiveDate }` \| null | |
| skills | string[] | |
| departmentName | string \| null | Denormalized |
| searchTokens | string[] | Prefix search tokens |

#### Subcollections

**`employees/{id}/history`** — immutable employment events.

**`employees/{id}/documents`** — HR documents.

---

### `departments/{deptId}`

| Field | Type |
|-------|------|
| name | string |
| description | string \| null |
| headId | string \| null |
| employeeCount | number (denormalized) |

---

### `attendance/{employeeId}_{date}`

Doc ID is deterministic: `${employeeId}_${YYYY-MM-DD}`.

| Field | Type |
|-------|------|
| employeeId | string |
| employeeName | string (denormalized) |
| date | YYYY-MM-DD |
| checkInAt, checkOutAt | ISO string \| null |
| status | `present\|late\|absent\|half_day\|on_leave\|holiday\|weekend` |
| workedMinutes, overtimeMinutes, lateMinutes | number |
| adjustedBy, adjustmentReason | string \| null |

---

### `leaveRequests/{requestId}`

| Field | Type |
|-------|------|
| employeeId, employeeName | string |
| type | `annual\|sick\|unpaid\|maternity\|paternity\|bereavement\|other` |
| startDate, endDate | YYYY-MM-DD |
| days | number (business days) |
| reason | string |
| status | `pending\|approved\|rejected\|cancelled` |
| reviewedBy, reviewedByName, reviewNote | string \| null |

---

### `leaveBalances/{employeeId}_{year}`

| Field | Type |
|-------|------|
| employeeId | string |
| year | number |
| balances | `Record<LeaveType, { entitled, used, pending }>` |

---

### `contracts/{contractId}`

| Field | Type |
|-------|------|
| employeeId, employeeName | string |
| contractNumber | string (e.g. CT-2026-0001) |
| type | `permanent\|fixed_term\|probation\|freelance` |
| status | `draft\|active\|expiring_soon\|expired\|terminated\|renewed` |
| startDate, endDate | YYYY-MM-DD |
| salary | `{ amount, currency, period }` |
| reminderDays | number |
| renewedFromId, renewedToId | string \| null |

---

### `notifications/{notifId}`

One document per notification per recipient.

| Field | Type |
|-------|------|
| userId | string |
| type | NotificationType enum |
| title, body | string |
| link | string \| null |
| read | boolean |
| readAt | ISO string \| null |

---

### `fcmTokens/{tokenHash}`

Doc ID = sha256(token).

| Field | Type |
|-------|------|
| userId | string |
| token | string |
| platform | `web\|android\|ios` |
| lastSeenAt | ISO string |

---

### `aiConversations/{convId}`

| Field | Type |
|-------|------|
| userId | string |
| title | string |
| lastMessageAt | ISO string |
| messageCount | number |

#### Subcollection: `aiConversations/{id}/messages`

---

### `auditLogs/{logId}`

Append-only. Never updated or deleted.

| Field | Type |
|-------|------|
| action | AuditAction enum |
| severity | `info\|warning\|critical` |
| actorId, actorName, actorRole | string |
| targetType, targetId | string \| null |
| description | string |
| ip, userAgent | string \| null |

---

### `refreshTokens/{jti}`

| Field | Type |
|-------|------|
| userId | string |
| familyId | string (rotation group) |
| revokedAt | ISO string \| null |
| expiresAt | ISO string |

---

### `companySettings/counters`

Single doc. Contains `employeeSeq: number` and `contractSeq: number` — incremented inside transactions to generate human-readable codes.

## Indexes (required)

| Collection | Fields | Purpose |
|------------|--------|---------|
| employees | searchTokens (array), createdAt (desc) | Prefix search |
| attendance | employeeId, date | Per-employee date lookup |
| attendance | date, status | Team attendance view |
| leaveRequests | employeeId, status | My requests |
| leaveRequests | status | Approval queue |
| contracts | status, endDate | Expiry sweep |
| notifications | userId, read, createdAt | Unread count |
| auditLogs | actorId, createdAt | Per-user audit |
| auditLogs | action, createdAt | Action filter |
