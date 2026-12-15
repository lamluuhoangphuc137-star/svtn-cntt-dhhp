# Security Specification — HPUNI IT Faculty Volunteer Club

## 1. Data Invariants
1. **Verified Identity Gate**: Every read and write requires `request.auth != null && request.auth.token.email_verified == true`. Unauthenticated or unverified accounts receive `PERMISSION_DENIED` on all collections.
2. **No Self-Assigned Privilege Escalation**: A non-admin user creating `/users/{uid}` MUST set `role == 'student'`, `ownerUid == request.auth.uid`, and `trainingPoints == 90`. Only the bootstrapped admin (`kien1722004@gmail.com` with `email_verified == true`) can write `/admins/{uid}`, and only admins can write `/managers/{uid}` or change user `role`.
3. **Master Gate Relational Sync (Campaign Participants)**: A participant document at `/campaigns/{campaignId}/participants/{participantId}` CANNOT be created unless `/campaigns/{campaignId}` exists (`exists(...)`) and `incoming().campaignId == campaignId`. Students can ONLY self-register when the parent campaign status is `'recruiting'` or `'ongoing'` (never `'completed'`), and MUST set `attendanceStatus == 'registered'` and `pointsAwarded == false`.
4. **Terminal State Locking**:
   - Once a `Campaign` reaches `status == 'completed'`, non-admin updates are blocked; only admins can override/correct it.
   - Once a `RecruitmentApplication` reaches `status == 'approved'` or `'rejected'`, non-admin updates are blocked; only admins can override/correct it.
   - Once a `CampaignParticipant` has `pointsAwarded == true`, non-admin modifications to `pointsAwarded` or `attendanceStatus` are locked.
5. **PII Isolation (Split Collection)**: Private phone numbers and personal emails are isolated into `/users/{userId}/private/info`, `/members/{memberId}/private/contact`, and `/applications/{applicationId}/private/contact`, readable strictly by the record owner (`ownerUid == request.auth.uid`) or verified admins/managers.
6. **Temporal & Immutability Integrity**: `createdAt == request.time` on create; `updatedAt == request.time` on update; `createdAt`, `ownerUid`, `createdByUid`, `id`, and `campaignId` are immutable after creation.
7. **Strict Key Allowlists & Size Bounds**: Every create validates `keys().hasAll(...) && keys().hasOnly(...)`; every update validates `isValid[Entity](incoming())` AND `incoming().diff(existing()).affectedKeys().hasOnly(...)`. Every string has an explicit `.size()` bound; every array is bounded (`<= 20`); every document ID is guarded by `isValidId()`.
8. **Secure List Queries (Zero `get()`/`exists()` in `allow list`)**: Every `allow list` validates `resource.data` directly (e.g., `resource.data.isPublic == true`, `resource.data.ownerUid == request.auth.uid`, or `isBootstrappedAdmin()`), with zero `get()` or `exists()` lookups.

## 2. The "Dirty Dozen" Attack Payloads

1. **P01 — Self-Assigned Admin Escalation (Create User)**: Student attempts to create `/users/attackerUid` with `{ role: "admin", ownerUid: "attackerUid", ... }`. Expected: `PERMISSION_DENIED`.
2. **P02 — Privilege Escalation via Update**: Student attempts to update `/users/studentUid` with `{ role: "admin", updatedAt: serverTimestamp() }`. Expected: `PERMISSION_DENIED`.
3. **P03 — Shadow Field Injection ("Ghost Field")**: Manager updates `/clubs/dept-media` with valid fields plus `{ isVerified: true }`. Expected: `PERMISSION_DENIED`.
4. **P04 — Email Spoofing (Unverified Admin Email)**: Attacker authenticates with `{ email: "kien1722004@gmail.com", email_verified: false }` and attempts to read `/users` or write `/clubs/dept-board`. Expected: `PERMISSION_DENIED`.
5. **P05 — PII Blanket Leak (Member Private Contact)**: Student A attempts `get` on `/members/HPUNI-V002/private/contact` owned by Student B. Expected: `PERMISSION_DENIED`.
6. **P06 — Unbounded / Poisoned Document ID**: User attempts to create `/applications/<200-char-invalid-id$!>` with special characters / oversized ID. Expected: `PERMISSION_DENIED`.
7. **P07 — Orphaned Subcollection Write**: Student attempts to create `/campaigns/NON_EXISTENT_CAMP/participants/P-1` for a campaign that does not exist. Expected: `PERMISSION_DENIED`.
8. **P08 — Self-Awarding Attendance Points**: Student creates `/campaigns/CAMP-2026-03/participants/P-hack` with `{ attendanceStatus: "present", pointsAwarded: true }`. Expected: `PERMISSION_DENIED`.
9. **P09 — Terminal State Bypass (Completed Campaign Registration)**: Student attempts to register in `/campaigns/CAMP-2026-02/participants/P-late` where parent campaign `status == "completed"`. Expected: `PERMISSION_DENIED`.
10. **P10 — Client Timestamp Spoofing**: Manager creates `/news/NEWS-999` with `createdAt: Timestamp(2020-01-01)` instead of `request.time`. Expected: `PERMISSION_DENIED`.
11. **P11 — Value Poisoning on Allowed Update Field**: Student updates own `/applications/APP-99` with `{ reason: "<3000 chars>" }` or `{ status: 12345 }`. Expected: `PERMISSION_DENIED`.
12. **P12 — Unauthorized List Scraping of Private Applications**: Student executes unconstrained `getDocs(collection(db, "applications"))` without `where("ownerUid", "==", uid)`. Expected: `PERMISSION_DENIED`.
