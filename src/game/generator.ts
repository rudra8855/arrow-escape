import {
  ALL_DIRECTIONS,
  ArrowDef,
  Difficulty,
  DIR_VECTORS,
  Direction,
  GridPoint,
  LevelConfig,
  LevelData,
  ShapeId,
} from './types';
import { buildShapeMask, getShapeMeta } from './shapes';

/** Fast deterministic seeded PRNG (Mulberry32) */
function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleInPlace<T>(arr: T[], rng: () => number): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Returns all grid cells strictly ahead of `head` in direction `dir` within board bounds */
export function getExitRayCells(
  head: GridPoint,
  dir: Direction,
  width: number,
  height: number
): GridPoint[] {
  const { x: dx, y: dy } = DIR_VECTORS[dir];
  const cells: GridPoint[] = [];
  let cx = head.x + dx;
  let cy = head.y + dy;
  while (cx >= 0 && cx < width && cy >= 0 && cy < height) {
    cells.push({ x: cx, y: cy });
    cx += dx;
    cy += dy;
  }
  return cells;
}

/**
 * Check if an arrow is currently unblocked given the set of active arrows.
 * Returns null if FREE, or the first blocking GridPoint & arrow ID if BLOCKED.
 */
export function getBlockingInfo(
  arrow: ArrowDef,
  activeArrows: ArrowDef[],
  width: number,
  height: number
): { blockingCell: GridPoint; blockingArrowId: number; distance: number } | null {
  const head = arrow.cells[arrow.cells.length - 1];
  const { x: dx, y: dy } = DIR_VECTORS[arrow.dir];

  // Build quick lookup of occupied cells for active arrows
  const occupied = new Map<number, number>();
  for (const other of activeArrows) {
    for (const c of other.cells) {
      occupied.set(c.y * width + c.x, other.id);
    }
  }

  let step = 1;
  let cx = head.x + dx;
  let cy = head.y + dy;
  while (cx >= 0 && cx < width && cy >= 0 && cy < height) {
    const owner = occupied.get(cy * width + cx);
    if (owner !== undefined) {
      return {
        blockingCell: { x: cx, y: cy },
        blockingArrowId: owner,
        distance: step,
      };
    }
    cx += dx;
    cy += dy;
    step++;
  }
  return null;
}

/** Returns all currently free (unblocked) arrow IDs */
export function getFreeArrowIds(
  activeArrows: ArrowDef[],
  width: number,
  height: number
): number[] {
  const occupied = new Map<number, number>();
  for (const a of activeArrows) {
    for (const c of a.cells) {
      occupied.set(c.y * width + c.x, a.id);
    }
  }

  const freeIds: number[] = [];
  for (const a of activeArrows) {
    const head = a.cells[a.cells.length - 1];
    const { x: dx, y: dy } = DIR_VECTORS[a.dir];
    let cx = head.x + dx;
    let cy = head.y + dy;
    let blocked = false;
    while (cx >= 0 && cx < width && cy >= 0 && cy < height) {
      if (occupied.has(cy * width + cx)) {
        blocked = true;
        break;
      }
      cx += dx;
      cy += dy;
    }
    if (!blocked) {
      freeIds.push(a.id);
    }
  }
  return freeIds;
}

/**
 * Pick the most helpful free arrow for a hint: prefers an arrow whose removal
 * unblocks other arrows, or has a prominent path length.
 */
export function pickBestHintArrowId(
  activeArrows: ArrowDef[],
  width: number,
  height: number
): number | null {
  const freeIds = getFreeArrowIds(activeArrows, width, height);
  if (freeIds.length === 0) return null;
  if (freeIds.length === 1) return freeIds[0];

  let bestId = freeIds[0];
  let bestScore = -1;

  for (const candidateId of freeIds) {
    const remaining = activeArrows.filter((a) => a.id !== candidateId);
    const nextFreeCount = getFreeArrowIds(remaining, width, height).length;
    const unlockedDelta = nextFreeCount - (freeIds.length - 1);
    const candidate = activeArrows.find((a) => a.id === candidateId)!;
    const score = unlockedDelta * 10 + candidate.cells.length * 0.4;
    if (score > bestScore) {
      bestScore = score;
      bestId = candidateId;
    }
  }
  return bestId;
}

