import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  CheckCircle2,
  Coins,
  Gift,
  LogIn,
  LogOut,
  Shield,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import {
  AdConsentChoice,
  formatRemainingDuration,
  MonetizationConfig,
} from '../monetization/config';
import {
  CoinTransactionRecord,
  getTodayDayId,
  PlayerEntitlements,
  PurchaseReceiptRecord,
} from '../monetization/cloudStore';
import { adController } from '../monetization/h5Ads';

interface AccountModalProps {
  isSignedIn: boolean;
  isAdmin: boolean;
  playerId: string;
  displayName: string;
  email: string;
  coins: number;
  completedLevelsCount: number;
  totalArrowsCleared: number;
  bestStreak: number;
  entitlements: PlayerEntitlements;
  adFreeUntilMs: number;
  dailyRewardLastClaimed: string;
  adConsent: AdConsentChoice;
  config: MonetizationConfig;
  transactions: CoinTransactionRecord[];
  purchases: PurchaseReceiptRecord[];
  onClose: () => void;
  onGoogleSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onClaimDailyReward: () => Promise<{ ok: boolean; message: string }>;
  onChangeConsent: (choice: AdConsentChoice) => void;
  onDeleteAccount: () => Promise<void>;
  onOpenAdminDashboard: () => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  isSignedIn,
  isAdmin,
  playerId,
  displayName,
  email,
  coins,
  completedLevelsCount,
  totalArrowsCleared,
  bestStreak,
  entitlements,
  adFreeUntilMs,
  dailyRewardLastClaimed,
  adConsent,
  config,
  transactions,
  purchases,
  onClose,
  onGoogleSignIn,
  onSignOut,
  onClaimDailyReward,
  onChangeConsent,
  onDeleteAccount,
  onOpenAdminDashboard,
}) => {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const today = getTodayDayId();
  const dailyClaimedToday = dailyRewardLastClaimed === today;
  const adStatus = adController.getStatus();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleSignIn = async () => {
    setBusy(true);
    setMessage(null);
    try {
      await onGoogleSignIn();
      setMessage('Signed in! Your local puzzle progress has been synced safely.');
    } catch (err) {
      setMessage(
        err instanceof Error
          ? err.message
          : 'Sign-in was cancelled or blocked by popup settings.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDaily = async () => {
    setBusy(true);
    setMessage(null);
    const res = await onClaimDailyReward();
    setMessage(res.message);
    setBusy(false);
  };

  const handleDelete = async () => {
    setBusy(true);
    try {
      await onDeleteAccount();
      onClose();
    } catch {
      setMessage('Unable to delete account right now. Please sign in again and retry.');
    } finally {
      setBusy(false);
      setConfirmDelete(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-title"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[88dvh] flex flex-col rounded-3xl bg-white dark:bg-[#111C33] border border-slate-200/80 dark:border-slate-800 shadow-[0_28px_72px_-16px_rgba(13,27,62,0.34)] overflow-hidden"
      >
        <div className="shrink-0 px-6 pt-5 pb-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-full bg-[#0088FF]/10 text-[#0088FF] flex items-center justify-center shrink-0">
              <UserIcon className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="account-title"
                className="font-display text-lg font-extrabold text-[#0D1B3E] dark:text-white truncate"
              >
                {isSignedIn ? displayName : 'Guest Player'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                ID: <span className="font-mono">{playerId}</span>
                {email ? ` · ${email}` : ' · Local Progress Mode'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close account modal"
            className="h-9 w-9 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-5">
          {message && (
            <div className="rounded-xl bg-sky-50 dark:bg-sky-500/15 border border-sky-200/70 dark:border-sky-500/30 px-4 py-2.5 text-xs font-medium text-sky-900 dark:text-sky-200">
              {message}
            </div>
          )}

          {/* Account Sync / Google Sign-In */}
          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#0D1B3E] dark:text-white">
                {isSignedIn ? 'Cloud Sync Connected' : 'Link Google Account'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isSignedIn
                  ? 'Your levels, coins, and purchases sync securely via Firebase.'
                  : 'Sign in with Google to back up guest progress without losing completed levels.'}
              </p>
            </div>
            {isSignedIn ? (
              <div className="flex items-center gap-2 shrink-0">
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAdminDashboard();
                    }}
                    className="h-9 px-3.5 rounded-full bg-[#0D1B3E] dark:bg-white text-white dark:text-[#0D1B3E] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Shield className="h-3.5 w-3.5" />
                    Admin
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={onSignOut}
                  className="h-9 px-3.5 rounded-full border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={handleSignIn}
                className="h-10 px-4 rounded-full bg-[#0088FF] hover:bg-[#0077E6] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <LogIn className="h-3.5 w-3.5" />
                Sign In with Google
              </button>
            )}
          </div>

          {/* Stats & Daily Reward */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 p-3">
              <div className="text-lg font-extrabold font-display text-[#0D1B3E] dark:text-white tabular-nums">
                {coins}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Coins
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 p-3">
              <div className="text-lg font-extrabold font-display text-[#0D1B3E] dark:text-white tabular-nums">
                {completedLevelsCount}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Levels
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 p-3">
              <div className="text-lg font-extrabold font-display text-[#0D1B3E] dark:text-white tabular-nums">
                {totalArrowsCleared}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Arrows
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 p-3">
              <div className="text-lg font-extrabold font-display text-[#0D1B3E] dark:text-white tabular-nums">
                {bestStreak}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Best Streak
              </div>
            </div>
          </div>

          {/* Daily Reward Row */}
          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <Gift className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-bold text-[#0D1B3E] dark:text-white">
                  Daily Reward (+{config.rewardCoinsDaily} Coins)
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {dailyClaimedToday
                    ? 'Claimed today — come back tomorrow!'
                    : 'Server-verified daily bonus available now'}
                </div>
              </div>
            </div>
            <button
              type="button"
              disabled={busy || dailyClaimedToday}
              onClick={handleDaily}
              className="h-9 px-4 rounded-full bg-[#0088FF] hover:bg-[#0077E6] disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              {dailyClaimedToday ? 'Claimed' : 'Claim'}
            </button>
          </div>

          {/* Active Entitlements & Ad Status */}
          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Entitlements &amp; Ad Preferences
            </h3>
            <div className="flex flex-wrap gap-3 text-xs font-semibold">
              <span className="inline-flex items-center gap-1.5 text-[#0D1B3E] dark:text-slate-200">
                <CheckCircle2
                  className={`h-4 w-4 ${
                    adFreeUntilMs > Date.now() || entitlements.removeAds
                      ? 'text-emerald-500'
                      : 'text-slate-300 dark:text-slate-600'
                  }`}
                />
                1-Day YouTube Ad-Free &amp; VIP Pass:{' '}
                {adFreeUntilMs > Date.now()
                  ? `Active (${formatRemainingDuration(adFreeUntilMs)} left)`
                  : entitlements.removeAds
                  ? 'Active'
                  : 'Not active (Watch video in Store)'}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ad Status: <strong>{adStatus.statusLabel}</strong> — {adStatus.detail}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {(
                [
                  { id: 'personalized', label: 'Standard Ads' },
                  { id: 'non_personalized', label: 'Non-Personalized' },
                  { id: 'essential_only', label: 'No Ads (Essential)' },
                ] as { id: AdConsentChoice; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeConsent(opt.id)}
                  className={`h-8 px-3 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                    adConsent === opt.id
                      ? 'border-[#0088FF] bg-[#0088FF]/10 text-[#0088FF]'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Transaction & Purchase History */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Coins className="h-3.5 w-3.5" />
              Recent Coin Activity ({transactions.length})
            </h3>
            {transactions.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Complete a level or claim your daily reward to see verified coin
                transactions here.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
                {transactions.slice(0, 8).map((tx) => (
                  <div
                    key={tx.txId}
                    className="px-3.5 py-2.5 flex items-center justify-between text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-[#0D1B3E] dark:text-slate-100 truncate">
                        {tx.source}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {new Date(tx.createdAtIso).toLocaleDateString()} · Balance{' '}
                        {tx.balanceAfter}
                      </div>
                    </div>
                    <span
                      className={`font-bold tabular-nums shrink-0 ${
                        tx.amount >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {tx.amount >= 0 ? `+${tx.amount}` : tx.amount}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {purchases.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Verified Purchase Receipts ({purchases.length})
              </h3>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
                {purchases.slice(0, 6).map((p) => (
                  <div
                    key={p.purchaseId}
                    className="px-3.5 py-2.5 flex items-center justify-between text-xs"
                  >
                    <div>
                      <div className="font-semibold text-[#0D1B3E] dark:text-slate-100">
                        {p.productId} ({p.provider})
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {p.providerOrderId} · {p.status}
                      </div>
                    </div>
                    <span className="font-bold tabular-nums text-[#0D1B3E] dark:text-white">
                      ₹{p.amountInr}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Account & Data Deletion (Play Store & Privacy Policy requirement) */}
          {isSignedIn && (
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete Account &amp; Cloud Data
                </button>
              ) : (
                <div className="rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 p-3.5 space-y-2">
                  <p className="text-xs text-rose-800 dark:text-rose-200 font-medium">
                    Permanently delete your cloud profile, transaction history, and
                    Firebase Auth account? This cannot be undone.
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleDelete}
                      className="h-8 px-3.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                    >
                      Confirm Permanent Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="h-8 px-3 rounded-full text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};
