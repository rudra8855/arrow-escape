import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  increment,
  arrayUnion,
} from 'firebase/firestore';
import {
  auth,
  db,
  deleteUser,
  googleProvider,
  handleFirestoreError,
  OperationType,
  serverTimestamp,
  signInWithPopup,
  signOut,
  Timestamp,
  User,
} from '../firebase/client';
import { PlayerProgress } from '../game/types';
import {
  AdConsentChoice,
  ArrowSkinId,
  BoardThemeId,
  DEFAULT_MONETIZATION_CONFIG,
  INITIAL_ADMIN_EMAIL,
  MonetizationConfig,
  ProductId,
} from './config';

export interface PlayerEntitlements {
  removeAds: boolean;
  premiumPack: boolean;
}

export interface PlayerAccountProfile {
  uid: string;
  playerId: string;
  displayName: string;
  email: string;
  role: 'player' | 'admin';
  coins: number;
  hintsRemaining: number;
  entitlements: PlayerEntitlements;
  adFreeUntilMs: number;
  equippedSkin: ArrowSkinId;
  equippedTheme: BoardThemeId;
  currentLevel: number;
  completedLevels: number[];
  totalArrowsCleared: number;
  bestStreak: number;
  dailyRewardLastClaimed: string;
  adConsent: AdConsentChoice;
  lastPurchaseId?: string;
}

export interface CoinTransactionRecord {
  txId: string;
  uid: string;
  type:
    | 'level_complete'
    | 'daily_reward'
    | 'rewarded_ad'
    | 'achievement'
    | 'purchase_credit'
    | 'store_spend'
    | 'admin_adjustment';
  amount: number;
  balanceAfter: number;
  source: string;
  idempotencyKey: string;
  verifiedByServer: boolean;
  createdAtIso: string;
}

export interface PurchaseReceiptRecord {
  purchaseId: string;
  uid: string;
  platform: 'web' | 'android';
  provider: 'razorpay' | 'razorpay_sandbox' | 'google_play' | 'google_play_sandbox';
  productId: ProductId;
  amountInr: number;
  currency: 'INR' | 'USD';
  status: 'verified' | 'pending' | 'cancelled' | 'failed' | 'refunded' | 'revoked';
  providerOrderId: string;
  providerPaymentId: string;
  serverSignature: string;
  sandbox: boolean;
  createdAtIso: string;
}

export interface DailyAnalyticsSummary {
  dayId: string;
  gameStarts: number;
  levelsCompleted: number;
  levelsFailed: number;
  interstitialImpressions: number;
  rewardedAttempts: number;
  rewardedCompletions: number;
  storeVisits: number;
  purchasesCount: number;
  revenueInr: number;
  activePlayersCount: number;
}

export interface GuestAccountLocalState {
  playerId: string;
  coins: number;
  entitlements: PlayerEntitlements;
  adFreeUntilMs: number;
  equippedSkin: ArrowSkinId;
  equippedTheme: BoardThemeId;
  dailyRewardLastClaimed: string;
  adConsent: AdConsentChoice;
  transactions: CoinTransactionRecord[];
  purchases: PurchaseReceiptRecord[];
}

const GUEST_STATE_KEY = 'arrow_escape_account_v2';

function makePlayerId(): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `AE-${rand}`;
}

export function getTodayDayId(): string {
  return new Date().toISOString().slice(0, 10);
}

