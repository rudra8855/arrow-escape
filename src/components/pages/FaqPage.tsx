import React, { useMemo, useState } from 'react';
import { ChevronDown, Play } from 'lucide-react';
import { FAQ_ITEMS } from '../../content/siteData';

interface FaqPageProps {
  onNavigate: (path: string) => void;
  onPlayNow: () => void;
}

const CATEGORIES = ['All', 'Gameplay', 'Tools & Controls', 'Progress & Access'] as const;

export const FaqPage: React.FC<FaqPageProps> = ({ onNavigate, onPlayNow }) => {
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('All');
  const [openIndices, setOpenIndices] = useState<Set<number>>(
    () => new Set([0, 1, 2, 3])
  );

  const visibleItems = useMemo(
    () =>
      category === 'All'
        ? FAQ_ITEMS
        : FAQ_ITEMS.filter((item) => item.category === category),
    [category]
  );

  const toggleItem = (idx: number) => {
    setOpenIndices((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) {
        next.delete(idx);
      } else {
        next.add(idx);
      }
      return next;
    });
  };

  const expandAll = () => {
    setOpenIndices(new Set(FAQ_ITEMS.map((_, i) => i)));
  };

  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <main className="max-w-4xl mx-auto px-5 sm:px-8 py-10 sm:py-14">
      <header className="max-w-2xl mb-8">
        <p className="text-sm font-semibold text-[#0088FF] mb-2">Help Center</p>
        <h1
          className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0D1B3E] dark:text-white leading-tight mb-4"
          style={{ textWrap: 'balance' }}
        >
          Frequently Asked Questions
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-400 leading-relaxed">
          Clear answers about Arrow Escape rules, guaranteed puzzle
          solvability, assist tools, progress saving, and browser compatibility.
        </p>
      </header>

      {/* Filter Bar + Expand All */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-7">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#111C33]">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                category === cat
                  ? 'bg-white dark:bg-slate-800 text-[#0088FF] shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-[#0D1B3E] dark:hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={expandAll}
          className="text-xs sm:text-sm font-semibold text-[#0088FF] hover:underline cursor-pointer whitespace-nowrap"
        >
          Expand all answers
        </button>
      </div>

      {/* Q&A Accordion */}
      <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-b border-slate-100 dark:border-slate-800 max-w-3xl">
        {visibleItems.map((item) => {
          const globalIdx = FAQ_ITEMS.indexOf(item);
          const isOpen = openIndices.has(globalIdx);
          return (
            <div key={item.question} className="py-4">
              <button
                type="button"
                onClick={() => toggleItem(globalIdx)}
                aria-expanded={isOpen}
                className="w-full flex items-start justify-between gap-4 text-left py-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0088FF] rounded-md"
              >
                <div>
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block mb-1">
                    {item.category}
                  </span>
                  <h2 className="font-display text-base sm:text-lg font-bold text-[#0D1B3E] dark:text-white">
                    {item.question}
                  </h2>
                </div>
                <ChevronDown
                  className={`h-5 w-5 shrink-0 text-slate-400 mt-1 transition-transform duration-150 ${
                    isOpen ? 'rotate-180 text-[#0088FF]' : ''
                  }`}
                />
              </button>

              {isOpen && (
                <p className="mt-2.5 text-sm sm:text-[15px] text-slate-600 dark:text-slate-300 leading-relaxed pr-8">
                  {item.answer}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {/* Bottom Help Callout */}
      <div className="mt-10 max-w-3xl flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#111C33]/70 p-6">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0D1B3E] dark:text-white">
            Still have a question?
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Read the{' '}
            <a
              href="/how-to-play"
              onClick={(e) => handleLink(e, '/how-to-play')}
              className="text-[#0088FF] font-semibold hover:underline"
            >
              How to Play guide
            </a>{' '}
            or reach us directly on the{' '}
            <a
              href="/contact"
              onClick={(e) => handleLink(e, '/contact')}
              className="text-[#0088FF] font-semibold hover:underline"
            >
              Contact Us
            </a>{' '}
            page.
          </p>
        </div>

        <button
          type="button"
          onClick={onPlayNow}
          className="h-11 px-5 rounded-full bg-[#0088FF] hover:bg-[#0077E6] text-white font-display text-sm font-bold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Play className="h-4 w-4 fill-current" />
          Back to Game
        </button>
      </div>
    </main>
  );
};