/** Verify 100% solvability via iterative peeling (Kahn's algorithm) */
function verifySolvable(arrows: ArrowDef[], width: number, height: number): {
  solvable: boolean;
  initialFree: number;
} {
  let remaining = [...arrows];
  let initialFree = 0;
  let step = 0;

  while (remaining.length > 0) {
    const freeIds = getFreeArrowIds(remaining, width, height);
    if (step === 0) initialFree = freeIds.length;
    if (freeIds.length === 0) {
      return { solvable: false, initialFree };
    }
    const freeSet = new Set(freeIds);
    remaining = remaining.filter((a) => !freeSet.has(a.id));
    step++;
  }
  return { solvable: true, initialFree };
}

/**
 * Generates a dense, 100% mathematically guaranteed solvable puzzle using
 * incremental DAG cycle-prevention + Warnsdorff coiling walks.
 */
export function generateLevel(config: LevelConfig): LevelData {
  const { mask, width, height } = buildShapeMask(config.shape, config.width, config.height);

  // Try up to 4 seed offsets if needed to pick a dense, rich board
  let bestResult: LevelData | null = null;
  let bestScore = -1;

  for (let attempt = 0; attempt < 3; attempt++) {
    const rng = createRng(config.seed + attempt * 7919);
    const result = packArrowsDAG(mask, width, height, config, rng);
    const check = verifySolvable(result.arrows, width, height);
    if (!check.solvable || result.arrows.length === 0) continue;

    // Count coverage and interlocking quality
    let covered = 0;
    let totalMask = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (mask[y][x]) totalMask++;
      }
    }
    for (const a of result.arrows) covered += a.cells.length;
    const coverage = totalMask > 0 ? covered / totalMask : 0;
    // Prefer boards where not all arrows are immediately free (more interlocking depth)
    const lockedRatio = 1 - check.initialFree / Math.max(1, result.arrows.length);
    const qualityScore = coverage * 100 + lockedRatio * 28;

    if (qualityScore > bestScore) {
      bestScore = qualityScore;
      bestResult = {
        config,
        width,
        height,
        mask,
        arrows: result.arrows,
        initialFreeCount: check.initialFree,
      };
    }

    if (coverage >= 0.88 && lockedRatio >= 0.45) {
      break;
    }
  }

  if (bestResult) return bestResult;

  // Guaranteed fallback (should never happen because DAG invariant guarantees solvability)
  const rng = createRng(config.seed);
  const fallback = packArrowsDAG(mask, width, height, config, rng);
  return {
    config,
    width,
    height,
    mask,
    arrows: fallback.arrows,
    initialFreeCount: Math.max(1, getFreeArrowIds(fallback.arrows, width, height).length),
  };
}