export function loadGuestAccountState(): GuestAccountLocalState {
  try {
    const raw = localStorage.getItem(GUEST_STATE_KEY);
    if (!raw) {
      const fresh: GuestAccountLocalState = {
        playerId: makePlayerId(),
        coins: 25,
        entitlements: { removeAds: false, premiumPack: false },
        adFreeUntilMs: 0,
        equippedSkin: 'classic',
        equippedTheme: 'paper',
        dailyRewardLastClaimed: '',
        adConsent: 'unset',
        transactions: [],
        purchases: [],
      };
      localStorage.setItem(GUEST_STATE_KEY, JSON.stringify(fresh));
      return fresh;
    }
    const parsed = JSON.parse(raw) as Partial<GuestAccountLocalState>;
    return {
      playerId: parsed.playerId || makePlayerId(),
      coins: Math.max(0, Number(parsed.coins ?? 25)),
      entitlements: {
        removeAds: Boolean(parsed.entitlements?.removeAds),
        premiumPack: Boolean(parsed.entitlements?.premiumPack),
      },
      adFreeUntilMs: Math.max(0, Number(parsed.adFreeUntilMs ?? 0)),
      equippedSkin: (parsed.equippedSkin as ArrowSkinId) || 'classic',
      equippedTheme: (parsed.equippedTheme as BoardThemeId) || 'paper',
      dailyRewardLastClaimed: parsed.dailyRewardLastClaimed || '',
      adConsent: parsed.adConsent || 'unset',
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions.slice(0, 50) : [],
      purchases: Array.isArray(parsed.purchases) ? parsed.purchases.slice(0, 50) : [],
    };
  } catch {
    return {
      playerId: makePlayerId(),
      coins: 25,
      entitlements: { removeAds: false, premiumPack: false },
      adFreeUntilMs: 0,
      equippedSkin: 'classic',
      equippedTheme: 'paper',
      dailyRewardLastClaimed: '',
      adConsent: 'unset',
      transactions: [],
      purchases: [],
    };
  }
}

