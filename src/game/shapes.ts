import { ShapeId } from './types';

export interface ShapeMeta {
  id: ShapeId;
  label: string;
  defaultSize: [number, number];
  /** Compact SVG path in 0..24 viewBox for UI shape pickers */
  iconPath: string;
}

export const SHAPE_LIST: ShapeMeta[] = [
  {
    id: 'rectangle',
    label: 'Classic',
    defaultSize: [9, 11],
    iconPath: 'M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z',
  },
  {
    id: 'heart',
    label: 'Heart',
    defaultSize: [19, 17],
    iconPath: 'M12 20.5S3.5 15 3.5 8.8A4.8 4.8 0 0 1 12 5.9a4.8 4.8 0 0 1 8.5 2.9c0 6.2-8.5 11.7-8.5 11.7z',
  },
  {
    id: 'leaf',
    label: 'Leaf',
    defaultSize: [19, 19],
    iconPath: 'M5 5c7.5 0 13.5 5 14 13-8-.5-14-6-14-13zm12 12l2.5 2.5',
  },
  {
    id: 'diamond',
    label: 'Diamond',
    defaultSize: [15, 15],
    iconPath: 'M12 3l9 9-9 9-9-9 9-9z',
  },
  {
    id: 'star',
    label: 'Star',
    defaultSize: [19, 19],
    iconPath: 'M12 3l2.7 5.6 6.2.9-4.5 4.4 1.1 6.1L12 17.1 6.5 20l1.1-6.1-4.5-4.4 6.2-.9L12 3z',
  },
  {
    id: 'crown',
    label: 'Crown',
    defaultSize: [17, 13],
    iconPath: 'M3 18h18l-1.5-10-4.5 4-3-6-3 6-4.5-4L3 18z',
  },
  {
    id: 'tree',
    label: 'Pine',
    defaultSize: [15, 17],
    iconPath: 'M12 3l6 7h-3l4 6H5l4-6H6l6-7zm-1.5 13h3v5h-3v-5z',
  },
  {
    id: 'butterfly',
    label: 'Butterfly',
    defaultSize: [19, 15],
    iconPath: 'M12 9C9.5 4.5 3.5 4 3.5 8.5c0 2.5 2.5 4 4.5 4.5-2 .5-3.5 2-3 4.5.5 2.5 4.5 2 7-2.5 2.5 4.5 6.5 5 7 2.5.5-2.5-1-4-3-4.5 2-.5 4.5-2 4.5-4.5 0-4.5-6-4-8.5.5z',
  },
  {
    id: 'cat',
    label: 'Cat',
    defaultSize: [15, 15],
    iconPath: 'M5 10V4l4 3h6l4-3v6a7 7 0 0 1-14 0z',
  },
  {
    id: 'rocket',
    label: 'Rocket',
    defaultSize: [15, 19],
    iconPath: 'M12 3c3 2.5 4.5 6 4.5 10l2.5 3.5-3.5-.5-1.5 3h-4l-1.5-3-3.5.5L7.5 13C7.5 9 9 5.5 12 3z',
  },
  {
    id: 'plus',
    label: 'Cross',
    defaultSize: [13, 13],
    iconPath: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6V3z',
  },
  {
    id: 'moon',
    label: 'Crescent',
    defaultSize: [15, 15],
    iconPath: 'M18 14.5A7.5 7.5 0 0 1 9.5 6a7.5 7.5 0 1 0 8.5 8.5z',
  },
  {
    id: 'fish',
    label: 'Fish',
    defaultSize: [19, 13],
    iconPath: 'M3 12c2.5-4.5 7.5-5.5 12-2.5L20 6v12l-5-3.5c-4.5 3-9.5 2-12-2.5z',
  },
  {
    id: 'arrow',
    label: 'Arrow',
    defaultSize: [15, 17],
    iconPath: 'M12 3l8 8h-5v10H9V11H4l8-8z',
  },
  {
    id: 'house',
    label: 'House',
    defaultSize: [15, 15],
    iconPath: 'M3 11l9-8 9 8v9H3v-9z',
  },
  {
    id: 'shield',
    label: 'Shield',
    defaultSize: [15, 17],
    iconPath: 'M5 4h14v7c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V4z',
  },
];

export function getShapeMeta(shape: ShapeId): ShapeMeta {
  return SHAPE_LIST.find((s) => s.id === shape) ?? SHAPE_LIST[0];
}

function pointInPolygon(px: number, py: number, polygon: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    const intersect =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function createStarPolygon(points: number, outerR: number, innerR: number): [number, number][] {
  const poly: [number, number][] = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / points - Math.PI / 2;
    poly.push([Math.cos(angle) * r, Math.sin(angle) * r]);
  }
  return poly;
}

