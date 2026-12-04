import { ShapeId } from '../game/types';

export type ProductId = 'coins_100' | 'coins_500';
export type AdConsentChoice =
  | 'unset'
  | 'personalized'
  | 'non_personalized'
  | 'essential_only';

export type RewardedPlacement =
  | 'hint'
  | 'extra_life'
  | 'coins_20'
  | 'booster';

export type ArrowSkinId = 'classic' | 'cobalt' | 'emerald' | 'amber' | 'crimson';
export type BoardThemeId = 'paper' | 'blueprint' | 'sage' | 'obsidian';

export interface ProductCatalogItem {
  id: ProductId;
  name: string;
  tagline: string;
  type: 'consumable';
  defaultPriceInr: number;
  coinsGranted: number;
  benefits: string[];
  playSku: string;
}

export interface MonetizationConfig {
  adsEnabledWeb: boolean;
  adsEnabledAndroid: boolean;
  bannerEnabledAndroid: boolean;
  interstitialFirstAfterLevel: number;
  interstitialMinLevelsBetween: number;
  interstitialMaxPerSession: number;
  rewardCoinsLevelComplete: number;
  rewardCoinsDaily: number;
  rewardCoinsAd: number;
  youtubePromoVideoUrl: string;
  youtubeChannelName: string;
  youtubeChannelUrl: string;
  youtubeWatchSeconds: number;
  youtubeAdFreeHours: number;
  pricesInr: Record<ProductId, number>;
}

export interface ArrowSkinSpec {
  id: ArrowSkinId;
  name: string;
  premiumOnly: boolean;
  lightInk: string;
  darkInk: string;
  hoverLight: string;
  hoverDark: string;
  escapeAccent: string;
  previewSwatch: string;
}

export interface BoardThemeSpec {
  id: BoardThemeId;
  name: string;
  premiumOnly: boolean;
  lightBg: string;
  darkBg: string;
  lightDot: string;
  darkDot: string;
  lightGuide: string;
  darkGuide: string;
  previewBg: string;
}

export interface ExclusiveLevelSpec {
  id: string;
  title: string;
  shape: ShapeId;
  difficulty: 'Hard' | 'Master';
  seed: number;
  subtitle: string;
}

export interface YouTubeChannelVideo {
  id: string;
  title: string;
}

export const INITIAL_ADMIN_EMAIL = 'beherarudra1999@gmail.com';
export const DEFAULT_YOUTUBE_CHANNEL_ID = 'UCl0ePDCVVT9yGLEDnlLWyBg';
export const DEFAULT_YOUTUBE_CHANNEL_NAME = 'B Panda Kitchen';
export const DEFAULT_YOUTUBE_CHANNEL_URL = 'https://www.youtube.com/@BPandaKitchen';

/**
 * Verified public videos from B Panda Kitchen (https://www.youtube.com/@BPandaKitchen).
 * Used as an immediate fallback while the backend refreshes live uploads from YouTube RSS.
 */
export const BPANDA_KITCHEN_VIDEOS: YouTubeChannelVideo[] = [
  {
    id: '_71zGiDLJKw',
    title: 'Green Chicken Shorba Recipe | Easy Hariyali Chicken Shorba',
  },
  {
    id: 'Wnr3Jiynd_8',
    title: '4 Masalon Wala Morning Drink | Glowing Skin, Hair & Digestion',
  },
  {
    id: 'nXIqG4QgZGM',
    title: 'Crispy Aloo Stuffed Mirchi Pakoda | Mirchi Bhajiya Recipe',
  },
  {
    id: 'CBezGIEneDw',
    title: 'Easy Tadka Dahi Chawal | Curd Rice Recipe',
  },
  {
    id: 'PRgn8w2rIg8',
    title: 'Gawar Ki Sabzi Recipe | Homestyle Indian Tiffin Sabzi',
  },
  {
    id: 'A55xgCNCuTk',
    title: 'Shuddh Hindi Chai Challenge | B Panda Kitchen',
  },
  {
    id: '1dp2yHsbvrk',
    title: 'Healthy Tomato Juice Recipe | Glowing Skin Drink',
  },
  {
    id: '-p9k7hOCd-s',
    title: 'Homestyle Palak Dal Recipe | Healthy Indian Dal',
  },
  {
    id: 'yCosX9kW4wE',
    title: 'Fresh Amla Juice Recipe | Hair & Skin Secret',
  },
  {
    id: 'qpqcnTJ33W0',
    title: 'Dragon Fruit Health Benefits & Natural Glow Secret',
  },
];