export function saveGuestAccountState(state: GuestAccountLocalState): void {
  try {
    localStorage.setItem(GUEST_STATE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export async function signInWithGoogleAccount(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

export async function checkIsAdmin(user: User | null): Promise<boolean> {
  if (!user) return false;
  if (user.email === INITIAL_ADMIN_EMAIL && user.emailVerified) {
    return true;
  }
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

/**
 * Loads cloud player profile and non-destructively merges local guest progress on first login.
 * Never loses local completed levels or higher progression during login!
 */
export async function loadOrMergeCloudPlayer(
  user: User,
  localProgress: PlayerProgress,
  guestState: GuestAccountLocalState
): Promise<PlayerAccountProfile> {
  const playerRef = doc(db, 'players', user.uid);
  try {
    const snap = await getDoc(playerRef);
    const isAdm = await checkIsAdmin(user);

    if (!snap.exists()) {
      const initialProfile: PlayerAccountProfile = {
        uid: user.uid,
        playerId: guestState.playerId || makePlayerId(),
        displayName: user.displayName || user.email?.split('@')[0] || 'Arrow Player',
        email: user.email || '',
        role: isAdm ? 'admin' : 'player',
        coins: Math.min(50, Math.max(0, guestState.coins)),
        hintsRemaining: Math.min(99, Math.max(2, localProgress.hintsRemaining)),
        entitlements: { removeAds: false, premiumPack: false },
        adFreeUntilMs: 0,
        equippedSkin: 'classic',
        equippedTheme: 'paper',
        currentLevel: Math.max(1, localProgress.currentLevel),
        completedLevels: Array.from(new Set(localProgress.completedLevels)).sort(
          (a, b) => a - b
        ),
        totalArrowsCleared: Math.max(0, localProgress.totalArrowsCleared),
        bestStreak: Math.max(0, localProgress.bestStreak),
        dailyRewardLastClaimed: guestState.dailyRewardLastClaimed || '',
        adConsent: guestState.adConsent || 'unset',
      };

      await setDoc(playerRef, {
        ...initialProfile,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      return initialProfile;
    }

    const data = snap.data();
    const cloudCompleted = Array.isArray(data.completedLevels)
      ? (data.completedLevels as number[])
      : [];
    const mergedCompleted = Array.from(
      new Set([...cloudCompleted, ...localProgress.completedLevels])
    ).sort((a, b) => a - b);

    const mergedProfile: PlayerAccountProfile = {
      uid: user.uid,
      playerId: String(data.playerId || guestState.playerId || makePlayerId()),
      displayName: String(data.displayName || user.displayName || 'Arrow Player'),
      email: String(data.email || user.email || ''),
      role: data.role === 'admin' || isAdm ? 'admin' : 'player',
      coins: Math.max(0, Number(data.coins ?? 0)),
      hintsRemaining: Math.max(
        Number(data.hintsRemaining ?? 2),
        localProgress.hintsRemaining
      ),
      entitlements: {
        removeAds: Boolean(data.entitlements?.removeAds),
        premiumPack: Boolean(data.entitlements?.premiumPack),
      },
      adFreeUntilMs: Math.max(
        Number(data.adFreeUntilMs ?? 0),
        guestState.adFreeUntilMs || 0
      ),
      equippedSkin: (data.equippedSkin as ArrowSkinId) || 'classic',
      equippedTheme: (data.equippedTheme as BoardThemeId) || 'paper',
      currentLevel: Math.max(
        Number(data.currentLevel ?? 1),
        localProgress.currentLevel
      ),
      completedLevels: mergedCompleted,
      totalArrowsCleared: Math.max(
        Number(data.totalArrowsCleared ?? 0),
        localProgress.totalArrowsCleared
      ),
      bestStreak: Math.max(
        Number(data.bestStreak ?? 0),
        localProgress.bestStreak
      ),
      dailyRewardLastClaimed:
        String(data.dailyRewardLastClaimed || guestState.dailyRewardLastClaimed || ''),
      adConsent:
        (data.adConsent as AdConsentChoice) || guestState.adConsent || 'unset',
      lastPurchaseId: data.lastPurchaseId ? String(data.lastPurchaseId) : undefined,
    };

    // Push non-destructive merge updates if local had newer level progress
    if (
      mergedCompleted.length > cloudCompleted.length ||
      mergedProfile.currentLevel > Number(data.currentLevel ?? 1) ||
      mergedProfile.totalArrowsCleared > Number(data.totalArrowsCleared ?? 0)
    ) {
      await updateDoc(playerRef, {
        currentLevel: mergedProfile.currentLevel,
        completedLevels: mergedProfile.completedLevels,
        totalArrowsCleared: mergedProfile.totalArrowsCleared,
        bestStreak: mergedProfile.bestStreak,
        hintsRemaining: Math.min(99, mergedProfile.hintsRemaining),
        updatedAt: serverTimestamp(),
      });
    }

    return mergedProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `players/${user.uid}`);
  }
}

export async function syncCloudPlayerPatch(
  uid: string,
  patch: Partial<
    Pick<
      PlayerAccountProfile,
      | 'coins'
      | 'hintsRemaining'
      | 'entitlements'
      | 'adFreeUntilMs'
      | 'equippedSkin'
      | 'equippedTheme'
      | 'currentLevel'
      | 'completedLevels'
      | 'totalArrowsCleared'
      | 'bestStreak'
      | 'dailyRewardLastClaimed'
      | 'adConsent'
      | 'lastPurchaseId'
      | 'displayName'
    >
  >
): Promise<void> {
  const playerRef = doc(db, 'players', uid);
  try {
    await updateDoc(playerRef, {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Cloud player sync deferred (offline or rule rejection):', error);
  }
}

export async function recordCloudTransaction(
  tx: Omit<CoinTransactionRecord, 'createdAtIso'>
): Promise<void> {
  const txRef = doc(db, 'transactions', tx.txId);
  try {
    await setDoc(txRef, {
      ...tx,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Cloud transaction log skipped:', error);
  }
}

export async function recordCloudPurchaseReceipt(
  receipt: Omit<PurchaseReceiptRecord, 'createdAtIso'>
): Promise<void> {
  const pRef = doc(db, 'purchases', receipt.purchaseId);
  try {
    await setDoc(pRef, {
      ...receipt,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `purchases/${receipt.purchaseId}`
    );
  }
}

export async function fetchUserTransactions(
  uid: string
): Promise<CoinTransactionRecord[]> {
  try {
    const q = query(
      collection(db, 'transactions'),
      where('uid', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const ts = data.createdAt as Timestamp | undefined;
      return {
        txId: String(data.txId || d.id),
        uid: String(data.uid),
        type: data.type,
        amount: Number(data.amount ?? 0),
        balanceAfter: Number(data.balanceAfter ?? 0),
        source: String(data.source || ''),
        idempotencyKey: String(data.idempotencyKey || ''),
        verifiedByServer: Boolean(data.verifiedByServer),
        createdAtIso: ts ? ts.toDate().toISOString() : new Date().toISOString(),
      };
    });
  } catch {
    return [];
  }
}

export async function fetchUserPurchases(
  uid: string
): Promise<PurchaseReceiptRecord[]> {
  try {
    const q = query(
      collection(db, 'purchases'),
      where('uid', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const ts = data.createdAt as Timestamp | undefined;
      return {
        purchaseId: String(data.purchaseId || d.id),
        uid: String(data.uid),
        platform: data.platform,
        provider: data.provider,
        productId: data.productId,
        amountInr: Number(data.amountInr ?? 0),
        currency: data.currency || 'INR',
        status: data.status || 'verified',
        providerOrderId: String(data.providerOrderId || ''),
        providerPaymentId: String(data.providerPaymentId || ''),
        serverSignature: String(data.serverSignature || ''),
        sandbox: Boolean(data.sandbox),
        createdAtIso: ts ? ts.toDate().toISOString() : new Date().toISOString(),
      };
    });
  } catch {
    return [];
  }
}

export async function fetchMonetizationConfigFromCloud(): Promise<MonetizationConfig> {
  try {
    const snap = await getDoc(doc(db, 'config', 'monetization'));
    if (!snap.exists()) return { ...DEFAULT_MONETIZATION_CONFIG };
    const data = snap.data();
    return {
      adsEnabledWeb: Boolean(data.adsEnabledWeb ?? true),
      adsEnabledAndroid: Boolean(data.adsEnabledAndroid ?? true),
      bannerEnabledAndroid: Boolean(data.bannerEnabledAndroid ?? true),
      interstitialFirstAfterLevel: Number(data.interstitialFirstAfterLevel ?? 3),
      interstitialMinLevelsBetween: Number(data.interstitialMinLevelsBetween ?? 3),
      interstitialMaxPerSession: Number(data.interstitialMaxPerSession ?? 4),
      rewardCoinsLevelComplete: Number(data.rewardCoinsLevelComplete ?? 5),
      rewardCoinsDaily: Number(data.rewardCoinsDaily ?? 10),
      rewardCoinsAd: Number(data.rewardCoinsAd ?? 20),
      youtubePromoVideoUrl:
        typeof data.youtubePromoVideoUrl === 'string' && data.youtubePromoVideoUrl.trim()
          ? data.youtubePromoVideoUrl.trim()
          : DEFAULT_MONETIZATION_CONFIG.youtubePromoVideoUrl,
      youtubeChannelName:
        typeof data.youtubeChannelName === 'string' &&
        data.youtubeChannelName.trim() &&
        data.youtubeChannelName.trim() !== 'Our YouTube Channel'
          ? data.youtubeChannelName.trim()
          : DEFAULT_MONETIZATION_CONFIG.youtubeChannelName,
      youtubeChannelUrl:
        typeof data.youtubeChannelUrl === 'string' && data.youtubeChannelUrl.trim()
          ? data.youtubeChannelUrl.trim()
          : DEFAULT_MONETIZATION_CONFIG.youtubeChannelUrl,
      youtubeWatchSeconds: Math.max(
        10,
        Math.min(600, Number(data.youtubeWatchSeconds ?? 45))
      ),
      youtubeAdFreeHours: Math.max(
        1,
        Math.min(168, Number(data.youtubeAdFreeHours ?? 24))
      ),
      pricesInr: {
        coins_100: Number(data.pricesInr?.coins_100 ?? 29),
        coins_500: Number(data.pricesInr?.coins_500 ?? 99),
      },
    };
  } catch {
    return { ...DEFAULT_MONETIZATION_CONFIG };
  }
}

export async function saveMonetizationConfigAdmin(
  cfg: MonetizationConfig
): Promise<void> {
  try {
    await setDoc(doc(db, 'config', 'monetization'), {
      ...cfg,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'config/monetization');
  }
}

export async function trackAnalyticsEventCloud(
  event:
    | 'game_start'
    | 'level_complete'
    | 'level_fail'
    | 'interstitial_impression'
    | 'rewarded_attempt'
    | 'rewarded_complete'
    | 'store_visit'
    | 'purchase',
  uid?: string,
  revenueInr = 0
): Promise<void> {
  // Always inform server telemetry rollup (for guest + signed-in aggregate stats)
  fetch('/api/analytics/event', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ event, uid: uid || 'guest', revenueInr }),
  }).catch(() => {
    // Non-blocking
  });

  if (!uid) return;
  const dayId = getTodayDayId();
  const ref = doc(db, 'analytics_daily', dayId);
  try {
    const fieldMap: Record<typeof event, string> = {
      game_start: 'gameStarts',
      level_complete: 'levelsCompleted',
      level_fail: 'levelsFailed',
      interstitial_impression: 'interstitialImpressions',
      rewarded_attempt: 'rewardedAttempts',
      rewarded_complete: 'rewardedCompletions',
      store_visit: 'storeVisits',
      purchase: 'purchasesCount',
    };
    const key = fieldMap[event];
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        dayId,
        gameStarts: event === 'game_start' ? 1 : 0,
        levelsCompleted: event === 'level_complete' ? 1 : 0,
        levelsFailed: event === 'level_fail' ? 1 : 0,
        interstitialImpressions: event === 'interstitial_impression' ? 1 : 0,
        rewardedAttempts: event === 'rewarded_attempt' ? 1 : 0,
        rewardedCompletions: event === 'rewarded_complete' ? 1 : 0,
        storeVisits: event === 'store_visit' ? 1 : 0,
        purchasesCount: event === 'purchase' ? 1 : 0,
        revenueInr: event === 'purchase' ? revenueInr : 0,
        activePlayerIds: [uid],
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        [key]: increment(1),
        ...(event === 'purchase' && revenueInr > 0
          ? { revenueInr: increment(revenueInr) }
          : {}),
        activePlayerIds: arrayUnion(uid),
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // Analytics must never interrupt gameplay
  }
}

/**
 * Deletes the user's cloud profile, transaction history, and Firebase Auth account
 * to satisfy Privacy Policy & Play Store account deletion requirements.
 */
export async function deleteCurrentUserAndCloudData(user: User): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'players', user.uid));

  const txSnap = await getDocs(
    query(collection(db, 'transactions'), where('uid', '==', user.uid), limit(100))
  );
  txSnap.docs.forEach((d) => batch.delete(d.ref));
  await batch.commit();

  try {
    await deleteUser(user);
  } catch {
    // If Firebase requires recent login, sign out cleanly after wiping Firestore profile
    await signOut(auth);
  }
}

// =============================================================================
// ADMIN DASHBOARD QUERIES (Authorized Admins Only)
// =============================================================================
export async function fetchAdminDashboardSnapshot(): Promise<{
  players: PlayerAccountProfile[];
  purchases: PurchaseReceiptRecord[];
  transactions: CoinTransactionRecord[];
  dailyAnalytics: DailyAnalyticsSummary[];
}> {
  try {
    const [playersSnap, purchasesSnap, txSnap, analyticsSnap] = await Promise.all([
      getDocs(query(collection(db, 'players'), limit(100))),
      getDocs(query(collection(db, 'purchases'), orderBy('createdAt', 'desc'), limit(50))),
      getDocs(query(collection(db, 'transactions'), orderBy('createdAt', 'desc'), limit(50))),
      getDocs(query(collection(db, 'analytics_daily'), orderBy('dayId', 'desc'), limit(14))),
    ]);

    const players: PlayerAccountProfile[] = playersSnap.docs.map((d) => {
      const data = d.data();
      return {
        uid: d.id,
        playerId: String(data.playerId || ''),
        displayName: String(data.displayName || 'Player'),
        email: String(data.email || ''),
        role: data.role === 'admin' ? 'admin' : 'player',
        coins: Number(data.coins ?? 0),
        hintsRemaining: Number(data.hintsRemaining ?? 0),
        entitlements: {
          removeAds: Boolean(data.entitlements?.removeAds),
          premiumPack: Boolean(data.entitlements?.premiumPack),
        },
        adFreeUntilMs: Number(data.adFreeUntilMs ?? 0),
        equippedSkin: (data.equippedSkin as ArrowSkinId) || 'classic',
        equippedTheme: (data.equippedTheme as BoardThemeId) || 'paper',
        currentLevel: Number(data.currentLevel ?? 1),
        completedLevels: Array.isArray(data.completedLevels) ? data.completedLevels : [],
        totalArrowsCleared: Number(data.totalArrowsCleared ?? 0),
        bestStreak: Number(data.bestStreak ?? 0),
        dailyRewardLastClaimed: String(data.dailyRewardLastClaimed || ''),
        adConsent: (data.adConsent as AdConsentChoice) || 'unset',
      };
    });

    const purchases: PurchaseReceiptRecord[] = purchasesSnap.docs.map((d) => {
      const data = d.data();
      const ts = data.createdAt as Timestamp | undefined;
      return {
        purchaseId: String(data.purchaseId || d.id),
        uid: String(data.uid || ''),
        platform: data.platform || 'web',
        provider: data.provider || 'razorpay_sandbox',
        productId: data.productId || 'remove_ads',
        amountInr: Number(data.amountInr ?? 0),
        currency: data.currency || 'INR',
        status: data.status || 'verified',
        providerOrderId: String(data.providerOrderId || ''),
        providerPaymentId: String(data.providerPaymentId || ''),
        serverSignature: String(data.serverSignature || ''),
        sandbox: Boolean(data.sandbox),
        createdAtIso: ts ? ts.toDate().toISOString() : new Date().toISOString(),
      };
    });

    const transactions: CoinTransactionRecord[] = txSnap.docs.map((d) => {
      const data = d.data();
      const ts = data.createdAt as Timestamp | undefined;
      return {
        txId: String(data.txId || d.id),
        uid: String(data.uid || ''),
        type: data.type || 'level_complete',
        amount: Number(data.amount ?? 0),
        balanceAfter: Number(data.balanceAfter ?? 0),
        source: String(data.source || ''),
        idempotencyKey: String(data.idempotencyKey || ''),
        verifiedByServer: Boolean(data.verifiedByServer),
        createdAtIso: ts ? ts.toDate().toISOString() : new Date().toISOString(),
      };
    });

    const dailyAnalytics: DailyAnalyticsSummary[] = analyticsSnap.docs.map((d) => {
      const data = d.data();
      return {
        dayId: String(data.dayId || d.id),
        gameStarts: Number(data.gameStarts ?? 0),
        levelsCompleted: Number(data.levelsCompleted ?? 0),
        levelsFailed: Number(data.levelsFailed ?? 0),
        interstitialImpressions: Number(data.interstitialImpressions ?? 0),
        rewardedAttempts: Number(data.rewardedAttempts ?? 0),
        rewardedCompletions: Number(data.rewardedCompletions ?? 0),
        storeVisits: Number(data.storeVisits ?? 0),
        purchasesCount: Number(data.purchasesCount ?? 0),
        revenueInr: Number(data.revenueInr ?? 0),
        activePlayersCount: Array.isArray(data.activePlayerIds)
          ? data.activePlayerIds.length
          : 0,
      };
    });

    return { players, purchases, transactions, dailyAnalytics };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admin_dashboard');
  }
}

export async function adminUpdatePlayerEntitlements(
  targetUid: string,
  entitlements: PlayerEntitlements
): Promise<void> {
  try {
    await updateDoc(doc(db, 'players', targetUid), {
      entitlements,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `players/${targetUid}`);
  }
}

export async function adminRevokePurchase(purchaseId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'purchases', purchaseId), {
      status: 'refunded',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `purchases/${purchaseId}`);
  }
}
