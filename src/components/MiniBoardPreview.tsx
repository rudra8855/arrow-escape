import React from 'react';
import { ArrowDef, DIR_VECTORS, LevelData } from '../game/types';

interface MiniBoardPreviewProps {
  level: LevelData;
  className?: string;
  strokeColor?: string;
  dotColor?: string;
  showDots?: boolean;
  highlightArrowId?: number | null;
}

/**
 * Lightweight crisp vector renderer of a puzzle silhouette.
 * Used inside the Victory celebration card and Main Menu preview.
 */
export const MiniBoardPreview: React.FC<MiniBoardPreviewProps> = ({
  level,
  className = '',
  strokeColor = '#0D1B3E',
  dotColor = '#CBD5E1',
  showDots = false,
  highlightArrowId = null,
}) => {
  const { width, height, arrows, mask } = level;
  const pad = 1.2;
  const vbW = width + pad * 2;
  const vbH = height + pad * 2;
  const maxDim = Math.max(width, height);
  const strokeWidth = maxDim >= 18 ? 0.24 : maxDim >= 12 ? 0.27 : 0.3;
  const headLen = strokeWidth * 2.15;
  const headHalfW = strokeWidth * 1.55;

  const renderArrow = (arrow: ArrowDef) => {
    const pts = arrow.cells;
    if (pts.length < 2) return null;

    const head = pts[pts.length - 1];
    const vec = DIR_VECTORS[arrow.dir];
    const cx = (x: number) => x + 0.5 + pad;
    const cy = (y: number) => y + 0.5 + pad;

    // Shorten final segment slightly so the rounded line cap sits tucked inside the arrowhead
    const tipX = cx(head.x) + vec.x * 0.28;
    const tipY = cy(head.y) + vec.y * 0.28;
    const baseX = tipX - vec.x * headLen;
    const baseY = tipY - vec.y * headLen;
    const perpX = -vec.y;
    const perpY = vec.x;

    const pathPoints = pts.map((p, idx) => {
      if (idx === pts.length - 1) {
        return `${(baseX + vec.x * (headLen * 0.25)).toFixed(3)},${(
          baseY +
          vec.y * (headLen * 0.25)
        ).toFixed(3)}`;
      }
      return `${cx(p.x).toFixed(3)},${cy(p.y).toFixed(3)}`;
    });

    const d = `M ${pathPoints[0]} ` + pathPoints.slice(1).map((p) => `L ${p}`).join(' ');

    const p1x = (baseX + perpX * headHalfW).toFixed(3);
    const p1y = (baseY + perpY * headHalfW).toFixed(3);
    const p2x = (baseX - perpX * headHalfW).toFixed(3);
    const p2y = (baseY - perpY * headHalfW).toFixed(3);

    const isHighlighted = highlightArrowId === arrow.id;
    const color = isHighlighted ? '#0088FF' : strokeColor;

    return (
      <g key={arrow.id}>
        {isHighlighted && (
          <path
            d={d}
            fill="none"
            stroke="rgba(0,136,255,0.22)"
            strokeWidth={strokeWidth * 2.3}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        <path
          d={d}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <polygon
          points={`${tipX.toFixed(3)},${tipY.toFixed(3)} ${p1x},${p1y} ${p2x},${p2y}`}
          fill={color}
          stroke={color}
          strokeWidth={strokeWidth * 0.16}
          strokeLinejoin="round"
        />
      </g>
    );
  };

  return (
    <svg
      viewBox={`0 0 ${vbW} ${vbH}`}
      className={className}
      role="img"
      aria-label={`${level.config.shapeLabel} arrow puzzle silhouette`}
    >
      {showDots &&
        mask.map((row, y) =>
          row.map((active, x) =>
            active ? (
              <circle
                key={`${x}-${y}`}
                cx={x + 0.5 + pad}
                cy={y + 0.5 + pad}
                r={0.09}
                fill={dotColor}
              />
            ) : null
          )
        )}
      {arrows.map(renderArrow)}
    </svg>
  );
};