const STAR_POLY = createStarPolygon(5, 0.98, 0.44);

/**
 * Keep only the largest 4-connected component so no detached 1-cell islands remain,
 * and trim empty outer borders.
 */
function cleanAndTrimMask(raw: boolean[][]): { mask: boolean[][]; width: number; height: number } {
  const h = raw.length;
  const w = raw[0]?.length ?? 0;
  const visited: boolean[][] = Array.from({ length: h }, () => Array(w).fill(false));
  let bestComponent: [number, number][] = [];

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!raw[y][x] || visited[y][x]) continue;
      const queue: [number, number][] = [[x, y]];
      const comp: [number, number][] = [];
      visited[y][x] = true;
      while (queue.length > 0) {
        const [cx, cy] = queue.shift()!;
        comp.push([cx, cy]);
        for (const [dx, dy] of dirs) {
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx >= 0 && nx < w && ny >= 0 && ny < h && raw[ny][nx] && !visited[ny][nx]) {
            visited[ny][nx] = true;
            queue.push([nx, ny]);
          }
        }
      }
      if (comp.length > bestComponent.length) {
        bestComponent = comp;
      }
    }
  }

  if (bestComponent.length === 0) {
    return { mask: [[true, true], [true, true]], width: 2, height: 2 };
  }

  let minX = w;
  let maxX = 0;
  let minY = h;
  let maxY = 0;
  for (const [x, y] of bestComponent) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }

  const nw = maxX - minX + 1;
  const nh = maxY - minY + 1;
  const mask: boolean[][] = Array.from({ length: nh }, () => Array(nw).fill(false));
  for (const [x, y] of bestComponent) {
    mask[y - minY][x - minX] = true;
  }

  return { mask, width: nw, height: nh };
}