function packArrowsDAG(
  mask: boolean[][],
  width: number,
  height: number,
  config: LevelConfig,
  rng: () => number
): { arrows: ArrowDef[] } {
  const cellOwner: number[][] = Array.from({ length: height }, () => Array(width).fill(-1));
  const rayLookup: Set<number>[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => new Set<number>())
  );
  const adj: Set<number>[] = [];
  const arrows: ArrowDef[] = [];

  const allMaskCells: GridPoint[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (mask[y][x]) allMaskCells.push({ x, y });
    }
  }

  const computeReachableFrom = (startNodes: Set<number>): Set<number> => {
    const visited = new Set<number>();
    const queue: number[] = [];
    for (const id of startNodes) {
      if (!visited.has(id)) {
        visited.add(id);
        queue.push(id);
      }
    }
    let headIdx = 0;
    while (headIdx < queue.length) {
      const curr = queue[headIdx++];
      for (const nxt of adj[curr]) {
        if (!visited.has(nxt)) {
          visited.add(nxt);
          queue.push(nxt);
        }
      }
    }
    return visited;
  };

  const countFreeNeighbors = (x: number, y: number, inPath: Set<number>): number => {
    let count = 0;
    for (const d of ALL_DIRECTIONS) {
      const nx = x + DIR_VECTORS[d].x;
      const ny = y + DIR_VECTORS[d].y;
      if (
        nx >= 0 &&
        nx < width &&
        ny >= 0 &&
        ny < height &&
        mask[ny][nx] &&
        cellOwner[ny][nx] === -1 &&
        !inPath.has(ny * width + nx)
      ) {
        count++;
      }
    }
    return count;
  };

  const tryPlaceArrowAt = (
    head: GridPoint,
    dir: Direction,
    minLen: number,
    maxLen: number,
    preferBlocking: boolean
  ): boolean => {
    const vec = DIR_VECTORS[dir];
    const neck: GridPoint = { x: head.x - vec.x, y: head.y - vec.y };
    if (
      neck.x < 0 ||
      neck.x >= width ||
      neck.y < 0 ||
      neck.y >= height ||
      !mask[neck.y][neck.x] ||
      cellOwner[neck.y][neck.x] !== -1
    ) {
      return false;
    }

    const ray = getExitRayCells(head, dir, width, height);
    const rayKeySet = new Set<number>();
    const outSet = new Set<number>();
    for (const rc of ray) {
      rayKeySet.add(rc.y * width + rc.x);
      const owner = cellOwner[rc.y][rc.x];
      if (owner !== -1) {
        outSet.add(owner);
      }
    }

    // Encourage some arrows to point into existing arrows when board is populated
    if (preferBlocking && arrows.length >= 3 && outSet.size === 0 && rng() < 0.45) {
      return false;
    }

    const reachableFromOut = computeReachableFrom(outSet);

    const isForbidden = (x: number, y: number): boolean => {
      const key = y * width + x;
      if (rayKeySet.has(key)) return true;
      if (reachableFromOut.size > 0) {
        for (const u of rayLookup[y][x]) {
          if (reachableFromOut.has(u)) return true;
        }
      }
      return false;
    };

    // Head and neck must not violate DAG acyclicity
    if (isForbidden(head.x, head.y) || isForbidden(neck.x, neck.y)) {
      return false;
    }

    // Grow backwards from neck using Warnsdorff + coil-biased self-avoiding walk
    const targetLen =
      minLen + Math.floor(rng() * Math.max(1, maxLen - minLen + 1));

    const revPath: GridPoint[] = [head, neck];
    const inPath = new Set<number>([
      head.y * width + head.x,
      neck.y * width + neck.x,
    ]);

    let prevDx = neck.x - head.x;
    let prevDy = neck.y - head.y;

    while (revPath.length < targetLen) {
      const curr = revPath[revPath.length - 1];
      const candidates: { pt: GridPoint; dx: number; dy: number; score: number }[] = [];

      for (const d of ALL_DIRECTIONS) {
        const { x: dx, y: dy } = DIR_VECTORS[d];
        const nx = curr.x + dx;
        const ny = curr.y + dy;
        if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
        if (!mask[ny][nx] || cellOwner[ny][nx] !== -1) continue;
        const key = ny * width + nx;
        if (inPath.has(key)) continue;
        if (isForbidden(nx, ny)) continue;

        const isStraight = dx === prevDx && dy === prevDy;
        const freeDeg = countFreeNeighbors(nx, ny, inPath);
        // Warnsdorff preference: hug walls & corners to minimize stranded holes
        let score = (4 - freeDeg) * 1.4;
        // Straight vs turn rhythm tuned by difficulty
        score += isStraight ? (1 - config.turnBias) * 2.4 : config.turnBias * 2.4;
        // Slight bonus for legally crossing an existing arrow's exit ray (deepens puzzle!)
        if (rayLookup[ny][nx].size > 0) {
          score += 1.25;
        }
        // Small random tiebreaker for organic variety
        score += rng() * 1.65;

        candidates.push({ pt: { x: nx, y: ny }, dx, dy, score });
      }

      if (candidates.length === 0) break;
      candidates.sort((a, b) => b.score - a.score);
      const chosen = candidates[0];
      revPath.push(chosen.pt);
      inPath.add(chosen.pt.y * width + chosen.pt.x);
      prevDx = chosen.dx;
      prevDy = chosen.dy;
    }

    if (revPath.length < minLen) return false;

    // Reverse to [tail, ..., neck, head]
    const cells = revPath.reverse();
    const newId = arrows.length;

    arrows.push({ id: newId, cells, dir });
    adj.push(new Set<number>(outSet));

    for (const c of cells) {
      cellOwner[c.y][c.x] = newId;
      for (const u of rayLookup[c.y][c.x]) {
        if (u !== newId) {
          adj[u].add(newId);
        }
      }
    }

    for (const rc of ray) {
      rayLookup[rc.y][rc.x].add(newId);
    }

    return true;
  };

  // Pass 1: Place medium-to-long snaking arrows across the silhouette
  // Sort slightly biased from interior outward on early arrows so outer arrows wrap around them
  const cx = (width - 1) / 2;
  const cy = (height - 1) / 2;
  const pass1Cells = [...allMaskCells];
  shuffleInPlace(pass1Cells, rng);
  // Mix some center-first bias for deeper interlocking layers
  pass1Cells.sort((a, b) => {
    const da = Math.hypot(a.x - cx, a.y - cy) + rng() * (width * 0.45);
    const db = Math.hypot(b.x - cx, b.y - cy) + rng() * (width * 0.45);
    return da - db;
  });

  const dirOrder = [...ALL_DIRECTIONS];
  for (const pt of pass1Cells) {
    if (cellOwner[pt.y][pt.x] !== -1) continue;
    shuffleInPlace(dirOrder, rng);
    for (const d of dirOrder) {
      if (tryPlaceArrowAt(pt, d, config.minLength, config.maxLength, true)) {
        break;
      }
    }
  }

  // Pass 2: Dense gap-fill pass (allows shorter 2..maxLen hooks to fill silhouette edges cleanly)
  for (let round = 0; round < 2; round++) {
    const remaining = allMaskCells.filter((c) => cellOwner[c.y][c.x] === -1);
    if (remaining.length < 2) break;
    shuffleInPlace(remaining, rng);
    for (const pt of remaining) {
      if (cellOwner[pt.y][pt.x] !== -1) continue;
      shuffleInPlace(dirOrder, rng);
      for (const d of dirOrder) {
        if (tryPlaceArrowAt(pt, d, 2, Math.max(4, Math.floor(config.maxLength * 0.75)), false)) {
          break;
        }
      }
    }
  }

  return { arrows };
}