const ENV_YT_VIDEO =
  (import.meta.env.VITE_YOUTUBE_PROMO_VIDEO_URL as string | undefined)?.trim() ||
  `https://www.youtube.com/watch?v=${BPANDA_KITCHEN_VIDEOS[0].id}`;
const ENV_YT_CHANNEL =
  (import.meta.env.VITE_YOUTUBE_CHANNEL_URL as string | undefined)?.trim() ||
  DEFAULT_YOUTUBE_CHANNEL_URL;

/**
 * Strictly extracts a valid 11-character YouTube video ID from a URL or bare ID.
 * Returns null for any invalid or non-YouTube URL to prevent iframe injection.
 */
export function extractYouTubeVideoId(input: string): string | null {
  const trimmed = (input || '').trim();
  if (!trimmed) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }
  try {
    const url = new URL(trimmed);
    const host = url.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const seg = url.pathname.split('/').filter(Boolean)[0] || '';
      return /^[a-zA-Z0-9_-]{11}$/.test(seg) ? seg : null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      const v = url.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const parts = url.pathname.split('/').filter(Boolean);
      if (
        (parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live') &&
        parts[1] &&
        /^[a-zA-Z0-9_-]{11}$/.test(parts[1])
      ) {
        return parts[1];
      }
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Validates that a channel link is a safe https://youtube.com URL
 * (automatically upgrades http://youtube.com to https://).
 */
export function sanitizeYouTubeChannelUrl(input: string): string | null {
  const trimmed = (input || '').trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    const host = url.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      url.protocol = 'https:';
      return url.toString();
    }
  } catch {
    return null;
  }
  return null;
}

export function formatRemainingDuration(untilMs: number, nowMs = Date.now()): string {
  const diff = Math.max(0, untilMs - nowMs);
  const totalMins = Math.ceil(diff / 60_000);
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hours > 0) {
    return `${hours}h ${mins}m`;
  }
  return `${mins}m`;
}

export const PRODUCT_CATALOG: ProductCatalogItem[] = [
  {
    id: 'coins_100',
    name: '100 Coins',
    tagline: 'Starter coin pack for hints and temporary boosters',
    type: 'consumable',
    defaultPriceInr: 29,
    coinsGranted: 100,
    playSku: 'coins_100',
    benefits: [
      'Instant +100 Arrow Coins verified on the server',
      'Redeem for extra hints or temporary sightline boosters',
    ],
  },
  {
    id: 'coins_500',
    name: '500 Coins',
    tagline: 'Best value coin bundle for dedicated puzzle solvers',
    type: 'consumable',
    defaultPriceInr: 99,
    coinsGranted: 500,
    playSku: 'coins_500',
    benefits: [
      'Instant +500 Arrow Coins verified on the server',
      'Stock up on hints and boosters for dense Master boards',
    ],
  },
];

export const DEFAULT_MONETIZATION_CONFIG: MonetizationConfig = {
  adsEnabledWeb: true,
  adsEnabledAndroid: true,
  bannerEnabledAndroid: true,
  interstitialFirstAfterLevel: 2,
  interstitialMinLevelsBetween: 2,
  interstitialMaxPerSession: 12,
  rewardCoinsLevelComplete: 5,
  rewardCoinsDaily: 10,
  rewardCoinsAd: 20,
  youtubePromoVideoUrl: ENV_YT_VIDEO,
  youtubeChannelName: DEFAULT_YOUTUBE_CHANNEL_NAME,
  youtubeChannelUrl: ENV_YT_CHANNEL,
  youtubeWatchSeconds: 45,
  youtubeAdFreeHours: 24,
  pricesInr: {
    coins_100: 29,
    coins_500: 99,
  },
};

export const ARROW_SKINS: ArrowSkinSpec[] = [
  {
    id: 'classic',
    name: 'Colorful Studio',
    premiumOnly: false,
    lightInk: '#0077FF',
    darkInk: '#38BDF8',
    hoverLight: '#1E40AF',
    hoverDark: '#60A5FA',
    escapeAccent: '#0088FF',
    previewSwatch: '#0077FF',
  },
  {
    id: 'cobalt',
    name: 'Electric Cobalt',
    premiumOnly: true,
    lightInk: '#1D4ED8',
    darkInk: '#93C5FD',
    hoverLight: '#0088FF',
    hoverDark: '#38BDF8',
    escapeAccent: '#0EA5E9',
    previewSwatch: '#1D4ED8',
  },
  {
    id: 'emerald',
    name: 'Emerald Studio',
    premiumOnly: true,
    lightInk: '#047857',
    darkInk: '#6EE7B7',
    hoverLight: '#10B981',
    hoverDark: '#34D399',
    escapeAccent: '#10B981',
    previewSwatch: '#047857',
  },
  {
    id: 'amber',
    name: 'Saffron Gold',
    premiumOnly: true,
    lightInk: '#B45309',
    darkInk: '#FCD34D',
    hoverLight: '#D97706',
    hoverDark: '#FBBF24',
    escapeAccent: '#F59E0B',
    previewSwatch: '#B45309',
  },
  {
    id: 'crimson',
    name: 'Ruby Vector',
    premiumOnly: true,
    lightInk: '#BE123C',
    darkInk: '#FDA4AF',
    hoverLight: '#E11D48',
    hoverDark: '#FB7185',
    escapeAccent: '#F43F5E',
    previewSwatch: '#BE123C',
  },
];

