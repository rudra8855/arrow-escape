import React from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { AdConsentChoice } from '../monetization/config';

interface ConsentBannerProps {
  onSelectConsent: (choice: AdConsentChoice) => void;
  onOpenPrivacyPolicy: () => void;
}

export const ConsentBanner: React.FC<ConsentBannerProps> = ({
  onSelectConsent,
  onOpenPrivacyPolicy,
}) => {
  return (
    <div
      role="region"
      aria-label="Privacy and ad preferences"
      className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-3xl rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/98 dark:bg-[#111C33]/98 backdrop-blur-md p-4 sm:p-5 shadow-[0_20px_50px_-14px_rgba(13,27,62,0.28)]"
    >
      <div className="flex items-start gap-3.5">
        <div className="h-9 w-9 shrink-0 rounded-xl bg-[#0088FF]/10 text-[#0088FF] flex items-center justify-center mt-0.5">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm sm:text-base font-bold text-[#0D1B3E] dark:text-white">
              Your Privacy &amp; Ad Choices
            </h2>
            <button
              type="button"
              onClick={() => onSelectConsent('essential_only')}
              aria-label="Use essential storage only"
              className="h-7 w-7 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Arrow Escape stores puzzle progress locally and optionally syncs your
            account with Google Sign-In. Choose whether optional ad services may
            load after program approval. You can update this anytime in Account
            or{' '}
            <button
              type="button"
              onClick={onOpenPrivacyPolicy}
              className="text-[#0088FF] font-semibold hover:underline cursor-pointer"
            >
              Privacy Policy
            </button>
            .
          </p>
          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onSelectConsent('personalized')}
              className="h-9 px-4 rounded-full bg-[#0088FF] hover:bg-[#0077E6] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              Accept Standard Ads
            </button>
            <button
              type="button"
              onClick={() => onSelectConsent('non_personalized')}
              className="h-9 px-4 rounded-full border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-[#0D1B3E] dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              Non-Personalized Only
            </button>
            <button
              type="button"
              onClick={() => onSelectConsent('essential_only')}
              className="h-9 px-3.5 rounded-full text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              Essential Only (No Ads)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
