import React, { useEffect, useRef } from 'react';
import { ArrowDef, DIR_VECTORS, GridPoint, LevelData } from '../game/types';
import { getBlockingInfo } from '../game/generator';
import {
  ArrowSkinId,
  BoardThemeId,
  getSkinSpec,
  getThemeSpec,
} from '../monetization/config';

interface EscapingArrowAnim {
  arrow: ArrowDef;
  startTime: number;
  totalPathLen: number;
  exitDistance: number;
  color: string;
}

const COLORFUL_ARROW_PALETTE_LIGHT = [
  '#0077FF', // Vivid Azure
  '#E11D48', // Ruby Rose
  '#059669', // Emerald Green
  '#D97706', // Amber Gold
  '#7C3AED', // Electric Violet
  '#0891B2', // Ocean Cyan
  '#EA580C', // Tangerine Orange
  '#DB2777', // Berry Magenta
  '#2563EB', // Royal Cobalt
  '#16A34A', // Leaf Green
];

const COLORFUL_ARROW_PALETTE_DARK = [
  '#38BDF8', // Bright Sky
  '#FB7185', // Coral Rose
  '#34D399', // Mint Emerald
  '#FBBF24', // Warm Gold
  '#A78BFA', // Soft Violet
  '#22D3EE', // Neon Cyan
  '#FB923C', // Sunset Orange
  '#F472B6', // Pink Blossom
  '#60A5FA', // Electric Blue
  '#4ADE80', // Vivid Lime
];

function getColorfulArrowHex(arrowId: number, isDark: boolean): string {
  const palette = isDark ? COLORFUL_ARROW_PALETTE_DARK : COLORFUL_ARROW_PALETTE_LIGHT;
  return palette[Math.abs(arrowId * 3 + 1) % palette.length];
}

interface BlockedArrowAnim {
  arrowId: number;
  startTime: number;
  maxNudge: number;
  blockingCell: GridPoint;
}

interface TapRipple {
  gx: number;
  gy: number;
  startTime: number;
  color: string;
}

export interface PuzzleBoardProps {
  level: LevelData;
  activeArrowIds: Set<number>;
  hintArrowId: number | null;
  onboardingArrowId: number | null;
  showGuides: boolean;
  darkMode: boolean;
  magnifierEnabled: boolean;
  skinId?: ArrowSkinId;
  themeId?: BoardThemeId;
  zoom: number;
  onZoomChange: (nextZoom: number) => void;
  onArrowEscape: (arrow: ArrowDef) => void;
  onArrowBlocked: (arrow: ArrowDef, blockingCell: GridPoint) => void;
}

interface Point2D {
  x: number;
  y: number;
}

/**
 * Sample a sub-polyline from arc-length `startDist` to `endDist` along a polyline
 * whose segments are unit-length grid steps plus a final long straight exit segment.
 */
function slicePolyline(
  pts: Point2D[],
  startDist: number,
  endDist: number
): Point2D[] {
  if (pts.length < 2 || endDist <= startDist) return [];

  const result: Point2D[] = [];
  let accum = 0;

  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const segLen = Math.hypot(b.x - a.x, b.y - a.y);
    if (segLen < 1e-6) continue;

    const segStart = accum;
    const segEnd = accum + segLen;

    if (segEnd >= startDist && segStart <= endDist) {
      const t0 = Math.max(0, (startDist - segStart) / segLen);
      const t1 = Math.min(1, (endDist - segStart) / segLen);
      const p0 = { x: a.x + (b.x - a.x) * t0, y: a.y + (b.y - a.y) * t0 };
      const p1 = { x: a.x + (b.x - a.x) * t1, y: a.y + (b.y - a.y) * t1 };

      if (result.length === 0) {
        result.push(p0);
      } else {
        const last = result[result.length - 1];
        if (Math.hypot(last.x - p0.x, last.y - p0.y) > 1e-4) {
          result.push(p0);
        }
      }
      if (Math.hypot(p1.x - p0.x, p1.y - p0.y) > 1e-4) {
        result.push(p1);
      }
    }

    accum = segEnd;
    if (accum > endDist) break;
  }

  return result;
}

