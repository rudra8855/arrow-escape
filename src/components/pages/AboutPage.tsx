import React, { useMemo } from 'react';
import { ArrowRight, Play } from 'lucide-react';
import { createCustomLevelConfig, generateLevel } from '../../game/generator';
import { MiniBoardPreview } from '../MiniBoardPreview';

interface AboutPageProps {
  darkMode: boolean;
  onNavigate: (path: string) => void;
  onPlayNow: () => void;
}

export const AboutPage: React.FC<AboutPageProps> = ({
  darkMode,
  onNavigate,
  onPlayNow,
}) => {
  const sampleBoards = useMemo(
    () => [
      {
        label: 'Heart Silhouette',
        data: generateLevel(createCustomLevelConfig('heart', 'Normal', 1024)),
      },
      {
        label: 'Botanical Leaf',
        data: generateLevel(createCustomLevelConfig('leaf', 'Normal', 2048)),
      },
      {
        label: 'Five-Point Star',
        data: generateLevel(createCustomLevelConfig('star', 'Normal', 3072)),
      },
    ],
    []
  );

  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <main className="max-w-4xl mx-auto px-5 sm:px-8 py-10 sm:py-14">
      <header className="max-w-2xl mb-10">
        <p className="text-sm font-semibold text-[#0088FF] mb-2">About Arrow Escape</p>
        <h1
          className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0D1B3E] dark:text-white leading-tight mb-4"
          style={{ textWrap: 'balance' }}
        >
          A calm geometric logic game designed for clarity and fair play.
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-400 leading-relaxed">
          Arrow Escape is an independent browser puzzle project built around one
          clean spatial rule: tap any arrow whose straight exit path is clear to
          watch it uncoil and glide off the board. Every design decision—from
          our crisp high-contrast dot grid to our cycle-free puzzle generator—is
          focused on rewarding careful observation rather than frantic tapping.
        </p>
      </header>

      {/* Live Generated Silhouette Trio */}
      <section aria-label="Sample generated puzzle silhouettes" className="mb-12">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {sampleBoards.map((board) => (
            <div
              key={board.label}
              className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#111C33]/70 p-5 flex flex-col items-center"
            >
              <div className="w-40 h-40 flex items-center justify-center mb-3">
                <MiniBoardPreview
                  level={board.data}
                  className="w-full h-full"
                  strokeColor={darkMode ? '#E2E8F0' : '#0D1B3E'}
                />
              </div>
              <span className="text-sm font-semibold text-[#0D1B3E] dark:text-slate-200">
                {board.label}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {board.data.arrows.length} interlocked arrows
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Editorial Body */}
      <article className="max-w-2xl space-y-8 text-[15.5px] leading-7 text-slate-700 dark:text-slate-300">
        <section>
          <h2 className="font-display text-2xl font-bold text-[#0D1B3E] dark:text-white mb-3">
            How Every Puzzle Is Built Without Deadlocks
          </h2>
          <p className="mb-4">
            A common frustration in poorly made path-clearing games is reaching
            the final few pieces only to discover two arrows pointing directly
            into each other with no legal move remaining. Arrow Escape solves
            this at the structural level.
          </p>
          <p>
            As our puzzle generator packs snaking, coiling paths into each
            rectangle or shaped mask, it maintains a live directed dependency
            graph tracking which arrows cross another arrow’s forward exit ray.
            Before any new arrow is accepted onto the board, the engine verifies
            that adding it introduces zero dependency cycles. Once packing
            finishes, a full topological solver checks the entire board from
            start to finish so every level you play is 100% solvable.
          </p>
        </section>

        <section>
          <h2 className="font-display text-2xl font-bold text-[#0D1B3E] dark:text-white mb-3">
            Designed Around Unhurried Focus
          </h2>
          <p className="mb-4">
            We intentionally left out stressful countdown timers, aggressive
            pop-ups, and mandatory sign-up walls. You can open Arrow Escape on a
            phone during a short break or on a wide desktop monitor at home,
            switch between our bright white canvas and Midnight Dark mode, zoom
            closely into dense 20×20 Master shapes, and solve at your own rhythm.
          </p>
          <p>
            Our Assist Tools—the smart Hint highlighter, the optional dashed
            Sightline Grid (<code>#</code>), and the 2.2× Magnifier Loupe—were
            crafted to keep large puzzles comfortable and accessible without
            spoiling the satisfaction of spotting the solution yourself.
          </p>
        </section>

        <section>
          <h2 className="font-display text-2xl font-bold text-[#0D1B3E] dark:text-white mb-3">
            Respecting Your Browser and Privacy
          </h2>
          <p>
            Arrow Escape runs directly inside your browser using lightweight
            HTML5 Canvas rendering and synthesized Web Audio feedback. Your
            completed levels, settings, and hint balance stay locally on your
            device so you can play immediately without creating an account. To
            learn more about how we handle site data and advertising standards,
            you can review our{' '}
            <a
              href="/privacy-policy"
              onClick={(e) => handleLink(e, '/privacy-policy')}
              className="text-[#0088FF] font-semibold hover:underline"
            >
              Privacy Policy
            </a>{' '}
            or reach out through our{' '}
            <a
              href="/contact"
              onClick={(e) => handleLink(e, '/contact')}
              className="text-[#0088FF] font-semibold hover:underline"
            >
              Contact Us
            </a>{' '}
            page.
          </p>
        </section>

        <div className="pt-4 flex flex-wrap items-center gap-4 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={onPlayNow}
            className="h-12 px-6 rounded-full bg-[#0088FF] hover:bg-[#0077E6] text-white font-display text-sm font-bold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Play className="h-4 w-4 fill-current" />
            Play Arrow Escape
          </button>

          <a
            href="/how-to-play"
            onClick={(e) => handleLink(e, '/how-to-play')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0088FF] hover:underline"
          >
            Read the How to Play Guide
            <ArrowRight className="h-4 w-4" />
          </a>
        </div>
      </article>
    </main>
  );
};
