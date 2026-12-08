# Character Archive — Firestore Security Specification

## 1. Data Invariants
1. **Strict Private Vault Isolation**: Every document across all 22 subcollections lives under `/users/{userId}/...` and is exclusively readable/writable by the verified authenticated owner (`request.auth.uid == userId && request.auth.token.email_verified == true`).
2. **Master Gate Parent Existence**: Subcollection creates and updates verify the parent `/users/{userId}` vault document exists via `exists(...)`.
3. **Immutable Identity & Timestamps**: `ownerId`, `id`, and `createdAt` cannot be modified after creation. `createdAt` (on create) and `updatedAt` (on create & update) must equal `request.time`.
4. **No Shadow Fields**: Every collection enforces strict `keys().hasAll(...)` and `keys().hasOnly(...)` on create, and `incoming().diff(existing()).affectedKeys().hasOnly(...)` on update.
5. **Bounded Strings & Arrays**: Every string enforces explicit `.size() <= MAX` bounds matching `firebase-blueprint.json`; every array enforces `.size() <= MAX` and checks element type on non-empty index `0`.
6. **Path Variable Hardening**: All `{userId}` and `{docId}` single-document targets enforce `isValidId()` (`^[a-zA-Z0-9_\-]+$`, `<= 128` chars).

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Unauthenticated Read**: `GET /users/uidA/characters/char1` with `auth == null`.
2. **Cross-Tenant Read (PII / Vault Leak)**: `GET /users/uidA` or `LIST /users/uidA/userNotes` as `uidB`.
3. **Unverified Email Write**: `CREATE /users/uidA/characters/char1` with `email_verified == false`.
4. **Identity Spoofing**: `CREATE /users/uidA/characters/char1` with `ownerId: "uidB"`.
5. **Shadow / Ghost Field Injection**: `CREATE /users/uidA/userNotes/note1` adding extra field `isAdmin: true`.
6. **Immutable Field Tampering**: `UPDATE /users/uidA/characters/char1` changing `createdAt` or `ownerId`.
7. **Client Timestamp Forgery**: `CREATE /users/uidA/franchises/f1` with forged past `createdAt` instead of `request.time`.
8. **Path ID Poisoning**: `CREATE /users/uidA/characters/invalid..id/poison` or 300-char doc ID.
9. **Oversized Payload (Denial of Wallet)**: `CREATE /users/uidA/userNotes/n1` with `notes` > 8000 chars.
10. **Array Overflow / Type Poisoning**: `CREATE /users/uidA/collections/c1` with `versionIds` > 200 items or non-string first element `[123]`.
11. **Invalid Enum Injection**: `CREATE /users/uidA/sources/s1` with `credibility: "fabricated"`.
12. **Orphan Subcollection Write**: `CREATE /users/uidA/works/w1` when parent `/users/uidA` does not exist.
