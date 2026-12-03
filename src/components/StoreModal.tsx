import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Check,
  Clock,
  Coins,
  ExternalLink,
  Lightbulb,
  Lock,
  Palette,
  Play,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sparkles,
  Tv,
  X,
  Youtube,
} from 'lucide-react';
import {
  ARROW_SKINS,
  ArrowSkinId,
  BOARD_THEMES,
  BoardThemeId,
  BPANDA_KITCHEN_VIDEOS,
  DEFAULT_YOUTUBE_CHANNEL_NAME,
  DEFAULT_YOUTUBE_CHANNEL_URL,
  EXCLUSIVE_PREMIUM_LEVELS,
  ExclusiveLevelSpec,
  extractYouTubeVideoId,
  formatRemainingDuration,
  MonetizationConfig,
  PRODUCT_CATALOG,
  ProductId,
  sanitizeYouTubeChannelUrl,
  YouTubeChannelVideo,
} from '../monetization/config';
import { adController } from '../monetization/h5Ads';
import {
  PlayerEntitlements,
  PurchaseReceiptRecord,
} from '../monetization/cloudStore';

interface StoreModalProps {
  uid: string;
  isSignedIn: boolean;
  isAdmin: boolean;
  coins: number;
  hintsRemaining: number;
  entitlements: PlayerEntitlements;
  adFreeUntilMs: number;
  equippedSkin: ArrowSkinId;
  equippedTheme: BoardThemeId;
  config: MonetizationConfig;
  channelVideos: YouTubeChannelVideo[];
  webPaymentMode: 'live' | 'sandbox';
  onClose: () => void;
  onOpenAdminDashboard: () => void;
  onYouTubePassGranted: (adFreeUntilMs: number) => Promise<void>;
  onPurchaseVerified: (
    receipt: PurchaseReceiptRecord,
    coinsGranted: number
  ) => Promise<void>;
  onSpendCoins: (
    cost: number,
    reward: 'hint_pack_3' | 'booster_pack'
  ) => Promise<{ ok: boolean; message: string }>;
  onWatchRewardedCoins: () => Promise<{ ok: boolean; message: string }>;
  onEquipSkin: (skinId: ArrowSkinId) => void;
  onEquipTheme: (themeId: BoardThemeId) => void;
  onPlayExclusiveLevel: (spec: ExclusiveLevelSpec) => void;
  onRestorePurchases: () => Promise<string>;
}

interface SandboxCheckoutState {
  orderId: string;
  productId: ProductId;
  productName: string;
  amountInr: number;
  sandboxPaymentId: string;
  sandboxSignature: string;
}

interface ActiveWatchSession {
  sessionId: string;
  videoId: string;
  requiredSeconds: number;
  adFreeHours: number;
  watchedSeconds: number;
}

