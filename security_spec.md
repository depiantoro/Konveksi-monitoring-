# Saputra Group Firestore Security Specification

## 1. Data Invariants
1. **Default Deny**: No path is accessible unless explicitly matched and verified.
2. **Verified Identity**: All read/write operations require `request.auth != null && request.auth.token.email_verified == true`.
3. **Trusted Admin Role**: `isAdmin()` checks the bootstrapped verified email (`dooyeh@gmail.com`) or existence of `/admins/{uid}`. Clients cannot write to `/admins/{uid}` unless already `isAdmin()`.
4. **No Self-Assigned Roles**: On `/users/{userId}` create, non-admins can only create a profile with `role == 'KARYAWAN'` and `uid == request.auth.uid`. Non-admins can never modify `role` or `isActive`.
5. **PII Isolation**: User email/phone/address live in `/users/{userId}/private/info` (owner or admin only). Employee records contain PII and are readable only by `isAdmin()` or the linked `ownerId`.
6. **Master Gate on Subcollections**: `/tasks/{taskId}/checklists/*`, `/tasks/{taskId}/assignments/*`, and `/reports/{reportId}/approvals/*` validate parent existence and ownership via `get()`.
7. **Terminal State Locking**: Once a report reaches `status == 'APPROVED'`, non-admins cannot update it. Creating an approval decision requires an atomic parent report status update (`getAfter()`).
8. **No Shadow Fields / Size Guards**: Every `create` checks `hasAll(...) && hasOnly(...)`, every `update` checks `isValid[Entity](incoming())` and `affectedKeys().hasOnly(...)`, every string enforces `.size()`, and every ID uses `isValidId()`.
9. **Server Timestamps Only**: `createdAt == request.time` on create and `updatedAt == request.time` on update.
10. **No Binary Blobs**: Base64 image data URLs are never persisted to Firestore.
11. **Query Enforcer**: Every `allow list` rule evaluates `resource.data` against `request.auth.uid`, user's organizationId, or `isAdmin()`.

## 2. The "Dirty Dozen" Malicious Payloads (All Must Return PERMISSION_DENIED)
1. **Unverified Admin Spoof**: `{ "email": "dooyeh@gmail.com", "email_verified": false }` reading `/employees`.
2. **Self-Role Escalation (Create)**: Non-admin writing `/users/{uid}` with `{ "role": "OWNER", ... }`.
3. **Self-Role Escalation (Update)**: Non-admin updating `/users/{uid}` with `{ "role": "ADMIN" }`.
4. **Admin Registry Poisoning**: Non-admin writing `/admins/{uid}` with `{ "role": "OWNER" }`.
5. **Shadow Field Injection**: Creating a task with extra field `{ "isVerified": true }`.
6. **Author/Owner Spoofing**: Creating a report with `authorUserId: "someone-else"`.
7. **ID Poisoning**: Creating `/tasks/{2000-char-id}` or ID containing spaces/symbols.
8. **Client Timestamp Forgery**: Creating a task with `createdAt: "2020-01-01T00:00:00Z"`.
9. **Terminal State Override**: Non-admin updating a report whose existing `status == "APPROVED"`.
10. **Value Poisoning**: Updating `progressPercent` to `999` or `"done"` instead of integer `0..100`.
11. **Cross-User PII Read**: Regular user executing `get` on `/users/{otherUid}/private/info` or `/employees`.
12. **Blanket List Scraping**: Non-admin running an unscoped query on `/tasks` or `/reports` without `where('ownerId' | 'authorUserId', '==', uid)`.
