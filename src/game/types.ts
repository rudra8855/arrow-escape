export type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

export interface GridPoint {
  x: number;
  y: number;
}

export type Difficulty = 'Easy' | 'Normal' | 'Hard' | 'Master';

export type ShapeId =
  | 'rectangle'
  | 'heart'
  | 'leaf'
  | 'diamond'
  | 'star'
  | 'tree'
  | 'crown'
  | 'butterfly'
  | 'cat'
  | 'rocket'
  | 'plus'
  | 'moon'
  | 'fish'
  | 'arrow'
  | 'house'
  | 'shield';

export interface ArrowDef {
  id: number;
  /** Ordered from tail (index 0) to head (index length - 1) */
  cells: GridPoint[];
  dir: Direction;
}

export interface LevelConfig {
  levelNumber: number;
  seed: number;
  shape: ShapeId;
  shapeLabel: string;
  difficulty: Difficulty;
  width: number;
  height: number;
  minLength: number;
  maxLength: number;
  turnBias: number;
  isCustom?: boolean;
}

export interface LevelData {
  config: LevelConfig;
  width: number;
  height: number;
  /** mask[y][x] is true if the cell belongs to the puzzle silhouette */
  mask: boolean[][];
  arrows: ArrowDef[];
  /** Verified initial number of free arrows */
  initialFreeCount: number;
}

export interface GameSettings {
  soundEnabled: boolean;
  voiceCongratsEnabled: boolean;
  darkMode: boolean;
  showGuides: boolean;
  magnifierEnabled: boolean;
}

export interface PlayerProgress {
  currentLevel: number;
  completedLevels: number[];
  totalArrowsCleared: number;
  hintsRemaining: number;
  bestStreak: number;
}

export type GameScreen = 'MAIN_MENU' | 'PLAYING' | 'VICTORY' | 'GAME_OVER';

export const DIR_VECTORS: Record<Direction, GridPoint> = {
  UP: { x: 0, y: -1 },
  DOWN: { x: 0, y: 1 },
  LEFT: { x: -1, y: 0 },
  RIGHT: { x: 1, y: 0 },
};

export const ALL_DIRECTIONS: Direction[] = ['UP', 'DOWN', 'LEFT', 'RIGHT'];
