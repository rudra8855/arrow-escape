import React, { useState } from 'react';
import { Menu, Play, Settings, Shield, ShoppingBag, User, X } from 'lucide-react';
import { SiteRoute } from '../content/siteData';

interface SiteLayoutProps {
  currentRoute: SiteRoute;
  currentLevel: number;
  coins?: number;
  isSignedIn?: boolean;
  isAdmin?: boolean;
  onNavigate: (path: string) => void;
  onPlayNow: () => void;
  onOpenSettings?: () => void;
  onOpenStore?: () => void;
  onOpenAccount?: () => void;
  onOpenAdmin?: () => void;
  children: React.ReactNode;
}

const PRIMARY_NAV: { label: string; path: string; match: SiteRoute[] }[] = [
  { label: 'Play', path: '/', match: ['home'] },
  { label: 'How to Play', path: '/how-to-play', match: ['how-to-play'] },
  { label: 'Tips', path: '/tips', match: ['tips', 'tip-article'] },
  { label: 'FAQ', path: '/faq', match: ['faq'] },
  { label: 'About', path: '/about', match: ['about'] },
];

export const SiteLayout: React.FC<SiteLayoutProps> = ({
  currentRoute,
  currentLevel,
  isSignedIn = false,
  isAdmin = false,
  onNavigate,
  onPlayNow,
  onOpenSettings,
  onOpenStore,
  onOpenAccount,
  onOpenAdmin,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLinkClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    path: string
  ) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    setMobileMenuOpen(false);
    onNavigate(path);
  };

  return (
    <div className="min-h-dvh flex flex-col bg-white dark:bg-[#0B1220] text-[#0D1B3E] dark:text-slate-100 transition-colors">
      {/* Three-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#0B1220]/95 backdrop-blur-xs border-b border-slate-100 dark:border-slate-800/80">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="/"
            onClick={(e) => handleLinkClick(e, '/')}
            className="font-display text-lg font-extrabold tracking-tight text-[#0D1B3E] dark:text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0088FF] rounded-sm"
          >
            Arrow Escape
          </a>

          {/* Zone 2: 5 Concise Single-Line Nav Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-semibold text-slate-600 dark:text-slate-400"
          >
            {PRIMARY_NAV.map((item) => {
              const active = item.match.includes(currentRoute);
              return (
                <a
                  key={item.path}
                  href={item.path}
                  onClick={(e) => handleLinkClick(e, item.path)}
                  aria-current={active ? 'page' : undefined}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    active
                      ? 'text-[#0088FF] border-[#0088FF]'
                      : 'border-transparent hover:text-[#0D1B3E] dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          {/* Zone 3: Compact Actions (+ Mobile Menu Toggle) */}
          <div className="flex items-center gap-1.5 shrink-0">
            {onOpenStore && (
              <button
                type="button"
                onClick={onOpenStore}
                aria-label="Open Premium Store"
                title="Store & Skins"
                className="h-9 w-9 rounded-full flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-[#0088FF] hover:bg-[#0088FF]/10 transition-colors cursor-pointer"
              >
                <ShoppingBag className="h-4 w-4" strokeWidth={2.1} />
              </button>
            )}

            {onOpenAccount && (
              <button
                type="button"
                onClick={onOpenAccount}
                aria-label={isSignedIn ? 'Open Player Account' : 'Sign In or Guest Profile'}
                title={isSignedIn ? 'Account & Cloud Sync' : 'Guest Profile / Sign In'}
                className={`h-9 w-9 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                  isSignedIn
                    ? 'text-[#0088FF] bg-[#0088FF]/10'
                    : 'text-slate-600 dark:text-slate-300 hover:text-[#0088FF] hover:bg-[#0088FF]/10'
                }`}
              >
                <User className="h-4 w-4" strokeWidth={2.1} />
              </button>
            )}

            {isAdmin && onOpenAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                aria-label="Open Admin Dashboard"
                title="Admin Dashboard"
                className="h-9 w-9 rounded-full flex items-center justify-center text-[#0D1B3E] dark:text-amber-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Shield className="h-4 w-4" strokeWidth={2.1} />
              </button>
            )}

            {currentRoute === 'home' && onOpenSettings ? (
              <button
                type="button"
                onClick={onOpenSettings}
                aria-label="Game settings"
                className="h-9 w-9 rounded-full flex items-center justify-center text-[#0088FF] hover:bg-[#0088FF]/10 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0088FF]"
              >
                <Settings className="h-5 w-5" strokeWidth={2.1} />
              </button>
            ) : (
              <button
                type="button"
                onClick={onPlayNow}
                className="h-9 px-4 rounded-full bg-[#0088FF] hover:bg-[#0077E6] text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0088FF]"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Play Level {currentLevel}
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="md:hidden h-10 w-10 rounded-full flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="md:hidden border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-[#0B1220] px-5 py-4"
          >
            <div className="grid grid-cols-2 gap-2 text-sm font-semibold">
              {[
                { label: 'Home & Game', path: '/' },
                { label: 'How to Play', path: '/how-to-play' },
                { label: 'Tips & Strategies', path: '/tips' },
                { label: 'FAQ', path: '/faq' },
                { label: 'About Us', path: '/about' },
                { label: 'Contact Us', path: '/contact' },
                { label: 'Privacy Policy', path: '/privacy-policy' },
                { label: 'Terms & Conditions', path: '/terms' },
              ].map((link) => (
                <a
                  key={link.path}
                  href={link.path}
                  onClick={(e) => handleLinkClick(e, link.path)}
                  className="px-3 py-2.5 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors"
                >
                  {link.label}
                </a>
              ))}
            </div>
          </nav>
        )}
      </header>

      {/* Main Content */}
      <div className="flex-1">{children}</div>

      {/* Professional Structured Footer */}
      <footer className="border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/60 dark:bg-[#090F1B] mt-14">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 py-12">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-12 gap-8 pb-10 border-b border-slate-200/70 dark:border-slate-800">
            <div className="md:col-span-5">
              <a
                href="/"
                onClick={(e) => handleLinkClick(e, '/')}
                className="font-display text-lg font-extrabold tracking-tight text-[#0D1B3E] dark:text-white"
              >
                Arrow Escape
              </a>
              <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-sm">
                A calm, geometric arrow-unblocking logic puzzle built for modern
                web and mobile browsers. Every puzzle is mathematically verified
                to be solvable without deadlocks.
              </p>
            </div>

            <div className="md:col-span-3">
              <h2 className="text-sm font-bold text-[#0D1B3E] dark:text-slate-200 mb-3">
                Game & Guides
              </h2>
              <ul className="space-y-2.5 text-sm text-slate-600 dark:text-slate-400">
                <li>
                  <a
                    href="/"
                    onClick={(e) => handleLinkClick(e, '/')}
                    className="hover:text-[#0088FF] transition-colors"
                  >
                    Play Arrow Escape
                  </a>
                </li>
                <li>
                  <a
                    href="/how-to-play"
                    onClick={(e) => handleLinkClick(e, '/how-to-play')}
                    className="hover:text-[#0088FF] transition-colors"
                  >
                    How to Play
                  </a>
                </li>
                <li>
                  <a
                    href="/tips"
                    onClick={(e) => handleLinkClick(e, '/tips')}
                    className="hover:text-[#0088FF] transition-colors"
                  >
                    Puzzle Tips & Strategies
                  </a>
                </li>
                <li>
                  <a
                    href="/faq"
                    onClick={(e) => handleLinkClick(e, '/faq')}
                    className="hover:text-[#0088FF] transition-colors"
                  >
                    Frequently Asked Questions
                  </a>
                </li>
              </ul>
            </div>

            <div className="md:col-span-4">
              <h2 className="text-sm font-bold text-[#0D1B3E] dark:text-slate-200 mb-3">
                Information & Legal
              </h2>
              <ul className="space-y-2.5 text-sm text-slate-600 dark:text-slate-400">
                <li>
                  <a
                    href="/about"
                    onClick={(e) => handleLinkClick(e, '/about')}
                    className="hover:text-[#0088FF] transition-colors"
                  >
                    About Us
                  </a>
                </li>
                <li>
                  <a
                    href="/contact"
                    onClick={(e) => handleLinkClick(e, '/contact')}
                    className="hover:text-[#0088FF] transition-colors"
                  >
                    Contact Us
                  </a>
                </li>
                <li>
                  <a
                    href="/privacy-policy"
                    onClick={(e) => handleLinkClick(e, '/privacy-policy')}
                    className="hover:text-[#0088FF] transition-colors"
                  >
                    Privacy Policy
                  </a>
                </li>
                <li>
                  <a
                    href="/terms"
                    onClick={(e) => handleLinkClick(e, '/terms')}
                    className="hover:text-[#0088FF] transition-colors"
                  >
                    Terms and Conditions
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <p>© {new Date().getFullYear()} Arrow Escape. All rights reserved.</p>
            <p>arrow-escape-3133.ai.studio</p>
          </div>
        </div>
      </footer>
    </div>
  );
};
