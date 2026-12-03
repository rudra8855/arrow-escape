import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  Hash,
  Heart,
  Lightbulb,
  Maximize2,
  Navigation,
  Search,
  Settings,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  ArrowDef,
  GameScreen,
  GameSettings,
  LevelConfig,
  LevelData,
  PlayerProgress,
} from './game/types';
import {
  createCustomLevelConfig,
  generateLevel,
  getCampaignLevelConfig,
  pickBestHintArrowId,
} from './game/generator';
import {
  DEFAULT_PROGRESS,
  DEFAULT_SETTINGS,
  loadProgress,
  loadSettings,
  saveProgress,
  saveSettings,
} from './game/storage';
import { soundEngine } from './game/sound';
import {
  parseRoute,
  ROUTE_META,
  SiteRoute,
  STRATEGY_ARTICLES,
} from './content/siteData';
import {
  auth,
  onAuthStateChanged,
  testFirestoreConnection,
  User,
} from './firebase/client';
import {
  AdConsentChoice,
  ArrowSkinId,
  BoardThemeId,
  BPANDA_KITCHEN_VIDEOS,
  DEFAULT_MONETIZATION_CONFIG,
  ExclusiveLevelSpec,
  extractYouTubeVideoId,
  MonetizationConfig,
  YouTubeChannelVideo,
} from './monetization/config';
import { adController } from './monetization/h5Ads';
import {
  checkIsAdmin,
  CoinTransactionRecord,
  deleteCurrentUserAndCloudData,
  fetchMonetizationConfigFromCloud,
  fetchUserPurchases,
  fetchUserTransactions,
  getTodayDayId,
  GuestAccountLocalState,
  loadGuestAccountState,
  loadOrMergeCloudPlayer,
  PlayerAccountProfile,
  PurchaseReceiptRecord,
  recordCloudPurchaseReceipt,
  recordCloudTransaction,
  saveGuestAccountState,
  signInWithGoogleAccount,
  signOutAccount,
  syncCloudPlayerPatch,
  trackAnalyticsEventCloud,
} from './monetization/cloudStore';
import { SiteLayout } from './components/SiteLayout';
import { MainMenu } from './components/MainMenu';
import { PuzzleBoard } from './components/PuzzleBoard';
import { VictoryScreen } from './components/VictoryScreen';
import { GameOverModal } from './components/GameOverModal';
import { SettingsModal } from './components/SettingsModal';
import { StoreModal } from './components/StoreModal';
import { AccountModal } from './components/AccountModal';
import { AdminDashboard } from './components/AdminDashboard';
import { ConsentBanner } from './components/ConsentBanner';
import {
  YouTubeAdModal,
  YouTubeAdModalRequest,
} from './components/YouTubeAdModal';
import { AboutPage } from './components/pages/AboutPage';
import { HowToPlayPage } from './components/pages/HowToPlayPage';
import { TipArticlePage, TipsIndexPage } from './components/pages/TipsPages';
import { FaqPage } from './components/pages/FaqPage';
import {
  ContactPage,
  PrivacyPolicyPage,
  TermsPage,
} from './components/pages/LegalAndContactPages';

const MAX_HEARTS = 3;

function upsertMetaTag(
  selector: string,
  attrName: 'name' | 'property',
  attrValue: string,
  content: string
) {
  let el = document.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.content = content;
}