/** Curated campaign progression — starts welcoming, introduces iconic silhouettes smoothly */
interface CampaignTemplate {
  shape: ShapeId;
  difficulty: Difficulty;
  width: number;
  height: number;
  minLength: number;
  maxLength: number;
  turnBias: number;
}

const CAMPAIGN_CURATED: CampaignTemplate[] = [
  // Levels 1-4: Crisp introduction
  { shape: 'rectangle', difficulty: 'Easy', width: 5, height: 5, minLength: 2, maxLength: 5, turnBias: 0.35 },
  { shape: 'rectangle', difficulty: 'Easy', width: 6, height: 6, minLength: 3, maxLength: 6, turnBias: 0.4 },
  { shape: 'rectangle', difficulty: 'Easy', width: 6, height: 7, minLength: 3, maxLength: 7, turnBias: 0.42 },
  { shape: 'plus', difficulty: 'Easy', width: 9, height: 9, minLength: 3, maxLength: 6, turnBias: 0.42 },
  // Level 5: First Heart!
  { shape: 'heart', difficulty: 'Easy', width: 11, height: 10, minLength: 3, maxLength: 7, turnBias: 0.45 },
  { shape: 'rectangle', difficulty: 'Normal', width: 7, height: 9, minLength: 3, maxLength: 9, turnBias: 0.48 },
  { shape: 'diamond', difficulty: 'Normal', width: 11, height: 11, minLength: 3, maxLength: 8, turnBias: 0.46 },
  { shape: 'rectangle', difficulty: 'Normal', width: 8, height: 10, minLength: 4, maxLength: 10, turnBias: 0.5 },
  { shape: 'leaf', difficulty: 'Normal', width: 13, height: 13, minLength: 3, maxLength: 9, turnBias: 0.48 },
  { shape: 'star', difficulty: 'Normal', width: 13, height: 13, minLength: 3, maxLength: 8, turnBias: 0.46 },
  // Levels 11-20: Rich variety & deeper coiling
  { shape: 'rectangle', difficulty: 'Normal', width: 9, height: 11, minLength: 4, maxLength: 11, turnBias: 0.52 },
  { shape: 'crown', difficulty: 'Normal', width: 15, height: 11, minLength: 3, maxLength: 9, turnBias: 0.48 },
  { shape: 'cat', difficulty: 'Normal', width: 13, height: 13, minLength: 3, maxLength: 10, turnBias: 0.5 },
  { shape: 'rectangle', difficulty: 'Hard', width: 10, height: 12, minLength: 4, maxLength: 13, turnBias: 0.54 },
  { shape: 'heart', difficulty: 'Hard', width: 17, height: 15, minLength: 4, maxLength: 13, turnBias: 0.52 },
  { shape: 'tree', difficulty: 'Normal', width: 13, height: 15, minLength: 3, maxLength: 10, turnBias: 0.5 },
  { shape: 'butterfly', difficulty: 'Hard', width: 17, height: 13, minLength: 3, maxLength: 11, turnBias: 0.52 },
  { shape: 'rocket', difficulty: 'Hard', width: 13, height: 17, minLength: 4, maxLength: 12, turnBias: 0.52 },
  { shape: 'moon', difficulty: 'Normal', width: 15, height: 15, minLength: 3, maxLength: 10, turnBias: 0.5 },
  { shape: 'leaf', difficulty: 'Hard', width: 17, height: 17, minLength: 4, maxLength: 13, turnBias: 0.54 },
  // Levels 21-30
  { shape: 'rectangle', difficulty: 'Hard', width: 11, height: 13, minLength: 4, maxLength: 15, turnBias: 0.56 },
  { shape: 'fish', difficulty: 'Normal', width: 17, height: 12, minLength: 3, maxLength: 11, turnBias: 0.5 },
  { shape: 'arrow', difficulty: 'Hard', width: 15, height: 17, minLength: 4, maxLength: 13, turnBias: 0.52 },
  { shape: 'house', difficulty: 'Normal', width: 14, height: 14, minLength: 4, maxLength: 11, turnBias: 0.52 },
  { shape: 'shield', difficulty: 'Hard', width: 15, height: 17, minLength: 4, maxLength: 14, turnBias: 0.54 },
  { shape: 'star', difficulty: 'Hard', width: 17, height: 17, minLength: 4, maxLength: 12, turnBias: 0.52 },
  { shape: 'diamond', difficulty: 'Hard', width: 17, height: 17, minLength: 4, maxLength: 14, turnBias: 0.54 },
  { shape: 'rectangle', difficulty: 'Master', width: 12, height: 15, minLength: 5, maxLength: 16, turnBias: 0.58 },
  { shape: 'heart', difficulty: 'Master', width: 21, height: 19, minLength: 4, maxLength: 16, turnBias: 0.55 },
  { shape: 'leaf', difficulty: 'Master', width: 21, height: 21, minLength: 4, maxLength: 16, turnBias: 0.56 },
];

