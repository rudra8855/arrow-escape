import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Compass,
  Grid2x2,
  Play,
  ShoppingBag,
  Shuffle,
} from 'lucide-react';
import {
  Difficulty,
  LevelConfig,
  PlayerProgress,
  ShapeId,
} from '../game/types';
import {
  createCustomLevelConfig,
  generateLevel,
  getCampaignLevelConfig,
  pickBestHintArrowId,
} from '../game/generator';
import { getShapeMeta, SHAPE_LIST } from '../game/shapes';
import { STRATEGY_ARTICLES } from '../content/siteData';
import { MiniBoardPreview } from './MiniBoardPreview';

interface MainMenuProps {
  progress: PlayerProgress;
  coins?: number;
  darkMode: boolean;
  onPlayLevel: (levelNumber: number) => void;
  onPlayCustom: (config: LevelConfig) => void;
  onNavigate: (path: string) => void;
  onOpenStore?: () => void;
}

const DIFFICULTIES: Difficulty[] = ['Easy', 'Normal', 'Hard', 'Master'];

export const MainMenu: React.FC<MainMenuProps> = ({
  progress,
  coins = 0,
  darkMode,
  onPlayLevel,
  onPlayCustom,
  onNavigate,
  onOpenStore,
}) => {
  const [activeTab, setActiveTab] = useState<'campaign' | 'studio'>('campaign');
  const [selectedShape, setSelectedShape] = useState<ShapeId>('heart');
  const [selectedDifficulty, setSelectedDifficulty] = useState<Difficulty>('Normal');

  const completedSet = useMemo(
    () => new Set(progress.completedLevels),
    [progress.completedLevels]
  );

  // Live crisp hero preview of a signature Heart silhouette (or current campaign shape)
  const heroPreviewLevel = useMemo(() => {
    const previewConfig =
      progress.currentLevel <= 4
        ? createCustomLevelConfig('heart', 'Normal', 4242)
        : getCampaignLevelConfig(progress.currentLevel);
    return generateLevel(previewConfig);
  }, [progress.currentLevel]);

  const heroHintId = useMemo(
    () =>
      pickBestHintArrowId(
        heroPreviewLevel.arrows,
        heroPreviewLevel.width,
        heroPreviewLevel.height
      ),
    [heroPreviewLevel]
  );

  const visibleCampaignCount = Math.max(30, progress.currentLevel + 6);
  const campaignLevels = useMemo(
    () =>
      Array.from({ length: visibleCampaignCount }, (_, i) =>
        getCampaignLevelConfig(i + 1)
      ),
    [visibleCampaignCount]
  );

  const nextLevelConfig = useMemo(
    () => getCampaignLevelConfig(progress.currentLevel),
    [progress.currentLevel]
  );

  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <main className="max-w-5xl mx-auto px-5 sm:px-8 py-8 sm:py-12">
        {/* Hero Split */}
        <section className="grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-10 items-center pb-10 border-b border-slate-100 dark:border-slate-800/80">
          <div className="md:col-span-7 flex flex-col items-start">
            <h1
              className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-[#0D1B3E] dark:text-white leading-[1.08] mb-3.5"
              style={{ textWrap: 'balance' }}
            >
              Untangle every arrow on the board.
            </h1>

            <p className="text-base text-slate-600 dark:text-slate-400 leading-relaxed max-w-lg mb-6">
              Tap any arrow with an open path ahead to send it gliding off the
              grid. Watch for blockers — you have three hearts per puzzle.
            </p>

            {/* Unboxed typographic progress metrics */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-medium text-slate-500 dark:text-slate-400 tabular-nums mb-7">
              <span>
                <strong className="font-bold text-[#0D1B3E] dark:text-slate-100">
                  {progress.completedLevels.length}
                </strong>{' '}
                levels cleared
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong className="font-bold text-[#0D1B3E] dark:text-slate-100">
                  {progress.totalArrowsCleared}
                </strong>{' '}
                arrows escaped
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong className="font-bold text-[#0D1B3E] dark:text-slate-100">
                  {coins}
                </strong>{' '}
                coins
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Next: {nextLevelConfig.shapeLabel} ({nextLevelConfig.difficulty})
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onPlayLevel(progress.currentLevel)}
                className="h-13 px-7 rounded-full bg-[#0088FF] hover:bg-[#0077E6] active:scale-[0.98] text-white font-display text-base font-bold shadow-[0_12px_28px_-8px_rgba(0,136,255,0.52)] flex items-center gap-2.5 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0088FF] whitespace-nowrap"
              >
                <Play className="h-4 w-4 fill-current" />
                Play Level {progress.currentLevel}
              </button>

              <button
                type="button"
                onClick={() =>
                  onPlayCustom(
                    createCustomLevelConfig('leaf', 'Hard', Date.now())
                  )
                }
                className="h-13 px-5 rounded-full border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/80 text-[#0D1B3E] dark:text-slate-200 font-semibold text-sm flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Shuffle className="h-4 w-4 text-[#0088FF]" />
                Quick Hard Leaf
              </button>

              {onOpenStore && (
                <button
                  type="button"
                  onClick={onOpenStore}
                  className="h-13 px-5 rounded-full border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/80 text-[#0D1B3E] dark:text-slate-200 font-semibold text-sm flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ShoppingBag className="h-4 w-4 text-[#0088FF]" />
                  Store &amp; Skins
                </button>
              )}
            </div>
          </div>

          {/* Live Vector Artwork Preview */}
          <div className="md:col-span-5 flex justify-center">
            <button
              type="button"
              onClick={() => onPlayLevel(progress.currentLevel)}
              aria-label={`Start Level ${progress.currentLevel}`}
              className="group relative w-64 h-64 sm:w-72 sm:h-72 rounded-[28px] bg-slate-50/90 dark:bg-[#111C33] border border-slate-200/80 dark:border-slate-800 p-6 flex items-center justify-center hover:border-[#0088FF]/50 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0088FF]"
            >
              <MiniBoardPreview
                level={heroPreviewLevel}
                className="w-full h-full transition-transform duration-200 group-hover:scale-[1.03]"
                strokeColor={darkMode ? '#E2E8F0' : '#0D1B3E'}
                highlightArrowId={heroHintId}
              />
            </button>
          </div>
        </section>

        {/* Section Switcher */}
        <section className="pt-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-[#111C33] self-start">
              <button
                type="button"
                onClick={() => setActiveTab('campaign')}
                className={`px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'campaign'
                    ? 'bg-white dark:bg-slate-800 text-[#0D1B3E] dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-[#0D1B3E] dark:hover:text-white'
                }`}
              >
                <Grid2x2 className="h-4 w-4" />
                Campaign Levels
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('studio')}
                className={`px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'studio'
                    ? 'bg-white dark:bg-slate-800 text-[#0D1B3E] dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-[#0D1B3E] dark:hover:text-white'
                }`}
              >
                <Compass className="h-4 w-4" />
                Shape Studio
              </button>
            </div>

            {activeTab === 'campaign' && (
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Select any level to play or replay
              </p>
            )}
          </div>

          {activeTab === 'campaign' ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
              {campaignLevels.map((cfg) => {
                const isDone = completedSet.has(cfg.levelNumber);
                const isCurrent = cfg.levelNumber === progress.currentLevel;
                const shapeMeta = getShapeMeta(cfg.shape);

                return (
                  <button
                    key={cfg.levelNumber}
                    type="button"
                    onClick={() => onPlayLevel(cfg.levelNumber)}
                    className={`group relative rounded-2xl p-4 text-left border transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0088FF] ${
                      isCurrent
                        ? 'border-[#0088FF] bg-[#0088FF]/[0.04] dark:bg-[#0088FF]/10'
                        : 'border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111C33]/70 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-3">
                      <span className="font-display text-lg font-bold tabular-nums text-[#0D1B3E] dark:text-white">
                        {cfg.levelNumber}
                      </span>

                      {isDone ? (
                        <span
                          aria-label="Completed"
                          className="h-6 w-6 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center"
                        >
                          <Check className="h-3.5 w-3.5" strokeWidth={2.8} />
                        </span>
                      ) : (
                        <svg
                          viewBox="0 0 24 24"
                          className={`h-5 w-5 ${
                            isCurrent
                              ? 'text-[#0088FF]'
                              : 'text-slate-400 dark:text-slate-500 group-hover:text-[#0088FF]'
                          } transition-colors`}
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.9"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d={shapeMeta.iconPath} />
                        </svg>
                      )}
                    </div>

                    <div className="text-xs font-semibold text-[#0D1B3E] dark:text-slate-200 truncate">
                      {cfg.shapeLabel}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {cfg.difficulty}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-6">
              {/* Difficulty Selector */}
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#111C33]">
                  {DIFFICULTIES.map((diff) => (
                    <button
                      key={diff}
                      type="button"
                      onClick={() => setSelectedDifficulty(diff)}
                      className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        selectedDifficulty === diff
                          ? 'bg-white dark:bg-slate-800 text-[#0088FF] shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-[#0D1B3E] dark:hover:text-white'
                      }`}
                    >
                      {diff}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onPlayCustom(
                      createCustomLevelConfig(
                        selectedShape,
                        selectedDifficulty,
                        Date.now()
                      )
                    )
                  }
                  className="h-11 px-6 rounded-full bg-[#0088FF] hover:bg-[#0077E6] text-white font-semibold text-sm flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Generate {getShapeMeta(selectedShape).label} ({selectedDifficulty})
                </button>
              </div>

              {/* 16 Silhouettes Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {SHAPE_LIST.map((shape) => {
                  const isSelected = selectedShape === shape.id;
                  return (
                    <button
                      key={shape.id}
                      type="button"
                      onClick={() => setSelectedShape(shape.id)}
                      onDoubleClick={() =>
                        onPlayCustom(
                          createCustomLevelConfig(
                            shape.id,
                            selectedDifficulty,
                            Date.now()
                          )
                        )
                      }
                      className={`flex items-center gap-3.5 p-4 rounded-2xl border text-left transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0088FF] ${
                        isSelected
                          ? 'border-[#0088FF] bg-[#0088FF]/[0.05] dark:bg-[#0088FF]/12'
                          : 'border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111C33]/70 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <svg
                        viewBox="0 0 24 24"
                        className={`h-6 w-6 shrink-0 ${
                          isSelected
                            ? 'text-[#0088FF]'
                            : 'text-[#0D1B3E] dark:text-slate-300'
                        }`}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d={shape.iconPath} />
                      </svg>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#0D1B3E] dark:text-slate-100 truncate">
                          {shape.label}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {selectedDifficulty}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Original Guides & Strategy Overview for Players and Crawlers */}
        <section
          aria-labelledby="guides-heading"
          className="pt-12 mt-12 border-t border-slate-100 dark:border-slate-800/80"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
            <div>
              <h2
                id="guides-heading"
                className="font-display text-2xl font-bold text-[#0D1B3E] dark:text-white"
              >
                Learn the Rules &amp; Sharpen Your Strategy
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-2xl">
                Every Arrow Escape board is verified mathematically for zero
                deadlocks. Explore our guides to clear dense Hard and Master
                silhouettes without losing a heart.
              </p>
            </div>
            <a
              href="/tips"
              onClick={(e) => handleLink(e, '/tips')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0088FF] hover:underline whitespace-nowrap shrink-0"
            >
              All strategy guides
              <ArrowRight className="h-4 w-4" />
            </a>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            {STRATEGY_ARTICLES.slice(0, 3).map((article) => (
              <a
                key={article.slug}
                href={`/tips/${article.slug}`}
                onClick={(e) => handleLink(e, `/tips/${article.slug}`)}
                className="group rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111C33]/70 p-5 hover:border-[#0088FF]/50 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-2">
                    <span className="font-semibold text-[#0088FF]">
                      {article.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{article.readMinutes} min read</span>
                  </div>
                  <h3 className="font-display text-base font-bold text-[#0D1B3E] dark:text-white group-hover:text-[#0088FF] transition-colors mb-2">
                    {article.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {article.summary}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0088FF] mt-4">
                  Read guide
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </a>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm font-semibold text-slate-600 dark:text-slate-400">
            <a
              href="/how-to-play"
              onClick={(e) => handleLink(e, '/how-to-play')}
              className="hover:text-[#0088FF] transition-colors"
            >
              Complete How to Play Guide
            </a>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
              ·
            </span>
            <a
              href="/faq"
              onClick={(e) => handleLink(e, '/faq')}
              className="hover:text-[#0088FF] transition-colors"
            >
              Frequently Asked Questions
            </a>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
              ·
            </span>
            <a
              href="/about"
              onClick={(e) => handleLink(e, '/about')}
              className="hover:text-[#0088FF] transition-colors"
            >
              About Arrow Escape
            </a>
          </div>
        </section>
      </main>
  );
};
