import {
  AdConsentChoice,
  DEFAULT_MONETIZATION_CONFIG,
  MonetizationConfig,
  RewardedPlacement,
} from './config';

/**
 * Official Google H5 Games Ads Placement API & Android AdMob Bridge controller.
 *
 * Security & Policy Rules:
 * - Never invents an AdSense Publisher ID or live AdMob Unit ID.
 * - Keeps web ads disabled when VITE_ADSENSE_PUBLISHER_ID is not configured.
 * - Never fabricates rewarded ad completions when an ad fails, is dismissed, or is unavailable.
 * - Never interrupts active puzzle gameplay; interstitials run only at natural transitions.
 * - Respects user privacy consent and Remove Ads entitlements.
 */

export interface NativeAndroidBridge {
  isNativeAndroid?: () => boolean;
  showBanner?: (visible: boolean) => void;
  showInterstitial?: (callbackId: string) => void;
  showRewarded?: (placement: string, callbackId: string) => void;
  launchPlayPurchase?: (productId: string, uid: string, callbackId: string) => void;
  restorePlayPurchases?: (uid: string, callbackId: string) => void;
  getAppVersion?: () => string;
}

declare global {
  interface Window {
    adsbygoogle?: unknown[];
    adBreak?: (config: Record<string, unknown>) => void;
    adConfig?: (config: Record<string, unknown>) => void;
    ArrowEscapeNative?: NativeAndroidBridge;
    __arrowEscapeNativeCallbacks?: Record<
      string,
      (payload: Record<string, unknown>) => void
    >;
    __arrowEscapeLifecycle?: {
      onPause: () => void;
      onResume: () => void;
      onAndroidBack: () => boolean;
    };
  }
}

export interface AdAvailabilityStatus {
  platform: 'android_webview' | 'web';
  configured: boolean;
  consentGranted: boolean;
  removeAdsActive: boolean;
  statusLabel: string;
  detail: string;
}

export interface RewardedAdResult {
  granted: boolean;
  status: 'rewarded' | 'dismissed' | 'unavailable' | 'disabled';
  message: string;
  adProofToken?: string;
}

export interface InterstitialAdResult {
  shown: boolean;
  status: 'shown' | 'skipped_entitlement' | 'skipped_frequency' | 'unavailable' | 'disabled';
}

const ADSENSE_PUBLISHER_ID =
  (import.meta.env.VITE_ADSENSE_PUBLISHER_ID as string | undefined)?.trim() || '';
const H5_AD_CHANNEL_ID =
  (import.meta.env.VITE_H5_AD_CHANNEL_ID as string | undefined)?.trim() || '';

export type YouTubeAdHandler = (params: {
  kind: 'interstitial' | 'rewarded';
  placement?: RewardedPlacement;
}) => Promise<{
  granted: boolean;
  shown: boolean;
  dismissed: boolean;
  adProofToken?: string;
  message: string;
}>;

class AdPlacementController {
  private scriptLoaded = false;
  private config: MonetizationConfig = { ...DEFAULT_MONETIZATION_CONFIG };
  private consent: AdConsentChoice = 'unset';
  private removeAdsOwned = false;
  private levelsCompletedThisSession = 0;
  private lastInterstitialAtLevelCount = 0;
  private interstitialsShownThisSession = 0;
  private youtubeAdHandler: YouTubeAdHandler | null = null;

  setYouTubeAdHandler(handler: YouTubeAdHandler | null) {
    this.youtubeAdHandler = handler;
  }

  isAndroidWebView(): boolean {
    return (
      typeof window !== 'undefined' &&
      Boolean(window.ArrowEscapeNative?.isNativeAndroid?.())
    );
  }

  hasWebPublisherConfig(): boolean {
    return /^ca-pub-\d{10,20}$/.test(ADSENSE_PUBLISHER_ID);
  }

  updateState(params: {
    config?: MonetizationConfig;
    consent?: AdConsentChoice;
    removeAdsOwned?: boolean;
  }) {
    if (params.config) this.config = params.config;
    if (params.consent) this.consent = params.consent;
    if (typeof params.removeAdsOwned === 'boolean') {
      this.removeAdsOwned = params.removeAdsOwned;
    }

    // Load official Google H5 Games Ads script ONLY if web publisher ID is configured and consent allows ads
    if (
      !this.isAndroidWebView() &&
      this.hasWebPublisherConfig() &&
      this.config.adsEnabledWeb &&
      (this.consent === 'personalized' || this.consent === 'non_personalized')
    ) {
      this.ensureH5ScriptLoaded();
    }

    // Sync Android banner visibility with Remove Ads entitlement
    if (this.isAndroidWebView() && this.removeAdsOwned) {
      this.setAndroidBannerVisible(false);
    }
  }

