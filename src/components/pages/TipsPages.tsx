import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Play } from 'lucide-react';
import { STRATEGY_ARTICLES, StrategyArticle } from '../../content/siteData';

interface TipsIndexPageProps {
  onNavigate: (path: string) => void;
}

export const TipsIndexPage: React.FC<TipsIndexPageProps> = ({ onNavigate }) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  const categories = useMemo(() => {
    const unique = Array.from(new Set(STRATEGY_ARTICLES.map((a) => a.category)));
    return ['All', ...unique];
  }, []);

  const filtered = useMemo(
    () =>
      selectedCategory === 'All'
        ? STRATEGY_ARTICLES
        : STRATEGY_ARTICLES.filter((a) => a.category === selectedCategory),
    [selectedCategory]
  );

  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <main className="max-w-4xl mx-auto px-5 sm:px-8 py-10 sm:py-14">
      <header className="max-w-2xl mb-8">
        <p className="text-sm font-semibold text-[#0088FF] mb-2">
          Strategy Library
        </p>
        <h1
          className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0D1B3E] dark:text-white leading-tight mb-4"
          style={{ textWrap: 'balance' }}
        >
          Puzzle Tips &amp; Strategies
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-400 leading-relaxed">
          Practical guides written specifically for Arrow Escape mechanics—from
          opening dense outer layers safely to tracing multi-step dependency
          chains inside intricate Heart and Leaf silhouettes.
        </p>
      </header>

      {/* Functional Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#111C33] w-fit mb-8">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              selectedCategory === cat
                ? 'bg-white dark:bg-slate-800 text-[#0088FF] shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-[#0D1B3E] dark:hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Article List */}
      <div className="divide-y divide-slate-100 dark:divide-slate-800/80 border-t border-b border-slate-100 dark:border-slate-800/80">
        {filtered.map((article) => (
          <article key={article.slug} className="py-7 first:pt-6 last:pb-6">
            <a
              href={`/tips/${article.slug}`}
              onClick={(e) => handleLink(e, `/tips/${article.slug}`)}
              className="group block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0088FF] rounded-lg"
            >
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                <span className="text-[#0088FF] font-semibold">
                  {article.category}
                </span>
                <span aria-hidden="true">·</span>
                <span>{article.readMinutes} min read</span>
                <span aria-hidden="true">·</span>
                <span>{article.publishedDate}</span>
              </div>

              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0D1B3E] dark:text-white group-hover:text-[#0088FF] transition-colors mb-2">
                {article.title}
              </h2>

              <p className="text-sm sm:text-[15px] text-slate-600 dark:text-slate-400 leading-relaxed max-w-2xl mb-3">
                {article.summary}
              </p>

              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0088FF]">
                Read full strategy
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </span>
            </a>
          </article>
        ))}
      </div>
    </main>
  );
};

interface TipArticlePageProps {
  article: StrategyArticle;
  onNavigate: (path: string) => void;
  onPlayNow: () => void;
}

export const TipArticlePage: React.FC<TipArticlePageProps> = ({
  article,
  onNavigate,
  onPlayNow,
}) => {
  const currentIdx = STRATEGY_ARTICLES.findIndex((a) => a.slug === article.slug);
  const nextArticle =
    STRATEGY_ARTICLES[(currentIdx + 1) % STRATEGY_ARTICLES.length];

  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <main className="max-w-3xl mx-auto px-5 sm:px-8 py-10 sm:py-14">
      <a
        href="/tips"
        onClick={(e) => handleLink(e, '/tips')}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0088FF] hover:underline mb-6"
      >
        <ArrowLeft className="h-4 w-4" />
        All Tips &amp; Strategies
      </a>

      <article>
        <header className="mb-8">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400 mb-3">
            <span className="text-[#0088FF] font-semibold">
              {article.category}
            </span>
            <span aria-hidden="true">·</span>
            <span>{article.readMinutes} min read</span>
            <span aria-hidden="true">·</span>
            <span>{article.publishedDate}</span>
          </div>

          <h1
            className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0D1B3E] dark:text-white leading-tight mb-4"
            style={{ textWrap: 'balance' }}
          >
            {article.title}
          </h1>

          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-400 leading-relaxed">
            {article.summary}
          </p>
        </header>

        {/* Key Takeaway Surface (clean all-around hairline border, zero left-stripe cliché) */}
        <aside className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#111C33] p-5 mb-9">
          <p className="text-xs font-bold text-[#0088FF] mb-1">Key Takeaway</p>
          <p className="text-sm sm:text-[15px] font-medium text-[#0D1B3E] dark:text-slate-200 leading-relaxed">
            {article.keyTakeaway}
          </p>
        </aside>

        {/* Full Paragraphs */}
        <div className="space-y-8 text-[15.5px] leading-7 text-slate-700 dark:text-slate-300">
          {article.sections.map((section) => (
            <section key={section.heading} className="space-y-4">
              <h2 className="font-display text-2xl font-bold text-[#0D1B3E] dark:text-white">
                {section.heading}
              </h2>
              {section.paragraphs.map((para, idx) => (
                <p key={idx}>{para}</p>
              ))}
            </section>
          ))}
        </div>

        {/* Practice & Continue Reading */}
        <footer className="mt-12 pt-8 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <button
            type="button"
            onClick={onPlayNow}
            className="h-12 px-6 rounded-full bg-[#0088FF] hover:bg-[#0077E6] text-white font-display text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap self-start"
          >
            <Play className="h-4 w-4 fill-current" />
            Practice in Arrow Escape
          </button>

          {nextArticle && nextArticle.slug !== article.slug && (
            <a
              href={`/tips/${nextArticle.slug}`}
              onClick={(e) => handleLink(e, `/tips/${nextArticle.slug}`)}
              className="group text-left sm:text-right"
            >
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Next Strategy Guide
              </div>
              <div className="text-sm font-bold text-[#0D1B3E] dark:text-white group-hover:text-[#0088FF] transition-colors inline-flex items-center gap-1 mt-0.5">
                {nextArticle.title}
                <ArrowRight className="h-4 w-4 shrink-0" />
              </div>
            </a>
          )}
        </footer>
      </article>
    </main>
  );
};
