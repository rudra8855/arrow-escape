import React, { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { LevelData } from '../game/types';
import { MiniBoardPreview } from './MiniBoardPreview';

interface VictoryScreenProps {
  level: LevelData;
  movesCount: number;
  livesRemaining: number;
  coinsEarned?: number;
  onNextLevel: () => void;
  onMainMenu: () => void;
}

interface ConfettiPiece {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  color: string;
}

const CONFETTI_COLORS = [
  '#FF6B8B',
  '#FFE14D',
  '#5CE1E6',
  '#8CE99A',
  '#FFFFFF',
  '#B197FC',
  '#FFA94D',
];

export const VictoryScreen: React.FC<VictoryScreenProps> = ({
  level,
  movesCount,
  livesRemaining,
  coinsEarned = 0,
  onNextLevel,
  onMainMenu,
}) => {
  const confettiCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Smooth falling confetti animation
  useEffect(() => {
    const canvas = confettiCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let rafId = 0;
    const pieces: ConfettiPiece[] = [];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    for (let i = 0; i < 65; i++) {
      pieces.push({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight * 0.7 - window.innerHeight * 0.35,
        w: 6 + Math.random() * 7,
        h: 11 + Math.random() * 9,
        vx: (Math.random() - 0.5) * 1.4,
        vy: 1.4 + Math.random() * 2.2,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.12,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      });
    }

    const tick = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      for (const p of pieces) {
        p.x += p.vx + Math.sin(p.angle * 0.5) * 0.4;
        p.y += p.vy;
        p.angle += p.spin;

        if (p.y > h + 24) {
          p.y = -18;
          p.x = Math.random() * w;
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = 0.92;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const isCustom = Boolean(level.config.isCustom);

  return (
    <div className="fixed inset-0 z-40 overflow-hidden bg-[#0A91FF] flex flex-col items-center justify-center px-6 py-8">
      {/* Rotating radial sunburst backdrop */}
      <div
        aria-hidden="true"
        className="sunburst-rays pointer-events-none fixed left-1/2 top-1/2 w-[260vmax] h-[260vmax]"
      />
      {/* Subtle radial vignette for crisp center legibility */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-radial from-transparent via-transparent to-[#0058B8]/40"
      />

      {/* Confetti overlay */}
      <canvas
        ref={confettiCanvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 w-full h-full"
      />

      {/* Center Content */}
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-sm flex flex-col items-center text-center"
      >
        <p className="text-sm font-semibold text-white/90 tracking-wide mb-1">
          {isCustom
            ? `${level.config.shapeLabel} · ${level.config.difficulty}`
            : `Level ${level.config.levelNumber} · ${level.config.shapeLabel}`}
        </p>

        <h1
          className="font-display text-4xl sm:text-[2.6rem] font-extrabold text-white tracking-tight drop-shadow-sm mb-7"
          style={{ textWrap: 'balance' }}
        >
          Level Completed!
        </h1>

        {/* White Artwork Card framing the solved puzzle silhouette */}
        <motion.div
          initial={{ scale: 0.88, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.08, duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="w-64 h-64 sm:w-72 sm:h-72 bg-white rounded-[28px] shadow-[0_24px_60px_-12px_rgba(0,42,102,0.34)] p-6 flex items-center justify-center mb-6"
        >
          <MiniBoardPreview
            level={level}
            className="w-full h-full"
            strokeColor="#0D1B3E"
          />
        </motion.div>

        {/* Clean unboxed completion stats */}
        <div className="flex flex-wrap items-center justify-center gap-3 text-sm font-medium text-white/90 tabular-nums mb-7">
          <span>{movesCount} arrows cleared</span>
          <span aria-hidden="true">·</span>
          <span>
            {livesRemaining}/3 {livesRemaining === 1 ? 'heart' : 'hearts'} kept
          </span>
          {coinsEarned > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-bold text-amber-200">+{coinsEarned} coins</span>
            </>
          )}
        </div>

        {/* Primary Action Button */}
        <button
          type="button"
          onClick={onNextLevel}
          className="w-full max-w-[300px] h-14 rounded-full bg-white text-[#0088FF] font-display text-lg font-bold shadow-[0_12px_30px_-6px_rgba(0,42,102,0.28)] hover:bg-slate-50 active:scale-[0.98] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white whitespace-nowrap"
        >
          {isCustom ? 'New Puzzle' : 'Next Level'}
        </button>

        {/* Secondary Main link */}
        <button
          type="button"
          onClick={onMainMenu}
          className="mt-4 px-6 py-2.5 text-base font-bold text-white/95 hover:text-white active:opacity-80 transition-opacity cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white rounded-lg whitespace-nowrap"
        >
          Main
        </button>
      </motion.div>
    </div>
  );
};