/** Distance from point P to segment AB */
function distToSegment(p: Point2D, a: Point2D, b: Point2D): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return Math.hypot(p.x - a.x, p.y - a.y);
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

export const PuzzleBoard: React.FC<PuzzleBoardProps> = ({
  level,
  activeArrowIds,
  hintArrowId,
  onboardingArrowId,
  showGuides,
  darkMode,
  magnifierEnabled,
  skinId = 'classic',
  themeId = 'paper',
  zoom,
  onZoomChange,
  onArrowEscape,
  onArrowBlocked,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Mutable animation & camera refs for zero-jank 60fps canvas rendering
  const panRef = useRef<Point2D>({ x: 0, y: 0 });
  const zoomRef = useRef<number>(zoom);
  const targetZoomRef = useRef<number>(zoom);
  const hoveredIdRef = useRef<number | null>(null);
  const pointerPosRef = useRef<Point2D | null>(null);
  const pointerDownRef = useRef<{
    id: number;
    startX: number;
    startY: number;
    panStartX: number;
    panStartY: number;
    isDragging: boolean;
  } | null>(null);
  const activeTouchesRef = useRef<Map<number, Point2D>>(new Map());
  const pinchStartRef = useRef<{ dist: number; zoom: number } | null>(null);

  const escapingRef = useRef<EscapingArrowAnim[]>([]);
  const blockedRef = useRef<Map<number, BlockedArrowAnim>>(new Map());
  const ripplesRef = useRef<TapRipple[]>([]);

  // Latest props synced to refs for the animation loop
  const propsRef = useRef({
    level,
    activeArrowIds,
    hintArrowId,
    onboardingArrowId,
    showGuides,
    darkMode,
    magnifierEnabled,
    skinId,
    themeId,
    onZoomChange,
    onArrowEscape,
    onArrowBlocked,
  });
  propsRef.current = {
    level,
    activeArrowIds,
    hintArrowId,
    onboardingArrowId,
    showGuides,
    darkMode,
    magnifierEnabled,
    skinId,
    themeId,
    onZoomChange,
    onArrowEscape,
    onArrowBlocked,
  };

  // Sync external zoom changes
  useEffect(() => {
    targetZoomRef.current = zoom;
    if (zoom <= 1.01) {
      panRef.current = { x: 0, y: 0 };
    }
  }, [zoom]);

  // Reset camera & animations when level changes
  useEffect(() => {
    panRef.current = { x: 0, y: 0 };
    zoomRef.current = 1;
    targetZoomRef.current = 1;
    escapingRef.current = [];
    blockedRef.current.clear();
    ripplesRef.current = [];
    hoveredIdRef.current = null;
  }, [level]);

  // Compute grid-to-screen transform helper
  const getTransform = (canvasW: number, canvasH: number, curZoom: number) => {
    const { width, height } = propsRef.current.level;
    const padPx = Math.min(canvasW, canvasH) < 420 ? 22 : 34;
    const availW = Math.max(80, canvasW - padPx * 2);
    const availH = Math.max(80, canvasH - padPx * 2);
    const baseCell = Math.min(availW / width, availH / height, 62);
    const cellSize = baseCell * curZoom;

    // Clamp pan so board can't be lost off-screen
    const maxPanX = Math.max(0, (width * cellSize - availW * 0.55) * 0.5);
    const maxPanY = Math.max(0, (height * cellSize - availH * 0.55) * 0.5);
    panRef.current.x = Math.max(-maxPanX, Math.min(maxPanX, panRef.current.x));
    panRef.current.y = Math.max(-maxPanY, Math.min(maxPanY, panRef.current.y));

    const originX = (canvasW - width * cellSize) / 2 + panRef.current.x;
    const originY = (canvasH - height * cellSize) / 2 + panRef.current.y;

    return { cellSize, originX, originY };
  };

  /** Hit test screen coordinates -> closest active arrow ID within touch tolerance */
  const hitTestArrow = (sx: number, sy: number, canvasW: number, canvasH: number): number | null => {
    const { level: lv, activeArrowIds: activeSet } = propsRef.current;
    const { cellSize, originX, originY } = getTransform(canvasW, canvasH, zoomRef.current);
    const gx = (sx - originX) / cellSize;
    const gy = (sy - originY) / cellSize;
    const pt = { x: gx, y: gy };

    // Generous hit radius in grid units (scales gracefully for dense boards)
    const maxDist = Math.max(0.46, Math.min(0.68, 16 / cellSize));
    let bestId: number | null = null;
    let bestDist = maxDist;

    for (const arrow of lv.arrows) {
      if (!activeSet.has(arrow.id)) continue;
      const cells = arrow.cells;
      for (let i = 0; i < cells.length - 1; i++) {
        const a = { x: cells[i].x + 0.5, y: cells[i].y + 0.5 };
        const b = { x: cells[i + 1].x + 0.5, y: cells[i + 1].y + 0.5 };
        const d = distToSegment(pt, a, b);
        if (d < bestDist) {
          bestDist = d;
          bestId = arrow.id;
        }
      }
      // Also check near arrowhead tip
      const head = cells[cells.length - 1];
      const vec = DIR_VECTORS[arrow.dir];
      const tipDist = Math.hypot(
        gx - (head.x + 0.5 + vec.x * 0.25),
        gy - (head.y + 0.5 + vec.y * 0.25)
      );
      if (tipDist < bestDist) {
        bestDist = tipDist;
        bestId = arrow.id;
      }
    }

    return bestId;
  };

  /** Trigger tap logic on an arrow */
  const handleTapAt = (sx: number, sy: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const hitId = hitTestArrow(sx, sy, rect.width, rect.height);
    if (hitId === null) return;

    const { level: lv, activeArrowIds: activeSet, onArrowEscape: onEsc, onArrowBlocked: onBlk } =
      propsRef.current;
    const arrow = lv.arrows.find((a) => a.id === hitId);
    if (!arrow || !activeSet.has(arrow.id)) return;

    const activeArrows = lv.arrows.filter((a) => activeSet.has(a.id));
    const blocking = getBlockingInfo(arrow, activeArrows, lv.width, lv.height);

    const { cellSize, originX, originY } = getTransform(rect.width, rect.height, zoomRef.current);
    const tapGx = (sx - originX) / cellSize;
    const tapGy = (sy - originY) / cellSize;
    const now = performance.now();

    if (!blocking) {
      // FREE! Start smooth polyline-uncoiling escape animation!
      const exitDist = Math.max(lv.width, lv.height) + 8;
      const escColor = getColorfulArrowHex(arrow.id, propsRef.current.darkMode);
      escapingRef.current.push({
        arrow,
        startTime: now,
        totalPathLen: arrow.cells.length - 1,
        exitDistance: exitDist,
        color: escColor,
      });
      ripplesRef.current.push({
        gx: tapGx,
        gy: tapGy,
        startTime: now,
        color: escColor,
      });
      blockedRef.current.delete(arrow.id);
      onEsc(arrow);
    } else {
      // BLOCKED! Nudge forward toward obstacle, flash red, and show impact ring
      const maxNudge = Math.min(0.42, Math.max(0.22, (blocking.distance - 0.55) * 0.65));
      blockedRef.current.set(arrow.id, {
        arrowId: arrow.id,
        startTime: now,
        maxNudge,
        blockingCell: blocking.blockingCell,
      });
      ripplesRef.current.push({
        gx: blocking.blockingCell.x + 0.5,
        gy: blocking.blockingCell.y + 0.5,
        startTime: now,
        color: '#EF4444',
      });
      onBlk(arrow, blocking.blockingCell);
    }
  };

  // Main 60fps Canvas Render Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    /** Draw a single rounded-corner polyline with a crisp triangular arrowhead */
    const drawArrowGeometry = (
      g: CanvasRenderingContext2D,
      points: Point2D[],
      dir: ArrowDef['dir'],
      cellSize: number,
      originX: number,
      originY: number,
      color: string,
      glowColor: string | null,
      strokeRatio: number,
      alpha = 1
    ) => {
      if (points.length < 2) return;

      const vec = DIR_VECTORS[dir];
      const strokeW = Math.max(3.2, cellSize * strokeRatio);
      const headLen = Math.max(8, strokeW * 1.95);
      const headHalfW = Math.max(5.8, strokeW * 1.38);

      const screenPts = points.map((p) => ({
        x: originX + p.x * cellSize,
        y: originY + p.y * cellSize,
      }));

      const last = screenPts[screenPts.length - 1];
      const tipX = last.x + vec.x * cellSize * 0.3;
      const tipY = last.y + vec.y * cellSize * 0.3;
      const baseX = tipX - vec.x * headLen;
      const baseY = tipY - vec.y * headLen;
      const perpX = -vec.y;
      const perpY = vec.x;

      // Tuck final line endpoint just inside the triangle base so stroke cap never pokes past tip
      const lineEnd = {
        x: baseX + vec.x * (headLen * 0.25),
        y: baseY + vec.y * (headLen * 0.25),
      };

      const buildStrokePath = () => {
        g.beginPath();
        g.moveTo(screenPts[0].x, screenPts[0].y);
        const cornerR = Math.min(cellSize * 0.26, strokeW * 1.25);

        for (let i = 1; i < screenPts.length - 1; i++) {
          const prev = screenPts[i - 1];
          const curr = screenPts[i];
          const next = i === screenPts.length - 2 ? lineEnd : screenPts[i + 1];
          // Use smooth rounded 90-degree corners via arcTo
          const d1 = Math.hypot(curr.x - prev.x, curr.y - prev.y);
          const d2 = Math.hypot(next.x - curr.x, next.y - curr.y);
          const r = Math.min(cornerR, d1 * 0.45, d2 * 0.45);
          if (r > 0.5) {
            g.arcTo(curr.x, curr.y, next.x, next.y, r);
          } else {
            g.lineTo(curr.x, curr.y);
          }
        }
        g.lineTo(lineEnd.x, lineEnd.y);
      };

      g.save();
      g.globalAlpha = alpha;
      g.lineCap = 'round';
      g.lineJoin = 'round';

      // Soft electric blue halo for hinted or escaping arrows
      if (glowColor) {
        buildStrokePath();
        g.strokeStyle = glowColor;
        g.lineWidth = strokeW * 2.4;
        g.stroke();

        g.beginPath();
        g.moveTo(tipX + vec.x * 1.5, tipY + vec.y * 1.5);
        g.lineTo(baseX + perpX * (headHalfW + 3), baseY + perpY * (headHalfW + 3));
        g.lineTo(baseX - perpX * (headHalfW + 3), baseY - perpY * (headHalfW + 3));
        g.closePath();
        g.fillStyle = glowColor;
        g.fill();
      }

      // Main arrow body stroke
      buildStrokePath();
      g.strokeStyle = color;
      g.lineWidth = strokeW;
      g.stroke();

      // Crisp filled triangular arrowhead with slightly softened corners
      g.beginPath();
      g.moveTo(tipX, tipY);
      g.lineTo(baseX + perpX * headHalfW, baseY + perpY * headHalfW);
      g.lineTo(baseX - perpX * headHalfW, baseY - perpY * headHalfW);
      g.closePath();
      g.fillStyle = color;
      g.fill();
      g.lineWidth = Math.max(1, strokeW * 0.14);
      g.strokeStyle = color;
      g.stroke();

      g.restore();
    };

    const drawScene = (
      g: CanvasRenderingContext2D,
      canvasW: number,
      canvasH: number,
      now: number,
      cellSize: number,
      originX: number,
      originY: number,
      isLoupe = false
    ) => {
      const {
        level: lv,
        activeArrowIds: activeSet,
        hintArrowId: hintId,
        onboardingArrowId: onboardId,
        showGuides: guidesOn,
        darkMode: isDark,
        skinId: curSkinId,
        themeId: curThemeId,
      } = propsRef.current;

      const skin = getSkinSpec(curSkinId);
      const theme = getThemeSpec(curThemeId);
      const maxDim = Math.max(lv.width, lv.height);
      // Thicker ("mota") bold arrow strokes for crisp, tactile visual pop
      const strokeRatio = maxDim >= 18 ? 0.30 : maxDim >= 13 ? 0.33 : 0.36;

      const bgColor = isDark ? theme.darkBg : theme.lightBg;
      const useColorful = curSkinId === 'classic';
      const inkColor = isDark ? skin.darkInk : skin.lightInk;
      const hoverColor = isDark ? skin.hoverDark : skin.hoverLight;
      const dotColor = isDark ? theme.darkDot : theme.lightDot;
      const guideLineColor = isDark ? theme.darkGuide : theme.lightGuide;
      const accentBlue = skin.escapeAccent;
      const accentGlow = isDark ? 'rgba(56,189,248,0.32)' : 'rgba(0,136,255,0.24)';
      const errorRed = '#EF4444';
      const errorGlow = 'rgba(239,68,68,0.24)';

      // Clear background
      g.fillStyle = bgColor;
      g.fillRect(0, 0, canvasW, canvasH);

      // 1. Optional Helper Grid Lines (# toggle)
      if (guidesOn) {
        g.save();
        g.strokeStyle = guideLineColor;
        g.lineWidth = 1;
        g.setLineDash([3, 4]);
        for (let y = 0; y < lv.height; y++) {
          let rowHasMask = false;
          for (let x = 0; x < lv.width; x++) {
            if (lv.mask[y][x]) {
              rowHasMask = true;
              break;
            }
          }
          if (!rowHasMask) continue;
          const py = originY + (y + 0.5) * cellSize;
          g.beginPath();
          g.moveTo(originX, py);
          g.lineTo(originX + lv.width * cellSize, py);
          g.stroke();
        }
        for (let x = 0; x < lv.width; x++) {
          let colHasMask = false;
          for (let y = 0; y < lv.height; y++) {
            if (lv.mask[y][x]) {
              colHasMask = true;
              break;
            }
          }
          if (!colHasMask) continue;
          const px = originX + (x + 0.5) * cellSize;
          g.beginPath();
          g.moveTo(px, originY);
          g.lineTo(px, originY + lv.height * cellSize);
          g.stroke();
        }
        g.restore();
      }

      // 2. Subtle grid dots for every cell in the shape mask (unoccupied dots shine through cleanly!)
      const occupiedSet = new Set<number>();
      for (const a of lv.arrows) {
        if (!activeSet.has(a.id)) continue;
        for (const c of a.cells) occupiedSet.add(c.y * lv.width + c.x);
      }

      const dotR = Math.max(1.6, Math.min(3.6, cellSize * 0.088));
      g.fillStyle = dotColor;
      for (let y = 0; y < lv.height; y++) {
        for (let x = 0; x < lv.width; x++) {
          if (!lv.mask[y][x]) continue;
          if (occupiedSet.has(y * lv.width + x)) continue;
          const px = originX + (x + 0.5) * cellSize;
          const py = originY + (y + 0.5) * cellSize;
          g.beginPath();
          g.arc(px, py, dotR, 0, Math.PI * 2);
          g.fill();
        }
      }

      // 3. Sightline Ray Preview when Guides (#) are enabled & hovering an arrow
      const hovId = hoveredIdRef.current;
      if (guidesOn && hovId !== null && activeSet.has(hovId)) {
        const hoveredArrow = lv.arrows.find((a) => a.id === hovId);
        if (hoveredArrow) {
          const head = hoveredArrow.cells[hoveredArrow.cells.length - 1];
          const vec = DIR_VECTORS[hoveredArrow.dir];
          const activeArrows = lv.arrows.filter((a) => activeSet.has(a.id));
          const blk = getBlockingInfo(hoveredArrow, activeArrows, lv.width, lv.height);

          const startX = originX + (head.x + 0.5 + vec.x * 0.35) * cellSize;
          const startY = originY + (head.y + 0.5 + vec.y * 0.35) * cellSize;
          let endX: number;
          let endY: number;

          if (blk) {
            endX = originX + (blk.blockingCell.x + 0.5) * cellSize;
            endY = originY + (blk.blockingCell.y + 0.5) * cellSize;
          } else {
            endX = startX + vec.x * (lv.width + 4) * cellSize;
            endY = startY + vec.y * (lv.height + 4) * cellSize;
          }

          g.save();
          g.strokeStyle = blk ? 'rgba(239,68,68,0.45)' : 'rgba(0,136,255,0.5)';
          g.lineWidth = Math.max(2, cellSize * 0.08);
          g.setLineDash([cellSize * 0.18, cellSize * 0.16]);
          g.beginPath();
          g.moveTo(startX, startY);
          g.lineTo(endX, endY);
          g.stroke();

          if (blk) {
            g.setLineDash([]);
            g.fillStyle = 'rgba(239,68,68,0.22)';
            g.beginPath();
            g.arc(endX, endY, cellSize * 0.34, 0, Math.PI * 2);
            g.fill();
          }
          g.restore();
        }
      }

      // 4. Draw Active Arrows
      const pulse = 0.5 + 0.5 * Math.sin(now * 0.0065);
      for (const arrow of lv.arrows) {
        if (!activeSet.has(arrow.id)) continue;

        const isHint = hintId === arrow.id;
        const isHovered = !isLoupe && hovId === arrow.id;
        const blkAnim = blockedRef.current.get(arrow.id);

        let pts: Point2D[] = arrow.cells.map((c) => ({ x: c.x + 0.5, y: c.y + 0.5 }));
        const baseColor = useColorful ? getColorfulArrowHex(arrow.id, isDark) : inkColor;
        let color = isHint ? accentBlue : isHovered ? (useColorful ? baseColor : hoverColor) : baseColor;
        let glow: string | null = isHint
          ? isDark
            ? `rgba(56,189,248,${0.22 + pulse * 0.2})`
            : `rgba(0,136,255,${0.2 + pulse * 0.18})`
          : isHovered
          ? isDark
            ? 'rgba(255,255,255,0.16)'
            : 'rgba(13,27,62,0.12)'
          : null;

        // Blocked recoil bump animation (280ms)
        if (blkAnim) {
          const elapsed = now - blkAnim.startTime;
          const dur = 320;
          if (elapsed >= dur) {
            blockedRef.current.delete(arrow.id);
          } else {
            const t = elapsed / dur;
            // Fast forward lunge (0..0.32), damped recoil back (0.32..1)
            const nudgeFactor =
              t < 0.32
                ? Math.sin((t / 0.32) * (Math.PI / 2))
                : Math.cos(((t - 0.32) / 0.68) * (Math.PI / 2)) *
                  Math.cos(((t - 0.32) / 0.68) * Math.PI * 1.5);
            const dist = Math.max(-0.08, nudgeFactor) * blkAnim.maxNudge;
            const vec = DIR_VECTORS[arrow.dir];
            // Extend path along exit direction & slide slightly forward
            if (dist > 0.001) {
              const head = pts[pts.length - 1];
              const extended = [
                ...pts,
                { x: head.x + vec.x * 2, y: head.y + vec.y * 2 },
              ];
              pts = slicePolyline(extended, dist, arrow.cells.length - 1 + dist);
            }
            color = errorRed;
            glow = errorGlow;
          }
        }

        drawArrowGeometry(
          g,
          pts,
          arrow.dir,
          cellSize,
          originX,
          originY,
          color,
          glow,
          strokeRatio
        );
      }

      // 5. Draw Escaping Arrows (smooth snake uncoiling off the board!)
      const activeEscaping: EscapingArrowAnim[] = [];
      for (const esc of escapingRef.current) {
        const elapsed = (now - esc.startTime) / 1000;
        // Snappy accelerating glide (starts fast, rockets off edge smoothly)
        const speed = 15 + elapsed * 42;
        const dist = elapsed * speed;

        if (dist < esc.totalPathLen + esc.exitDistance) {
          activeEscaping.push(esc);
          const basePts: Point2D[] = esc.arrow.cells.map((c) => ({
            x: c.x + 0.5,
            y: c.y + 0.5,
          }));
          const head = basePts[basePts.length - 1];
          const vec = DIR_VECTORS[esc.arrow.dir];
          const fullTrack: Point2D[] = [
            ...basePts,
            {
              x: head.x + vec.x * (esc.exitDistance + esc.totalPathLen + 4),
              y: head.y + vec.y * (esc.exitDistance + esc.totalPathLen + 4),
            },
          ];

          const visiblePts = slicePolyline(fullTrack, dist, dist + esc.totalPathLen);
          const fadeStart = esc.totalPathLen + esc.exitDistance * 0.55;
          const alpha =
            dist > fadeStart
              ? Math.max(0, 1 - (dist - fadeStart) / (esc.exitDistance * 0.45))
              : 1;

          drawArrowGeometry(
            g,
            visiblePts,
            esc.arrow.dir,
            cellSize,
            originX,
            originY,
            esc.color || accentBlue,
            accentGlow,
            strokeRatio,
            alpha
          );
        }
      }
      if (!isLoupe) {
        escapingRef.current = activeEscaping;
      }

      // 6. Tap & Impact Ripples
      const nextRipples: TapRipple[] = [];
      for (const r of ripplesRef.current) {
        const elapsed = now - r.startTime;
        const dur = 380;
        if (elapsed < dur) {
          nextRipples.push(r);
          const t = elapsed / dur;
          const px = originX + r.gx * cellSize;
          const py = originY + r.gy * cellSize;
          const radius = cellSize * (0.2 + t * 0.65);
          g.save();
          g.strokeStyle = r.color;
          g.globalAlpha = (1 - t) * 0.55;
          g.lineWidth = Math.max(2, cellSize * 0.08 * (1 - t * 0.5));
          g.beginPath();
          g.arc(px, py, radius, 0, Math.PI * 2);
          g.stroke();
          g.restore();
        }
      }
      if (!isLoupe) {
        ripplesRef.current = nextRipples;
      }

      // 7. Gentle First-Move Tap Ring on Level 1 (onboarding)
      if (!isLoupe && onboardId !== null && activeSet.has(onboardId)) {
        const obArrow = lv.arrows.find((a) => a.id === onboardId);
        if (obArrow) {
          const mid = obArrow.cells[Math.floor(obArrow.cells.length / 2)];
          const px = originX + (mid.x + 0.5) * cellSize;
          const py = originY + (mid.y + 0.5) * cellSize;
          const ringT = (now % 1400) / 1400;
          g.save();
          g.strokeStyle = accentBlue;
          g.globalAlpha = (1 - ringT) * 0.65;
          g.lineWidth = 2.5;
          g.beginPath();
          g.arc(px, py, cellSize * (0.28 + ringT * 0.52), 0, Math.PI * 2);
          g.stroke();
          g.restore();
        }
      }
    };

    const renderFrame = (now: number) => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const targetW = Math.max(1, Math.floor(rect.width * dpr));
      const targetH = Math.max(1, Math.floor(rect.height * dpr));

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      // Smoothly ease zoom towards targetZoom
      zoomRef.current += (targetZoomRef.current - zoomRef.current) * 0.22;
      if (Math.abs(targetZoomRef.current - zoomRef.current) < 0.002) {
        zoomRef.current = targetZoomRef.current;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      const { cellSize, originX, originY } = getTransform(
        rect.width,
        rect.height,
        zoomRef.current
      );

      drawScene(ctx, rect.width, rect.height, now, cellSize, originX, originY, false);

      // Optional Magnifier Loupe (inspired by Screenshot 4 for dense Hard/Master boards!)
      const ptr = pointerPosRef.current;
      if (propsRef.current.magnifierEnabled && ptr) {
        const loupeR = Math.min(82, Math.max(62, rect.width * 0.14));
        // Position loupe cleanly above/beside pointer so finger/cursor doesn't cover it
        const lx = Math.max(loupeR + 12, Math.min(rect.width - loupeR - 12, ptr.x));
        const ly =
          ptr.y > loupeR * 2.2
            ? ptr.y - loupeR * 1.15
            : Math.min(rect.height - loupeR - 12, ptr.y + loupeR * 1.15);

        const magFactor = 2.2;
        const magCell = cellSize * magFactor;
        const magOriginX = lx - ((ptr.x - originX) / cellSize) * magCell;
        const magOriginY = ly - ((ptr.y - originY) / cellSize) * magCell;

        ctx.save();
        // Soft elevation shadow
        ctx.shadowColor = 'rgba(13, 27, 62, 0.22)';
        ctx.shadowBlur = 22;
        ctx.shadowOffsetY = 6;
        ctx.beginPath();
        ctx.arc(lx, ly, loupeR, 0, Math.PI * 2);
        ctx.fillStyle = propsRef.current.darkMode ? '#111C33' : '#F8FAFC';
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.beginPath();
        ctx.arc(lx, ly, loupeR - 3, 0, Math.PI * 2);
        ctx.clip();
        drawScene(ctx, rect.width, rect.height, now, magCell, magOriginX, magOriginY, true);
        // Subtle crosshair center dot
        ctx.fillStyle = 'rgba(0,136,255,0.45)';
        ctx.beginPath();
        ctx.arc(lx, ly, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Crisp white ring frame
        ctx.save();
        ctx.beginPath();
        ctx.arc(lx, ly, loupeR, 0, Math.PI * 2);
        ctx.strokeStyle = propsRef.current.darkMode ? '#334155' : '#FFFFFF';
        ctx.lineWidth = 5;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(lx, ly, loupeR + 2, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(13, 27, 62, 0.08)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Pointer & Wheel Handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    activeTouchesRef.current.set(e.pointerId, { x, y });
    pointerPosRef.current = { x, y };

    // Two-finger pinch start
    if (activeTouchesRef.current.size === 2) {
      const pts = Array.from(activeTouchesRef.current.values());
      pinchStartRef.current = {
        dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y),
        zoom: targetZoomRef.current,
      };
      pointerDownRef.current = null;
      return;
    }

    pointerDownRef.current = {
      id: e.pointerId,
      startX: x,
      startY: y,
      panStartX: panRef.current.x,
      panStartY: panRef.current.y,
      isDragging: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    pointerPosRef.current = { x, y };

    if (activeTouchesRef.current.has(e.pointerId)) {
      activeTouchesRef.current.set(e.pointerId, { x, y });
    }

    // Pinch zoom
    if (activeTouchesRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(activeTouchesRef.current.values());
      const curDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const ratio = curDist / Math.max(10, pinchStartRef.current.dist);
      const nextZ = Math.max(1, Math.min(2.6, pinchStartRef.current.zoom * ratio));
      targetZoomRef.current = nextZ;
      propsRef.current.onZoomChange(Number(nextZ.toFixed(2)));
      return;
    }

    // Pan when zoomed in
    const down = pointerDownRef.current;
    if (down && down.id === e.pointerId) {
      const dx = x - down.startX;
      const dy = y - down.startY;
      if (Math.hypot(dx, dy) > 9 && zoomRef.current > 1.04) {
        down.isDragging = true;
        panRef.current.x = down.panStartX + dx;
        panRef.current.y = down.panStartY + dy;
      }
      return;
    }

    // Desktop hover detection
    if (e.pointerType === 'mouse') {
      hoveredIdRef.current = hitTestArrow(x, y, rect.width, rect.height);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    activeTouchesRef.current.delete(e.pointerId);
    if (activeTouchesRef.current.size < 2) {
      pinchStartRef.current = null;
    }

    const down = pointerDownRef.current;
    if (down && down.id === e.pointerId) {
      pointerDownRef.current = null;
      if (!down.isDragging && canvas) {
        const rect = canvas.getBoundingClientRect();
        handleTapAt(e.clientX - rect.left, e.clientY - rect.top);
      }
    }
    if (e.pointerType !== 'mouse') {
      pointerPosRef.current = null;
      hoveredIdRef.current = null;
    }
  };

  const handlePointerLeave = () => {
    hoveredIdRef.current = null;
    pointerPosRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    if (Math.abs(e.deltaY) < 1) return;
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    const nextZ = Math.max(1, Math.min(2.6, targetZoomRef.current * factor));
    targetZoomRef.current = nextZ;
    propsRef.current.onZoomChange(Number(nextZ.toFixed(2)));
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full select-none touch-none overflow-hidden"
    >
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerLeave}
        onWheel={handleWheel}
        className="block w-full h-full cursor-pointer"
        aria-label="Interactive Arrow Escape puzzle board"
      />
    </div>
  );
};
