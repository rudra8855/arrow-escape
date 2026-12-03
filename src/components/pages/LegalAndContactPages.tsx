import React, { useState } from 'react';
import { Check, Trash2 } from 'lucide-react';
import { SITE_URL } from '../../content/siteData';

interface LegalPageProps {
  onNavigate: (path: string) => void;
  onResetLocalData?: () => void;
}

export const PrivacyPolicyPage: React.FC<LegalPageProps> = ({
  onNavigate,
  onResetLocalData,
}) => {
  const [cleared, setCleared] = useState(false);

  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(path);
  };

  const handleClear = () => {
    if (onResetLocalData) {
      onResetLocalData();
      setCleared(true);
    }
  };

  return (
    <main className="max-w-3xl mx-auto px-5 sm:px-8 py-10 sm:py-14">
      <header className="mb-9">
        <p className="text-sm font-semibold text-[#0088FF] mb-2">Legal</p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0D1B3E] dark:text-white mb-3">
          Privacy Policy
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Last updated: December 2, 2026 · Applies to {SITE_URL}
        </p>
      </header>

      <article className="space-y-8 text-[15px] leading-7 text-slate-700 dark:text-slate-300">
        <section>
          <h2 className="font-display text-xl font-bold text-[#0D1B3E] dark:text-white mb-2.5">
            1. Overview
          </h2>
          <p>
            Arrow Escape (accessible at{' '}
            <span className="font-medium text-[#0D1B3E] dark:text-slate-100">
              {SITE_URL}
            </span>
            ) respects your privacy. This Privacy Policy explains what
            information is stored when you play Arrow Escape or browse our
            guides, how cookies and third-party advertising services operate if
            enabled, and how you can control or remove your data at any time.
          </p>
        </section>

        <section>
          <h2 className="font-display text-xl font-bold text-[#0D1B3E] dark:text-white mb-2.5">
            2. Information Stored Locally on Your Device
          </h2>
          <p className="mb-3">
            Arrow Escape does not require you to create an account or submit
            personal details in order to play. To preserve your progress between
            visits, the website saves the following gameplay data strictly
            inside your browser’s local storage (<code>localStorage</code>):
          </p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>Current unlocked level and list of completed campaign levels.</li>
            <li>Total arrows cleared, best chain streak, and remaining hint balance.</li>
            <li>
              Display and audio preferences, including Dark Canvas mode, Sound
              Effects, Grid Sightlines, and Magnifier Loupe toggles.
            </li>
          </ul>
          <p className="mt-3">
            This local data remains on your own device and is not sold or shared
            with data brokers.
          </p>
        </section>

        <section>
          <h2 className="font-display text-xl font-bold text-[#0D1B3E] dark:text-white mb-2.5">
            3. Information You Voluntarily Submit
          </h2>
          <p>
            If you choose to reach out through our{' '}
            <a
              href="/contact"
              onClick={(e) => handleLink(e, '/contact')}
              className="text-[#0088FF] font-semibold hover:underline"
            >
              Contact Us
            </a>{' '}
            page, we only use the details you choose to include (such as your
            name, email address, and message) to respond to your inquiry or
            investigate a reported bug. Please avoid submitting sensitive
            financial or personal identification numbers.
          </p>
        </section>

        <section>
          <h2 className="font-display text-xl font-bold text-[#0D1B3E] dark:text-white mb-2.5">
            4. Cookies, Web Fonts, and Third-Party Advertising (Google AdSense)
          </h2>
          <p className="mb-3">
            Our website uses Google Fonts to render typography clearly across
            devices. In addition, Arrow Escape may participate in Google AdSense
            or Google H5 Games Ads to support free access to the game. When
            advertising is active on this site:
          </p>
          <ul className="list-disc pl-5 space-y-2">
            <li>
              Third-party vendors, including Google, use cookies to serve ads
              based on a user’s prior visits to this website or other websites.
            </li>
            <li>
              Google’s use of advertising cookies enables Google and its
              partners to serve ads to users based on their visit to Arrow
              Escape and/or other sites on the Internet.
            </li>
            <li>
              Users may opt out of personalized advertising at any time by
              visiting{' '}
              <a
                href="https://adssettings.google.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#0088FF] font-semibold hover:underline"
              >
                Google Ads Settings
              </a>{' '}
              or reviewing{' '}
              <a
                href="https://policies.google.com/technologies/ads"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#0088FF] font-semibold hover:underline"
              >
                Google’s Advertising Privacy &amp; Terms
              </a>
              .
            </li>
          </ul>
          <p className="mt-3">
            You can also disable or clear cookies directly through your browser
            settings. Disabling cookies will not stop you from playing Arrow
            Escape.
          </p>
        </section>

        <section>
          <h2 className="font-display text-xl font-bold text-[#0D1B3E] dark:text-white mb-2.5">
            5. Children’s Privacy
          </h2>
          <p>
            Arrow Escape is a general-audience logic puzzle and does not
            knowingly collect personally identifiable information from children
            under the age of 13. If you believe a child has submitted personal
            contact details through our site, please contact us so we can
            promptly remove the message.
          </p>
        </section>

        <section>
          <h2 className="font-display text-xl font-bold text-[#0D1B3E] dark:text-white mb-2.5">
            6. Managing or Deleting Your Local Game Data
          </h2>
          <p className="mb-4">
            You can reset your locally saved progress and preferences at any
            time by clearing site data in your browser or by using the reset
            control below.
          </p>

          {onResetLocalData && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#111C33] p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-sm font-bold text-[#0D1B3E] dark:text-white">
                  Clear Saved Browser Progress
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Removes local level progress, stats, and preferences from this
                  browser.
                </p>
              </div>
              {cleared ? (
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                  <Check className="h-4 w-4" />
                  Local data cleared
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleClear}
                  className="h-10 px-4 rounded-xl border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear Local Data
                </button>
              )}
            </div>
          )}
        </section>

        <section>
          <h2 className="font-display text-xl font-bold text-[#0D1B3E] dark:text-white mb-2.5">
            7. Policy Updates &amp; Contact
          </h2>
          <p>
            We may update this Privacy Policy periodically to reflect new
            features or regulatory requirements. The revised date at the top of
            this page indicates when changes take effect. For privacy questions,
            please visit our{' '}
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
      </article>
    </main>
  );
};

