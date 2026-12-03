import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Gift,
  SkipForward,
  Sparkles,
  X,
  Youtube,
} from 'lucide-react';
import {
  DEFAULT_YOUTUBE_CHANNEL_NAME,
  DEFAULT_YOUTUBE_CHANNEL_URL,
  RewardedPlacement,
  sanitizeYouTubeChannelUrl,
  YouTubeChannelVideo,
} from '../monetization/config';

export interface YouTubeAdModalRequest {
  kind: 'interstitial' | 'rewarded';
  placement?: RewardedPlacement;
  video: YouTubeChannelVideo;
}

interface YouTubeAdModalProps {
  uid: string;
  request: YouTubeAdModalRequest;
  channelName: string;
  channelUrl: string;
  onComplete: (result: {
    granted: boolean;
    shown: boolean;
    dismissed: boolean;
    adProofToken?: string;
    message: string;
  }) => void;
  onOpenAdFreeStore?: () => void;
}

const PLACEMENT_LABELS: Record<RewardedPlacement, string> = {
  hint: '+1 Free Hint',
  extra_life: '+1 Extra Life',
  coins_20: '+20 Bonus Coins',
  booster: '3-Min Sightline + Loupe Booster',
};

const INTERSTITIAL_SKIP_SECONDS = 12;
const DEFAULT_REWARD_SECONDS = 20;