export const StoreModal: React.FC<StoreModalProps> = ({
  uid,
  isSignedIn,
  isAdmin,
  coins,
  hintsRemaining,
  entitlements,
  adFreeUntilMs,
  equippedSkin,
  equippedTheme,
  config,
  channelVideos,
  webPaymentMode,
  onClose,
  onOpenAdminDashboard,
  onYouTubePassGranted,
  onPurchaseVerified,
  onSpendCoins,
  onWatchRewardedCoins,
  onEquipSkin,
  onEquipTheme,
  onPlayExclusiveLevel,
  onRestorePurchases,
}) => {
  const [tab, setTab] = useState<'store' | 'cosmetics' | 'exclusive'>('store');
  const [busyProduct, setBusyProduct] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{
    tone: 'info' | 'success' | 'error';
    text: string;
  } | null>(null);
  const [sandboxCheckout, setSandboxCheckout] =
    useState<SandboxCheckoutState | null>(null);
  const [watchSession, setWatchSession] = useState<ActiveWatchSession | null>(null);
  const [videoIdx, setVideoIdx] = useState<number>(0);
  const watchTimerRef = useRef<number | null>(null);

  const isAndroid = adController.isAndroidWebView();
  const adStatus = adController.getStatus();
  const availableVideos =
    channelVideos.length > 0 ? channelVideos : BPANDA_KITCHEN_VIDEOS;
  const configuredVideoId = extractYouTubeVideoId(config.youtubePromoVideoUrl);
  const selectedChannelVideo = availableVideos[videoIdx % availableVideos.length];
  const ytVideoId =
    videoIdx === 0 && configuredVideoId
      ? configuredVideoId
      : selectedChannelVideo?.id || configuredVideoId;
  const ytVideoTitle =
    availableVideos.find((v) => v.id === ytVideoId)?.title ||
    selectedChannelVideo?.title ||
    `${config.youtubeChannelName || DEFAULT_YOUTUBE_CHANNEL_NAME} Featured Video`;
  const ytChannelName = config.youtubeChannelName || DEFAULT_YOUTUBE_CHANNEL_NAME;
  const ytChannelUrl =
    sanitizeYouTubeChannelUrl(config.youtubeChannelUrl) ||
    DEFAULT_YOUTUBE_CHANNEL_URL;
  const isPassActive = adFreeUntilMs > Date.now() || entitlements.removeAds;
  const hasVipAccess = adFreeUntilMs > Date.now() || entitlements.premiumPack;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Visibility-aware watch timer (counts down only while the player is actively viewing the tab)
  useEffect(() => {
    if (!watchSession) return;
    if (watchSession.watchedSeconds >= watchSession.requiredSeconds) return;

    watchTimerRef.current = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      setWatchSession((prev) => {
        if (!prev) return null;
        const next = Math.min(prev.requiredSeconds, prev.watchedSeconds + 1);
        return { ...prev, watchedSeconds: next };
      });
    }, 1000);

    return () => {
      if (watchTimerRef.current !== null) {
        window.clearInterval(watchTimerRef.current);
        watchTimerRef.current = null;
      }
    };
  }, [watchSession?.sessionId, watchSession?.requiredSeconds, watchSession?.watchedSeconds]);

  const handleStartYouTubeWatch = async () => {
    if (!ytVideoId) return;
    setStatusMsg(null);
    setBusyProduct('yt_start');

    try {
      const res = await fetch('/api/rewards/youtube/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid, videoId: ytVideoId }),
      });
      const data = await res.json();
      if (!res.ok || !data.sessionId) {
        setStatusMsg({
          tone: 'error',
          text: data.error || 'Could not start YouTube reward session.',
        });
      } else {
        setWatchSession({
          sessionId: data.sessionId,
          videoId: ytVideoId,
          requiredSeconds: Number(data.requiredSeconds || config.youtubeWatchSeconds || 45),
          adFreeHours: Number(data.adFreeHours || config.youtubeAdFreeHours || 24),
          watchedSeconds: 0,
        });
      }
    } catch {
      setStatusMsg({
        tone: 'error',
        text: 'Unable to reach server to start watch session.',
      });
    } finally {
      setBusyProduct(null);
    }
  };

  const handleClaimYouTubePass = async () => {
    if (!watchSession) return;
    setBusyProduct('yt_claim');
    setStatusMsg(null);

    try {
      const res = await fetch('/api/rewards/youtube/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid, sessionId: watchSession.sessionId }),
      });
      const data = await res.json();
      if (!res.ok || !data.granted || !data.adFreeUntilMs) {
        setStatusMsg({
          tone: 'error',
          text: data.error || 'Watch verification incomplete.',
        });
      } else {
        await onYouTubePassGranted(Number(data.adFreeUntilMs));
        setWatchSession(null);
        setStatusMsg({
          tone: 'success',
          text:
            data.message ||
            `${config.youtubeAdFreeHours}-hour Ad-Free & VIP Pass unlocked!`,
        });
      }
    } catch {
      setStatusMsg({
        tone: 'error',
        text: 'Network error while claiming your Ad-Free Pass.',
      });
    } finally {
      setBusyProduct(null);
    }
  };

  const handleStartPurchase = async (productId: ProductId) => {
    setStatusMsg(null);
    setBusyProduct(productId);

    try {
      if (isAndroid && window.ArrowEscapeNative?.launchPlayPurchase) {
        const cbId = `play_buy_${Date.now()}`;
        window.__arrowEscapeNativeCallbacks =
          window.__arrowEscapeNativeCallbacks || {};
        window.__arrowEscapeNativeCallbacks[cbId] = async (payload) => {
          delete window.__arrowEscapeNativeCallbacks?.[cbId];
          if (!payload?.ok || typeof payload.purchaseToken !== 'string') {
            setStatusMsg({
              tone: 'error',
              text: String(
                payload?.message || 'Google Play purchase was cancelled or failed.'
              ),
            });
            setBusyProduct(null);
            return;
          }

          try {
            const verifyRes = await fetch('/api/payments/play/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                productId,
                purchaseToken: payload.purchaseToken,
                orderId: payload.orderId,
                uid,
                purchaseState: payload.purchaseState || 'PURCHASED',
              }),
            });
            const data = await verifyRes.json();
            if (!verifyRes.ok || !data.verified) {
              setStatusMsg({
                tone: 'error',
                text: data.error || data.message || 'Purchase verification failed.',
              });
            } else {
              await onPurchaseVerified(
                {
                  ...data.receipt,
                  createdAtIso: data.receipt.verifiedAt,
                },
                Number(data.receipt.coinsGranted || 0)
              );
              setStatusMsg({
                tone: 'success',
                text: 'Google Play purchase verified and coins added!',
              });
            }
          } catch {
            setStatusMsg({
              tone: 'error',
              text: 'Network error while verifying Google Play purchase.',
            });
          } finally {
            setBusyProduct(null);
          }
        };
        window.ArrowEscapeNative.launchPlayPurchase(productId, uid, cbId);
        return;
      }

      const orderRes = await fetch('/api/payments/web/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId, uid }),
      });
      const orderData = await orderRes.json();
      if (!orderRes.ok) {
        setStatusMsg({
          tone: 'error',
          text: orderData.error || 'Could not start checkout order.',
        });
        setBusyProduct(null);
        return;
      }

      if (orderData.sandbox && orderData.sandboxPreviewPaymentId) {
        setSandboxCheckout({
          orderId: orderData.orderId,
          productId,
          productName: orderData.productName,
          amountInr: orderData.amountInr,
          sandboxPaymentId: orderData.sandboxPreviewPaymentId,
          sandboxSignature: orderData.sandboxPreviewSignature,
        });
        setBusyProduct(null);
        return;
      }

      setStatusMsg({
        tone: 'info',
        text: `Order ${orderData.orderId} created on Razorpay (₹${orderData.amountInr}). Complete checkout via configured Razorpay merchant modal.`,
      });
      setBusyProduct(null);
    } catch {
      setStatusMsg({
        tone: 'error',
        text: 'Unable to reach payment server. Check your connection and try again.',
      });
      setBusyProduct(null);
    }
  };

  const handleConfirmSandboxPayment = async (simulateFail = false) => {
    if (!sandboxCheckout) return;
    setBusyProduct(sandboxCheckout.productId);
    setStatusMsg(null);

    try {
      const verifyRes = await fetch('/api/payments/web/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: sandboxCheckout.orderId,
          paymentId: sandboxCheckout.sandboxPaymentId,
          signature: simulateFail
            ? '00000000000000000000000000000000'
            : sandboxCheckout.sandboxSignature,
          uid,
        }),
      });
      const data = await verifyRes.json();
      if (!verifyRes.ok || !data.verified) {
        setStatusMsg({
          tone: 'error',
          text: data.error || 'Signature verification rejected.',
        });
      } else {
        await onPurchaseVerified(
          {
            ...data.receipt,
            createdAtIso: data.receipt.verifiedAt,
          },
          Number(data.receipt.coinsGranted || 0)
        );
        setStatusMsg({
          tone: 'success',
          text: `${sandboxCheckout.productName} verified in Sandbox mode and credited!`,
        });
        setSandboxCheckout(null);
      }
    } catch {
      setStatusMsg({
        tone: 'error',
        text: 'Payment verification request failed.',
      });
    } finally {
      setBusyProduct(null);
    }
  };

  const handleRestore = async () => {
    setBusyProduct('restore');
    setStatusMsg(null);
    try {
      const msg = await onRestorePurchases();
      setStatusMsg({ tone: 'info', text: msg });
    } finally {
      setBusyProduct(null);
    }
  };

  const handleCoinRedeem = async (
    cost: number,
    reward: 'hint_pack_3' | 'booster_pack'
  ) => {
    setBusyProduct(reward);
    setStatusMsg(null);
    const res = await onSpendCoins(cost, reward);
    setStatusMsg({ tone: res.ok ? 'success' : 'error', text: res.message });
    setBusyProduct(null);
  };

  const handleWatchAdCoins = async () => {
    setBusyProduct('ad_coins');
    setStatusMsg(null);
    const res = await onWatchRewardedCoins();
    setStatusMsg({ tone: res.ok ? 'success' : 'info', text: res.message });
    setBusyProduct(null);
  };

  const remainingWatchSec = watchSession
    ? Math.max(0, watchSession.requiredSeconds - watchSession.watchedSeconds)
    : 0;
  const watchProgressPct = watchSession
    ? Math.min(
        100,
        Math.round((watchSession.watchedSeconds / Math.max(1, watchSession.requiredSeconds)) * 100)
      )
    : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="store-title"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[88dvh] flex flex-col rounded-3xl bg-white dark:bg-[#111C33] border border-slate-200/80 dark:border-slate-800 shadow-[0_28px_72px_-16px_rgba(13,27,62,0.34)] overflow-hidden"
      >
        {/* Header */}
        <div className="shrink-0 px-6 pt-5 pb-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2
              id="store-title"
              className="font-display text-xl font-extrabold text-[#0D1B3E] dark:text-white"
            >
              Arrow Escape Store &amp; Rewards
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              Balance: <strong className="text-[#0D1B3E] dark:text-slate-100">{coins} Coins</strong> ·{' '}
              <strong className="text-[#0D1B3E] dark:text-slate-100">{hintsRemaining} Hints</strong> ·{' '}
              {isAndroid
                ? 'Google Play Billing'
                : webPaymentMode === 'live'
                ? 'Razorpay Live (INR)'
                : 'Razorpay Sandbox Test Mode'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close store"
            className="h-9 w-9 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Section Tabs */}
        <div className="shrink-0 px-6 pt-3 pb-2 flex items-center justify-between gap-3 flex-wrap">
          <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
            {[
              { id: 'store', label: 'Ad-Free & Coins' },
              { id: 'cosmetics', label: 'Skins & Themes' },
              { id: 'exclusive', label: 'Master Vault' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as typeof tab)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  tab === item.id
                    ? 'bg-white dark:bg-[#111C33] text-[#0088FF] shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-[#0D1B3E] dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleRestore}
            disabled={busyProduct === 'restore'}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0088FF] hover:underline cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Restore Purchases
          </button>
        </div>

        {/* Feedback Banner */}
        {statusMsg && (
          <div
            className={`mx-6 mt-2 rounded-xl px-4 py-2.5 text-xs font-medium ${
              statusMsg.tone === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-500/30'
                : statusMsg.tone === 'error'
                ? 'bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300 border border-red-200/70 dark:border-red-500/30'
                : 'bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200 border border-sky-200/70 dark:border-sky-500/30'
            }`}
          >
            {statusMsg.text}
          </div>
        )}

        {/* Sandbox Checkout Confirmation Drawer */}
        {sandboxCheckout && (
          <div className="mx-6 mt-3 rounded-2xl border border-amber-300/70 dark:border-amber-500/40 bg-amber-50/70 dark:bg-amber-500/10 p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                  Razorpay Sandbox Verification
                </p>
                <p className="text-sm font-bold text-[#0D1B3E] dark:text-white mt-0.5">
                  {sandboxCheckout.productName} — ₹{sandboxCheckout.amountInr}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                  Order <code className="font-mono">{sandboxCheckout.orderId}</code>. No real
                  payment is charged in sandbox mode. Backend HMAC signature verification runs
                  before crediting coins.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSandboxCheckout(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
                aria-label="Cancel sandbox checkout"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busyProduct !== null}
                onClick={() => handleConfirmSandboxPayment(false)}
                className="h-9 px-4 rounded-full bg-[#0088FF] hover:bg-[#0077E6] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Verify Sandbox Payment (Success)
              </button>
              <button
                type="button"
                disabled={busyProduct !== null}
                onClick={() => handleConfirmSandboxPayment(true)}
                className="h-9 px-4 rounded-full border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold hover:bg-white dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
              >
                Test Invalid Signature Rejection
              </button>
            </div>
          </div>
        )}

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-5">
          {tab === 'store' && (
            <>
              {/* Centerpiece: Watch YouTube Channel Video -> 1 Day Ad-Free & VIP Pass */}
              <div className="rounded-2xl border border-red-200/80 dark:border-red-500/30 bg-gradient-to-br from-red-50/60 via-white to-sky-50/40 dark:from-red-950/25 dark:via-[#111C33] dark:to-sky-950/20 p-5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-3">
                  <div className="flex items-start gap-3">
                    <span className="h-10 w-10 rounded-xl bg-red-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                      <Youtube className="h-5 w-5" />
                    </span>
                    <div>
                      <h3 className="font-display text-base font-extrabold text-[#0D1B3E] dark:text-white">
                        {config.youtubeAdFreeHours}-Hour Ad-Free &amp; VIP Pass
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                        Watch a short video on{' '}
                        <strong>{ytChannelName}</strong> — 100% Free!
                      </p>
                      {ytVideoTitle && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                          Up next: {ytVideoTitle}
                        </p>
                      )}
                    </div>
                  </div>

                  {isPassActive ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
                      <ShieldCheck className="h-4 w-4" />
                      {adFreeUntilMs > Date.now()
                        ? `Active · ${formatRemainingDuration(adFreeUntilMs)} left`
                        : 'Active'}
                    </span>
                  ) : (
                    <span className="font-display text-sm font-extrabold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                      FREE · 1 Day
                    </span>
                  )}
                </div>

                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 mb-4">
                  {[
                    `Zero standard ads for ${config.youtubeAdFreeHours} hours`,
                    'All 4 exclusive Arrow Ink Skins unlocked',
                    'All 3 custom Board Themes unlocked',
                    'All 6 Master Challenge Vault levels unlocked',
                  ].map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-1.5 text-xs text-slate-700 dark:text-slate-300"
                    >
                      <Check className="h-3.5 w-3.5 text-[#0088FF] shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                {/* Embedded YouTube Player during active watch session */}
                {watchSession ? (
                  <div className="space-y-3">
                    <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-black border border-slate-200 dark:border-slate-700">
                      <iframe
                        src={`https://www.youtube.com/embed/${watchSession.videoId}?autoplay=1&rel=0&modestbranding=1&playsinline=1`}
                        title={ytVideoTitle}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        className="w-full h-full border-0"
                      />
                    </div>

                    {/* Progress bar + Claim action */}
                    <div className="space-y-2">
                      <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-[#0088FF] transition-all duration-500"
                          style={{ width: `${watchProgressPct}%` }}
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                          <Clock className="h-3.5 w-3.5 text-[#0088FF]" />
                          {remainingWatchSec > 0
                            ? `Keep watching: ${remainingWatchSec}s remaining`
                            : 'Watch complete! Claim your 1-day Ad-Free Pass now.'}
                        </span>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setWatchSession(null)}
                            className="h-9 px-3 rounded-full text-xs font-semibold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={remainingWatchSec > 0 || busyProduct !== null}
                            onClick={handleClaimYouTubePass}
                            className="h-9 px-4 rounded-full bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 dark:disabled:bg-slate-700 disabled:text-slate-500 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                          >
                            {busyProduct === 'yt_claim'
                              ? 'Verifying...'
                              : remainingWatchSec > 0
                              ? `Unlock in ${remainingWatchSec}s`
                              : `Claim ${watchSession.adFreeHours}h Ad-Free Pass`}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : ytVideoId ? (
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={busyProduct !== null}
                      onClick={handleStartYouTubeWatch}
                      className="h-10 px-5 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      {isPassActive
                        ? `Watch Again to Refresh ${config.youtubeAdFreeHours}h Pass`
                        : `Watch Video (${config.youtubeWatchSeconds}s) for Free Pass`}
                    </button>

                    {availableVideos.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setVideoIdx((prev) => (prev + 1) % availableVideos.length)
                        }
                        className="h-10 px-3.5 rounded-full border border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Next Video
                      </button>
                    )}

                    {ytChannelUrl && (
                      <a
                        href={ytChannelUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-10 px-4 rounded-full border border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800 text-xs font-semibold text-[#0D1B3E] dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        Visit {ytChannelName}
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                ) : (
                  <div className="rounded-xl bg-white/80 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      YouTube channel video link is not set yet. Paste your YouTube video
                      URL in Admin Console to activate 1-day Ad-Free rewards for all players.
                    </p>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenAdminDashboard();
                        }}
                        className="h-8 px-3.5 rounded-full bg-[#0088FF] hover:bg-[#0077E6] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap"
                      >
                        <Settings className="h-3.5 w-3.5" />
                        Set YouTube Link
                      </button>
                    )}
                  </div>
                )}
              </div>

              {!isSignedIn && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                  Playing in <strong>Guest Mode</strong>. Your 1-day Ad-Free Pass saves locally,
                  and signing in with Google syncs your pass and coins across devices.
                </div>
              )}

              {/* Coin Packs Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {PRODUCT_CATALOG.map((prod) => {
                  const price = config.pricesInr[prod.id] ?? prod.defaultPriceInr;
                  return (
                    <div
                      key={prod.id}
                      className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/50 p-4 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <div className="flex items-center gap-2">
                            <span className="h-8 w-8 rounded-xl bg-[#0088FF]/10 text-[#0088FF] flex items-center justify-center shrink-0">
                              <Coins className="h-4 w-4" />
                            </span>
                            <div>
                              <h3 className="font-display text-sm font-bold text-[#0D1B3E] dark:text-white">
                                {prod.name}
                              </h3>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                Consumable coin pack
                              </p>
                            </div>
                          </div>
                          <span className="font-display text-base font-extrabold text-[#0D1B3E] dark:text-white tabular-nums">
                            ₹{price}
                          </span>
                        </div>

                        <p className="text-xs text-slate-600 dark:text-slate-400 mb-3">
                          {prod.tagline}
                        </p>

                        <ul className="space-y-1.5 mb-4">
                          {prod.benefits.map((b) => (
                            <li
                              key={b}
                              className="flex items-start gap-1.5 text-[11px] text-slate-600 dark:text-slate-300"
                            >
                              <Check className="h-3.5 w-3.5 text-[#0088FF] shrink-0 mt-0.5" />
                              <span>{b}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <button
                        type="button"
                        disabled={busyProduct !== null}
                        onClick={() => handleStartPurchase(prod.id)}
                        className="h-10 w-full rounded-full bg-[#0088FF] hover:bg-[#0077E6] text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {busyProduct === prod.id
                          ? 'Processing...'
                          : `Buy for ₹${price}`}
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Coin Shop & Optional Rewarded Ad */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <h3 className="font-display text-sm font-bold text-[#0D1B3E] dark:text-white mb-3">
                  Redeem Coins &amp; Optional Video Rewards
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <button
                    type="button"
                    disabled={busyProduct !== null || coins < 25}
                    onClick={() => handleCoinRedeem(25, 'hint_pack_3')}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 text-left hover:border-[#0088FF]/50 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Lightbulb className="h-4 w-4 text-[#0088FF] mb-1.5" />
                    <div className="text-xs font-bold text-[#0D1B3E] dark:text-white">
                      +3 Hints Pack
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      25 Coins
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={busyProduct !== null || coins < 30}
                    onClick={() => handleCoinRedeem(30, 'booster_pack')}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 text-left hover:border-[#0088FF]/50 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Sparkles className="h-4 w-4 text-[#0088FF] mb-1.5" />
                    <div className="text-xs font-bold text-[#0D1B3E] dark:text-white">
                      Sightline + Loupe Booster
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      30 Coins (Next 3 mins)
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={busyProduct !== null}
                    onClick={handleWatchAdCoins}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 text-left hover:border-[#0088FF]/50 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Tv className="h-4 w-4 text-[#0088FF] mb-1.5" />
                    <div className="text-xs font-bold text-[#0D1B3E] dark:text-white">
                      Watch Ad for +{config.rewardCoinsAd} Coins
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {adStatus.configured
                        ? `Watch ${ytChannelName} video`
                        : 'Optional rewarded video'}
                    </div>
                  </button>
                </div>
              </div>
            </>
          )}

          {tab === 'cosmetics' && (
            <div className="space-y-5">
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <h3 className="font-display text-sm font-bold text-[#0D1B3E] dark:text-white flex items-center gap-2">
                    <Palette className="h-4 w-4 text-[#0088FF]" />
                    Arrow Ink Skins
                  </h3>
                  {!hasVipAccess && (
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Unlocked free with {config.youtubeAdFreeHours}h YouTube Pass
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {ARROW_SKINS.map((skin) => {
                    const locked = skin.premiumOnly && !hasVipAccess;
                    const active = equippedSkin === skin.id;
                    return (
                      <button
                        key={skin.id}
                        type="button"
                        onClick={() => {
                          if (locked) {
                            setTab('store');
                            setStatusMsg({
                              tone: 'info',
                              text: `Watch the short YouTube video in Store to unlock all skins for ${config.youtubeAdFreeHours} hours free!`,
                            });
                          } else {
                            onEquipSkin(skin.id);
                          }
                        }}
                        className={`rounded-2xl border p-3 text-left transition-all cursor-pointer ${
                          active
                            ? 'border-[#0088FF] bg-[#0088FF]/[0.05] dark:bg-[#0088FF]/12'
                            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span
                            className="h-5 w-5 rounded-full border border-black/10"
                            style={{ backgroundColor: skin.previewSwatch }}
                          />
                          {locked ? (
                            <Lock className="h-3.5 w-3.5 text-slate-400" />
                          ) : active ? (
                            <Check className="h-4 w-4 text-[#0088FF]" />
                          ) : null}
                        </div>
                        <div className="text-xs font-bold text-[#0D1B3E] dark:text-white">
                          {skin.name}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {locked ? 'Watch Video (Free)' : active ? 'Equipped' : 'Tap to equip'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 className="font-display text-sm font-bold text-[#0D1B3E] dark:text-white mb-2.5">
                  Canvas Board Themes
                </h3>
                <div className="grid grid-cols-2 gap-2.5">
                  {BOARD_THEMES.map((theme) => {
                    const locked = theme.premiumOnly && !hasVipAccess;
                    const active = equippedTheme === theme.id;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => {
                          if (locked) {
                            setTab('store');
                            setStatusMsg({
                              tone: 'info',
                              text: `Watch the short YouTube video in Store to unlock all board themes for ${config.youtubeAdFreeHours} hours free!`,
                            });
                          } else {
                            onEquipTheme(theme.id);
                          }
                        }}
                        className={`rounded-2xl border p-3 text-left transition-all cursor-pointer ${
                          active
                            ? 'border-[#0088FF] bg-[#0088FF]/[0.05] dark:bg-[#0088FF]/12'
                            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span
                            className="h-5 w-10 rounded-md border border-slate-300 dark:border-slate-600"
                            style={{ backgroundColor: theme.previewBg }}
                          />
                          {locked ? (
                            <Lock className="h-3.5 w-3.5 text-slate-400" />
                          ) : active ? (
                            <Check className="h-4 w-4 text-[#0088FF]" />
                          ) : null}
                        </div>
                        <div className="text-xs font-bold text-[#0D1B3E] dark:text-white">
                          {theme.name}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {locked ? 'Watch Video (Free)' : active ? 'Active' : 'Tap to apply'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'exclusive' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Six handcrafted Master &amp; Hard challenge boards unlocked for free during
                your {config.youtubeAdFreeHours}-hour YouTube Ad-Free Pass.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {EXCLUSIVE_PREMIUM_LEVELS.map((spec) => {
                  const locked = !hasVipAccess;
                  return (
                    <div
                      key={spec.id}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="font-display text-sm font-bold text-[#0D1B3E] dark:text-white">
                            {spec.title}
                          </h4>
                          <span className="text-[11px] font-semibold text-[#0088FF]">
                            {spec.difficulty}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                          {spec.subtitle}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (locked) {
                            setTab('store');
                            setStatusMsg({
                              tone: 'info',
                              text: `Watch the short YouTube video in Store to unlock Master Vault for ${config.youtubeAdFreeHours} hours free!`,
                            });
                          } else {
                            onPlayExclusiveLevel(spec);
                            onClose();
                          }
                        }}
                        className={`h-9 w-full rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                          locked
                            ? 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                            : 'bg-[#0088FF] hover:bg-[#0077E6] text-white'
                        }`}
                      >
                        {locked ? (
                          <>
                            <Youtube className="h-3.5 w-3.5 text-red-500" />
                            Watch Video to Unlock (Free)
                          </>
                        ) : (
                          <>
                            <Play className="h-3.5 w-3.5 fill-current" />
                            Play Challenge
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};
