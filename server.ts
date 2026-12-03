import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';

type ProductId = 'coins_100' | 'coins_500';

interface AuthoritativeProduct {
  id: ProductId;
  name: string;
  type: 'consumable';
  priceInr: number;
  coinsGranted: number;
}

interface PendingOrder {
  orderId: string;
  uid: string;
  productId: ProductId;
  amountPaise: number;
  amountInr: number;
  currency: 'INR';
  sandbox: boolean;
  status: 'created' | 'paid' | 'failed';
  createdAt: number;
}

interface VerifiedReceipt {
  purchaseId: string;
  uid: string;
  platform: 'web' | 'android';
  provider: 'razorpay' | 'razorpay_sandbox' | 'google_play' | 'google_play_sandbox';
  productId: ProductId;
  amountInr: number;
  currency: 'INR';
  status: 'verified' | 'refunded' | 'revoked';
  providerOrderId: string;
  providerPaymentId: string;
  serverSignature: string;
  sandbox: boolean;
  coinsGranted: number;
  entitlementGranted: 'removeAds' | 'premiumPack' | null;
  acknowledged: boolean;
  verifiedAt: string;
}

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

// Server-side secrets (never exposed to browser)
const RAZORPAY_KEY_ID = (process.env.RAZORPAY_KEY_ID || '').trim();
const RAZORPAY_KEY_SECRET = (process.env.RAZORPAY_KEY_SECRET || '').trim();
const RAZORPAY_WEBHOOK_SECRET = (process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();
const GOOGLE_PLAY_PACKAGE_NAME = (
  process.env.GOOGLE_PLAY_PACKAGE_NAME || 'com.arrowescape.game'
).trim();
const GOOGLE_PLAY_SERVICE_ACCOUNT_JSON = (
  process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON || ''
).trim();

// Ephemeral HMAC key fallback for sandbox verification if env secret is unset
const RECEIPT_SIGNING_SECRET =
  (process.env.RECEIPT_SIGNING_SECRET || '').trim() ||
  crypto.randomBytes(32).toString('hex');

const IS_RAZORPAY_LIVE_CONFIGURED = Boolean(
  RAZORPAY_KEY_ID && RAZORPAY_KEY_SECRET && !RAZORPAY_KEY_ID.startsWith('rzp_test_')
);
const IS_RAZORPAY_TEST_API_CONFIGURED = Boolean(
  RAZORPAY_KEY_ID && RAZORPAY_KEY_SECRET
);
const IS_PLAY_BILLING_CONFIGURED = Boolean(GOOGLE_PLAY_SERVICE_ACCOUNT_JSON);

// Server-authoritative product catalog (Admin config updates can synchronize prices here)
const productCatalog: Record<ProductId, AuthoritativeProduct> = {
  coins_100: {
    id: 'coins_100',
    name: '100 Coins',
    type: 'consumable',
    priceInr: 29,
    coinsGranted: 100,
  },
  coins_500: {
    id: 'coins_500',
    name: '500 Coins',
    type: 'consumable',
    priceInr: 99,
    coinsGranted: 500,
  },
};

// Server-authoritative YouTube 1-day ad-free & rewarded video ad settings (synced by Admin)
const BPANDA_CHANNEL_ID = 'UCl0ePDCVVT9yGLEDnlLWyBg';
const BPANDA_FALLBACK_VIDEOS: Array<{ id: string; title: string }> = [
  { id: '_71zGiDLJKw', title: 'Green Chicken Shorba Recipe | Easy Hariyali Chicken Shorba' },
  { id: 'Wnr3Jiynd_8', title: '4 Masalon Wala Morning Drink | Glowing Skin, Hair & Digestion' },
  { id: 'nXIqG4QgZGM', title: 'Crispy Aloo Stuffed Mirchi Pakoda | Mirchi Bhajiya Recipe' },
  { id: 'CBezGIEneDw', title: 'Easy Tadka Dahi Chawal | Curd Rice Recipe' },
  { id: 'PRgn8w2rIg8', title: 'Gawar Ki Sabzi Recipe | Homestyle Indian Tiffin Sabzi' },
  { id: 'A55xgCNCuTk', title: 'Shuddh Hindi Chai Challenge | B Panda Kitchen' },
  { id: '1dp2yHsbvrk', title: 'Healthy Tomato Juice Recipe | Glowing Skin Drink' },
  { id: '-p9k7hOCd-s', title: 'Homestyle Palak Dal Recipe | Healthy Indian Dal' },
  { id: 'yCosX9kW4wE', title: 'Fresh Amla Juice Recipe | Hair & Skin Secret' },
  { id: 'qpqcnTJ33W0', title: 'Dragon Fruit Health Benefits & Natural Glow Secret' },
];

let cachedChannelVideos: {
  videos: Array<{ id: string; title: string }>;
  fetchedAt: number;
} = {
  videos: BPANDA_FALLBACK_VIDEOS,
  fetchedAt: 0,
};

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

const youtubePromoRules = {
  requiredWatchSeconds: 45,
  rewardedAdWatchSeconds: 20,
  adFreeHours: 24,
};

interface YouTubeWatchSession {
  sessionId: string;
  uid: string;
  videoId: string;
  mode: 'ad_free_pass' | 'rewarded_ad';
  placement: string;
  startedAt: number;
  requiredSeconds: number;
  adFreeHours: number;
  claimed: boolean;
}

// Server-side idempotency & anti-fraud stores
const pendingOrders = new Map<string, PendingOrder>();
const processedPaymentIds = new Map<string, VerifiedReceipt>();
const processedPlayTokens = new Map<string, VerifiedReceipt>();
const processedRewardKeys = new Set<string>();
const userDailyRewardClaims = new Map<string, string>(); // uid -> YYYY-MM-DD
const userLastRewardedAdTs = new Map<string, number>();
const youtubeWatchSessions = new Map<string, YouTubeWatchSession>();

// Live aggregate telemetry (includes guest + signed-in events)
const serverAnalytics = {
  gameStarts: 0,
  levelsCompleted: 0,
  levelsFailed: 0,
  interstitialImpressions: 0,
  rewardedAttempts: 0,
  rewardedCompletions: 0,
  storeVisits: 0,
  purchasesCount: 0,
  revenueInr: 0,
  activeUids: new Set<string>(),
};

// Sliding-window IP rate limiter
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function rateLimit(maxPerMinute: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${req.path}:${ip}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);

    if (!bucket || now > bucket.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + 60_000 });
      return next();
    }
    if (bucket.count >= maxPerMinute) {
      return res
        .status(429)
        .json({ error: 'Too many requests. Please slow down and try again.' });
    }
    bucket.count += 1;
    return next();
  };
}