export const YouTubeAdModal: React.FC<YouTubeAdModalProps> = ({
  uid,
  request,
  channelName,
  channelUrl,
  onComplete,
  onOpenAdFreeStore,
}) => {
  const isRewarded = request.kind === 'rewarded';
  const rewardLabel = request.placement
    ? PLACEMENT_LABELS[request.placement]
    : 'Bonus Reward';

  const safeChannelName = channelName.trim() || DEFAULT_YOUTUBE_CHANNEL_NAME;
  const safeChannelUrl =
    sanitizeYouTubeChannelUrl(channelUrl) || DEFAULT_YOUTUBE_CHANNEL_URL;

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [requiredSeconds, setRequiredSeconds] = useState<number>(
    isRewarded ? DEFAULT_REWARD_SECONDS : INTERSTITIAL_SKIP_SECONDS
  );
  const [watchedSeconds, setWatchedSeconds] = useState<number>(0);
  const [claiming, setClaiming] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  // Start server-verified watch session for rewarded ads
  useEffect(() => {
    if (!isRewarded) return;
    let cancelled = false;

    fetch('/api/rewards/youtube/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        uid,
        videoId: request.video.id,
        mode: 'rewarded_ad',
        placement: request.placement || 'reward',
      }),
    })
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (cancelled) return;
        if (ok && data?.sessionId) {
          setSessionId(String(data.sessionId));
          if (Number(data.requiredSeconds) > 0) {
            setRequiredSeconds(Number(data.requiredSeconds));
          }
        } else {
          setErrorMsg(data?.error || 'Could not start reward timer.');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setErrorMsg('Connection issue while verifying watch session.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isRewarded, uid, request.video.id, request.placement]);

  // Visibility-aware countdown timer
  useEffect(() => {
    if (watchedSeconds >= requiredSeconds) return;
    timerRef.current = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      setWatchedSeconds((prev) => Math.min(requiredSeconds, prev + 1));
    }, 1000);

    return () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [requiredSeconds, watchedSeconds]);

  const remainingSeconds = Math.max(0, requiredSeconds - watchedSeconds);
  const progressPct = Math.min(
    100,
    Math.round((watchedSeconds / Math.max(1, requiredSeconds)) * 100)
  );
  const canComplete = remainingSeconds === 0;

  const handleCloseEarly = () => {
    if (!isRewarded) {
      if (!canComplete) return;
      onComplete({
        granted: false,
        shown: true,
        dismissed: false,
        message: 'Video break finished.',
      });
      return;
    }

    onComplete({
      granted: false,
      shown: true,
      dismissed: true,
      message: 'Video closed before timer finished, so no reward was granted.',
    });
  };

  const handleClaimReward = async () => {
    if (!isRewarded || !canComplete) return;
    if (!sessionId) {
      setErrorMsg('Watch session did not initialize. Please try again.');
      return;
    }
    setClaiming(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/rewards/youtube/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid, sessionId }),
      });
      const data = await res.json();
      if (!res.ok || !data?.granted) {
        setErrorMsg(data?.error || 'Please keep watching a moment longer.');
        setClaiming(false);
        return;
      }
      onComplete({
        granted: true,
        shown: true,
        dismissed: false,
        adProofToken: String(data.adProofToken || `yt_reward_${Date.now()}`),
        message: data.message || `${rewardLabel} unlocked!`,
      });
    } catch {
      setErrorMsg('Network error while unlocking reward. Try clicking Claim again.');
      setClaiming(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="yt-ad-title"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-xl rounded-3xl bg-white dark:bg-[#111C33] border border-slate-200/80 dark:border-slate-800 shadow-[0_28px_72px_-16px_rgba(0,0,0,0.5)] overflow-hidden"
      >
        {/* Top Bar */}
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="h-9 w-9 rounded-xl bg-red-600 text-white flex items-center justify-center shrink-0">
              <Youtube className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2
                  id="yt-ad-title"
                  className="font-display text-sm sm:text-base font-extrabold text-[#0D1B3E] dark:text-white truncate"
                >
                  {safeChannelName}
                </h2>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-300 shrink-0">
                  {isRewarded ? 'Reward Video' : 'Sponsored Video'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {request.video.title}
              </p>
            </div>
          </div>

          {isRewarded ? (
            <button
              type="button"
              onClick={handleCloseEarly}
              aria-label="Close video"
              title="Close (reward will not be granted)"
              className="h-8 w-8 rounded-full flex items-center justify-center text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <span className="text-xs font-bold tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
              {canComplete ? 'Ready' : `${remainingSeconds}s`}
            </span>
          )}
        </div>

        {/* Embedded YouTube Player */}
        <div className="bg-black">
          <div className="relative w-full aspect-video">
            <iframe
              src={`https://www.youtube.com/embed/${request.video.id}?autoplay=1&rel=0&modestbranding=1&playsinline=1`}
              title={request.video.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="w-full h-full border-0"
            />
          </div>
        </div>

        {/* Progress & Actions */}
        <div className="p-5 space-y-3.5">
          <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-red-600 transition-all duration-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {errorMsg && (
            <p className="rounded-xl bg-red-50 dark:bg-red-500/15 border border-red-200/70 dark:border-red-500/30 px-3 py-2 text-xs text-red-700 dark:text-red-300 font-medium">
              {errorMsg}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
              {canComplete ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                  <span>
                    {isRewarded
                      ? `Ready to claim ${rewardLabel}!`
                      : 'Thanks for watching! You can continue now.'}
                  </span>
                </>
              ) : (
                <>
                  <Clock className="h-4 w-4 text-red-500 shrink-0" />
                  <span>
                    {isRewarded
                      ? `Watch ${remainingSeconds}s more for ${rewardLabel}`
                      : `Continue to next level in ${remainingSeconds}s`}
                  </span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={safeChannelUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="h-9 px-3.5 rounded-full border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-[#0D1B3E] dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                Visit Channel
                <ExternalLink className="h-3.5 w-3.5" />
              </a>

              {isRewarded ? (
                <button
                  type="button"
                  disabled={!canComplete || claiming}
                  onClick={handleClaimReward}
                  className="h-9 px-4 rounded-full bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 dark:disabled:bg-slate-700 disabled:text-slate-500 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Gift className="h-3.5 w-3.5" />
                  {claiming
                    ? 'Unlocking...'
                    : canComplete
                    ? `Claim ${rewardLabel}`
                    : `Wait ${remainingSeconds}s`}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!canComplete}
                  onClick={handleCloseEarly}
                  className="h-9 px-4 rounded-full bg-[#0088FF] hover:bg-[#0077E6] disabled:bg-slate-300 dark:disabled:bg-slate-700 disabled:text-slate-500 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  {canComplete ? 'Continue Game' : `Skip in ${remainingSeconds}s`}
                </button>
              )}
            </div>
          </div>

          {!isRewarded && onOpenAdFreeStore && (
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              <span>Want 24 hours with zero ad breaks + VIP skins?</span>
              <button
                type="button"
                onClick={() => {
                  onComplete({
                    granted: false,
                    shown: true,
                    dismissed: false,
                    message: 'Opening Ad-Free Pass store.',
                  });
                  onOpenAdFreeStore();
                }}
                className="inline-flex items-center gap-1 font-bold text-[#0088FF] hover:underline cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="h-3 w-3" />
                Free 24h Pass
              </button>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};