  getStatus(): AdAvailabilityStatus {
    if (this.isAndroidWebView()) {
      return {
        platform: 'android_webview',
        configured: true,
        consentGranted: this.consent !== 'essential_only',
        removeAdsActive: this.removeAdsOwned,
        statusLabel: this.removeAdsOwned
          ? 'Ads Removed (24h Pass Active)'
          : 'Android AdMob Bridge Active',
        detail: this.removeAdsOwned
          ? 'Standard ads are disabled. Optional rewarded ads remain available if you choose them.'
          : 'Native AdMob SDK handles Banner, Interstitial, and Rewarded placements using configured unit IDs.',
      };
    }

    if (!this.config.adsEnabledWeb) {
      return {
        platform: 'web',
        configured: true,
        consentGranted: this.consent !== 'essential_only',
        removeAdsActive: this.removeAdsOwned,
        statusLabel: 'Web Ads Paused by Admin',
        detail: 'Standard web placements are currently disabled in Admin configuration.',
      };
    }

    if (!this.hasWebPublisherConfig()) {
      const channelLabel = this.config.youtubeChannelName || 'B Panda Kitchen';
      return {
        platform: 'web',
        configured: Boolean(this.youtubeAdHandler),
        consentGranted: this.consent !== 'essential_only',
        removeAdsActive: this.removeAdsOwned,
        statusLabel: this.removeAdsOwned
          ? 'Ad-Free Pass Active (Rewarded Optional)'
          : `${channelLabel} Video Ads Active`,
        detail: `Playing creator videos from ${channelLabel} for rewarded bonuses and level-break ads.`,
      };
    }

    return {
      platform: 'web',
      configured: true,
      consentGranted:
        this.consent === 'personalized' || this.consent === 'non_personalized',
      removeAdsActive: this.removeAdsOwned,
      statusLabel: this.removeAdsOwned
        ? 'Ad-Free Pass Active (Rewarded Optional)'
        : 'Google H5 Games Ads Ready',
      detail: 'Official Google H5 Games Ad Placement API initialized.',
    };
  }