export const TermsPage: React.FC<LegalPageProps> = ({ onNavigate }) => {
  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <main className="max-w-3xl mx-auto px-5 sm:px-8 py-10 sm:py-14">
      <header className="mb-9">
        <p className="text-sm font-semibold text-[#0088FF] mb-2">Legal</p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0D1B3E] dark:text-white mb-3">
          Terms and Conditions
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Last updated: December 2, 2026 · Applies to {SITE_URL}
        </p>
      </header>

      <article className="space-y-8 text-[15px] leading-7 text-slate-700 dark:text-slate-300">
        <section>
          <h2 className="font-display text-xl font-bold text-[#0D1B3E] dark:text-white mb-2.5">
            1. Acceptance of Terms
          </h2>
          <p>
            By accessing or playing Arrow Escape at{' '}
            <span className="font-medium text-[#0D1B3E] dark:text-slate-100">
              {SITE_URL}
            </span>
            , you agree to be bound by these Terms and Conditions and our{' '}
            <a
              href="/privacy-policy"
              onClick={(e) => handleLink(e, '/privacy-policy')}
              className="text-[#0088FF] font-semibold hover:underline"
            >
              Privacy Policy
            </a>
            . If you do not agree with any part of these terms, please
            discontinue using the website.
          </p>
        </section>

        <section>
          <h2 className="font-display text-xl font-bold text-[#0D1B3E] dark:text-white mb-2.5">
            2. Permitted Personal Use
          </h2>
          <p>
            Arrow Escape is provided for personal, non-commercial entertainment
            and puzzle-solving enjoyment. You agree not to reverse engineer,
            disrupt, overload, or scrape the website using automated scripts,
            nor misrepresent or redistribute the game’s original source code,
            branding, or written guides as your own.
          </p>
        </section>

        <section>
          <h2 className="font-display text-xl font-bold text-[#0D1B3E] dark:text-white mb-2.5">
            3. Intellectual Property
          </h2>
          <p>
            All original game mechanics implementations, visual designs,
            silhouette generator configurations, sound synthesis code, written
            guides, and strategy articles published on Arrow Escape belong to
            the Arrow Escape website publisher unless otherwise credited.
          </p>
        </section>

        <section>
          <h2 className="font-display text-xl font-bold text-[#0D1B3E] dark:text-white mb-2.5">
            4. Service Availability and Updates
          </h2>
          <p>
            We strive to keep Arrow Escape reliable and responsive across modern
            browsers, but we may update levels, add new silhouettes, refine
            controls, or perform maintenance without prior notice. Because
            gameplay progress is stored locally in your browser, clearing your
            browser cache or switching devices may reset local progress.
          </p>
        </section>

        <section>
          <h2 className="font-display text-xl font-bold text-[#0D1B3E] dark:text-white mb-2.5">
            5. Third-Party Links and Advertising
          </h2>
          <p>
            This website may contain links to external resources (such as Google
            Privacy &amp; Terms pages) or display third-party advertisements to
            keep gameplay free. We are not responsible for the content,
            policies, or practices of external third-party websites.
          </p>
        </section>

        <section>
          <h2 className="font-display text-xl font-bold text-[#0D1B3E] dark:text-white mb-2.5">
            6. Disclaimer of Warranties &amp; Limitation of Liability
          </h2>
          <p>
            Arrow Escape is provided on an &ldquo;as is&rdquo; and &ldquo;as
            available&rdquo; basis without warranties of any kind, whether
            express or implied. To the fullest extent permitted by applicable
            law, Arrow Escape shall not be liable for any indirect, incidental,
            or consequential damages arising from your use of or inability to
            access the website.
          </p>
        </section>

        <section>
          <h2 className="font-display text-xl font-bold text-[#0D1B3E] dark:text-white mb-2.5">
            7. Contact Information
          </h2>
          <p>
            Questions regarding these Terms and Conditions can be sent through
            our{' '}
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
      </article>
    </main>
  );
};

