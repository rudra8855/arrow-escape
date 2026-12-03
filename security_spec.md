# Arrow Escape Firestore Security Specification

## 1. Security Invariants
1. **Default Deny**: All unspecified paths and operations are denied by default (`match /{document=**} { allow read, write: if false; }`).
2. **PII Isolation**: Player profiles (`players/{uid}`), including email addresses, balances, and purchase history, are readable ONLY by the document owner (`request.auth.uid == uid`) or a verified Admin. Never allow blanket `list` of `players` by regular users.
3. **Zero Privilege Escalation**: Non-admin users cannot set `role: 'admin'`, cannot create/modify `admins/{uid}`, and cannot write to `config/{configId}`.
4. **Admin Verification**: Initial admin bootstrap strictly requires BOTH `request.auth.token.email == 'beherarudra1999@gmail.com'` AND `request.auth.token.email_verified == true`, or a verified document in `admins/{request.auth.uid}`.
5. **Virtual Currency & Entitlement Integrity**:
   - Coin balances must always remain non-negative (`coins >= 0`).
   - Initial player profile creation caps starting coins (`<= 50`) and forces `removeAds == false && premiumPack == false`.
   - Player updates by non-admins enforce bounded coin deltas (`<= 500` per write), immutable `uid`, `playerId`, `role`, `createdAt`, and require `updatedAt == request.time`.
   - Entitlement upgrades (`removeAds` or `premiumPack` flipping to `true`) by non-admins require `lastPurchaseId` referencing an existing verified `purchases/{purchaseId}` owned by the same user.
   - `transactions/{txId}` is immutable for non-admins (no `update`); delete is allowed only by owner (for account deletion) or admin.
   - `purchases/{purchaseId}` is immutable for non-admins (no `update`/`delete`); requires valid `productId`, `platform`, `providerOrderId`, `providerPaymentId`, `serverSignature` (>= 16 chars), and `createdAt == request.time`.
6. **Public Non-Secret Configuration**: `config/monetization` allows single-document `get` for guest and signed-in players (no secrets stored), while `list`, `create`, `update`, and `delete` are Admin-only.
7. **Server Time Authority**: Every `create` and `update` validates `createdAt == request.time` / `updatedAt == request.time` so clients cannot forge timestamps.

## 2. Adversarial Payloads ("Dirty Dozen")
1. **Unauthenticated read of another user's profile**: `GET /players/victim_uid` -> DENY.
2. **Blanket list of players**: `LIST /players` as normal player -> DENY.
3. **Self-promotion to admin on create**: `CREATE /players/attacker` with `{ role: 'admin' }` -> DENY.
4. **Self-promotion to admin on update**: `UPDATE /players/attacker` changing `role` to `'admin'` -> DENY.
5. **Unlimited coin minting**: `UPDATE /players/attacker` setting `coins: 9999999` -> DENY.
6. **Negative coin balance**: `UPDATE /players/attacker` setting `coins: -100` -> DENY.
7. **Unauthorized Premium Pack unlock without receipt**: `UPDATE /players/attacker` setting `entitlements.premiumPack = true` without valid `lastPurchaseId` -> DENY.
8. **Cross-user receipt hijacking**: `UPDATE /players/attacker` referencing victim's `lastPurchaseId` -> DENY.
9. **Forcing fake transaction history edits**: `UPDATE /transactions/tx1` by normal player -> DENY.
10. **Forged purchase refund/tampering**: `DELETE /purchases/p1` or `UPDATE /purchases/p1` by normal player -> DENY.
11. **Non-admin config tampering (price = ₹0)**: `UPDATE /config/monetization` as normal player -> DENY.
12. **Timestamp spoofing**: `CREATE /transactions/tx2` with `createdAt` in the past or future -> DENY.
