import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Heart, HeartCrack, RotateCcw, Tv } from 'lucide-react';

interface GameOverModalProps {
  levelLabel: string;
  clearedCount: number;
  totalCount: number;
  onRetry: () => void;
  onMainMenu: () => void;
  onWatchExtraLife?: () => Promise<{ ok: boolean; message: string }>;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  levelLabel,
  clearedCount,
  totalCount,
  onRetry,
  onMainMenu,
  onWatchExtraLife,
}) => {
  const [watching, setWatching] = useState(false);
  const [adNote, setAdNote] = useState<string | null>(null);

  const handleExtraLife = async () => {
    if (!onWatchExtraLife) return;
    setWatching(true);
    setAdNote(null);
    const res = await onWatchExtraLife();
    if (!res.ok) {
      setAdNote(res.message);
    }
    setWatching(false);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/45 backdrop-blur-xs px-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gameover-title"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#111C33] p-7 text-center shadow-[0_24px_64px_-16px_rgba(13,27,62,0.28)] border border-slate-100 dark:border-slate-800"
      >
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 dark:bg-red-500/15 text-[#FF2D46]">
          <HeartCrack className="h-7 w-7" strokeWidth={2.2} />
        </div>

        <h2
          id="gameover-title"
          className="font-display text-2xl font-bold text-[#0D1B3E] dark:text-slate-100 mb-1.5"
        >
          Out of Hearts
        </h2>

        <p className="text-sm text-slate-500 dark:text-slate-400 mb-5 tabular-nums">
          {levelLabel} · {clearedCount} of {totalCount} arrows cleared
        </p>

        {adNote && (
          <p className="mb-4 rounded-xl bg-slate-100 dark:bg-slate-800/80 px-3.5 py-2 text-xs text-slate-600 dark:text-slate-300">
            {adNote}
          </p>
        )}

        <div className="flex flex-col gap-2.5">
          {onWatchExtraLife && (
            <button
              type="button"
              disabled={watching}
              onClick={handleExtraLife}
              className="w-full h-12 rounded-full border border-[#0088FF]/40 bg-[#0088FF]/[0.06] hover:bg-[#0088FF]/12 text-[#0088FF] font-semibold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <Tv className="h-4 w-4" />
              <Heart className="h-3.5 w-3.5 fill-current text-[#FF2D46]" />
              {watching ? 'Loading Rewarded Ad...' : 'Watch Ad for +1 Extra Life'}
            </button>
          )}

          <button
            type="button"
            onClick={onRetry}
            className="w-full h-12 rounded-full bg-[#0088FF] hover:bg-[#0077E6] text-white font-semibold text-base flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0088FF] whitespace-nowrap"
          >
            <RotateCcw className="h-4 w-4" />
            Try Again
          </button>

          <button
            type="button"
            onClick={onMainMenu}
            className="w-full h-11 rounded-full text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold text-sm transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0088FF] whitespace-nowrap"
          >
            Main Menu
          </button>
        </div>
      </motion.div>
    </div>
  );
};
