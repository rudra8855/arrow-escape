# Arrow Escape — Production Setup & Launch Guide

This guide lists every manual configuration step required before enabling live advertisements or real-money payments for **Arrow Escape** (`https://arrow-escape-3133.ai.studio`).

---

## 1. Website Ad Monetization (Google AdSense & H5 Games Ads)

> **Important:** Google H5 Games Ads requires **separate program approval** in addition to standard Google AdSense approval. Never invent publisher IDs. While `VITE_ADSENSE_PUBLISHER_ID` is empty, web ads stay cleanly disabled and gameplay continues uninterrupted.

1. Submit `https://arrow-escape-3133.ai.studio` in **Google AdSense** (all 8 public pages, `robots.txt`, and `sitemap.xml` are already live and crawlable without login).
2. Add your AdSense verification `<meta>` tag inside `index.html` at the marked Google verification placeholder comment.
3. Apply for **Google H5 Games Ads (Ad Placement API)** in AdSense once your site is approved.
4. Once approved, set these environment variables in your hosting secrets:
   - `VITE_ADSENSE_PUBLISHER_ID=ca-pub-XXXXXXXXXXXXXXXX`
   - `VITE_H5_AD_CHANNEL_ID=<optional channel id>`
5. Rebuild and redeploy. The official `adsbygoogle.js` H5 Placement API script loads **only** after a valid `ca-pub-*` ID is set AND the user grants ad consent in the Consent Banner.

---

## 2. Website Payments (Razorpay — INR)

While `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` are unset, the backend automatically runs in **Sandbox Test Mode** and never processes real money.

1. Create a Razorpay merchant account and complete KYC for live INR payments.
2. Generate API keys in **Razorpay Dashboard → Settings → API Keys**:
   - Use `rzp_test_*` keys first to test sandbox checkout end-to-end.
   - Switch to `rzp_live_*` keys only when ready for production.
3. Configure a webhook in **Razorpay Dashboard → Webhooks**:
   - Endpoint URL: `https://arrow-escape-3133.ai.studio/api/payments/web/webhook`
   - Events: `payment.captured`, `refund.processed`
   - Copy the webhook secret into `RAZORPAY_WEBHOOK_SECRET`.
4. Set server-only environment secrets (never prefix with `VITE_`):
   - `RAZORPAY_KEY_ID`
   - `RAZORPAY_KEY_SECRET`
   - `RAZORPAY_WEBHOOK_SECRET`
   - `RECEIPT_SIGNING_SECRET` (random 64-char hex string)

---

## 3. Android App Build & AdMob Setup (`/android/`)

1. Open the `/android/` directory in **Android Studio** (AGP 8.7+, JDK 17).
2. **Debug builds** automatically use official Google AdMob Test App & Ad Unit IDs (`ca-app-pub-3940256099942544/...`) so you never violate AdMob invalid-traffic policies during testing.
3. Before creating a **Release** AAB for Google Play:
   - Create an Android App in **Google AdMob** for package `com.arrowescape.game`.
   - Create 3 Ad Units: Banner, Interstitial, Rewarded.
   - Add your production IDs to `~/.gradle/gradle.properties` (never commit to git):
     ```properties
     ARROW_ESCAPE_ADMOB_APP_ID=ca-app-pub-XXXX~YYYY
     ARROW_ESCAPE_BANNER_ID=ca-app-pub-XXXX/1111
     ARROW_ESCAPE_INTERSTITIAL_ID=ca-app-pub-XXXX/2222
     ARROW_ESCAPE_REWARDED_ID=ca-app-pub-XXXX/3333
     ```
4. Notice that `MainActivity.kt` calls `MobileAds.registerWebView(webView)` per Google's official WebView API for Ads guidance, hides the bottom banner during active puzzle gameplay, and routes Android Back & pause/resume lifecycle events cleanly.

---

## 4. Google Play Billing & Console Configuration

1. In **Google Play Console → Monetize → Products → In-app products**, create 4 one-time products matching our exact SKUs:
   - `remove_ads` — Remove Ads (Suggested ₹49, non-consumable)
   - `premium_pack` — Premium Pack (Suggested ₹99, non-consumable)
   - `coins_100` — 100 Coins (Suggested ₹29, consumable)
   - `coins_500` — 500 Coins (Suggested ₹99, consumable)
2. Create a Google Cloud Service Account with **Android Publisher API** access, link it in Play Console **Users and permissions**, and store its JSON key strictly in server environment variable `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` (never inside APK or frontend code).
3. Configure **Real-Time Developer Notifications (RTDN)** via Cloud Pub/Sub pushing to `https://arrow-escape-3133.ai.studio/api/payments/play/rtdn-webhook` to process refunds and revocations.

---

## 5. Firebase Security & Admin Dashboard

- Provisioned Project ID: `astute-wares-4drm3`
- Named Firestore Database: `ai-studio-arrowescape-c325715e-a7dd-49b9-9fd5-d46e4f1fcf5a`
- Initial Verified Admin: `beherarudra1999@gmail.com` (requires `email_verified == true` in Firebase Auth token).
- To grant additional administrators, sign in as an admin and add their Firebase UID document under `admins/{uid}` in Firestore.
- **Recommended Pre-Launch Review:** Review `/firestore.rules` and `/security_spec.md` in the Firebase Console before scaling to public production traffic, and enable Firebase App Check in production for additional abuse protection.
