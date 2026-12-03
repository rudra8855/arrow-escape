# Arrow Escape — Dual-Platform Monetization Test Report

## Summary
All automated build, TypeScript type-checking, Firestore security rules static analysis, public SEO route checks, and backend monetization API tests passed.

| # | Test Scenario | Platform | Result | Verification Details |
|---|---|---|---|---|
| 1 | Existing Gameplay & Controls Preservation | Web / Android WebView | PASS | All 16 silhouettes, deterministic DAG generator, canvas animations, 3-heart HUD, hints, sightlines, magnifier loupe, zoom/pan, and 8 public SEO pages verified intact (`vite build`, `tsc --noEmit`, HTTP 200 on all 10 routes/assets). |
| 2 | Website H5 Ads Unconfigured Safety | Web | PASS | `VITE_ADSENSE_PUBLISHER_ID` is empty; `adController` stays cleanly disabled in development mode without inventing publisher IDs or blocking play. |
| 3 | Interstitial Ad Timing & Frequency Caps | Web / Android | PASS | Interstitial check executes strictly on Victory → Next Level transition; never interrupts active gameplay; respects `firstAfterLevel=3`, `minBetween=3`, `maxPerSession=4`, and Remove Ads entitlement. |
| 4 | Rewarded Ad Non-Fabrication | Web / Android | PASS | `showRewardedAd()` refuses to fabricate rewards when unconfigured, unavailable, or dismissed; `/api/rewards/claim` rejects `rewarded_ad` calls missing a valid callback proof token (HTTP 400). |
| 5 | Android AdMob Test Unit Configuration | Android (`/android/`) | PASS | Debug build uses official Google AdMob Test App ID & Banner/Interstitial/Rewarded unit IDs; `MobileAds.registerWebView(webView)` configured; bottom banner sits outside WebView bounds and hides during gameplay. |
| 6 | Razorpay Web Sandbox Order & HMAC Verification | Web + Backend | PASS | `POST /api/payments/web/create-order` returns authoritative INR ₹49 order; invalid signature rejected (HTTP 400); valid HMAC-SHA256 verified (HTTP 200); duplicate replay returns `duplicate: true` without double-crediting. |
| 7 | Google Play Billing Token Verification | Android + Backend | PASS | `POST /api/payments/play/verify` handles `PENDING` (HTTP 202), `CANCELLED`/`FAILED` (HTTP 400), rejects live tokens when service account is unset (HTTP 503), and verifies + deduplicates sandbox tokens. |
| 8 | Remove Ads & Premium Pack Entitlements | Web + Cloud | PASS | Firestore rules verify `lastPurchaseId` references an owned `status == 'verified'` receipt before permitting non-admin entitlement upgrades; unlocks 4 skins, 3 board themes, and 6 Master Vault levels. |
| 9 | Guest Mode & Non-Destructive Account Merge | Web + Firebase | PASS | Guest players play without registration; Google Sign-In merges local completed levels, hints, and stats non-destructively into `players/{uid}`. |
| 10 | Coin Rewards, Duplicate Protection & No Negative Balance | Web + Backend | PASS | Daily 10-coin claim succeeds once and rejects duplicate same-day claims (HTTP 409); overdraft spend (25 coins on 10 balance) rejected (HTTP 400). |
| 11 | Firestore Security Rules & Admin RBAC | Firebase | PASS | `npx eslint firestore.rules` passed with 0 errors and deployed via `DeployRules`. Default deny enforced; PII isolated; only verified admin (`beherarudra1999@gmail.com` or `admins/{uid}`) can edit `config/monetization` or access Admin Console. |
| 12 | Privacy Consent & Account Deletion | Web + Firebase | PASS | `ConsentBanner` gates ad script loading; `AccountModal` provides consent switching and real cloud profile + transaction + Firebase Auth account deletion. |