export const BOARD_THEMES: BoardThemeSpec[] = [
  {
    id: 'paper',
    name: 'Crisp Studio',
    premiumOnly: false,
    lightBg: '#FFFFFF',
    darkBg: '#0B1220',
    lightDot: '#CBD5E1',
    darkDot: 'rgba(148,163,184,0.28)',
    lightGuide: 'rgba(148,163,184,0.26)',
    darkGuide: 'rgba(148,163,184,0.12)',
    previewBg: '#FFFFFF',
  },
  {
    id: 'blueprint',
    name: 'Drafting Blueprint',
    premiumOnly: true,
    lightBg: '#F0F7FF',
    darkBg: '#08182E',
    lightDot: '#93C5FD',
    darkDot: 'rgba(96,165,250,0.32)',
    lightGuide: 'rgba(37,99,235,0.22)',
    darkGuide: 'rgba(96,165,250,0.16)',
    previewBg: '#E0F2FE',
  },
  {
    id: 'sage',
    name: 'Botanical Paper',
    premiumOnly: true,
    lightBg: '#F4FAF6',
    darkBg: '#0A1C16',
    lightDot: '#A7F3D0',
    darkDot: 'rgba(52,211,153,0.28)',
    lightGuide: 'rgba(16,185,129,0.22)',
    darkGuide: 'rgba(52,211,153,0.14)',
    previewBg: '#DCFCE7',
  },
  {
    id: 'obsidian',
    name: 'Warm Parchment',
    premiumOnly: true,
    lightBg: '#FFFBF2',
    darkBg: '#171310',
    lightDot: '#E5D5B5',
    darkDot: 'rgba(251,191,36,0.22)',
    lightGuide: 'rgba(180,83,9,0.18)',
    darkGuide: 'rgba(251,191,36,0.12)',
    previewBg: '#FEF3C7',
  },
];

export const EXCLUSIVE_PREMIUM_LEVELS: ExclusiveLevelSpec[] = [
  {
    id: 'prem-crown',
    title: 'Royal Crown Vault',
    shape: 'crown',
    difficulty: 'Master',
    seed: 91001,
    subtitle: 'Dense multi-peak Master crown silhouette',
  },
  {
    id: 'prem-butterfly',
    title: 'Monarch Symmetry',
    shape: 'butterfly',
    difficulty: 'Master',
    seed: 91002,
    subtitle: 'Twin-wing precision untangling challenge',
  },
  {
    id: 'prem-rocket',
    title: 'Orbital Launch',
    shape: 'rocket',
    difficulty: 'Master',
    seed: 91003,
    subtitle: 'Tightly coiled fuselage & swept-fin lanes',
  },
  {
    id: 'prem-star',
    title: 'Polaris Labyrinth',
    shape: 'star',
    difficulty: 'Master',
    seed: 91004,
    subtitle: 'Five-pointed star perimeter puzzle',
  },
  {
    id: 'prem-heart',
    title: 'Crimson Heartbeat',
    shape: 'heart',
    difficulty: 'Hard',
    seed: 91005,
    subtitle: 'Curved twin-lobe tactical layout',
  },
  {
    id: 'prem-shield',
    title: 'Citadel Crest',
    shape: 'shield',
    difficulty: 'Master',
    seed: 91006,
    subtitle: 'Armored heraldic Master challenge',
  },
];

export function getSkinSpec(skinId?: string): ArrowSkinSpec {
  return ARROW_SKINS.find((s) => s.id === skinId) ?? ARROW_SKINS[0];
}

export function getThemeSpec(themeId?: string): BoardThemeSpec {
  return BOARD_THEMES.find((t) => t.id === themeId) ?? BOARD_THEMES[0];
}
