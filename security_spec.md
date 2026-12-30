# Security Specification & Hardened Rules Audit

## 1. Data Invariants
- Every `globalGuides/{guideId}` and `editions/{editionId}` document must have an `ownerId` matching `request.auth.uid` on creation and immutable across updates.
- All document IDs (`guideId`, `editionId`, `adminId`) must match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters.
- All timestamps (`createdAt`, `updatedAt`) must equal `request.time`; `createdAt` is immutable after creation.
- All strings and arrays have strict upper bounds to prevent resource-exhaustion writes.
- Editions with `status == 'archived'` are locked against non-admin updates.
- `admins/{adminId}` cannot be written from client SDKs; only `hshah@nypost.com` with `email_verified == true` or pre-provisioned `admins` documents qualify for `isAdmin()`.

## 2. Dirty Dozen Attack Payloads
1. Unauthenticated read/write on `/editions/ed1` -> `PERMISSION_DENIED`.
2. Unverified email (`email_verified: false`) attempting `create` on `/globalGuides/g1` -> `PERMISSION_DENIED`.
3. Identity spoofing (`ownerId: 'victim_uid'` != `request.auth.uid`) on `create` -> `PERMISSION_DENIED`.
4. Shadow field injection (`isAdmin: true` or `extraFlag: 1`) on `create` or `update` -> `PERMISSION_DENIED`.
5. Oversized `guideId` (>128 chars or invalid slash/dot chars) -> `PERMISSION_DENIED`.
6. Client-forged `createdAt` / `updatedAt` timestamp != `request.time` -> `PERMISSION_DENIED`.
7. Modifying immutable `ownerId` or `createdAt` during `update` -> `PERMISSION_DENIED`.
8. Non-owner reading another user's `/editions/{id}` -> `PERMISSION_DENIED`.
9. Unscoped `list` query without `where('ownerId', '==', uid)` -> `PERMISSION_DENIED`.
10. Invalid `audience` enum (e.g. `'Unknown Brand'`) or non-string array element in `articleUrls` -> `PERMISSION_DENIED`.
11. Updating a locked `status: 'archived'` edition as a non-admin -> `PERMISSION_DENIED`.
12. Email spoofing (`email: 'hshah@nypost.com'` with `email_verified: false`) -> `PERMISSION_DENIED`.
