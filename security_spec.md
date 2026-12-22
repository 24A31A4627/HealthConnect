# Security Specification — DIGITAL HEALTH Firestore Rules

## 1. Data Invariants
1. **Strict Ownership & PII Isolation**: Every `/users/{userId}` document and subcollection (`records`, `patternLogs`, `notifications`) contains private health or identity data and is strictly accessible only when `request.auth != null`, `request.auth.token.email_verified == true`, and `request.auth.uid == userId`.
2. **Master Gate Relational Integrity**: Subcollection documents (`records`, `patternLogs`, `notifications`) require the parent `/users/{userId}` document to exist before creation.
3. **Immutable Identity & Server Timestamps**: `userId` and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.
4. **Strict Payload Boundaries**: Every string, number, enum, and list size is bounded to prevent oversized writes or shadow field injection.

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Cross-User Read (`get`)**: User B tries to read `/users/userA`.
2. **Cross-User List (`list`)**: User B tries to list `/users/userA/records`.
3. **Unverified Email Write**: User with `email_verified: false` tries to create `/users/userA`.
4. **Identity Spoofing on Create**: User A tries to create `/users/userA/records/r1` with `userId: "userB"`.
5. **Shadow Field Injection**: User A creates `/users/userA` with extra field `isAdmin: true`.
6. **Privilege / Consent Tampering via Partial Update**: User A tries to mutate `userId` or `createdAt` on `/users/userA`.
7. **Timestamp Forgery**: User A creates `/users/userA/records/r1` with a backdated client `createdAt` instead of `request.time`.
8. **ID Poisoning**: User A tries to write `/users/userA/records/invalid$id*with>128chars...`.
9. **Oversized String Exhaustion**: User A submits a 5,000-character `title` on a HealthRecord (limit 200).
10. **Unbounded Array Injection**: User A submits 30 items in `PatternLog.symptoms` (limit 20) or a non-string array element.
11. **Invalid Enum Poisoning**: User A creates a HealthRecord with `type: "prescription_override"`.
12. **Orphaned Subcollection Write**: User A tries to create `/users/userA/patternLogs/2026-12-10` when parent `/users/userA` does not exist.