const SHAPE_CYCLE: ShapeId[] = [
  'rectangle',
  'heart',
  'leaf',
  'star',
  'diamond',
  'butterfly',
  'crown',
  'cat',
  'rocket',
  'tree',
  'fish',
  'shield',
  'moon',
  'arrow',
  'house',
  'plus',
];

export function getCampaignLevelConfig(levelNumber: number): LevelConfig {
  const safeLevel = Math.max(1, Math.floor(levelNumber));
  const seed = safeLevel * 2654435761;

  if (safeLevel <= CAMPAIGN_CURATED.length) {
    const tpl = CAMPAIGN_CURATED[safeLevel - 1];
    return {
      levelNumber: safeLevel,
      seed,
      shape: tpl.shape,
      shapeLabel: getShapeMeta(tpl.shape).label,
      difficulty: tpl.difficulty,
      width: tpl.width,
      height: tpl.height,
      minLength: tpl.minLength,
      maxLength: tpl.maxLength,
      turnBias: tpl.turnBias,
    };
  }

  // Infinite deterministic progression after level 30
  const shape = SHAPE_CYCLE[(safeLevel - 1) % SHAPE_CYCLE.length];
  const meta = getShapeMeta(shape);
  const tier = (safeLevel - 1) % 4;
  const difficulty: Difficulty =
    tier === 0 ? 'Normal' : tier === 1 || tier === 2 ? 'Hard' : 'Master';
  const scale = difficulty === 'Normal' ? 0.9 : difficulty === 'Hard' ? 1.05 : 1.18;
  const width = Math.min(22, Math.max(9, Math.round(meta.defaultSize[0] * scale)));
  const height = Math.min(22, Math.max(10, Math.round(meta.defaultSize[1] * scale)));

  return {
    levelNumber: safeLevel,
    seed,
    shape,
    shapeLabel: meta.label,
    difficulty,
    width,
    height,
    minLength: difficulty === 'Master' ? 4 : 3,
    maxLength: difficulty === 'Normal' ? 11 : difficulty === 'Hard' ? 14 : 17,
    turnBias: difficulty === 'Master' ? 0.58 : 0.52,
  };
}

