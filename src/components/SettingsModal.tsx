import React from 'react';
import { motion } from 'motion/react';
import {
  Hash,
  Moon,
  RotateCcw,
  Search,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { GameSettings } from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onRestartLevel?: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onUpdateSettings,
  onRestartLevel,
  onClose,
}) => {
  const rows: {
    key: keyof GameSettings;
    label: string;
    description: string;
    icon: React.ReactNode;
    checked: boolean;
  }[] = [
    {
      key: 'soundEnabled',
      label: 'Sound Effects',
      description: 'Tactile audio cues for escapes and bumps',
      icon: settings.soundEnabled ? (
        <Volume2 className="h-5 w-5 text-[#0088FF]" />
      ) : (
        <VolumeX className="h-5 w-5 text-slate-400" />
      ),
      checked: settings.soundEnabled,
    },
    {
      key: 'voiceCongratsEnabled',
      label: 'Victory Voice',
      description: 'Cheerful congratulatory voice when clearing levels',
      icon: (
        <Sparkles
          className={`h-5 w-5 ${
            settings.voiceCongratsEnabled ? 'text-[#0088FF]' : 'text-slate-400'
          }`}
        />
      ),
      checked: settings.voiceCongratsEnabled,
    },
    {
      key: 'darkMode',
      label: 'Dark Canvas',
      description: 'Switch to midnight slate board surface',
      icon: settings.darkMode ? (
        <Moon className="h-5 w-5 text-[#0088FF]" />
      ) : (
        <Sun className="h-5 w-5 text-amber-500" />
      ),
      checked: settings.darkMode,
    },
    {
      key: 'showGuides',
      label: 'Grid & Sightlines',
      description: 'Show guide lines and ray paths on hover',
      icon: <Hash className="h-5 w-5 text-[#0088FF]" />,
      checked: settings.showGuides,
    },
    {
      key: 'magnifierEnabled',
      label: 'Magnifier Loupe',
      description: 'Zoom lens near pointer for dense puzzles',
      icon: <Search className="h-5 w-5 text-[#0088FF]" />,
      checked: settings.magnifierEnabled,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 backdrop-blur-xs px-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#111C33] p-6 shadow-[0_24px_64px_-16px_rgba(13,27,62,0.28)] border border-slate-100 dark:border-slate-800"
      >
        <div className="flex items-center justify-between mb-5">
          <h2
            id="settings-title"
            className="font-display text-xl font-bold text-[#0D1B3E] dark:text-slate-100"
          >
            Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="h-10 w-10 rounded-full flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {rows.map((row) => (
            <div
              key={row.key}
              className="flex items-center justify-between gap-4 py-3.5 first:pt-1"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="shrink-0">{row.icon}</div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#0D1B3E] dark:text-slate-100">
                    {row.label}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {row.description}
                  </div>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={row.checked}
                aria-label={row.label}
                onClick={() => onUpdateSettings({ [row.key]: !row.checked })}
                className={`relative shrink-0 h-7 w-12 rounded-full transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0088FF] ${
                  row.checked
                    ? 'bg-[#0088FF]'
                    : 'bg-slate-200 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-150 ${
                    row.checked ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          ))}
        </div>

        {onRestartLevel && (
          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                onRestartLevel();
                onClose();
              }}
              className="w-full h-11 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 text-[#0D1B3E] dark:text-slate-100 font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="h-4 w-4" />
              Restart Current Puzzle
            </button>
          </div>
        )}
      </motion.div>
    </div>
  );
};
