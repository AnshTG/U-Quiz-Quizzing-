# Firestore Security Specification — U Quiz

## 1. Core Data Invariants
1. **PII Isolation**: Private account records (`users/{uid}`) contain email and ban flags and must only be readable by the owning user (`request.auth.uid == uid`) or a verified admin. Non-PII leaderboard fields live exclusively in `publicProfiles/{uid}`.
2. **Verified Admin Gate**: Admin privileges are granted only when `exists(/databases/$(database)/documents/admins/$(request.auth.uid))` OR (`request.auth.token.email == 'sunpro882@gmail.com' && request.auth.token.email_verified == true`). Client flags and unverified emails are rejected.
3. **Owner-Only Subcollections**: `quizHistory` and `savedQuizzes` under `users/{uid}` are readable and writable only by `uid` or a verified admin.
4. **Immutable Ownership & Anti-Escalation**: Users cannot change `uid`/`userId`/`creatorId`/`senderId` after creation, and cannot modify their own `isBanned` or `banReason` fields.
5. **Participant-Only DMs**: `p2pConversations/{id}` and its `messages` subcollection require `request.auth.uid in resource.data.participantIds` (bounded to exactly 2 participants).
6. **Path ID & Size Guards**: Every single-document ID passes `isValidId()`, and every string and list field is bounded by `.size()` checks.
7. **Default Deny**: Top-level catch-all denies all access unless explicitly matched and allowed.

## 2. Adversarial ("Dirty Dozen") Test Payloads
1. Unauthenticated read of `users/{victimUid}` -> `PERMISSION_DENIED`.
2. Signed-in non-owner reading `users/{victimUid}` (email PII leak) -> `PERMISSION_DENIED`.
3. Owner updating `users/{uid}` with `isBanned: false` or shadow field `isAdmin: true` -> `PERMISSION_DENIED`.
4. Attacker claiming admin with unverified email `sunpro882@gmail.com` (`email_verified: false`) -> `PERMISSION_DENIED`.
5. Non-owner writing `publicProfiles/{victimUid}` with inflated `totalScore: 999999` -> `PERMISSION_DENIED`.
6. Signed-in user creating `users/{victimUid}/quizHistory/q1` with `userId: victimUid` -> `PERMISSION_DENIED`.
7. Signed-in user overwriting another user's handle in `usernames/{existingHandle}` -> `PERMISSION_DENIED`.
8. Third-party user listing or reading `p2pConversations/{a_b}/messages/{m1}` -> `PERMISSION_DENIED`.
9. Non-owner deleting another user's `sharedQuizzes/{quizId}` or `publicChat/{msgId}` -> `PERMISSION_DENIED`.
10. Non-admin modifying `system/maintenance` or `system/seniorCatalogue_meta` -> `PERMISSION_DENIED`.
11. Signed-in user reading another user's `feedbacks/{fbId}` or listing all `securityAlerts` -> `PERMISSION_DENIED`.
12. Payload with oversized 2,000-character document ID or shadow key on `feedbacks` create -> `PERMISSION_DENIED`.
