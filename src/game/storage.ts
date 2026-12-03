import { GameSettings, PlayerProgress } from './types';

const PROGRESS_KEY = 'arrow_escape_progress_v1';
const SETTINGS_KEY = 'arrow_escape_settings_v1';

export const DEFAULT_PROGRESS: PlayerProgress = {
  currentLevel: 1,
  completedLevels: [],
  totalArrowsCleared: 0,
  hintsRemaining: 5,
  bestStreak: 0,
};

export const DEFAULT_SETTINGS: GameSettings = {
  soundEnabled: true,
  voiceCongratsEnabled: true,
  darkMode: false,
  showGuides: false,
  magnifierEnabled: false,
};

export function loadProgress(): PlayerProgress {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return { ...DEFAULT_PROGRESS };
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    return {
      currentLevel: Math.max(1, Number(parsed.currentLevel) || 1),
      completedLevels: Array.isArray(parsed.completedLevels)
        ? parsed.completedLevels.filter((n): n is number => typeof n === 'number')
        : [],
      totalArrowsCleared: Math.max(0, Number(parsed.totalArrowsCleared) || 0),
      hintsRemaining:
        typeof parsed.hintsRemaining === 'number'
          ? Math.max(0, parsed.hintsRemaining)
          : DEFAULT_PROGRESS.hintsRemaining,
      bestStreak: Math.max(0, Number(parsed.bestStreak) || 0),
    };
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
}

export function saveProgress(progress: PlayerProgress): void {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      soundEnabled: parsed.soundEnabled ?? DEFAULT_SETTINGS.soundEnabled,
      voiceCongratsEnabled:
        parsed.voiceCongratsEnabled ?? DEFAULT_SETTINGS.voiceCongratsEnabled,
      darkMode: parsed.darkMode ?? DEFAULT_SETTINGS.darkMode,
      showGuides: parsed.showGuides ?? DEFAULT_SETTINGS.showGuides,
      magnifierEnabled: parsed.magnifierEnabled ?? DEFAULT_SETTINGS.magnifierEnabled,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}
