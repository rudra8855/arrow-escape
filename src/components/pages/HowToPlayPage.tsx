import React from 'react';
import {
  ArrowRight,
  Hash,
  Heart,
  Lightbulb,
  Play,
  Search,
  ZoomIn,
} from 'lucide-react';

interface HowToPlayPageProps {
  onNavigate: (path: string) => void;
  onPlayNow: () => void;
}

const SHORTCUTS = [
  { key: 'H', action: 'Highlight a high-impact unblocked arrow (Hint)' },
  { key: 'G', action: 'Toggle dashed alignment grid lines and hover sightlines (#)' },
  { key: 'M', action: 'Toggle the 2.2x circular Magnifier Loupe' },
  { key: 'R', action: 'Restart the current puzzle with three fresh hearts' },
  { key: '+ / -', action: 'Zoom in or zoom out smoothly on the board' },
  { key: '0', action: 'Reset zoom and pan back to 100% centered view' },
  { key: 'Esc', action: 'Close the Settings dialog' },
];

export const HowToPlayPage: React.FC<HowToPlayPageProps> = ({
  onNavigate,
  onPlayNow,
}) => {
  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <main className="max-w-4xl mx-auto px-5 sm:px-8 py-10 sm:py-14">
      <header className="max-w-2xl mb-10">
        <p className="text-sm font-semibold text-[#0088FF] mb-2">
          Official Game Guide
        </p>
        <h1
          className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0D1B3E] dark:text-white leading-tight mb-4"
          style={{ textWrap: 'balance' }}
        >
          How to Play Arrow Escape
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-400 leading-relaxed">
          Arrow Escape takes seconds to learn and offers deep spatial logic as
          grids grow into intricate silhouettes. Follow this complete guide to
          understand the straight-ray movement rule, heart management, and
          on-board helper tools.
        </p>
      </header>

      <div className="space-y-12 max-w-3xl">
        {/* Step 1-3 Core Mechanics */}
        <section className="space-y-6">
          <h2 className="font-display text-2xl font-bold text-[#0D1B3E] dark:text-white">
            01. The Core Movement Rule
          </h2>
          <div className="space-y-4 text-[15.5px] leading-7 text-slate-700 dark:text-slate-300">
            <p>
              Every puzzle board consists of a grid of subtle dots filled with
              non-overlapping, winding arrows. Each arrow has a rounded tail,
              one or more 90-degree bends, and a triangular arrowhead pointing
              in one of four cardinal directions: <strong>Up</strong>,{' '}
              <strong>Down</strong>, <strong>Left</strong>, or{' '}
              <strong>Right</strong>.
            </p>
            <p>
              When you tap or click an arrow, the game checks the straight line
              of grid cells extending directly ahead of its triangular tip all
              the way off the edge of the board:
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#111C33]/70 p-5">
              <h3 className="font-display text-base font-bold text-[#0088FF] mb-2">
                Clear Path (Valid Move)
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                If every cell straight ahead of the arrowhead is empty, the
                arrow turns electric blue, smoothly uncoils along its own bends,
                and glides off the screen. Its grid spaces immediately open up
                so you can tap newly freed arrows right away.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#111C33]/70 p-5">
              <h3 className="font-display text-base font-bold text-[#EF4444] mb-2">
                Blocked Path (Costs 1 Heart)
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                If any other arrow occupies a cell along that forward ray, the
                tapped arrow nudges forward, recoils in red, flashes a red ring
                on the exact blocking cell, and deducts one heart.
              </p>
            </div>
          </div>
        </section>

        {/* Hearts & Objective */}
        <section className="space-y-4">
          <h2 className="font-display text-2xl font-bold text-[#0D1B3E] dark:text-white flex items-center gap-2.5">
            <Heart className="h-6 w-6 text-[#FF2D46] fill-[#FF2D46]" />
            02. Hearts and Winning a Level
          </h2>
          <p className="text-[15.5px] leading-7 text-slate-700 dark:text-slate-300">
            You begin every puzzle with <strong>three hearts</strong> displayed
            directly beneath the level title. Your goal is to remove every
            single arrow from the board before losing all three hearts. There is
            no countdown timer, so take your time tracing long paths across wide
            silhouettes. If you run out of hearts, you can restart the same
            level cleanly with a single click and try a better clearing order.
          </p>
        </section>

        {/* Assist Tools */}
        <section className="space-y-5">
          <h2 className="font-display text-2xl font-bold text-[#0D1B3E] dark:text-white">
            03. Using the On-Board Assist Tools
          </h2>
          <p className="text-[15.5px] leading-7 text-slate-700 dark:text-slate-300">
            Four circular controls sit cleanly along the bottom of the puzzle
            arena to help you read dense Hard and Master layouts comfortably:
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5">
              <div className="flex items-center gap-2.5 mb-2">
                <Lightbulb className="h-5 w-5 text-[#0088FF]" />
                <h3 className="font-display text-base font-bold text-[#0D1B3E] dark:text-white">
                  Smart Hint
                </h3>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Illuminates an unblocked arrow in glowing electric blue. The
                hint system evaluates which free piece unlocks the most trapped
                neighbors, giving you a meaningful nudge without solving the
                board for you. Completing levels earns additional hints.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5">
              <div className="flex items-center gap-2.5 mb-2">
                <Hash className="h-5 w-5 text-[#0088FF]" />
                <h3 className="font-display text-base font-bold text-[#0D1B3E] dark:text-white">
                  Grid &amp; Sightlines (#)
                </h3>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Overlays subtle dashed row and column guide lines across active
                cells so you never misjudge alignment across empty grey dots. On
                desktop, hovering over an arrow with Sightlines active also
                projects a dotted ray straight out from its tip.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5">
              <div className="flex items-center gap-2.5 mb-2">
                <Search className="h-5 w-5 text-[#0088FF]" />
                <h3 className="font-display text-base font-bold text-[#0D1B3E] dark:text-white">
                  Magnifier Loupe
                </h3>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Displays a floating 2.2× circular zoom lens offset cleanly from
                your finger or pointer. This makes tiny two-cell hooks inside
                20×20 Heart, Leaf, and Star silhouettes effortless to inspect.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5">
              <div className="flex items-center gap-2.5 mb-2">
                <ZoomIn className="h-5 w-5 text-[#0088FF]" />
                <h3 className="font-display text-base font-bold text-[#0D1B3E] dark:text-white">
                  Zoom &amp; Pan
                </h3>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Use the quick Zoom toggle button, pinch with two fingers on
                touchscreens, or scroll with your mouse wheel to zoom up to
                260%. While zoomed in, drag smoothly across the board to pan.
              </p>
            </div>
          </div>
        </section>

        {/* Campaign vs Shape Studio */}
        <section className="space-y-4">
          <h2 className="font-display text-2xl font-bold text-[#0D1B3E] dark:text-white">
            04. Campaign Levels vs. Shape Studio
          </h2>
          <p className="text-[15.5px] leading-7 text-slate-700 dark:text-slate-300">
            <strong>Campaign Levels</strong> introduce mechanics progressively—starting
            with compact 5×5 Easy grids and building up to dense Heart, Leaf,
            Butterfly, Rocket, and Master silhouettes. Every campaign level is
            seeded deterministically, meaning Level 15 is always the same
            carefully tuned Hard Heart puzzle whenever you replay it.
          </p>
          <p className="text-[15.5px] leading-7 text-slate-700 dark:text-slate-300">
            <strong>Shape Studio</strong> lets you pick any of our 16 shapes at
            your preferred difficulty (Easy, Normal, Hard, or Master) and
            generate a brand-new, freshly packed solvable layout on demand.
          </p>
        </section>

        {/* Keyboard Shortcuts Table */}
        <section className="space-y-4">
          <h2 className="font-display text-2xl font-bold text-[#0D1B3E] dark:text-white">
            05. Desktop Keyboard Shortcuts
          </h2>
          <div className="overflow-hidden rounded-2xl border border-slate-200/80 dark:border-slate-800">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-[#111C33] text-slate-600 dark:text-slate-300 border-b border-slate-200/80 dark:border-slate-800">
                <tr>
                  <th className="py-3 px-4 font-semibold w-28">Key</th>
                  <th className="py-3 px-4 font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {SHORTCUTS.map((row) => (
                  <tr key={row.key}>
                    <td className="py-3 px-4 font-mono font-semibold text-[#0088FF] whitespace-nowrap">
                      {row.key}
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300">
                      {row.action}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* CTA Bar */}
        <div className="pt-4 flex flex-wrap items-center gap-4 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={onPlayNow}
            className="h-12 px-6 rounded-full bg-[#0088FF] hover:bg-[#0077E6] text-white font-display text-sm font-bold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Play className="h-4 w-4 fill-current" />
            Start Playing Now
          </button>
          <a
            href="/tips"
            onClick={(e) => handleLink(e, '/tips')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0088FF] hover:underline"
          >
            Explore Puzzle Tips &amp; Strategies
            <ArrowRight className="h-4 w-4" />
          </a>
        </div>
      </div>
    </main>
  );
};