  private ensureH5ScriptLoaded() {
    if (this.scriptLoaded || typeof document === 'undefined') return;
    this.scriptLoaded = true;

    window.adsbygoogle = window.adsbygoogle || [];
    window.adBreak =
      window.adBreak ||
      function (o: Record<string, unknown>) {
        window.adsbygoogle?.push(o);
      };
    window.adConfig =
      window.adConfig ||
      function (o: Record<string, unknown>) {
        window.adsbygoogle?.push(o);
      };

    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-arrow-escape-h5="true"]'
    );
    if (!existing) {
      const script = document.createElement('script');
      script.async = true;
      script.dataset.arrowEscapeH5 = 'true';
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
        ADSENSE_PUBLISHER_ID
      )}`;
      script.crossOrigin = 'anonymous';
      if (H5_AD_CHANNEL_ID) {
        script.setAttribute('data-ad-channel', H5_AD_CHANNEL_ID);
      }
      script.setAttribute('data-ad-frequency-hint', '120s');
      document.head.appendChild(script);
    }

    try {
      window.adConfig?.({
        preloadAdBreaks: 'on',
        sound: 'on',
      });
    } catch {
      // Fail safely without blocking gameplay
    }
  }

  setAndroidBannerVisible(visible: boolean) {
    if (!this.isAndroidWebView()) return;
    const allow =
      visible &&
      !this.removeAdsOwned &&
      this.config.adsEnabledAndroid &&
      this.config.bannerEnabledAndroid &&
      this.consent !== 'essential_only';
    try {
      window.ArrowEscapeNative?.showBanner?.(allow);
    } catch {
      // Ignore bridge errors
    }
  }

  /**
   * Called strictly at natural level transitions (Victory -> Next Level).
   * Never interrupts active puzzle play.
   */
  async maybeShowInterstitialOnTransition(callbacks?: {
    onPauseAudio?: () => void;
    onResumeAudio?: () => void;
  }): Promise<InterstitialAdResult> {
    this.levelsCompletedThisSession += 1;

    if (this.removeAdsOwned) {
      return { shown: false, status: 'skipped_entitlement' };
    }

    if (this.consent === 'essential_only') {
      return { shown: false, status: 'disabled' };
    }

    // Frequency limits
    if (this.levelsCompletedThisSession < this.config.interstitialFirstAfterLevel) {
      return { shown: false, status: 'skipped_frequency' };
    }
    if (this.interstitialsShownThisSession >= this.config.interstitialMaxPerSession) {
      return { shown: false, status: 'skipped_frequency' };
    }
    if (
      this.lastInterstitialAtLevelCount > 0 &&
      this.levelsCompletedThisSession - this.lastInterstitialAtLevelCount <
        this.config.interstitialMinLevelsBetween
    ) {
      return { shown: false, status: 'skipped_frequency' };
    }

    // Android WebView Native AdMob Interstitial
    if (this.isAndroidWebView()) {
      if (!this.config.adsEnabledAndroid) {
        return { shown: false, status: 'disabled' };
      }
      const shown = await this.invokeNativeInterstitial();
      if (shown) {
        this.interstitialsShownThisSession += 1;
        this.lastInterstitialAtLevelCount = this.levelsCompletedThisSession;
        return { shown: true, status: 'shown' };
      }
      return { shown: false, status: 'unavailable' };
    }

    if (!this.config.adsEnabledWeb) {
      return { shown: false, status: 'disabled' };
    }

    // Website YouTube Channel Video Ad (B Panda Kitchen) when H5 publisher ID is not configured
    if (!this.hasWebPublisherConfig() || !window.adBreak) {
      if (!this.youtubeAdHandler) {
        return { shown: false, status: 'disabled' };
      }
      callbacks?.onPauseAudio?.();
      try {
        const res = await this.youtubeAdHandler({ kind: 'interstitial' });
        if (res.shown) {
          this.interstitialsShownThisSession += 1;
          this.lastInterstitialAtLevelCount = this.levelsCompletedThisSession;
          return { shown: true, status: 'shown' };
        }
        return { shown: false, status: 'unavailable' };
      } finally {
        callbacks?.onResumeAudio?.();
      }
    }

    if (this.consent === 'unset') {
      return { shown: false, status: 'disabled' };
    }

    return new Promise<InterstitialAdResult>((resolve) => {
      let resolved = false;
      const done = (res: InterstitialAdResult) => {
        if (resolved) return;
        resolved = true;
        resolve(res);
      };

      const timeout = window.setTimeout(() => {
        done({ shown: false, status: 'unavailable' });
      }, 4500);

      try {
        window.adBreak?.({
          type: 'next',
          name: 'level_transition',
          beforeAd: () => {
            callbacks?.onPauseAudio?.();
          },
          afterAd: () => {
            callbacks?.onResumeAudio?.();
          },
          adBreakDone: (placementInfo: { breakStatus?: string }) => {
            window.clearTimeout(timeout);
            const status = placementInfo?.breakStatus;
            if (status === 'viewed' || status === 'dismissed') {
              this.interstitialsShownThisSession += 1;
              this.lastInterstitialAtLevelCount = this.levelsCompletedThisSession;
              done({ shown: true, status: 'shown' });
            } else {
              done({ shown: false, status: 'unavailable' });
            }
          },
        });
      } catch {
        window.clearTimeout(timeout);
        done({ shown: false, status: 'unavailable' });
      }
    });
  }

  /**
   * Optional player-initiated rewarded ad placement.
   * Plays B Panda Kitchen YouTube video ads on web when Google H5 Games Ads is not configured,
   * with strict server-verified timer completion before granting rewards.
   */
  async showRewardedAd(
    placement: RewardedPlacement,
    callbacks?: {
      onPauseAudio?: () => void;
      onResumeAudio?: () => void;
    }
  ): Promise<RewardedAdResult> {
    // Android WebView Native AdMob Rewarded
    if (this.isAndroidWebView()) {
      if (!this.config.adsEnabledAndroid) {
        return {
          granted: false,
          status: 'disabled',
          message: 'Rewarded ads are currently paused by configuration.',
        };
      }
      return this.invokeNativeRewarded(placement);
    }

    if (!this.config.adsEnabledWeb) {
      return {
        granted: false,
        status: 'disabled',
        message: 'Rewarded ads are currently paused.',
      };
    }

    // Play B Panda Kitchen YouTube rewarded video when H5 publisher ID is not active
    if (!this.hasWebPublisherConfig() || !window.adBreak) {
      if (!this.youtubeAdHandler) {
        return {
          granted: false,
          status: 'unavailable',
          message: 'Video player is loading. Please try again in a moment.',
        };
      }
      callbacks?.onPauseAudio?.();
      try {
        const res = await this.youtubeAdHandler({
          kind: 'rewarded',
          placement,
        });
        if (res.granted) {
          return {
            granted: true,
            status: 'rewarded',
            message: res.message || 'Reward earned!',
            adProofToken: res.adProofToken,
          };
        }
        return {
          granted: false,
          status: res.dismissed ? 'dismissed' : 'unavailable',
          message:
            res.message ||
            'Video was closed before completion, so no reward was granted.',
        };
      } finally {
        callbacks?.onResumeAudio?.();
      }
    }

    if (this.consent === 'essential_only' || this.consent === 'unset') {
      return {
        granted: false,
        status: 'disabled',
        message:
          'Enable ads in Privacy & Ad Preferences to watch optional rewarded ads.',
      };
    }

    return new Promise<RewardedAdResult>((resolve) => {
      let resolved = false;
      let earned = false;
      const done = (res: RewardedAdResult) => {
        if (resolved) return;
        resolved = true;
        resolve(res);
      };

      const timeout = window.setTimeout(() => {
        done({
          granted: false,
          status: 'unavailable',
          message: 'Ad did not load in time. Please try again later.',
        });
      }, 8000);

      try {
        window.adBreak?.({
          type: 'reward',
          name: `reward_${placement}`,
          beforeAd: () => {
            callbacks?.onPauseAudio?.();
          },
          afterAd: () => {
            callbacks?.onResumeAudio?.();
          },
          beforeReward: (showAdFn: () => void) => {
            showAdFn();
          },
          adViewed: () => {
            earned = true;
          },
          adDismissed: () => {
            earned = false;
          },
          adBreakDone: (placementInfo: { breakStatus?: string }) => {
            window.clearTimeout(timeout);
            if (earned && placementInfo?.breakStatus === 'viewed') {
              done({
                granted: true,
                status: 'rewarded',
                message: 'Reward earned!',
                adProofToken: `h5_${placement}_${Date.now()}`,
              });
            } else if (placementInfo?.breakStatus === 'dismissed') {
              done({
                granted: false,
                status: 'dismissed',
                message: 'Ad was closed before completion, so no reward was granted.',
              });
            } else {
              done({
                granted: false,
                status: 'unavailable',
                message: 'No rewarded ad is available right now. Please try again shortly.',
              });
            }
          },
        });
      } catch {
        window.clearTimeout(timeout);
        done({
          granted: false,
          status: 'unavailable',
          message: 'Rewarded ad could not start right now.',
        });
      }
    });
  }

  private invokeNativeInterstitial(): Promise<boolean> {
    return new Promise((resolve) => {
      const cbId = `int_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      window.__arrowEscapeNativeCallbacks = window.__arrowEscapeNativeCallbacks || {};
      const timeout = window.setTimeout(() => {
        delete window.__arrowEscapeNativeCallbacks?.[cbId];
        resolve(false);
      }, 6000);

      window.__arrowEscapeNativeCallbacks[cbId] = (payload) => {
        window.clearTimeout(timeout);
        delete window.__arrowEscapeNativeCallbacks?.[cbId];
        resolve(Boolean(payload?.shown));
      };

      try {
        window.ArrowEscapeNative?.showInterstitial?.(cbId);
      } catch {
        window.clearTimeout(timeout);
        delete window.__arrowEscapeNativeCallbacks?.[cbId];
        resolve(false);
      }
    });
  }

  private invokeNativeRewarded(placement: RewardedPlacement): Promise<RewardedAdResult> {
    return new Promise((resolve) => {
      const cbId = `rew_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      window.__arrowEscapeNativeCallbacks = window.__arrowEscapeNativeCallbacks || {};
      const timeout = window.setTimeout(() => {
        delete window.__arrowEscapeNativeCallbacks?.[cbId];
        resolve({
          granted: false,
          status: 'unavailable',
          message: 'Rewarded ad timed out. You can continue playing.',
        });
      }, 15000);

      window.__arrowEscapeNativeCallbacks[cbId] = (payload) => {
        window.clearTimeout(timeout);
        delete window.__arrowEscapeNativeCallbacks?.[cbId];
        if (payload?.granted) {
          resolve({
            granted: true,
            status: 'rewarded',
            message: 'Reward earned!',
            adProofToken:
              typeof payload.adProofToken === 'string'
                ? payload.adProofToken
                : `admob_${placement}_${Date.now()}`,
          });
        } else {
          resolve({
            granted: false,
            status: payload?.status === 'dismissed' ? 'dismissed' : 'unavailable',
            message:
              typeof payload?.message === 'string'
                ? payload.message
                : 'No rewarded ad completed.',
          });
        }
      };

      try {
        window.ArrowEscapeNative?.showRewarded?.(placement, cbId);
      } catch {
        window.clearTimeout(timeout);
        delete window.__arrowEscapeNativeCallbacks?.[cbId];
        resolve({
          granted: false,
          status: 'unavailable',
          message: 'Android ad bridge is unavailable.',
        });
      }
    });
  }
}

export const adController = new AdPlacementController();