export const ContactPage: React.FC<LegalPageProps> = ({ onNavigate }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('Gameplay Feedback');
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(path);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedMessage = message.trim();

    if (trimmedName.length < 2) {
      setError('Please enter your name (at least 2 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (trimmedMessage.length < 10) {
      setError('Please write a message of at least 10 characters so we can help.');
      return;
    }

    setError(null);
    setSubmitted(true);
  };

  const resetForm = () => {
    setName('');
    setEmail('');
    setTopic('Gameplay Feedback');
    setMessage('');
    setError(null);
    setSubmitted(false);
  };

  return (
    <main className="max-w-4xl mx-auto px-5 sm:px-8 py-10 sm:py-14">
      <header className="max-w-2xl mb-10">
        <p className="text-sm font-semibold text-[#0088FF] mb-2">Support</p>
        <h1
          className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0D1B3E] dark:text-white leading-tight mb-4"
          style={{ textWrap: 'balance' }}
        >
          Contact Us
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-400 leading-relaxed">
          Have a suggestion for a new puzzle silhouette, noticed a display issue
          on your device, or have a privacy or policy question? Send us a note
          below.
        </p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
        <div className="md:col-span-7">
          {submitted ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#111C33] p-7">
              <div className="h-11 w-11 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-4">
                <Check className="h-5 w-5" strokeWidth={2.5} />
              </div>
              <h2 className="font-display text-xl font-bold text-[#0D1B3E] dark:text-white mb-2">
                Message Recorded
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-5">
                Thank you, {name.trim()}. Your{' '}
                <span className="font-semibold">{topic}</span> note has been
                formatted and received in this session. We appreciate your
                feedback on Arrow Escape.
              </p>
              <button
                type="button"
                onClick={resetForm}
                className="h-10 px-5 rounded-full bg-[#0088FF] hover:bg-[#0077E6] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                Send Another Message
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              noValidate
              className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111C33]/70 p-6 sm:p-7 space-y-5"
            >
              <div>
                <label
                  htmlFor="contact-name"
                  className="block text-sm font-semibold text-[#0D1B3E] dark:text-slate-200 mb-1.5"
                >
                  Your Name
                </label>
                <input
                  id="contact-name"
                  type="text"
                  required
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220] text-sm text-[#0D1B3E] dark:text-white focus:outline-none focus:border-[#0088FF]"
                />
              </div>

              <div>
                <label
                  htmlFor="contact-email"
                  className="block text-sm font-semibold text-[#0D1B3E] dark:text-slate-200 mb-1.5"
                >
                  Email Address
                </label>
                <input
                  id="contact-email"
                  type="email"
                  required
                  maxLength={120}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220] text-sm text-[#0D1B3E] dark:text-white focus:outline-none focus:border-[#0088FF]"
                />
              </div>

              <div>
                <label
                  htmlFor="contact-topic"
                  className="block text-sm font-semibold text-[#0D1B3E] dark:text-slate-200 mb-1.5"
                >
                  Topic
                </label>
                <select
                  id="contact-topic"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220] text-sm text-[#0D1B3E] dark:text-white focus:outline-none focus:border-[#0088FF]"
                >
                  <option value="Gameplay Feedback">Gameplay Feedback</option>
                  <option value="Bug Report">Bug or Display Report</option>
                  <option value="New Shape Idea">New Puzzle Shape Idea</option>
                  <option value="Privacy or Legal">Privacy or Legal Inquiry</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="contact-message"
                  className="block text-sm font-semibold text-[#0D1B3E] dark:text-slate-200 mb-1.5"
                >
                  Message
                </label>
                <textarea
                  id="contact-message"
                  rows={5}
                  required
                  maxLength={1500}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share details such as the level number, shape name, or browser you are using..."
                  className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220] text-sm text-[#0D1B3E] dark:text-white focus:outline-none focus:border-[#0088FF] resize-y"
                />
              </div>

              {error && (
                <p
                  role="alert"
                  className="text-sm font-medium text-red-600 dark:text-red-400"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                className="h-12 px-6 rounded-full bg-[#0088FF] hover:bg-[#0077E6] text-white font-display text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
              >
                Send Message
              </button>
            </form>
          )}
        </div>

        <aside className="md:col-span-5 space-y-6 text-sm text-slate-600 dark:text-slate-400">
          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#111C33]/60 p-6 space-y-3">
            <h2 className="font-display text-base font-bold text-[#0D1B3E] dark:text-white">
              Helpful Details for Bug Reports
            </h2>
            <p className="leading-relaxed">
              If you are reporting a visual or touch-control issue, including
              your browser name (such as Chrome, Safari, or Firefox), device
              type, and the level number or Shape Studio silhouette helps us
              reproduce it quickly.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 space-y-2.5">
            <h2 className="font-display text-base font-bold text-[#0D1B3E] dark:text-white">
              Quick Resources
            </h2>
            <p className="leading-relaxed">
              Looking for immediate help with game controls, keyboard shortcuts,
              or local progress saving? Check our{' '}
              <a
                href="/faq"
                onClick={(e) => handleLink(e, '/faq')}
                className="text-[#0088FF] font-semibold hover:underline"
              >
                FAQ
              </a>{' '}
              or{' '}
              <a
                href="/how-to-play"
                onClick={(e) => handleLink(e, '/how-to-play')}
                className="text-[#0088FF] font-semibold hover:underline"
              >
                How to Play
              </a>{' '}
              pages.
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 pt-1">
              Official website: {SITE_URL}
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
};
