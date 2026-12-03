import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Coins,
  RefreshCw,
  Save,
  Shield,
  Sliders,
  Users,
  X,
  Youtube,
} from 'lucide-react';
import {
  extractYouTubeVideoId,
  MonetizationConfig,
  ProductId,
} from '../monetization/config';
import {
  adminRevokePurchase,
  adminUpdatePlayerEntitlements,
  CoinTransactionRecord,
  DailyAnalyticsSummary,
  fetchAdminDashboardSnapshot,
  PlayerAccountProfile,
  PurchaseReceiptRecord,
  saveMonetizationConfigAdmin,
} from '../monetization/cloudStore';

interface AdminDashboardProps {
  config: MonetizationConfig;
  onConfigUpdated: (next: MonetizationConfig) => void;
  onClose: () => void;
}

interface ServerSummary {
  gameStarts: number;
  levelsCompleted: number;
  levelsFailed: number;
  interstitialImpressions: number;
  rewardedAttempts: number;
  rewardedCompletions: number;
  storeVisits: number;
  purchasesCount: number;
  revenueInr: number;
  activeSessions: number;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  config,
  onConfigUpdated,
  onClose,
}) => {
  const [tab, setTab] = useState<'overview' | 'config' | 'players' | 'ledger'>(
    'overview'
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [draft, setDraft] = useState<MonetizationConfig>(config);

  const [players, setPlayers] = useState<PlayerAccountProfile[]>([]);
  const [purchases, setPurchases] = useState<PurchaseReceiptRecord[]>([]);
  const [transactions, setTransactions] = useState<CoinTransactionRecord[]>([]);
  const [dailyAnalytics, setDailyAnalytics] = useState<DailyAnalyticsSummary[]>([]);
  const [serverSummary, setServerSummary] = useState<ServerSummary | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setNotice(null);
    try {
      const [cloudSnap, srvRes] = await Promise.all([
        fetchAdminDashboardSnapshot(),
        fetch('/api/analytics/server-summary').then((r) =>
          r.ok ? (r.json() as Promise<ServerSummary>) : null
        ),
      ]);
      setPlayers(cloudSnap.players);
      setPurchases(cloudSnap.purchases);
      setTransactions(cloudSnap.transactions);
      setDailyAnalytics(cloudSnap.dailyAnalytics);
      setServerSummary(srvRes);
    } catch (err) {
      setNotice(
        err instanceof Error
          ? err.message
          : 'Failed to load admin snapshot. Verify admin Firestore rules.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveConfig = async () => {
    setSaving(true);
    setNotice(null);
    try {
      await saveMonetizationConfigAdmin(draft);
      await fetch('/api/config/sync-prices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pricesInr: draft.pricesInr,
          youtubeWatchSeconds: draft.youtubeWatchSeconds,
          youtubeAdFreeHours: draft.youtubeAdFreeHours,
        }),
      });
      onConfigUpdated(draft);
      setNotice('YouTube promo video, coin prices, and ad frequency rules saved.');
    } catch {
      setNotice('Could not save config. Confirm you are signed in as an authorized admin.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleEntitlement = async (
    player: PlayerAccountProfile,
    field: 'removeAds' | 'premiumPack'
  ) => {
    const nextEnt = {
      ...player.entitlements,
      [field]: !player.entitlements[field],
    };
    await adminUpdatePlayerEntitlements(player.uid, nextEnt);
    setPlayers((prev) =>
      prev.map((p) => (p.uid === player.uid ? { ...p, entitlements: nextEnt } : p))
    );
    setNotice(`Updated ${field} for ${player.displayName}.`);
  };

  const handleRefundPurchase = async (purchaseId: string) => {
    await adminRevokePurchase(purchaseId);
    setPurchases((prev) =>
      prev.map((p) => (p.purchaseId === purchaseId ? { ...p, status: 'refunded' } : p))
    );
    setNotice(`Marked receipt ${purchaseId} as refunded.`);
  };

  // Aggregated metrics combining cloud daily rollups + live server session counters
  const totalCompleted =
    dailyAnalytics.reduce((acc, d) => acc + d.levelsCompleted, 0) +
    (serverSummary?.levelsCompleted ?? 0);
  const totalInterstitials =
    dailyAnalytics.reduce((acc, d) => acc + d.interstitialImpressions, 0) +
    (serverSummary?.interstitialImpressions ?? 0);
  const totalRewardedDone =
    dailyAnalytics.reduce((acc, d) => acc + d.rewardedCompletions, 0) +
    (serverSummary?.rewardedCompletions ?? 0);
  const verifiedPurchases = purchases.filter((p) => p.status === 'verified');
  const totalRevenueInr = verifiedPurchases.reduce((s, p) => s + p.amountInr, 0);
  const dauToday =
    (dailyAnalytics[0]?.activePlayersCount ?? 0) +
    (serverSummary?.activeSessions ?? 0);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-dash-title"
    >
      <div className="w-full max-w-5xl h-[90dvh] flex flex-col rounded-3xl bg-white dark:bg-[#0D1628] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        {/* Top Bar */}
        <div className="shrink-0 px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-[#0D1B3E] dark:bg-[#0088FF] text-white flex items-center justify-center">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="admin-dash-title"
                className="font-display text-lg font-extrabold text-[#0D1B3E] dark:text-white"
              >
                Arrow Escape Admin Console
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Authorized RBAC session · Monetization, Pricing, Ads &amp; Entitlements
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadData}
              className="h-9 px-3 rounded-full border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close admin dashboard"
              className="h-9 w-9 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="shrink-0 px-6 pt-3 pb-2 border-b border-slate-100 dark:border-slate-800 flex flex-wrap gap-2">
          {[
            { id: 'overview', label: 'Analytics & Revenue', icon: BarChart3 },
            { id: 'config', label: 'Pricing & Ad Controls', icon: Sliders },
            { id: 'players', label: 'Players & Entitlements', icon: Users },
            { id: 'ledger', label: 'Purchases & Coins Ledger', icon: Coins },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as typeof tab)}
                className={`h-9 px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                  tab === item.id
                    ? 'bg-[#0088FF] text-white'
                    : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:text-[#0D1B3E] dark:hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {notice && (
          <div className="mx-6 mt-3 rounded-xl bg-sky-50 dark:bg-sky-500/15 border border-sky-200/70 dark:border-sky-500/30 px-4 py-2.5 text-xs font-medium text-sky-900 dark:text-sky-200">
            {notice}
          </div>
        )}

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {tab === 'overview' && (
            <>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                {[
                  { label: 'Registered Players', value: players.length },
                  { label: 'Daily Active', value: dauToday },
                  { label: 'Levels Completed', value: totalCompleted },
                  { label: 'Interstitial Ads', value: totalInterstitials },
                  { label: 'Rewarded Ads Done', value: totalRewardedDone },
                  { label: 'Verified Revenue', value: `₹${totalRevenueInr}` },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 bg-slate-50/60 dark:bg-slate-900/50"
                  >
                    <div className="font-display text-2xl font-extrabold text-[#0D1B3E] dark:text-white tabular-nums">
                      {stat.value}
                    </div>
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-1">
                      {stat.label}
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5">
                <h3 className="font-display text-sm font-bold text-[#0D1B3E] dark:text-white mb-3">
                  Daily Telemetry Rollup (Firestore)
                </h3>
                {dailyAnalytics.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No cloud daily telemetry documents recorded yet. Play levels while signed in
                    to populate daily aggregates.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                          <th className="py-2 pr-4">Date</th>
                          <th className="py-2 pr-4">Active</th>
                          <th className="py-2 pr-4">Starts</th>
                          <th className="py-2 pr-4">Completed</th>
                          <th className="py-2 pr-4">Rewarded</th>
                          <th className="py-2">Revenue (INR)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 tabular-nums">
                        {dailyAnalytics.map((d) => (
                          <tr key={d.dayId}>
                            <td className="py-2 pr-4 font-mono">{d.dayId}</td>
                            <td className="py-2 pr-4">{d.activePlayersCount}</td>
                            <td className="py-2 pr-4">{d.gameStarts}</td>
                            <td className="py-2 pr-4">{d.levelsCompleted}</td>
                            <td className="py-2 pr-4">
                              {d.rewardedCompletions}/{d.rewardedAttempts}
                            </td>
                            <td className="py-2 font-bold">₹{d.revenueInr}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}

          {tab === 'config' && (
            <div className="space-y-6 max-w-2xl">
              {/* YouTube Channel Video -> 1-Day Ad-Free Pass Settings */}
              <div className="rounded-2xl border border-red-200/80 dark:border-red-500/30 bg-red-50/30 dark:bg-red-950/15 p-5 space-y-4">
                <div className="flex items-center gap-2">
                  <Youtube className="h-5 w-5 text-red-600" />
                  <h3 className="font-display text-sm font-bold text-[#0D1B3E] dark:text-white">
                    YouTube Channel Video (1-Day Ad-Free Pass)
                  </h3>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Paste any YouTube video URL (regular video, Shorts, or Share link).
                  Players who watch it unlock ad-free play + exclusive skins &amp; levels
                  for the configured duration.
                </p>

                <div className="space-y-3">
                  <label className="block text-xs">
                    <span className="font-semibold text-slate-600 dark:text-slate-300">
                      YouTube Video URL or 11-char Video ID
                    </span>
                    <input
                      type="text"
                      placeholder="https://www.youtube.com/watch?v=..."
                      value={draft.youtubePromoVideoUrl}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          youtubePromoVideoUrl: e.target.value.slice(0, 200),
                        }))
                      }
                      className="mt-1.5 w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                    />
                    {draft.youtubePromoVideoUrl.trim() && (
                      <span
                        className={`mt-1 block text-[11px] font-semibold ${
                          extractYouTubeVideoId(draft.youtubePromoVideoUrl)
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {extractYouTubeVideoId(draft.youtubePromoVideoUrl)
                          ? `Valid YouTube Video ID: ${extractYouTubeVideoId(
                              draft.youtubePromoVideoUrl
                            )}`
                          : 'Invalid YouTube URL — paste a youtube.com/watch?v=..., youtu.be/..., or Shorts link.'}
                      </span>
                    )}
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block text-xs">
                      <span className="font-semibold text-slate-600 dark:text-slate-300">
                        YouTube Channel Name
                      </span>
                      <input
                        type="text"
                        placeholder="Your Channel Name"
                        value={draft.youtubeChannelName}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            youtubeChannelName: e.target.value.slice(0, 80),
                          }))
                        }
                        className="mt-1.5 w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                      />
                    </label>
                    <label className="block text-xs">
                      <span className="font-semibold text-slate-600 dark:text-slate-300">
                        Channel URL (Optional Subscribe Link)
                      </span>
                      <input
                        type="text"
                        placeholder="https://www.youtube.com/@yourchannel"
                        value={draft.youtubeChannelUrl}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            youtubeChannelUrl: e.target.value.slice(0, 200),
                          }))
                        }
                        className="mt-1.5 w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="block text-xs">
                      <span className="font-semibold text-slate-600 dark:text-slate-300">
                        Required Watch Time (seconds)
                      </span>
                      <input
                        type="number"
                        min={10}
                        max={600}
                        value={draft.youtubeWatchSeconds}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            youtubeWatchSeconds: Math.max(
                              10,
                              Math.min(600, Number(e.target.value) || 45)
                            ),
                          }))
                        }
                        className="mt-1.5 w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-bold tabular-nums"
                      />
                    </label>
                    <label className="block text-xs">
                      <span className="font-semibold text-slate-600 dark:text-slate-300">
                        Ad-Free Pass Duration (hours)
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={168}
                        value={draft.youtubeAdFreeHours}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            youtubeAdFreeHours: Math.max(
                              1,
                              Math.min(168, Number(e.target.value) || 24)
                            ),
                          }))
                        }
                        className="mt-1.5 w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-bold tabular-nums"
                      />
                    </label>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-4">
                <h3 className="font-display text-sm font-bold text-[#0D1B3E] dark:text-white">
                  Coin Pack Pricing (INR — Server &amp; Store Authority)
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  {(
                    [
                      ['coins_100', '100 Coins (₹)'],
                      ['coins_500', '500 Coins (₹)'],
                    ] as [ProductId, string][]
                  ).map(([id, label]) => (
                    <label key={id} className="block text-xs">
                      <span className="font-semibold text-slate-600 dark:text-slate-300">
                        {label}
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={10000}
                        value={draft.pricesInr[id]}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            pricesInr: {
                              ...prev.pricesInr,
                              [id]: Math.max(1, Number(e.target.value) || 1),
                            },
                          }))
                        }
                        className="mt-1.5 w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-bold tabular-nums"
                      />
                    </label>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-4">
                <h3 className="font-display text-sm font-bold text-[#0D1B3E] dark:text-white">
                  Advertisement Switches &amp; Frequency Caps
                </h3>
                <div className="space-y-3 text-xs">
                  {(
                    [
                      ['adsEnabledWeb', 'Enable Website H5 Games Ads (requires publisher ID)'],
                      ['adsEnabledAndroid', 'Enable Android AdMob Ads'],
                      ['bannerEnabledAndroid', 'Enable Optional Android Bottom Banner'],
                    ] as const
                  ).map(([key, label]) => (
                    <label
                      key={key}
                      className="flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <span className="font-medium text-slate-700 dark:text-slate-200">
                        {label}
                      </span>
                      <input
                        type="checkbox"
                        checked={draft[key]}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, [key]: e.target.checked }))
                        }
                        className="h-4 w-4 accent-[#0088FF]"
                      />
                    </label>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                  <label className="block text-xs">
                    <span className="font-semibold text-slate-600 dark:text-slate-300">
                      First Interstitial After Level
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={draft.interstitialFirstAfterLevel}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          interstitialFirstAfterLevel: Math.max(
                            1,
                            Number(e.target.value) || 3
                          ),
                        }))
                      }
                      className="mt-1.5 w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-bold tabular-nums"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="font-semibold text-slate-600 dark:text-slate-300">
                      Min Levels Between Ads
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={draft.interstitialMinLevelsBetween}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          interstitialMinLevelsBetween: Math.max(
                            1,
                            Number(e.target.value) || 3
                          ),
                        }))
                      }
                      className="mt-1.5 w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-bold tabular-nums"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="font-semibold text-slate-600 dark:text-slate-300">
                      Max Interstitials / Session
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={20}
                      value={draft.interstitialMaxPerSession}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          interstitialMaxPerSession: Math.max(
                            0,
                            Number(e.target.value) || 0
                          ),
                        }))
                      }
                      className="mt-1.5 w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-bold tabular-nums"
                    />
                  </label>
                </div>
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={handleSaveConfig}
                className="h-11 px-6 rounded-full bg-[#0088FF] hover:bg-[#0077E6] text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                {saving ? 'Saving Configuration...' : 'Save Live Configuration'}
              </button>
            </div>
          )}

          {tab === 'players' && (
            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-slate-500">
                    <th className="p-3">Player</th>
                    <th className="p-3">Levels</th>
                    <th className="p-3">Coins</th>
                    <th className="p-3">Remove Ads</th>
                    <th className="p-3">Premium Pack</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {players.map((pl) => (
                    <tr key={pl.uid}>
                      <td className="p-3">
                        <div className="font-bold text-[#0D1B3E] dark:text-white">
                          {pl.displayName}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {pl.playerId} · {pl.email || pl.uid.slice(0, 10)}
                        </div>
                      </td>
                      <td className="p-3 tabular-nums">
                        {pl.completedLevels.length} (Lv {pl.currentLevel})
                      </td>
                      <td className="p-3 font-bold tabular-nums">{pl.coins}</td>
                      <td className="p-3">
                        <button
                          type="button"
                          onClick={() => handleToggleEntitlement(pl, 'removeAds')}
                          className={`h-7 px-3 rounded-full text-[11px] font-bold cursor-pointer ${
                            pl.entitlements.removeAds
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                          }`}
                        >
                          {pl.entitlements.removeAds ? 'Enabled' : 'Grant'}
                        </button>
                      </td>
                      <td className="p-3">
                        <button
                          type="button"
                          onClick={() => handleToggleEntitlement(pl, 'premiumPack')}
                          className={`h-7 px-3 rounded-full text-[11px] font-bold cursor-pointer ${
                            pl.entitlements.premiumPack
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                          }`}
                        >
                          {pl.entitlements.premiumPack ? 'Enabled' : 'Grant'}
                        </button>
                      </td>
                    </tr>
                  ))}
                  {players.length === 0 && (
                    <tr>
                      <td colSpan={5} className="p-6 text-center text-slate-500">
                        No registered players yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'ledger' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4">
                <h3 className="font-display text-sm font-bold text-[#0D1B3E] dark:text-white mb-3">
                  Purchases ({purchases.length})
                </h3>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {purchases.map((p) => (
                    <div
                      key={p.purchaseId}
                      className="py-2.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="font-bold text-[#0D1B3E] dark:text-white">
                          {p.productId} · ₹{p.amountInr}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {p.platform}/{p.provider} · {p.status}
                        </div>
                      </div>
                      {p.status === 'verified' && (
                        <button
                          type="button"
                          onClick={() => handleRefundPurchase(p.purchaseId)}
                          className="h-7 px-2.5 rounded-full border border-rose-200 dark:border-rose-500/40 text-rose-600 dark:text-rose-400 text-[11px] font-semibold cursor-pointer"
                        >
                          Mark Refunded
                        </button>
                      )}
                    </div>
                  ))}
                  {purchases.length === 0 && (
                    <p className="text-xs text-slate-500 py-4">No purchase receipts yet.</p>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4">
                <h3 className="font-display text-sm font-bold text-[#0D1B3E] dark:text-white mb-3">
                  Coin Transactions ({transactions.length})
                </h3>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {transactions.map((t) => (
                    <div
                      key={t.txId}
                      className="py-2.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="font-semibold text-[#0D1B3E] dark:text-white">
                          {t.source}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {t.type} · uid {t.uid.slice(0, 8)}
                        </div>
                      </div>
                      <span
                        className={`font-bold tabular-nums ${
                          t.amount >= 0 ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {t.amount >= 0 ? `+${t.amount}` : t.amount}
                      </span>
                    </div>
                  ))}
                  {transactions.length === 0 && (
                    <p className="text-xs text-slate-500 py-4">No coin transactions yet.</p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