export function buildShapeMask(
  shape: ShapeId,
  width: number,
  height: number
): { mask: boolean[][]; width: number; height: number } {
  const raw: boolean[][] = Array.from({ length: height }, () => Array(width).fill(false));

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      // Normalized coordinates in [-1, 1]
      const nx = width === 1 ? 0 : ((x + 0.5) / width) * 2 - 1;
      const ny = height === 1 ? 0 : ((y + 0.5) / height) * 2 - 1;

      let inside = false;

      switch (shape) {
        case 'rectangle':
          inside = true;
          break;

        case 'heart': {
          // Flip Y so cleft is on top and point is at bottom
          const hx = nx * 1.18;
          const hy = -ny * 1.16 + 0.14;
          const eq = Math.pow(hx * hx + hy * hy - 1, 3) - hx * hx * hy * hy * hy;
          inside = eq <= 0.02;
          break;
        }

        case 'leaf': {
          // Diagonal leaf from top-left (-1,-1) to bottom-right (+1,+1) with stem
          const u = (nx + ny) * 0.7071; // axis along leaf length
          const v = (nx - ny) * 0.7071; // axis perpendicular to leaf
          // Leaf blade: u in [-0.95, 0.65]
          if (u >= -0.95 && u <= 0.65) {
            const t = (u + 0.95) / 1.6; // 0 at top-left tip, 1 at base
            const halfWidth = 0.76 * Math.pow(Math.sin(t * Math.PI), 0.72);
            if (Math.abs(v) <= halfWidth) {
              inside = true;
            }
          }
          // Cute diagonal stem extending toward bottom-right
          if (u > 0.55 && u <= 1.05 && Math.abs(v) <= 0.14) {
            inside = true;
          }
          break;
        }

        case 'diamond':
          inside = Math.abs(nx) + Math.abs(ny) <= 1.02;
          break;

        case 'star':
          inside = pointInPolygon(nx, ny, STAR_POLY);
          break;

        case 'plus':
          inside = Math.abs(nx) <= 0.38 || Math.abs(ny) <= 0.38;
          break;

        case 'tree': {
          // Three layered pine triangles + trunk
          const tier1 = ny >= -1.0 && ny <= -0.35 && Math.abs(nx) <= ((ny + 1.0) / 0.65) * 0.52 + 0.08;
          const tier2 = ny >= -0.5 && ny <= 0.15 && Math.abs(nx) <= ((ny + 0.5) / 0.65) * 0.76 + 0.12;
          const tier3 = ny >= -0.05 && ny <= 0.62 && Math.abs(nx) <= ((ny + 0.05) / 0.67) * 0.95 + 0.16;
          const trunk = ny > 0.62 && ny <= 1.0 && Math.abs(nx) <= 0.22;
          inside = tier1 || tier2 || tier3 || trunk;
          break;
        }

        case 'crown': {
          const base = ny >= 0.12 && ny <= 0.92 && Math.abs(nx) <= 0.94;
          // 3 triangular peaks rising from ny = 0.15 up to -0.88
          const leftPeak = ny >= -0.78 && ny <= 0.18 && Math.abs(nx + 0.66) <= ((ny + 0.78) / 0.96) * 0.36 + 0.05;
          const centerPeak = ny >= -0.94 && ny <= 0.18 && Math.abs(nx) <= ((ny + 0.94) / 1.12) * 0.42 + 0.05;
          const rightPeak = ny >= -0.78 && ny <= 0.18 && Math.abs(nx - 0.66) <= ((ny + 0.78) / 0.96) * 0.36 + 0.05;
          inside = base || leftPeak || centerPeak || rightPeak;
          break;
        }

        case 'butterfly': {
          const ax = Math.abs(nx);
          // Central thorax
          const body = ax <= 0.16 && ny >= -0.68 && ny <= 0.72;
          // Upper wing ellipse
          const ux = (ax - 0.54) / 0.48;
          const uy = (ny + 0.28) / 0.58;
          const upperWing = ux * ux + uy * uy <= 1.0;
          // Lower wing ellipse
          const lx = (ax - 0.44) / 0.38;
          const ly = (ny - 0.42) / 0.46;
          const lowerWing = lx * lx + ly * ly <= 1.0;
          inside = body || upperWing || lowerWing;
          break;
        }

        case 'cat': {
          // Rounded face
          const fx = nx / 0.88;
          const fy = (ny - 0.14) / 0.78;
          const face = fx * fx + fy * fy <= 1.0;
          // Pointed ears
          const leftEar =
            ny >= -0.96 && ny <= -0.25 && nx >= -0.84 && nx <= -0.15 && nx + ny * 0.62 <= -0.45 && -nx + ny * 0.45 <= 0.72;
          const rightEar =
            ny >= -0.96 && ny <= -0.25 && nx <= 0.84 && nx >= 0.15 && -nx + ny * 0.62 <= -0.45 && nx + ny * 0.45 <= 0.72;
          inside = face || leftEar || rightEar;
          break;
        }

        case 'rocket': {
          // Nose cone
          const nose = ny >= -0.98 && ny <= -0.35 && Math.abs(nx) <= ((ny + 0.98) / 0.63) * 0.48 + 0.04;
          // Fuselage
          const fuselage = ny > -0.35 && ny <= 0.65 && Math.abs(nx) <= 0.48;
          // Swept side fins
          const fins = ny >= 0.12 && ny <= 0.78 && Math.abs(nx) <= 0.48 + ((ny - 0.12) / 0.66) * 0.46;
          // Thruster nozzle
          const nozzle = ny > 0.65 && ny <= 0.94 && Math.abs(nx) <= 0.26;
          inside = nose || fuselage || fins || nozzle;
          break;
        }

        case 'moon': {
          const outer = nx * nx + ny * ny <= 0.94 * 0.94;
          const cutX = nx - 0.44;
          const cutY = ny + 0.18;
          const inner = cutX * cutX + cutY * cutY <= 0.72 * 0.72;
          inside = outer && !inner;
          break;
        }

        case 'fish': {
          // Fish body oval shifted slightly left
          const bx = (nx + 0.22) / 0.74;
          const by = ny / 0.72;
          const body = bx * bx + by * by <= 1.0;
          // Tail fin on right
          const tail = nx >= 0.35 && nx <= 0.98 && Math.abs(ny) <= ((nx - 0.25) / 0.73) * 0.76;
          inside = body || tail;
          break;
        }

        case 'arrow': {
          const head = ny >= -0.98 && ny <= 0.05 && Math.abs(nx) <= ((ny + 0.98) / 1.03) * 0.96 + 0.04;
          const shaft = ny > 0.05 && ny <= 0.98 && Math.abs(nx) <= 0.38;
          inside = head || shaft;
          break;
        }

        case 'house': {
          const roof = ny >= -0.96 && ny <= -0.05 && Math.abs(nx) <= ((ny + 0.96) / 0.91) * 0.98 + 0.06;
          const walls = ny > -0.05 && ny <= 0.96 && Math.abs(nx) <= 0.78;
          inside = roof || walls;
          break;
        }

        case 'shield': {
          if (ny >= -0.94 && ny <= 0.02) {
            inside = Math.abs(nx) <= 0.86;
          } else if (ny > 0.02 && ny <= 0.96) {
            const t = (ny - 0.02) / 0.94; // 0 to 1
            inside = Math.abs(nx) <= 0.86 * Math.sqrt(Math.max(0, 1 - t * t * 0.98));
          }
          break;
        }
      }

      raw[y][x] = inside;
    }
  }

  return cleanAndTrimMask(raw);
}