export function createCustomLevelConfig(
  shape: ShapeId,
  difficulty: Difficulty,
  seedOffset = Date.now()
): LevelConfig {
  const meta = getShapeMeta(shape);
  const scaleMap: Record<Difficulty, number> = {
    Easy: shape === 'rectangle' ? 0.68 : 0.72,
    Normal: shape === 'rectangle' ? 0.92 : 0.88,
    Hard: shape === 'rectangle' ? 1.12 : 1.04,
    Master: shape === 'rectangle' ? 1.32 : 1.18,
  };

  const scale = scaleMap[difficulty];
  const width = Math.min(22, Math.max(5, Math.round(meta.defaultSize[0] * scale)));
  const height = Math.min(22, Math.max(5, Math.round(meta.defaultSize[1] * scale)));

  const lengthMap: Record<Difficulty, [number, number, number]> = {
    Easy: [2, 7, 0.42],
    Normal: [3, 11, 0.5],
    Hard: [4, 14, 0.54],
    Master: [4, 18, 0.58],
  };

  const [minLength, maxLength, turnBias] = lengthMap[difficulty];

  return {
    levelNumber: 0,
    seed: Math.abs(Math.floor(seedOffset)) % 2147483647,
    shape,
    shapeLabel: meta.label,
    difficulty,
    width,
    height,
    minLength,
    maxLength,
    turnBias,
    isCustom: true,
  };
}
