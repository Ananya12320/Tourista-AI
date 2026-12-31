# TOURISTA AI Security Specification

## 1. Data Invariants
1. A `UserProfile` at `/users/{userId}` can only be read, created, or updated by the verified authenticated user matching `userId`.
2. Private PII (`email`, `photoUrl`) is isolated in `/users/{userId}/private/info` and strictly readable/writable only by `userId`.
3. Every `Conversation` at `/conversations/{conversationId}` must have `ownerId == request.auth.uid`, valid ID format, bounded title/preview strings, and server-validated timestamps (`request.time`).
4. Every `ChatMessage` at `/conversations/{conversationId}/messages/{messageId}` must belong to an existing parent `Conversation` whose `ownerId == request.auth.uid` (Master Gate), and `message.ownerId == request.auth.uid` and `message.conversationId == conversationId`.
5. Every `Trip` at `/trips/{tripId}` must have `ownerId == request.auth.uid`, bounded fields, and terminal state locking once `status == 'completed'`.
6. All list queries on `/conversations` and `/trips` enforce `resource.data.ownerId == request.auth.uid` directly in the rule.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Conversation Create**: `auth: null` writing to `/conversations/conv_1` -> Denied by `isSignedIn()`.
2. **Unverified Email Write**: `auth: { uid: 'u1', token: { email_verified: false } }` writing to `/conversations/conv_1` -> Denied by `isVerifiedUser()`.
3. **Identity Spoofing on Conversation**: `auth.uid = 'u1'` creating `/conversations/conv_2` with `ownerId: 'u2'` -> Denied by `data.ownerId == request.auth.uid`.
4. **Shadow Field Injection on Profile**: Creating `/users/u1` with extra key `isAdmin: true` -> Denied by `data.keys().hasOnly([...])`.
5. **Path ID Poisoning**: Creating `/conversations/invalid$id!@#` -> Denied by `isValidId(conversationId)`.
6. **Oversized String DoS**: Creating `/conversations/c1` with 2,000-char `title` -> Denied by `data.title.size() <= 160`.
7. **Timestamp Forgery**: Creating `/trips/t1` with client-supplied past `createdAt` instead of `request.time` -> Denied by `data.createdAt == request.time`.
8. **Orphaned Message Write**: Creating `/conversations/nonexistent/messages/m1` -> Denied by Master Gate `exists(/conversations/nonexistent)`.
9. **Cross-Tenant Message Write**: `u1` creating `/conversations/c_owned_by_u2/messages/m1` -> Denied by Master Gate `get(...).data.ownerId == request.auth.uid`.
10. **PII Cross-User Read**: `u1` reading `/users/u2/private/info` -> Denied by `isOwner(userId)`.
11. **Blanket List Query**: `u1` listing `/conversations` without `where('ownerId', '==', 'u1')` -> Denied by `resource.data.ownerId == request.auth.uid`.
12. **Terminal Trip Mutation**: Updating a `Trip` whose `existing().status == 'completed'` -> Denied by terminal state lock.