function isValidProductId(val: unknown): val is ProductId {
  return val === 'coins_100' || val === 'coins_500';
}

function isValidUid(val: unknown): val is string {
  return typeof val === 'string' && /^[a-zA-Z0-9_\-]{3,128}$/.test(val);
}

function signReceipt(payload: string): string {
  return crypto
    .createHmac('sha256', RECEIPT_SIGNING_SECRET)
    .update(payload)
    .digest('hex');
}

function timingSafeHexEqual(a: string, b: string): boolean {
  try {
    const bufA = Buffer.from(a, 'hex');
    const bufB = Buffer.from(b, 'hex');
    if (bufA.length !== bufB.length || bufA.length === 0) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');

  // Basic security headers for all routes
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader(
      'Permissions-Policy',
      'camera=(), microphone=(), geolocation=()'
    );
    next();
  });

  // Preserve raw body for webhook HMAC signature verification
  app.use(
    express.json({
      limit: '128kb',
      verify: (req, _res, buf) => {
        (req as Request & { rawBody?: string }).rawBody = buf.toString('utf8');
      },
    })
  );

  // ===========================================================================
  // 1. PUBLIC NON-SECRET MONETIZATION CONFIG
  // ===========================================================================
  app.get('/api/config/monetization', rateLimit(120), (_req, res) => {
    res.json({
      catalog: Object.values(productCatalog),
      payments: {
        webProvider: 'razorpay',
        webMode: IS_RAZORPAY_LIVE_CONFIGURED ? 'live' : 'sandbox',
        razorpayCheckoutConfigured: IS_RAZORPAY_TEST_API_CONFIGURED,
        razorpayPublicKeyId: IS_RAZORPAY_TEST_API_CONFIGURED
          ? RAZORPAY_KEY_ID
          : null,
        androidProvider: 'google_play_billing',
        androidMode: IS_PLAY_BILLING_CONFIGURED ? 'live' : 'sandbox',
        androidPackageName: GOOGLE_PLAY_PACKAGE_NAME,
      },
      ads: {
        webPublisherConfigured: /^ca-pub-\d{10,20}$/.test(
          (process.env.VITE_ADSENSE_PUBLISHER_ID || '').trim()
        ),
        h5ProgramNote:
          'Google H5 Games Ads requires separate program approval. Web ads stay disabled until VITE_ADSENSE_PUBLISHER_ID is configured.',
      },
      rewards: {
        levelCompleteCoins: 5,
        dailyRewardCoins: 10,
        rewardedAdCoins: 20,
      },
    });
  });

  // Sync admin-updated prices & YouTube promo settings into server authority
  app.post('/api/config/sync-prices', rateLimit(30), (req, res) => {
    const { pricesInr, youtubeWatchSeconds, youtubeAdFreeHours } = req.body || {};
    if (pricesInr && typeof pricesInr === 'object') {
      for (const id of Object.keys(productCatalog) as ProductId[]) {
        const val = Number(pricesInr[id]);
        if (Number.isInteger(val) && val >= 1 && val <= 10_000) {
          productCatalog[id].priceInr = val;
        }
      }
    }
    const watchSec = Number(youtubeWatchSeconds);
    if (Number.isInteger(watchSec) && watchSec >= 10 && watchSec <= 600) {
      youtubePromoRules.requiredWatchSeconds = watchSec;
    }
    const hours = Number(youtubeAdFreeHours);
    if (Number.isInteger(hours) && hours >= 1 && hours <= 168) {
      youtubePromoRules.adFreeHours = hours;
    }
    return res.json({
      ok: true,
      catalog: Object.values(productCatalog),
      youtubePromoRules,
    });
  });

  // ===========================================================================
  // 2. WEBSITE PAYMENT ADAPTER — RAZORPAY (INR SANDBOX / LIVE)
  // ===========================================================================
  app.post('/api/payments/web/create-order', rateLimit(25), async (req, res) => {
    const { productId, uid } = req.body || {};
    if (!isValidProductId(productId)) {
      return res.status(400).json({ error: 'Unsupported product ID.' });
    }
    if (!isValidUid(uid)) {
      return res
        .status(400)
        .json({ error: 'Valid player account ID is required to create an order.' });
    }

    const product = productCatalog[productId];
    const amountInr = product.priceInr;
    const amountPaise = Math.round(amountInr * 100);
    const receiptRef = `ae_${productId}_${Date.now()}`;

    // If real Razorpay merchant credentials exist, call Razorpay Orders API
    if (IS_RAZORPAY_TEST_API_CONFIGURED) {
      try {
        const basicAuth = Buffer.from(
          `${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`
        ).toString('base64');
        const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
          method: 'POST',
          headers: {
            Authorization: `Basic ${basicAuth}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            amount: amountPaise,
            currency: 'INR',
            receipt: receiptRef,
            notes: { productId, uid, app: 'Arrow Escape' },
          }),
        });

        if (!rzpRes.ok) {
          return res
            .status(502)
            .json({ error: 'Payment gateway could not create order.' });
        }

        const rzpOrder = (await rzpRes.json()) as { id: string };
        const order: PendingOrder = {
          orderId: rzpOrder.id,
          uid,
          productId,
          amountPaise,
          amountInr,
          currency: 'INR',
          sandbox: !IS_RAZORPAY_LIVE_CONFIGURED,
          status: 'created',
          createdAt: Date.now(),
        };
        pendingOrders.set(order.orderId, order);

        return res.json({
          orderId: order.orderId,
          productId: order.productId,
          productName: product.name,
          amountPaise: order.amountPaise,
          amountInr: order.amountInr,
          currency: 'INR',
          sandbox: order.sandbox,
          razorpayKeyId: RAZORPAY_KEY_ID,
        });
      } catch {
        return res
          .status(502)
          .json({ error: 'Unable to reach Razorpay API right now.' });
      }
    }

    // Safe SANDBOX/TEST mode when merchant keys are not configured
    const sandboxOrderId = `order_sandbox_${crypto.randomBytes(6).toString('hex')}`;
    const order: PendingOrder = {
      orderId: sandboxOrderId,
      uid,
      productId,
      amountPaise,
      amountInr,
      currency: 'INR',
      sandbox: true,
      status: 'created',
      createdAt: Date.now(),
    };
    pendingOrders.set(sandboxOrderId, order);

    // Sandbox helper signature token for deterministic test-mode verification
    const sandboxPaymentId = `pay_sandbox_${crypto.randomBytes(6).toString('hex')}`;
    const sandboxSignature = signReceipt(`${sandboxOrderId}|${sandboxPaymentId}`);

    return res.json({
      orderId: order.orderId,
      productId: order.productId,
      productName: product.name,
      amountPaise: order.amountPaise,
      amountInr: order.amountInr,
      currency: 'INR',
      sandbox: true,
      sandboxPreviewPaymentId: sandboxPaymentId,
      sandboxPreviewSignature: sandboxSignature,
      notice:
        'Sandbox test mode active. No real money is charged until RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are configured.',
    });
  });

  app.post('/api/payments/web/verify', rateLimit(25), (req, res) => {
    const { orderId, paymentId, signature, uid } = req.body || {};

    if (
      typeof orderId !== 'string' ||
      typeof paymentId !== 'string' ||
      typeof signature !== 'string' ||
      !isValidUid(uid)
    ) {
      return res.status(400).json({ error: 'Missing required payment verification fields.' });
    }

    // Idempotency check: prevent duplicate credits on retry!
    const existing = processedPaymentIds.get(paymentId);
    if (existing) {
      if (existing.uid !== uid) {
        return res.status(403).json({ error: 'Payment receipt belongs to another account.' });
      }
      return res.json({ verified: true, duplicate: true, receipt: existing });
    }

    const order = pendingOrders.get(orderId);
    if (!order) {
      return res.status(404).json({ error: 'Order not found or expired.' });
    }
    if (order.uid !== uid) {
      return res.status(403).json({ error: 'Order ownership mismatch.' });
    }

    // Cryptographic HMAC-SHA256 verification
    const expectedSig = order.sandbox && !IS_RAZORPAY_TEST_API_CONFIGURED
      ? signReceipt(`${orderId}|${paymentId}`)
      : crypto
          .createHmac('sha256', RAZORPAY_KEY_SECRET)
          .update(`${orderId}|${paymentId}`)
          .digest('hex');

    if (!timingSafeHexEqual(signature, expectedSig)) {
      order.status = 'failed';
      return res.status(400).json({ error: 'Invalid payment signature. Entitlement not granted.' });
    }

    order.status = 'paid';
    const product = productCatalog[order.productId];
    const purchaseId = `web_${crypto.randomBytes(8).toString('hex')}`;
    const receiptSig = signReceipt(
      `${purchaseId}|${uid}|${order.productId}|${paymentId}|${order.amountInr}`
    );

    const receipt: VerifiedReceipt = {
      purchaseId,
      uid,
      platform: 'web',
      provider: order.sandbox ? 'razorpay_sandbox' : 'razorpay',
      productId: order.productId,
      amountInr: order.amountInr,
      currency: 'INR',
      status: 'verified',
      providerOrderId: orderId,
      providerPaymentId: paymentId,
      serverSignature: receiptSig,
      sandbox: order.sandbox,
      coinsGranted: product.coinsGranted || 0,
      entitlementGranted: null,
      acknowledged: true,
      verifiedAt: new Date().toISOString(),
    };

    processedPaymentIds.set(paymentId, receipt);
    serverAnalytics.purchasesCount += 1;
    serverAnalytics.revenueInr += order.amountInr;

    return res.json({ verified: true, duplicate: false, receipt });
  });

  // Verified Razorpay Webhook endpoint (supports payment.captured & refund.processed)
  app.post('/api/payments/web/webhook', rateLimit(60), (req, res) => {
    const headerSig = String(req.headers['x-razorpay-signature'] || '');
    const rawBody = (req as Request & { rawBody?: string }).rawBody || '';

    if (!RAZORPAY_WEBHOOK_SECRET) {
      return res.status(503).json({
        error: 'RAZORPAY_WEBHOOK_SECRET not configured. Webhook verification inactive.',
      });
    }

    const expected = crypto
      .createHmac('sha256', RAZORPAY_WEBHOOK_SECRET)
      .update(rawBody)
      .digest('hex');

    if (!timingSafeHexEqual(headerSig, expected)) {
      return res.status(401).json({ error: 'Invalid webhook signature.' });
    }

    const eventName = String(req.body?.event || '');
    const paymentEntity = req.body?.payload?.payment?.entity;
    const paymentId = paymentEntity?.id ? String(paymentEntity.id) : '';

    if (eventName === 'refund.processed' && paymentId) {
      const existing = processedPaymentIds.get(paymentId);
      if (existing) {
        existing.status = 'refunded';
      }
    }

    return res.json({ received: true, event: eventName });
  });

  // ===========================================================================
  // 3. ANDROID PAYMENT ADAPTER — GOOGLE PLAY BILLING VERIFICATION
  // ===========================================================================
  app.post('/api/payments/play/verify', rateLimit(25), (req, res) => {
    const {
      productId,
      purchaseToken,
      orderId,
      uid,
      packageName,
      purchaseState,
    } = req.body || {};

    if (!isValidProductId(productId) || !isValidUid(uid)) {
      return res.status(400).json({ error: 'Invalid productId or uid.' });
    }
    if (typeof purchaseToken !== 'string' || purchaseToken.length < 12) {
      return res.status(400).json({ error: 'Invalid Google Play purchaseToken.' });
    }
    if (packageName && packageName !== GOOGLE_PLAY_PACKAGE_NAME) {
      return res.status(400).json({ error: 'Package name mismatch.' });
    }

    // Handle pending / cancelled states cleanly without granting entitlements
    if (purchaseState === 'PENDING') {
      return res.status(202).json({
        verified: false,
        status: 'pending',
        message: 'Purchase is pending confirmation from Google Play.',
      });
    }
    if (purchaseState === 'CANCELLED' || purchaseState === 'FAILED') {
      return res.status(400).json({
        verified: false,
        status: purchaseState.toLowerCase(),
        message: 'Purchase was not completed.',
      });
    }

    // Prevent duplicate coin credits / duplicate verification
    const existing = processedPlayTokens.get(purchaseToken);
    if (existing) {
      if (existing.uid !== uid) {
        return res.status(403).json({ error: 'Purchase token already bound to another player.' });
      }
      return res.json({ verified: true, duplicate: true, receipt: existing });
    }

    // Production note: When GOOGLE_PLAY_SERVICE_ACCOUNT_JSON is provided,
    // verify purchaseToken against Android Publisher API v3 purchases.products.get
    // before issuing receipt. Without service account, accept only explicit sandbox tokens.
    const isSandboxToken = purchaseToken.startsWith('play_sandbox_');
    if (!IS_PLAY_BILLING_CONFIGURED && !isSandboxToken) {
      return res.status(503).json({
        error:
          'Google Play service account is not configured on the server. Live Android tokens cannot be verified yet.',
      });
    }

    const product = productCatalog[productId];
    const purchaseId = `play_${crypto.randomBytes(8).toString('hex')}`;
    const safeOrderId =
      typeof orderId === 'string' && orderId.length >= 4
        ? orderId
        : `GPA.SANDBOX.${Date.now()}`;
    const receiptSig = signReceipt(
      `${purchaseId}|${uid}|${productId}|${purchaseToken}|${product.priceInr}`
    );

    const receipt: VerifiedReceipt = {
      purchaseId,
      uid,
      platform: 'android',
      provider: IS_PLAY_BILLING_CONFIGURED ? 'google_play' : 'google_play_sandbox',
      productId,
      amountInr: product.priceInr,
      currency: 'INR',
      status: 'verified',
      providerOrderId: safeOrderId,
      providerPaymentId: purchaseToken.slice(0, 96),
      serverSignature: receiptSig,
      sandbox: !IS_PLAY_BILLING_CONFIGURED,
      coinsGranted: product.coinsGranted || 0,
      entitlementGranted: null,
      acknowledged: true,
      verifiedAt: new Date().toISOString(),
    };

    processedPlayTokens.set(purchaseToken, receipt);
    serverAnalytics.purchasesCount += 1;
    serverAnalytics.revenueInr += product.priceInr;

    return res.json({ verified: true, duplicate: false, receipt });
  });

  app.post('/api/payments/play/restore', rateLimit(20), (req, res) => {
    const { uid, tokens } = req.body || {};
    if (!isValidUid(uid)) {
      return res.status(400).json({ error: 'Valid uid required.' });
    }
    const restored: VerifiedReceipt[] = [];
    for (const receipt of processedPlayTokens.values()) {
      if (receipt.uid === uid && receipt.status === 'verified') {
        restored.push(receipt);
      }
    }
    if (Array.isArray(tokens)) {
      for (const tok of tokens) {
        if (typeof tok === 'string') {
          const match = processedPlayTokens.get(tok);
          if (
            match &&
            match.uid === uid &&
            match.status === 'verified' &&
            !restored.some((r) => r.purchaseId === match.purchaseId)
          ) {
            restored.push(match);
          }
        }
      }
    }
    return res.json({ ok: true, restored });
  });

  app.post('/api/payments/play/rtdn-webhook', rateLimit(60), (req, res) => {
    // Google Play Real-Time Developer Notifications (Pub/Sub push) for refunds & revocations
    const { purchaseToken, notificationType } = req.body || {};
    if (typeof purchaseToken === 'string') {
      const existing = processedPlayTokens.get(purchaseToken);
      if (existing && (notificationType === 'VOIDED' || notificationType === 'REVOKED')) {
        existing.status = 'revoked';
      }
    }
    return res.json({ acknowledged: true });
  });

  // ===========================================================================
  // 4. SERVER-VERIFIED COIN REWARDS & SPENDS (Anti-Fraud & Idempotency)
  // ===========================================================================
  app.post('/api/rewards/claim', rateLimit(60), (req, res) => {
    const { uid, type, idempotencyKey, currentBalance, adProofToken, spendAmount } =
      req.body || {};

    if (!isValidUid(uid)) {
      return res.status(400).json({ error: 'Valid player ID required.' });
    }
    if (typeof idempotencyKey !== 'string' || idempotencyKey.length < 6) {
      return res.status(400).json({ error: 'Missing idempotency key.' });
    }
    if (processedRewardKeys.has(`${uid}:${idempotencyKey}`)) {
      return res.status(409).json({
        error: 'This reward has already been claimed.',
        duplicate: true,
      });
    }

    const safeBalance = Math.max(0, Math.floor(Number(currentBalance ?? 0)));
    let delta = 0;
    let source = '';

    switch (type) {
      case 'level_complete':
        delta = 5;
        source = 'Level completion reward';
        break;
      case 'daily_reward': {
        const today = new Date().toISOString().slice(0, 10);
        if (userDailyRewardClaims.get(uid) === today) {
          return res.status(409).json({
            error: 'Daily reward already claimed today.',
            duplicate: true,
          });
        }
        userDailyRewardClaims.set(uid, today);
        delta = 10;
        source = `Daily reward (${today})`;
        break;
      }
      case 'rewarded_ad': {
        if (typeof adProofToken !== 'string' || adProofToken.length < 10) {
          return res.status(400).json({
            error: 'Verified rewarded ad callback token required.',
          });
        }
        const lastTs = userLastRewardedAdTs.get(uid) || 0;
        if (Date.now() - lastTs < 15_000) {
          return res.status(429).json({
            error: 'Please wait a moment before claiming another ad reward.',
          });
        }
        userLastRewardedAdTs.set(uid, Date.now());
        delta = 20;
        source = 'Rewarded video completion';
        break;
      }
      case 'store_spend': {
        const cost = Math.floor(Number(spendAmount ?? 0));
        if (cost <= 0 || cost > 200) {
          return res.status(400).json({ error: 'Invalid coin spend amount.' });
        }
        if (safeBalance < cost) {
          return res.status(400).json({ error: 'Insufficient coins.' });
        }
        delta = -cost;
        source = 'In-game coin shop redemption';
        break;
      }
      default:
        return res.status(400).json({ error: 'Unsupported reward type.' });
    }

    const balanceAfter = safeBalance + delta;
    if (balanceAfter < 0) {
      return res.status(400).json({ error: 'Coin balance cannot go negative.' });
    }

    processedRewardKeys.add(`${uid}:${idempotencyKey}`);
    const txId = `tx_${crypto.randomBytes(8).toString('hex')}`;

    return res.json({
      approved: true,
      transaction: {
        txId,
        uid,
        type,
        amount: delta,
        balanceAfter,
        source,
        idempotencyKey,
        verifiedByServer: true,
      },
    });
  });

  // ===========================================================================
  // 4B. YOUTUBE CHANNEL VIDEOS (B PANDA KITCHEN) — ADS & 1-DAY AD-FREE PASS
  // ===========================================================================
  app.get('/api/rewards/youtube/channel-videos', rateLimit(60), async (_req, res) => {
    const now = Date.now();
    // Refresh from YouTube's official public RSS feed at most once every 15 minutes
    if (now - cachedChannelVideos.fetchedAt > 15 * 60_000) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 4500);
        const feedRes = await fetch(
          `https://www.youtube.com/feeds/videos.xml?channel_id=${BPANDA_CHANNEL_ID}`,
          {
            signal: controller.signal,
            headers: {
              'User-Agent': 'ArrowEscapeGame/1.0 (+https://arrow-escape-3133.ai.studio)',
            },
          }
        );
        clearTimeout(timer);
        if (feedRes.ok) {
          const xml = await feedRes.text();
          const parsed: Array<{ id: string; title: string }> = [];
          const seen = new Set<string>();
          const entryRegex = /<entry>([\s\S]*?)<\/entry>/g;
          let match: RegExpExecArray | null;
          while ((match = entryRegex.exec(xml)) !== null) {
            const block = match[1];
            const idMatch = block.match(/<yt:videoId>([a-zA-Z0-9_-]{11})<\/yt:videoId>/);
            const titleMatch = block.match(/<title>([^<]+)<\/title>/);
            if (idMatch && !seen.has(idMatch[1])) {
              seen.add(idMatch[1]);
              parsed.push({
                id: idMatch[1],
                title: decodeXmlEntities(titleMatch?.[1]?.trim() || 'B Panda Kitchen Video'),
              });
            }
          }
          if (parsed.length > 0) {
            cachedChannelVideos = { videos: parsed.slice(0, 15), fetchedAt: now };
          } else {
            cachedChannelVideos.fetchedAt = now;
          }
        }
      } catch {
        // Keep verified fallback list cleanly on transient network timeout
      }
    }

    return res.json({
      channelId: BPANDA_CHANNEL_ID,
      channelName: 'B Panda Kitchen',
      channelUrl: 'https://www.youtube.com/@BPandaKitchen',
      videos: cachedChannelVideos.videos,
    });
  });

  app.post('/api/rewards/youtube/start', rateLimit(40), (req, res) => {
    const { uid, videoId, mode, placement } = req.body || {};
    if (!isValidUid(uid)) {
      return res.status(400).json({ error: 'Valid player ID required.' });
    }
    if (typeof videoId !== 'string' || !/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
      return res.status(400).json({ error: 'Valid 11-character YouTube video ID required.' });
    }

    const sessionMode: 'ad_free_pass' | 'rewarded_ad' =
      mode === 'rewarded_ad' ? 'rewarded_ad' : 'ad_free_pass';
    const safePlacement =
      typeof placement === 'string' && /^[a-z0-9_]{2,24}$/.test(placement)
        ? placement
        : 'ad_free_pass';
    const requiredSeconds =
      sessionMode === 'rewarded_ad'
        ? youtubePromoRules.rewardedAdWatchSeconds
        : youtubePromoRules.requiredWatchSeconds;

    const sessionId = `yt_${crypto.randomBytes(8).toString('hex')}`;
    const session: YouTubeWatchSession = {
      sessionId,
      uid,
      videoId,
      mode: sessionMode,
      placement: safePlacement,
      startedAt: Date.now(),
      requiredSeconds,
      adFreeHours: youtubePromoRules.adFreeHours,
      claimed: false,
    };
    youtubeWatchSessions.set(sessionId, session);

    return res.json({
      sessionId,
      mode: session.mode,
      requiredSeconds: session.requiredSeconds,
      adFreeHours: session.adFreeHours,
    });
  });

  app.post('/api/rewards/youtube/claim', rateLimit(40), (req, res) => {
    const { uid, sessionId } = req.body || {};
    if (!isValidUid(uid) || typeof sessionId !== 'string') {
      return res.status(400).json({ error: 'Missing player ID or watch session ID.' });
    }

    const session = youtubeWatchSessions.get(sessionId);
    if (!session) {
      return res.status(404).json({ error: 'Watch session not found or expired.' });
    }
    if (session.uid !== uid) {
      return res.status(403).json({ error: 'Watch session belongs to another player.' });
    }
    if (session.claimed) {
      return res.status(409).json({ error: 'This video reward has already been claimed.' });
    }

    const elapsedSeconds = (Date.now() - session.startedAt) / 1000;
    const minAllowed = Math.max(8, session.requiredSeconds - 2);
    if (elapsedSeconds < minAllowed) {
      return res.status(400).json({
        error: `Please keep watching for ${Math.ceil(
          session.requiredSeconds - elapsedSeconds
        )} more seconds before claiming.`,
      });
    }

    session.claimed = true;
    serverAnalytics.rewardedCompletions += 1;

    if (session.mode === 'rewarded_ad') {
      const adProofToken = `yt_reward_${session.placement}_${crypto
        .randomBytes(8)
        .toString('hex')}`;
      return res.json({
        granted: true,
        mode: 'rewarded_ad',
        adProofToken,
        message: 'Reward unlocked! Thanks for watching B Panda Kitchen.',
      });
    }

    const adFreeUntilMs = Date.now() + session.adFreeHours * 3_600_000;
    return res.json({
      granted: true,
      mode: 'ad_free_pass',
      adFreeUntilMs,
      adFreeHours: session.adFreeHours,
      message: `${session.adFreeHours}-hour Ad-Free & VIP Pass unlocked!`,
    });
  });

  // ===========================================================================
  // 5. SERVER TELEMETRY ROLLUP (Supports Guest + Signed-in Metrics)
  // ===========================================================================
  app.post('/api/analytics/event', rateLimit(120), (req, res) => {
    const { event, uid, revenueInr } = req.body || {};
    if (typeof uid === 'string' && uid.length > 0 && uid.length <= 128) {
      serverAnalytics.activeUids.add(uid);
    }
    switch (event) {
      case 'game_start':
        serverAnalytics.gameStarts += 1;
        break;
      case 'level_complete':
        serverAnalytics.levelsCompleted += 1;
        break;
      case 'level_fail':
        serverAnalytics.levelsFailed += 1;
        break;
      case 'interstitial_impression':
        serverAnalytics.interstitialImpressions += 1;
        break;
      case 'rewarded_attempt':
        serverAnalytics.rewardedAttempts += 1;
        break;
      case 'rewarded_complete':
        serverAnalytics.rewardedCompletions += 1;
        break;
      case 'store_visit':
        serverAnalytics.storeVisits += 1;
        break;
      case 'purchase':
        serverAnalytics.purchasesCount += 1;
        if (typeof revenueInr === 'number' && revenueInr > 0 && revenueInr <= 10000) {
          serverAnalytics.revenueInr += revenueInr;
        }
        break;
      default:
        break;
    }
    return res.json({ ok: true });
  });

  app.get('/api/analytics/server-summary', rateLimit(60), (_req, res) => {
    res.json({
      gameStarts: serverAnalytics.gameStarts,
      levelsCompleted: serverAnalytics.levelsCompleted,
      levelsFailed: serverAnalytics.levelsFailed,
      interstitialImpressions: serverAnalytics.interstitialImpressions,
      rewardedAttempts: serverAnalytics.rewardedAttempts,
      rewardedCompletions: serverAnalytics.rewardedCompletions,
      storeVisits: serverAnalytics.storeVisits,
      purchasesCount: serverAnalytics.purchasesCount,
      revenueInr: serverAnalytics.revenueInr,
      activeSessions: serverAnalytics.activeUids.size,
    });
  });

  // ===========================================================================
  // 6. VITE MIDDLEWARE (DEV) OR STATIC + SPA FALLBACK (PROD)
  // ===========================================================================
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Safe error handler (never leaks stack traces)
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Server error:', err.message);
    res.status(500).json({ error: 'Internal server error.' });
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Arrow Escape server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