export default function App() {
  const [progress, setProgress] = useState<PlayerProgress>(() => loadProgress());
  const [settings, setSettings] = useState<GameSettings>(() => {
    const loaded = loadSettings();
    soundEngine.enabled = loaded.soundEnabled;
    soundEngine.voiceEnabled = loaded.voiceCongratsEnabled;
    return loaded;
  });

  // Guest + Cloud Account & Monetization State
  const [guestState, setGuestState] = useState<GuestAccountLocalState>(() =>
    loadGuestAccountState()
  );
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [cloudProfile, setCloudProfile] = useState<PlayerAccountProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [transactions, setTransactions] = useState<CoinTransactionRecord[]>(
    () => guestState.transactions
  );
  const [purchases, setPurchases] = useState<PurchaseReceiptRecord[]>(
    () => guestState.purchases
  );
  const [monetizationConfig, setMonetizationConfig] = useState<MonetizationConfig>(
    () => ({ ...DEFAULT_MONETIZATION_CONFIG })
  );
  const [webPaymentMode, setWebPaymentMode] = useState<'live' | 'sandbox'>('sandbox');

  // Navigation & Gameplay State
  const [routeState, setRouteState] = useState<{ route: SiteRoute; slug?: string }>(() =>
    parseRoute(window.location.pathname)
  );
  const [screen, setScreen] = useState<GameScreen>('MAIN_MENU');
  const [levelData, setLevelData] = useState<LevelData | null>(null);
  const [activeArrowIds, setActiveArrowIds] = useState<Set<number>>(new Set());
  const [lives, setLives] = useState<number>(MAX_HEARTS);
  const [heartsShakeKey, setHeartsShakeKey] = useState<number>(0);
  const [hintArrowId, setHintArrowId] = useState<number | null>(null);
  const [zoom, setZoom] = useState<number>(1);
  const [movesInLevel, setMovesInLevel] = useState<number>(0);
  const [lastVictoryCoins, setLastVictoryCoins] = useState<number>(0);
  const [boosterUntilMs, setBoosterUntilMs] = useState<number>(0);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Modals & YouTube Video Ads (B Panda Kitchen)
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [storeOpen, setStoreOpen] = useState<boolean>(false);
  const [accountOpen, setAccountOpen] = useState<boolean>(false);
  const [adminOpen, setAdminOpen] = useState<boolean>(false);
  const [channelVideos, setChannelVideos] = useState<YouTubeChannelVideo[]>(
    () => BPANDA_KITCHEN_VIDEOS
  );
  const [activeYouTubeAd, setActiveYouTubeAd] = useState<{
    request: YouTubeAdModalRequest;
    resolve: (result: {
      granted: boolean;
      shown: boolean;
      dismissed: boolean;
      adProofToken?: string;
      message: string;
    }) => void;
  } | null>(null);

  const comboCountRef = useRef<number>(0);
  const lastEscapeTimeRef = useRef<number>(0);
  const victoryTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const channelVideoIdxRef = useRef<number>(0);
  const channelVideosRef = useRef<YouTubeChannelVideo[]>(channelVideos);
  const monetizationConfigRef = useRef<MonetizationConfig>(monetizationConfig);
  const progressRef = useRef<PlayerProgress>(progress);
  const guestRef = useRef<GuestAccountLocalState>(guestState);
  channelVideosRef.current = channelVideos;
  monetizationConfigRef.current = monetizationConfig;
  progressRef.current = progress;
  guestRef.current = guestState;

  const activeUid = firebaseUser?.uid || guestState.playerId;
  const activeCoins = cloudProfile ? cloudProfile.coins : guestState.coins;
  const activeEntitlements = cloudProfile
    ? cloudProfile.entitlements
    : guestState.entitlements;
  const activeAdFreeUntilMs = Math.max(
    cloudProfile?.adFreeUntilMs ?? 0,
    guestState.adFreeUntilMs ?? 0
  );
  const isAdFreeEffective =
    activeEntitlements.removeAds || activeAdFreeUntilMs > Date.now();
  const activeSkin: ArrowSkinId = cloudProfile
    ? cloudProfile.equippedSkin
    : guestState.equippedSkin;
  const activeTheme: BoardThemeId = cloudProfile
    ? cloudProfile.equippedTheme
    : guestState.equippedTheme;
  const activeConsent: AdConsentChoice = cloudProfile
    ? cloudProfile.adConsent
    : guestState.adConsent;
  const activeDailyClaimed = cloudProfile
    ? cloudProfile.dailyRewardLastClaimed
    : guestState.dailyRewardLastClaimed;
  const boosterActive = boosterUntilMs > Date.now();

  const showToast = useCallback((text: string) => {
    setToastMsg(text);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 3600);
  }, []);

  // Startup: verify Firestore connectivity, load monetization config, & refresh B Panda Kitchen videos
  useEffect(() => {
    testFirestoreConnection();
    fetchMonetizationConfigFromCloud().then((cfg) => {
      setMonetizationConfig(cfg);
    });
    fetch('/api/config/monetization')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.payments?.webMode === 'live' || data?.payments?.webMode === 'sandbox') {
          setWebPaymentMode(data.payments.webMode);
        }
      })
      .catch(() => {
        // Offline-safe fallback
      });
    fetch('/api/rewards/youtube/channel-videos')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (Array.isArray(data?.videos) && data.videos.length > 0) {
          const valid = data.videos.filter(
            (v: unknown): v is YouTubeChannelVideo =>
              Boolean(
                v &&
                  typeof v === 'object' &&
                  typeof (v as YouTubeChannelVideo).id === 'string' &&
                  /^[a-zA-Z0-9_-]{11}$/.test((v as YouTubeChannelVideo).id)
              )
          );
          if (valid.length > 0) {
            setChannelVideos(valid);
          }
        }
      })
      .catch(() => {
        // Keep built-in verified B Panda Kitchen fallback videos
      });
  }, []);

  // Register B Panda Kitchen YouTube Video Ad player with adController (interstitial & rewarded)
  useEffect(() => {
    adController.setYouTubeAdHandler(({ kind, placement }) => {
      const list =
        channelVideosRef.current.length > 0
          ? channelVideosRef.current
          : BPANDA_KITCHEN_VIDEOS;
      const customId = extractYouTubeVideoId(
        monetizationConfigRef.current.youtubePromoVideoUrl
      );
      const idx = channelVideoIdxRef.current;
      channelVideoIdxRef.current = (idx + 1) % list.length;

      let chosen: YouTubeChannelVideo = list[idx % list.length];
      if (customId && !list.some((v) => v.id === customId) && idx === 0) {
        chosen = {
          id: customId,
          title: `${monetizationConfigRef.current.youtubeChannelName || 'B Panda Kitchen'} Featured Video`,
        };
      }

      return new Promise((resolve) => {
        setActiveYouTubeAd({
          request: { kind, placement, video: chosen },
          resolve,
        });
      });
    });

    return () => {
      adController.setYouTubeAdHandler(null);
    };
  }, []);

  // Firebase Auth listener with non-destructive local-to-cloud progress merge
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setCloudProfile(null);
        setIsAdmin(false);
        setTransactions(guestRef.current.transactions);
        setPurchases(guestRef.current.purchases);
        return;
      }

      try {
        const [merged, adminFlag, userTx, userPurch] = await Promise.all([
          loadOrMergeCloudPlayer(user, progressRef.current, guestRef.current),
          checkIsAdmin(user),
          fetchUserTransactions(user.uid),
          fetchUserPurchases(user.uid),
        ]);
        setCloudProfile(merged);
        setIsAdmin(adminFlag);
        setTransactions(userTx);
        setPurchases(userPurch);
        setProgress({
          currentLevel: merged.currentLevel,
          completedLevels: merged.completedLevels,
          totalArrowsCleared: merged.totalArrowsCleared,
          hintsRemaining: merged.hintsRemaining,
          bestStreak: merged.bestStreak,
        });
      } catch (err) {
        console.warn('Cloud profile sync warning:', err);
      }
    });
    return () => unsub();
  }, []);

  // Keep Ad Placement Controller synced with config, consent, and active 1-day YouTube Ad-Free pass
  useEffect(() => {
    adController.updateState({
      config: monetizationConfig,
      consent: activeConsent,
      removeAdsOwned: isAdFreeEffective,
    });
  }, [monetizationConfig, activeConsent, isAdFreeEffective]);

  // Hide Android bottom banner during active puzzle gameplay so controls are never obstructed
  useEffect(() => {
    adController.setAndroidBannerVisible(screen === 'MAIN_MENU');
  }, [screen, isAdFreeEffective, activeConsent]);

  // Persist local guest account state
  useEffect(() => {
    saveGuestAccountState(guestState);
  }, [guestState]);

  // Handle browser Back / Forward navigation cleanly
  useEffect(() => {
    const handlePopState = () => {
      setRouteState(parseRoute(window.location.pathname));
      setScreen('MAIN_MENU');
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Android WebView Lifecycle Hooks (Back navigation, onPause, onResume)
  useEffect(() => {
    window.__arrowEscapeLifecycle = {
      onPause: () => {
        soundEngine.enabled = false;
        soundEngine.stopSpeech();
      },
      onResume: () => {
        soundEngine.enabled = settings.soundEnabled;
      },
      onAndroidBack: () => {
        if (adminOpen) {
          setAdminOpen(false);
          return true;
        }
        if (storeOpen) {
          setStoreOpen(false);
          return true;
        }
        if (accountOpen) {
          setAccountOpen(false);
          return true;
        }
        if (settingsOpen) {
          setSettingsOpen(false);
          return true;
        }
        if (screen !== 'MAIN_MENU') {
          setScreen('MAIN_MENU');
          return true;
        }
        if (routeState.route !== 'home') {
          window.history.pushState({}, '', '/');
          setRouteState({ route: 'home' });
          return true;
        }
        return false; // Let Android exit app on home screen
      },
    };
  }, [
    adminOpen,
    storeOpen,
    accountOpen,
    settingsOpen,
    screen,
    routeState.route,
    settings.soundEnabled,
  ]);

  const navigateTo = useCallback((path: string) => {
    if (victoryTimerRef.current !== null) {
      window.clearTimeout(victoryTimerRef.current);
      victoryTimerRef.current = null;
    }
    const parsed = parseRoute(path);
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setRouteState(parsed);
    setScreen('MAIN_MENU');
    setSettingsOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.darkMode]);

  // Keep SEO title, meta description, OpenGraph, Twitter, and canonical URL accurate on every route & level
  useEffect(() => {
    let pageTitle = ROUTE_META.home.title;
    let pageDescription = ROUTE_META.home.description;

    if (screen === 'PLAYING' && levelData) {
      const label = levelData.config.isCustom
        ? `${levelData.config.shapeLabel} (${levelData.config.difficulty})`
        : `Level ${levelData.config.levelNumber} · ${levelData.config.shapeLabel}`;
      pageTitle = `${label} – Arrow Escape`;
      pageDescription = ROUTE_META.home.description;
    } else if (screen === 'VICTORY' && levelData) {
      pageTitle = 'Level Completed – Arrow Escape';
      pageDescription = ROUTE_META.home.description;
    } else if (routeState.route === 'tip-article' && routeState.slug) {
      const article = STRATEGY_ARTICLES.find((a) => a.slug === routeState.slug);
      if (article) {
        pageTitle = `${article.title} – Arrow Escape`;
        pageDescription = article.summary;
      }
    } else if (routeState.route !== 'tip-article') {
      const meta = ROUTE_META[routeState.route];
      pageTitle = meta.title;
      pageDescription = meta.description;
    }

    document.title = pageTitle;
    upsertMetaTag('meta[name="description"]', 'name', 'description', pageDescription);
    upsertMetaTag('meta[property="og:title"]', 'property', 'og:title', pageTitle);
    upsertMetaTag('meta[property="og:description"]', 'property', 'og:description', pageDescription);
    upsertMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', pageTitle);
    upsertMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', pageDescription);

    const canonicalHref = window.location.origin + window.location.pathname;
    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalHref;
    upsertMetaTag('meta[property="og:url"]', 'property', 'og:url', canonicalHref);
  }, [screen, levelData, routeState]);

  const handleResetLocalData = useCallback(() => {
    try {
      localStorage.removeItem('arrow_escape_progress_v1');
      localStorage.removeItem('arrow_escape_settings_v1');
      localStorage.removeItem('arrow_escape_account_v2');
    } catch {
      // Ignore storage errors
    }
    setProgress({ ...DEFAULT_PROGRESS });
    setSettings({ ...DEFAULT_SETTINGS });
    setGuestState(loadGuestAccountState());
  }, []);

  // Persist local progress & settings
  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  useEffect(() => {
    soundEngine.enabled = settings.soundEnabled;
    soundEngine.voiceEnabled = settings.voiceCongratsEnabled;
    if (!settings.soundEnabled || !settings.voiceCongratsEnabled) {
      soundEngine.stopSpeech();
    }
    saveSettings(settings);
  }, [settings]);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      soundEngine.stopSpeech();
      if (victoryTimerRef.current !== null) {
        window.clearTimeout(victoryTimerRef.current);
      }
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Server-verified coin reward / spend helper
  const applyServerCoinTransaction = useCallback(
    async (params: {
      type: 'level_complete' | 'daily_reward' | 'rewarded_ad' | 'store_spend';
      idempotencyKey: string;
      adProofToken?: string;
      spendAmount?: number;
      fallbackDelta: number;
      fallbackSource: string;
    }): Promise<{ ok: boolean; balanceAfter: number; message: string }> => {
      const currentBal = cloudProfile ? cloudProfile.coins : guestRef.current.coins;
      try {
        const res = await fetch('/api/rewards/claim', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            uid: activeUid,
            type: params.type,
            idempotencyKey: params.idempotencyKey,
            currentBalance: currentBal,
            adProofToken: params.adProofToken,
            spendAmount: params.spendAmount,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.approved) {
          return {
            ok: false,
            balanceAfter: currentBal,
            message: data.error || 'Reward claim declined.',
          };
        }

        const tx: CoinTransactionRecord = {
          ...data.transaction,
          createdAtIso: new Date().toISOString(),
        };

        if (firebaseUser && cloudProfile) {
          const nextDaily =
            params.type === 'daily_reward'
              ? getTodayDayId()
              : cloudProfile.dailyRewardLastClaimed;
          setCloudProfile((prev) =>
            prev
              ? {
                  ...prev,
                  coins: tx.balanceAfter,
                  dailyRewardLastClaimed: nextDaily,
                }
              : prev
          );
          setTransactions((prev) => [tx, ...prev].slice(0, 30));
          await recordCloudTransaction({
            txId: tx.txId,
            uid: firebaseUser.uid,
            type: tx.type,
            amount: tx.amount,
            balanceAfter: tx.balanceAfter,
            source: tx.source,
            idempotencyKey: tx.idempotencyKey,
            verifiedByServer: true,
          });
          await syncCloudPlayerPatch(firebaseUser.uid, {
            coins: tx.balanceAfter,
            dailyRewardLastClaimed: nextDaily,
          });
        } else {
          setGuestState((prev) => ({
            ...prev,
            coins: tx.balanceAfter,
            dailyRewardLastClaimed:
              params.type === 'daily_reward'
                ? getTodayDayId()
                : prev.dailyRewardLastClaimed,
            transactions: [tx, ...prev.transactions].slice(0, 30),
          }));
          setTransactions((prev) => [tx, ...prev].slice(0, 30));
        }

        return {
          ok: true,
          balanceAfter: tx.balanceAfter,
          message:
            tx.amount >= 0
              ? `+${tx.amount} coins credited!`
              : `Spent ${Math.abs(tx.amount)} coins.`,
        };
      } catch {
        // Offline-safe fallback for level completion only (never for spends or ads)
        if (params.type === 'level_complete') {
          const nextBal = Math.max(0, currentBal + params.fallbackDelta);
          const offlineTx: CoinTransactionRecord = {
            txId: `offline_${Date.now()}`,
            uid: activeUid,
            type: 'level_complete',
            amount: params.fallbackDelta,
            balanceAfter: nextBal,
            source: `${params.fallbackSource} (offline)`,
            idempotencyKey: params.idempotencyKey,
            verifiedByServer: false,
            createdAtIso: new Date().toISOString(),
          };
          setGuestState((prev) => ({
            ...prev,
            coins: nextBal,
            transactions: [offlineTx, ...prev.transactions].slice(0, 30),
          }));
          setTransactions((prev) => [offlineTx, ...prev].slice(0, 30));
          return { ok: true, balanceAfter: nextBal, message: '+5 coins saved locally.' };
        }
        return {
          ok: false,
          balanceAfter: currentBal,
          message: 'Connection required to verify this coin transaction.',
        };
      }
    },
    [activeUid, cloudProfile, firebaseUser]
  );

  const updateSettings = useCallback((patch: Partial<GameSettings>) => {
    soundEngine.playToggle();
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleSelectConsent = useCallback(
    (choice: AdConsentChoice) => {
      setGuestState((prev) => ({ ...prev, adConsent: choice }));
      if (firebaseUser && cloudProfile) {
        setCloudProfile((prev) => (prev ? { ...prev, adConsent: choice } : prev));
        syncCloudPlayerPatch(firebaseUser.uid, { adConsent: choice });
      }
    },
    [firebaseUser, cloudProfile]
  );

  const startWithConfig = useCallback(
    (config: LevelConfig) => {
      soundEngine.stopSpeech();
      if (victoryTimerRef.current !== null) {
        window.clearTimeout(victoryTimerRef.current);
        victoryTimerRef.current = null;
      }
      const generated = generateLevel(config);
      setLevelData(generated);
      setActiveArrowIds(new Set(generated.arrows.map((a) => a.id)));
      setLives(MAX_HEARTS);
      setHintArrowId(null);
      setZoom(1);
      setMovesInLevel(0);
      setLastVictoryCoins(0);
      comboCountRef.current = 0;
      setScreen('PLAYING');
      trackAnalyticsEventCloud('game_start', firebaseUser?.uid);
      setProgress((prev) => ({
        ...prev,
        hintsRemaining: Math.max(2, prev.hintsRemaining),
      }));
    },
    [firebaseUser?.uid]
  );

  const handlePlayCampaignLevel = useCallback(
    (levelNumber: number) => {
      soundEngine.playToggle();
      const cfg = getCampaignLevelConfig(levelNumber);
      startWithConfig(cfg);
    },
    [startWithConfig]
  );

  const handlePlayCustom = useCallback(
    (config: LevelConfig) => {
      soundEngine.playToggle();
      startWithConfig(config);
    },
    [startWithConfig]
  );

  const handlePlayExclusiveLevel = useCallback(
    (spec: ExclusiveLevelSpec) => {
      soundEngine.playToggle();
      const cfg = createCustomLevelConfig(spec.shape, spec.difficulty, spec.seed);
      startWithConfig({ ...cfg, shapeLabel: spec.title });
    },
    [startWithConfig]
  );

  const handleRestartLevel = useCallback(() => {
    if (!levelData) return;
    soundEngine.playToggle();
    startWithConfig(levelData.config);
  }, [levelData, startWithConfig]);

  // Natural level transition: checks frequency-capped interstitial ONLY between Victory and Next Level
  const handleNextLevel = useCallback(async () => {
    if (!levelData) return;
    soundEngine.playToggle();

    const interRes = await adController.maybeShowInterstitialOnTransition({
      onPauseAudio: () => {
        soundEngine.enabled = false;
      },
      onResumeAudio: () => {
        soundEngine.enabled = settings.soundEnabled;
      },
    });
    if (interRes.shown) {
      trackAnalyticsEventCloud('interstitial_impression', firebaseUser?.uid);
    }

    if (levelData.config.isCustom) {
      startWithConfig(
        createCustomLevelConfig(
          levelData.config.shape,
          levelData.config.difficulty,
          Date.now()
        )
      );
    } else {
      startWithConfig(getCampaignLevelConfig(levelData.config.levelNumber + 1));
    }
  }, [levelData, startWithConfig, settings.soundEnabled, firebaseUser?.uid]);

  const handleBackToMain = useCallback(() => {
    soundEngine.stopSpeech();
    if (victoryTimerRef.current !== null) {
      window.clearTimeout(victoryTimerRef.current);
      victoryTimerRef.current = null;
    }
    soundEngine.playToggle();
    setSettingsOpen(false);
    setScreen('MAIN_MENU');
  }, []);

  // Gentle onboarding indicator on Level 1 before first move
  const onboardingArrowId = useMemo(() => {
    if (
      !levelData ||
      levelData.config.levelNumber !== 1 ||
      movesInLevel > 0 ||
      hintArrowId !== null
    ) {
      return null;
    }
    const active = levelData.arrows.filter((a) => activeArrowIds.has(a.id));
    return pickBestHintArrowId(active, levelData.width, levelData.height);
  }, [levelData, activeArrowIds, movesInLevel, hintArrowId]);

  const handleArrowEscape = useCallback(
    (arrow: ArrowDef) => {
      if (!levelData || screen !== 'PLAYING') return;

      const now = performance.now();
      if (now - lastEscapeTimeRef.current < 1300) {
        comboCountRef.current += 1;
      } else {
        comboCountRef.current = 0;
      }
      lastEscapeTimeRef.current = now;

      soundEngine.playEscape(comboCountRef.current);
      setMovesInLevel((m) => m + 1);
      setHintArrowId((prev) => (prev === arrow.id ? null : prev));

      setActiveArrowIds((prev) => {
        const next = new Set(prev);
        next.delete(arrow.id);

        if (next.size === 0) {
          const completedNum = levelData.config.levelNumber;
          const isCustom = Boolean(levelData.config.isCustom);

          setProgress((p) => {
            const completedSet = new Set(p.completedLevels);
            if (!isCustom && completedNum > 0) {
              completedSet.add(completedNum);
            }
            const nextProgress: PlayerProgress = {
              ...p,
              currentLevel:
                !isCustom && completedNum >= p.currentLevel
                  ? completedNum + 1
                  : p.currentLevel,
              completedLevels: Array.from(completedSet).sort((a, b) => a - b),
              totalArrowsCleared: p.totalArrowsCleared + 1,
              hintsRemaining: Math.min(9, p.hintsRemaining + 1),
              bestStreak: Math.max(p.bestStreak, comboCountRef.current + 1),
            };
            if (firebaseUser) {
              syncCloudPlayerPatch(firebaseUser.uid, {
                currentLevel: nextProgress.currentLevel,
                completedLevels: nextProgress.completedLevels,
                totalArrowsCleared: nextProgress.totalArrowsCleared,
                hintsRemaining: nextProgress.hintsRemaining,
                bestStreak: nextProgress.bestStreak,
              });
            }
            return nextProgress;
          });

          trackAnalyticsEventCloud('level_complete', firebaseUser?.uid);
          applyServerCoinTransaction({
            type: 'level_complete',
            idempotencyKey: `lvl_${completedNum}_${levelData.config.seed}_${Date.now()}`,
            fallbackDelta: monetizationConfig.rewardCoinsLevelComplete,
            fallbackSource: `Level ${completedNum} cleared`,
          }).then((res) => {
            if (res.ok) {
              setLastVictoryCoins(monetizationConfig.rewardCoinsLevelComplete);
            }
          });

          victoryTimerRef.current = window.setTimeout(() => {
            soundEngine.playVictory();
            soundEngine.speakVictoryCongrats(
              completedNum,
              isCustom,
              levelData.config.shapeLabel
            );
            setScreen('VICTORY');
          }, 420);
        } else {
          setProgress((p) => ({
            ...p,
            totalArrowsCleared: p.totalArrowsCleared + 1,
            bestStreak: Math.max(p.bestStreak, comboCountRef.current + 1),
          }));
        }

        return next;
      });
    },
    [
      levelData,
      screen,
      firebaseUser,
      applyServerCoinTransaction,
      monetizationConfig.rewardCoinsLevelComplete,
    ]
  );

  const handleArrowBlocked = useCallback(() => {
    if (screen !== 'PLAYING') return;
    comboCountRef.current = 0;
    soundEngine.playBlocked();
    setHeartsShakeKey((k) => k + 1);

    setLives((prev) => {
      const next = Math.max(0, prev - 1);
      if (next === 0) {
        trackAnalyticsEventCloud('level_fail', firebaseUser?.uid);
        window.setTimeout(() => {
          soundEngine.playGameOver();
          setScreen('GAME_OVER');
        }, 320);
      }
      return next;
    });
  }, [screen, firebaseUser?.uid]);

  // Rewarded Ad 1: Watch an ad to receive +1 Hint (when hints are 0)
  const handleUseHint = useCallback(async () => {
    if (!levelData || screen !== 'PLAYING') return;

    if (hintArrowId !== null && activeArrowIds.has(hintArrowId)) {
      soundEngine.playHint();
      return;
    }

    const remainingArrows = levelData.arrows.filter((a) =>
      activeArrowIds.has(a.id)
    );
    const bestId = pickBestHintArrowId(
      remainingArrows,
      levelData.width,
      levelData.height
    );
    if (bestId === null) return;

    if (progress.hintsRemaining > 0) {
      setProgress((p) => ({
        ...p,
        hintsRemaining: Math.max(0, p.hintsRemaining - 1),
      }));
      setHintArrowId(bestId);
      soundEngine.playHint();
      return;
    }

    // Out of hints: offer optional rewarded video ad; never fabricate callback if unavailable
    trackAnalyticsEventCloud('rewarded_attempt', firebaseUser?.uid);
    const adRes = await adController.showRewardedAd('hint', {
      onPauseAudio: () => {
        soundEngine.enabled = false;
      },
      onResumeAudio: () => {
        soundEngine.enabled = settings.soundEnabled;
      },
    });

    if (adRes.granted) {
      trackAnalyticsEventCloud('rewarded_complete', firebaseUser?.uid);
      setHintArrowId(bestId);
      soundEngine.playHint();
      showToast('Rewarded hint unlocked!');
    } else {
      showToast(`${adRes.message} Redeem coins for hints in Store.`);
    }
  }, [
    levelData,
    screen,
    hintArrowId,
    activeArrowIds,
    progress.hintsRemaining,
    firebaseUser?.uid,
    settings.soundEnabled,
    showToast,
  ]);

  // Rewarded Ad 2: Watch an ad to receive +1 Extra Life on Game Over
  const handleWatchExtraLife = useCallback(async () => {
    trackAnalyticsEventCloud('rewarded_attempt', firebaseUser?.uid);
    const adRes = await adController.showRewardedAd('extra_life', {
      onPauseAudio: () => {
        soundEngine.enabled = false;
      },
      onResumeAudio: () => {
        soundEngine.enabled = settings.soundEnabled;
      },
    });

    if (adRes.granted) {
      trackAnalyticsEventCloud('rewarded_complete', firebaseUser?.uid);
      setLives(1);
      setScreen('PLAYING');
      soundEngine.playHint();
      showToast('+1 Extra Life restored — keep going!');
      return { ok: true, message: 'Extra life granted!' };
    }
    return { ok: false, message: adRes.message };
  }, [firebaseUser?.uid, settings.soundEnabled, showToast]);

  // Rewarded Ad 3: Watch an ad to receive +20 Coins (from Store)
  const handleWatchRewardedCoins = useCallback(async () => {
    trackAnalyticsEventCloud('rewarded_attempt', firebaseUser?.uid);
    const adRes = await adController.showRewardedAd('coins_20', {
      onPauseAudio: () => {
        soundEngine.enabled = false;
      },
      onResumeAudio: () => {
        soundEngine.enabled = settings.soundEnabled;
      },
    });
    if (!adRes.granted || !adRes.adProofToken) {
      return { ok: false, message: adRes.message };
    }

    trackAnalyticsEventCloud('rewarded_complete', firebaseUser?.uid);
    const claim = await applyServerCoinTransaction({
      type: 'rewarded_ad',
      idempotencyKey: `ad_coins_${Date.now()}`,
      adProofToken: adRes.adProofToken,
      fallbackDelta: monetizationConfig.rewardCoinsAd,
      fallbackSource: 'Rewarded ad coins',
    });
    return { ok: claim.ok, message: claim.message };
  }, [
    firebaseUser?.uid,
    settings.soundEnabled,
    applyServerCoinTransaction,
    monetizationConfig.rewardCoinsAd,
  ]);

  // Rewarded Ad 4: Temporary Game Booster (Sightline + Loupe active for 3 minutes)
  const handleActivateRewardedBooster = useCallback(async () => {
    if (boosterActive) {
      showToast('Sightline + Loupe booster is already active!');
      return;
    }
    trackAnalyticsEventCloud('rewarded_attempt', firebaseUser?.uid);
    const adRes = await adController.showRewardedAd('booster', {
      onPauseAudio: () => {
        soundEngine.enabled = false;
      },
      onResumeAudio: () => {
        soundEngine.enabled = settings.soundEnabled;
      },
    });
    if (adRes.granted) {
      trackAnalyticsEventCloud('rewarded_complete', firebaseUser?.uid);
      setBoosterUntilMs(Date.now() + 180_000);
      setSettings((prev) => ({ ...prev, showGuides: true, magnifierEnabled: true }));
      soundEngine.playHint();
      showToast('3-minute Sightline + Loupe Booster activated!');
    } else {
      showToast(adRes.message);
    }
  }, [boosterActive, firebaseUser?.uid, settings.soundEnabled, showToast]);

  // YouTube Video -> 1-Day Ad-Free & VIP Pass Handler
  const handleYouTubePassGranted = useCallback(
    async (untilMs: number) => {
      setGuestState((prev) => ({
        ...prev,
        adFreeUntilMs: Math.max(prev.adFreeUntilMs, untilMs),
      }));
      if (firebaseUser && cloudProfile) {
        setCloudProfile((prev) =>
          prev
            ? { ...prev, adFreeUntilMs: Math.max(prev.adFreeUntilMs, untilMs) }
            : prev
        );
        await syncCloudPlayerPatch(firebaseUser.uid, { adFreeUntilMs: untilMs });
      }
      trackAnalyticsEventCloud('rewarded_complete', firebaseUser?.uid);
      showToast('1-Day Ad-Free & VIP Pass activated!');
    },
    [firebaseUser, cloudProfile, showToast]
  );

  // Store Purchase Verification Handler
  const handlePurchaseVerified = useCallback(
    async (receipt: PurchaseReceiptRecord, coinsGranted: number) => {
      const nextCoins = activeCoins + coinsGranted;

      if (firebaseUser && cloudProfile) {
        await recordCloudPurchaseReceipt({
          purchaseId: receipt.purchaseId,
          uid: firebaseUser.uid,
          platform: receipt.platform,
          provider: receipt.provider,
          productId: receipt.productId,
          amountInr: receipt.amountInr,
          currency: receipt.currency,
          status: receipt.status,
          providerOrderId: receipt.providerOrderId,
          providerPaymentId: receipt.providerPaymentId,
          serverSignature: receipt.serverSignature,
          sandbox: receipt.sandbox,
        });

        await syncCloudPlayerPatch(firebaseUser.uid, {
          coins: nextCoins,
          lastPurchaseId: receipt.purchaseId,
        });

        if (coinsGranted > 0) {
          const tx: CoinTransactionRecord = {
            txId: `purch_${receipt.purchaseId}`,
            uid: firebaseUser.uid,
            type: 'purchase_credit',
            amount: coinsGranted,
            balanceAfter: nextCoins,
            source: `Store purchase (${receipt.productId})`,
            idempotencyKey: receipt.providerPaymentId,
            verifiedByServer: true,
            createdAtIso: new Date().toISOString(),
          };
          await recordCloudTransaction({
            txId: tx.txId,
            uid: tx.uid,
            type: tx.type,
            amount: tx.amount,
            balanceAfter: tx.balanceAfter,
            source: tx.source,
            idempotencyKey: tx.idempotencyKey,
            verifiedByServer: true,
          });
          setTransactions((prev) => [tx, ...prev].slice(0, 30));
        }

        setCloudProfile((prev) =>
          prev
            ? {
                ...prev,
                coins: nextCoins,
                lastPurchaseId: receipt.purchaseId,
              }
            : prev
        );
        setPurchases((prev) => [receipt, ...prev]);
      } else {
        setGuestState((prev) => ({
          ...prev,
          coins: nextCoins,
          purchases: [receipt, ...prev.purchases].slice(0, 30),
        }));
        setPurchases((prev) => [receipt, ...prev]);
      }

      trackAnalyticsEventCloud('purchase', firebaseUser?.uid, receipt.amountInr);
    },
    [activeCoins, firebaseUser, cloudProfile]
  );

  // Coin Shop Redemption
  const handleSpendCoins = useCallback(
    async (cost: number, reward: 'hint_pack_3' | 'booster_pack') => {
      const res = await applyServerCoinTransaction({
        type: 'store_spend',
        idempotencyKey: `spend_${reward}_${Date.now()}`,
        spendAmount: cost,
        fallbackDelta: -cost,
        fallbackSource: reward,
      });
      if (!res.ok) return { ok: false, message: res.message };

      if (reward === 'hint_pack_3') {
        setProgress((p) => ({
          ...p,
          hintsRemaining: Math.min(99, p.hintsRemaining + 3),
        }));
        return { ok: true, message: '+3 Hints added to your balance!' };
      }
      setBoosterUntilMs(Date.now() + 180_000);
      setSettings((prev) => ({ ...prev, showGuides: true, magnifierEnabled: true }));
      return { ok: true, message: 'Sightline + Loupe Booster activated for 3 minutes!' };
    },
    [applyServerCoinTransaction]
  );

  // Daily Reward Claim
  const handleClaimDailyReward = useCallback(async () => {
    const today = getTodayDayId();
    if (activeDailyClaimed === today) {
      return { ok: false, message: 'Daily reward already claimed today.' };
    }
    const res = await applyServerCoinTransaction({
      type: 'daily_reward',
      idempotencyKey: `daily_${today}`,
      fallbackDelta: monetizationConfig.rewardCoinsDaily,
      fallbackSource: `Daily reward (${today})`,
    });
    return { ok: res.ok, message: res.message };
  }, [activeDailyClaimed, applyServerCoinTransaction, monetizationConfig.rewardCoinsDaily]);

  // Restore Purchases (Android Google Play Billing + Cloud Firestore Receipts)
  const handleRestorePurchases = useCallback(async (): Promise<string> => {
    if (firebaseUser) {
      const cloudReceipts = await fetchUserPurchases(firebaseUser.uid);
      setPurchases(cloudReceipts);
      if (cloudReceipts.length > 0) {
        return `Synced ${cloudReceipts.length} verified receipt(s) from your cloud account.`;
      }
    }

    if (adController.isAndroidWebView() && window.ArrowEscapeNative?.restorePlayPurchases) {
      return new Promise<string>((resolve) => {
        const cbId = `restore_${Date.now()}`;
        window.__arrowEscapeNativeCallbacks = window.__arrowEscapeNativeCallbacks || {};
        window.__arrowEscapeNativeCallbacks[cbId] = async (payload) => {
          delete window.__arrowEscapeNativeCallbacks?.[cbId];
          const tokens = Array.isArray(payload?.tokens) ? payload.tokens : [];
          const res = await fetch('/api/payments/play/restore', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ uid: activeUid, tokens }),
          });
          const data = await res.json();
          if (res.ok && Array.isArray(data.restored) && data.restored.length > 0) {
            resolve(`Restored ${data.restored.length} Google Play purchase(s).`);
          } else {
            resolve('No previous Google Play purchases found for this account.');
          }
        };
        window.ArrowEscapeNative?.restorePlayPurchases?.(activeUid, cbId);
      });
    }

    return 'Purchase check complete. No additional unapplied receipts found.';
  }, [firebaseUser, activeEntitlements, activeUid]);

  const handleEquipSkin = useCallback(
    (skinId: ArrowSkinId) => {
      setGuestState((prev) => ({ ...prev, equippedSkin: skinId }));
      if (firebaseUser && cloudProfile) {
        setCloudProfile((prev) => (prev ? { ...prev, equippedSkin: skinId } : prev));
        syncCloudPlayerPatch(firebaseUser.uid, { equippedSkin: skinId });
      }
    },
    [firebaseUser, cloudProfile]
  );

  const handleEquipTheme = useCallback(
    (themeId: BoardThemeId) => {
      setGuestState((prev) => ({ ...prev, equippedTheme: themeId }));
      if (firebaseUser && cloudProfile) {
        setCloudProfile((prev) => (prev ? { ...prev, equippedTheme: themeId } : prev));
        syncCloudPlayerPatch(firebaseUser.uid, { equippedTheme: themeId });
      }
    },
    [firebaseUser, cloudProfile]
  );

  // Keyboard shortcuts during gameplay
  useEffect(() => {
    if (screen !== 'PLAYING') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === 'h') {
        handleUseHint();
      } else if (key === 'g') {
        updateSettings({ showGuides: !settings.showGuides });
      } else if (key === 'm') {
        updateSettings({ magnifierEnabled: !settings.magnifierEnabled });
      } else if (key === 'r') {
        handleRestartLevel();
      } else if (key === '+' || key === '=') {
        setZoom((z) => Math.min(2.6, Number((z + 0.25).toFixed(2))));
      } else if (key === '-') {
        setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))));
      } else if (key === '0') {
        setZoom(1);
      } else if (key === 'escape') {
        if (settingsOpen) setSettingsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    screen,
    handleUseHint,
    updateSettings,
    settings.showGuides,
    settings.magnifierEnabled,
    handleRestartLevel,
    settingsOpen,
  ]);

  const sharedModals = (
    <>
      {storeOpen && (
        <StoreModal
          uid={activeUid}
          isSignedIn={Boolean(firebaseUser)}
          isAdmin={isAdmin}
          coins={activeCoins}
          hintsRemaining={progress.hintsRemaining}
          entitlements={activeEntitlements}
          adFreeUntilMs={activeAdFreeUntilMs}
          equippedSkin={activeSkin}
          equippedTheme={activeTheme}
          config={monetizationConfig}
          channelVideos={channelVideos}
          webPaymentMode={webPaymentMode}
          onClose={() => setStoreOpen(false)}
          onOpenAdminDashboard={() => setAdminOpen(true)}
          onYouTubePassGranted={handleYouTubePassGranted}
          onPurchaseVerified={handlePurchaseVerified}
          onSpendCoins={handleSpendCoins}
          onWatchRewardedCoins={handleWatchRewardedCoins}
          onEquipSkin={handleEquipSkin}
          onEquipTheme={handleEquipTheme}
          onPlayExclusiveLevel={handlePlayExclusiveLevel}
          onRestorePurchases={handleRestorePurchases}
        />
      )}

      {accountOpen && (
        <AccountModal
          isSignedIn={Boolean(firebaseUser)}
          isAdmin={isAdmin}
          playerId={cloudProfile?.playerId || guestState.playerId}
          displayName={
            cloudProfile?.displayName || firebaseUser?.displayName || 'Guest Player'
          }
          email={cloudProfile?.email || firebaseUser?.email || ''}
          coins={activeCoins}
          completedLevelsCount={progress.completedLevels.length}
          totalArrowsCleared={progress.totalArrowsCleared}
          bestStreak={progress.bestStreak}
          entitlements={activeEntitlements}
          adFreeUntilMs={activeAdFreeUntilMs}
          dailyRewardLastClaimed={activeDailyClaimed}
          adConsent={activeConsent}
          config={monetizationConfig}
          transactions={transactions}
          purchases={purchases}
          onClose={() => setAccountOpen(false)}
          onGoogleSignIn={async () => {
            await signInWithGoogleAccount();
          }}
          onSignOut={async () => {
            await signOutAccount();
          }}
          onClaimDailyReward={handleClaimDailyReward}
          onChangeConsent={handleSelectConsent}
          onDeleteAccount={async () => {
            if (firebaseUser) {
              await deleteCurrentUserAndCloudData(firebaseUser);
            }
            handleResetLocalData();
          }}
          onOpenAdminDashboard={() => setAdminOpen(true)}
        />
      )}

      {isAdmin && adminOpen && (
        <AdminDashboard
          config={monetizationConfig}
          onConfigUpdated={(next) => setMonetizationConfig(next)}
          onClose={() => setAdminOpen(false)}
        />
      )}

      {activeYouTubeAd && (
        <YouTubeAdModal
          uid={activeUid}
          request={activeYouTubeAd.request}
          channelName={monetizationConfig.youtubeChannelName}
          channelUrl={monetizationConfig.youtubeChannelUrl}
          onComplete={(result) => {
            const resolver = activeYouTubeAd.resolve;
            setActiveYouTubeAd(null);
            resolver(result);
          }}
          onOpenAdFreeStore={() => setStoreOpen(true)}
        />
      )}

      {toastMsg && (
        <div
          role="status"
          className="fixed top-20 left-1/2 -translate-x-1/2 z-50 rounded-full bg-[#0D1B3E] dark:bg-white text-white dark:text-[#0D1B3E] px-4 py-2 text-xs font-semibold shadow-lg pointer-events-none max-w-[90vw] text-center"
        >
          {toastMsg}
        </div>
      )}
    </>
  );

  if (screen === 'MAIN_MENU' || !levelData) {
    const launchCurrentLevel = () => {
      if (window.location.pathname !== '/') {
        window.history.pushState({}, '', '/');
        setRouteState({ route: 'home' });
      }
      handlePlayCampaignLevel(progress.currentLevel);
    };

    const openStore = () => {
      trackAnalyticsEventCloud('store_visit', firebaseUser?.uid);
      setStoreOpen(true);
    };

    const renderPageContent = () => {
      switch (routeState.route) {
        case 'about':
          return (
            <AboutPage
              darkMode={settings.darkMode}
              onNavigate={navigateTo}
              onPlayNow={launchCurrentLevel}
            />
          );
        case 'how-to-play':
          return (
            <HowToPlayPage
              onNavigate={navigateTo}
              onPlayNow={launchCurrentLevel}
            />
          );
        case 'tips':
          return <TipsIndexPage onNavigate={navigateTo} />;
        case 'tip-article': {
          const article =
            STRATEGY_ARTICLES.find((a) => a.slug === routeState.slug) ??
            STRATEGY_ARTICLES[0];
          return (
            <TipArticlePage
              article={article}
              onNavigate={navigateTo}
              onPlayNow={launchCurrentLevel}
            />
          );
        }
        case 'faq':
          return (
            <FaqPage
              onNavigate={navigateTo}
              onPlayNow={launchCurrentLevel}
            />
          );
        case 'privacy-policy':
          return (
            <PrivacyPolicyPage
              onNavigate={navigateTo}
              onResetLocalData={handleResetLocalData}
            />
          );
        case 'terms':
          return <TermsPage onNavigate={navigateTo} />;
        case 'contact':
          return <ContactPage onNavigate={navigateTo} />;
        case 'home':
        default:
          return (
            <MainMenu
              progress={progress}
              coins={activeCoins}
              darkMode={settings.darkMode}
              onPlayLevel={handlePlayCampaignLevel}
              onPlayCustom={handlePlayCustom}
              onNavigate={navigateTo}
              onOpenStore={openStore}
            />
          );
      }
    };

    return (
      <>
        <SiteLayout
          currentRoute={routeState.route}
          currentLevel={progress.currentLevel}
          coins={activeCoins}
          isSignedIn={Boolean(firebaseUser)}
          isAdmin={isAdmin}
          onNavigate={navigateTo}
          onPlayNow={launchCurrentLevel}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenStore={openStore}
          onOpenAccount={() => setAccountOpen(true)}
          onOpenAdmin={() => setAdminOpen(true)}
        >
          {renderPageContent()}
        </SiteLayout>

        {settingsOpen && (
          <SettingsModal
            settings={settings}
            onUpdateSettings={updateSettings}
            onClose={() => setSettingsOpen(false)}
          />
        )}

        {activeConsent === 'unset' && !storeOpen && !accountOpen && (
          <ConsentBanner
            onSelectConsent={handleSelectConsent}
            onOpenPrivacyPolicy={() => navigateTo('/privacy-policy')}
          />
        )}

        {sharedModals}
      </>
    );
  }

  const remainingCount = activeArrowIds.size;
  const totalCount = levelData.arrows.length;
  const clearedCount = totalCount - remainingCount;
  const levelTitle = levelData.config.isCustom
    ? levelData.config.shapeLabel
    : `Level ${levelData.config.levelNumber}`;

  return (
    <div className="h-dvh w-full flex flex-col bg-white dark:bg-[#0B1220] text-[#0D1B3E] dark:text-slate-100 overflow-hidden transition-colors">
      {/* Crisp Unobtrusive Top HUD matching the clean white puzzle aesthetic */}
      <header className="shrink-0 w-full max-w-2xl mx-auto px-4 sm:px-6 pt-3 pb-1.5 select-none">
        {/* Row 1: Back — Level Title — Settings */}
        <div className="flex items-center justify-between h-11">
          <button
            type="button"
            onClick={handleBackToMain}
            aria-label="Back to main menu"
            className="h-11 w-11 -ml-2 rounded-full flex items-center justify-center text-[#0088FF] hover:bg-[#0088FF]/10 active:scale-95 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0088FF]"
          >
            <ChevronLeft className="h-7 w-7" strokeWidth={2.5} />
          </button>

          <div className="text-center min-w-0">
            <h1 className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#0D1B3E] dark:text-white truncate">
              {levelTitle}
            </h1>
          </div>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Open settings"
            className="h-11 w-11 -mr-2 rounded-full flex items-center justify-center text-[#0088FF] hover:bg-[#0088FF]/10 active:scale-95 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0088FF]"
          >
            <Settings className="h-6 w-6" strokeWidth={2.1} />
          </button>
        </div>

        {/* Row 2: Remaining Counter — 3 Red Hearts — Difficulty */}
        <div className="flex items-center justify-between mt-1">
          <div
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-100/90 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 text-xs sm:text-sm font-bold tabular-nums"
            title={`${remainingCount} arrows left`}
          >
            <Navigation className="h-3.5 w-3.5 fill-current" />
            <span>{remainingCount}</span>
          </div>

          <div
            key={heartsShakeKey}
            className={`flex items-center gap-2 ${
              heartsShakeKey > 0 ? 'animate-heart-shake' : ''
            }`}
            aria-label={`${lives} of ${MAX_HEARTS} hearts remaining`}
          >
            {Array.from({ length: MAX_HEARTS }, (_, i) => {
              const filled = i < lives;
              return (
                <Heart
                  key={i}
                  className={`h-6 w-6 sm:h-7 sm:w-7 transition-all duration-200 ${
                    filled
                      ? 'text-[#FF2D46] fill-[#FF2D46] scale-100'
                      : 'text-slate-300 dark:text-slate-700 fill-transparent scale-90'
                  }`}
                  strokeWidth={2}
                />
              );
            })}
          </div>

          <div className="px-3 py-1 rounded-xl bg-slate-100/90 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 text-xs sm:text-sm font-bold whitespace-nowrap">
            {levelData.config.difficulty}
          </div>
        </div>
      </header>

      {/* Main Interactive Canvas Arena */}
      <main className="relative flex-1 min-h-0 w-full max-w-4xl mx-auto">
        <PuzzleBoard
          level={levelData}
          activeArrowIds={activeArrowIds}
          hintArrowId={hintArrowId}
          onboardingArrowId={onboardingArrowId}
          showGuides={settings.showGuides || boosterActive}
          darkMode={settings.darkMode}
          magnifierEnabled={settings.magnifierEnabled || boosterActive}
          skinId={activeSkin}
          themeId={activeTheme}
          zoom={zoom}
          onZoomChange={setZoom}
          onArrowEscape={handleArrowEscape}
          onArrowBlocked={handleArrowBlocked}
        />

        {/* Subtle Zoom Reset indicator when zoomed in */}
        {zoom > 1.05 && (
          <div className="pointer-events-auto absolute top-2 right-4 flex items-center gap-1 rounded-full bg-white/95 dark:bg-[#111C33]/95 border border-slate-200/80 dark:border-slate-700 shadow-sm px-2 py-1">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(1, Number((z - 0.3).toFixed(2))))}
              aria-label="Zoom out"
              className="h-7 w-7 rounded-full flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              className="px-2 text-xs font-bold tabular-nums text-[#0088FF] hover:underline cursor-pointer whitespace-nowrap"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.6, Number((z + 0.3).toFixed(2))))}
              aria-label="Zoom in"
              className="h-7 w-7 rounded-full flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
          </div>
        )}
      </main>

      {/* Floating Bottom Circular Action Dock */}
      <footer className="shrink-0 w-full pb-5 pt-2 px-4 flex items-center justify-center gap-4 sm:gap-5 select-none">
        {/* Hint Lightbulb Button with Counter Badge */}
        <button
          type="button"
          onClick={handleUseHint}
          aria-label={`Use hint (${progress.hintsRemaining} available)`}
          title={
            progress.hintsRemaining > 0
              ? 'Highlight a free arrow (H)'
              : 'Watch optional ad for +1 Hint'
          }
          className={`relative h-15 w-15 rounded-full bg-white dark:bg-[#111C33] flex items-center justify-center shadow-[0_8px_24px_-4px_rgba(13,27,62,0.14)] dark:shadow-[0_8px_24px_-4px_rgba(0,0,0,0.45)] active:scale-95 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0088FF] ${
            hintArrowId !== null
              ? 'ring-2 ring-[#0088FF]'
              : 'ring-1 ring-slate-100 dark:ring-slate-800 hover:ring-[#0088FF]/40'
          }`}
        >
          <Lightbulb className="h-7 w-7 text-[#0088FF]" strokeWidth={2.1} />
          <span className="absolute -top-0.5 -right-0.5 min-w-6 h-6 px-1.5 rounded-full bg-[#0088FF] text-white text-xs font-bold tabular-nums flex items-center justify-center shadow-xs">
            {progress.hintsRemaining > 0 ? progress.hintsRemaining : 'AD'}
          </span>
        </button>

        {/* Grid & Sightlines Toggle (#) */}
        <button
          type="button"
          onClick={() => updateSettings({ showGuides: !settings.showGuides })}
          aria-pressed={settings.showGuides}
          aria-label="Toggle grid and sightlines"
          title="Toggle grid & sightlines (G)"
          className={`h-15 w-15 rounded-full bg-white dark:bg-[#111C33] flex items-center justify-center shadow-[0_8px_24px_-4px_rgba(13,27,62,0.14)] dark:shadow-[0_8px_24px_-4px_rgba(0,0,0,0.45)] active:scale-95 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0088FF] ${
            settings.showGuides
              ? 'ring-2 ring-[#0088FF] bg-[#0088FF]/[0.06] dark:bg-[#0088FF]/15'
              : 'ring-1 ring-slate-100 dark:ring-slate-800 hover:ring-[#0088FF]/40'
          }`}
        >
          <Hash className="h-7 w-7 text-[#0088FF]" strokeWidth={2.2} />
        </button>

        {/* Magnifier Loupe Toggle */}
        <button
          type="button"
          onClick={() =>
            updateSettings({ magnifierEnabled: !settings.magnifierEnabled })
          }
          aria-pressed={settings.magnifierEnabled}
          aria-label="Toggle magnifier loupe"
          title="Toggle magnifier loupe (M)"
          className={`h-12 w-12 rounded-full bg-white dark:bg-[#111C33] flex items-center justify-center shadow-[0_6px_18px_-4px_rgba(13,27,62,0.12)] dark:shadow-[0_6px_18px_-4px_rgba(0,0,0,0.4)] active:scale-95 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0088FF] ${
            settings.magnifierEnabled
              ? 'ring-2 ring-[#0088FF] text-[#0088FF]'
              : 'ring-1 ring-slate-100 dark:ring-slate-800 text-slate-500 dark:text-slate-400 hover:text-[#0088FF]'
          }`}
        >
          <Search className="h-5 w-5" strokeWidth={2.2} />
        </button>

        {/* Temporary Game Booster (Optional Rewarded Ad) */}
        <button
          type="button"
          onClick={handleActivateRewardedBooster}
          aria-label="Activate temporary Sightline and Loupe booster"
          title="Watch optional ad for 3-min Sightline + Loupe Booster"
          className={`h-12 w-12 rounded-full bg-white dark:bg-[#111C33] flex items-center justify-center shadow-[0_6px_18px_-4px_rgba(13,27,62,0.12)] dark:shadow-[0_6px_18px_-4px_rgba(0,0,0,0.4)] active:scale-95 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0088FF] ${
            boosterActive
              ? 'ring-2 ring-amber-400 text-amber-500'
              : 'ring-1 ring-slate-100 dark:ring-slate-800 text-slate-500 dark:text-slate-400 hover:text-[#0088FF]'
          }`}
        >
          <Sparkles className="h-5 w-5" strokeWidth={2.2} />
        </button>

        {/* Quick Zoom Toggle for large boards */}
        <button
          type="button"
          onClick={() => setZoom((z) => (z > 1.05 ? 1 : 1.55))}
          aria-label={zoom > 1.05 ? 'Reset zoom' : 'Zoom in'}
          title={zoom > 1.05 ? 'Reset zoom (0)' : 'Zoom in (+)'}
          className={`h-12 w-12 rounded-full bg-white dark:bg-[#111C33] flex items-center justify-center shadow-[0_6px_18px_-4px_rgba(13,27,62,0.12)] dark:shadow-[0_6px_18px_-4px_rgba(0,0,0,0.4)] active:scale-95 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0088FF] ${
            zoom > 1.05
              ? 'ring-2 ring-[#0088FF] text-[#0088FF]'
              : 'ring-1 ring-slate-100 dark:ring-slate-800 text-slate-500 dark:text-slate-400 hover:text-[#0088FF]'
          }`}
        >
          {zoom > 1.05 ? (
            <Maximize2 className="h-5 w-5" strokeWidth={2.2} />
          ) : (
            <ZoomIn className="h-5 w-5" strokeWidth={2.2} />
          )}
        </button>
      </footer>

      {/* Victory Sunburst Screen */}
      {screen === 'VICTORY' && (
        <VictoryScreen
          level={levelData}
          movesCount={totalCount}
          livesRemaining={lives}
          coinsEarned={lastVictoryCoins}
          onNextLevel={handleNextLevel}
          onMainMenu={handleBackToMain}
        />
      )}

      {/* Game Over Modal */}
      {screen === 'GAME_OVER' && (
        <GameOverModal
          levelLabel={levelTitle}
          clearedCount={clearedCount}
          totalCount={totalCount}
          onRetry={handleRestartLevel}
          onMainMenu={handleBackToMain}
          onWatchExtraLife={handleWatchExtraLife}
        />
      )}

      {/* Settings Modal */}
      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onUpdateSettings={updateSettings}
          onRestartLevel={handleRestartLevel}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {sharedModals}
    </div>
  );
}
