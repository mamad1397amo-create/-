# Security Specification — Sangnegar Stone Trading CRM

## 1. Data Invariants
1. Every document across `suppliers`, `buyers`, `inventory`, `inquiries`, and `deals` MUST contain an immutable `ownerId` matching `request.auth.uid`.
2. Users can ONLY `get`, `list`, `create`, `update`, and `delete` records where `resource.data.ownerId == request.auth.uid` (and `request.resource.data.ownerId == request.auth.uid` on writes).
3. All write operations require `request.auth != null && request.auth.token.email_verified == true`.
4. All document IDs (`supplierId`, `buyerId`, `itemId`, `inquiryId`, `dealId`) must satisfy `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, length `<= 128`).
5. `createdAt` and `ownerId` are immortal (immutable on `update`); `createdAt == request.time` on `create`; `updatedAt == request.time` on `create` and `update`.
6. No shadow keys allowed (`hasAll` + `hasOnly` on `create`, `affectedKeys().hasOnly(...)` on `update`).
7. All arrays (`products`, `stoneTypes`, `supplierQuotes`) are strictly bounded in `.size() <= 10`.
8. All numeric financial/volume fields are bounded `>= 0` and `<= 100000000000000` (100 trillion Toman).
9. Every string field has an explicit `.size()` check.
10. List queries strictly enforce `resource.data.ownerId == request.auth.uid` (no blanket `isSignedIn()` reads).
11. All contact PII (`phone`, `contactPerson`) is isolated inside owner-scoped documents; cross-user reads are unconditionally denied.
12. Terminal state safety: Once a `deal` reaches `settlementStatus == 'settled'`, updates are blocked except explicitly reverting or annotating? Actually, for a small business CRM owner managing their own books, we enforce strict field allowlists and allow corrections only on explicit note/payment metadata, while keeping `converted` inquiries locked from reverting `buyerId`.

## 2. Dirty Dozen Malicious Payloads (Expected: PERMISSION_DENIED)
1. **Identity Spoofing on Create**: `{ "ownerId": "victim_uid", "companyName": "X", ... }` -> Denied (`ownerId != request.auth.uid`).
2. **Unverified Email Write**: Auth token with `email_verified: false` creating supplier -> Denied.
3. **Shadow Field Injection**: Valid supplier create payload plus `"isAdmin": true` -> Denied (`hasOnly`).
4. **Owner Hijack on Update**: Changing `ownerId` from self to another UID -> Denied (`affectedKeys` + immutability).
5. **CreatedAt Tampering**: Creating deal with client-supplied past timestamp instead of `request.time` -> Denied.
6. **ID Poisoning**: Creating `/suppliers/bad$id_with_1500_chars` -> Denied (`isValidId`).
7. **Unbounded Array Bomb**: `products` array with 11+ entries or `supplierQuotes` with 15 entries -> Denied (`.size() <= 10`).
8. **Value Poisoning**: Setting `purchaseAmount: -5000` or `saleAmount: "not-a-number"` -> Denied.
9. **Oversized String DoW**: Setting `notes` to 10,000 characters -> Denied (`.size() <= 1000`).
10. **Cross-User PII Get**: Authenticated User B reading `/buyers/{userA_buyerId}` -> Denied.
11. **Unscoped List Scrape**: Executing `collection('deals')` query without `where('ownerId', '==', uid)` -> Denied by `allow list`.
12. **Blanket Enum Injection**: Setting `settlementStatus: "hacked_status"` or `stoneCategory: "invalid"` -> Denied.
