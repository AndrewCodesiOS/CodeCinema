import { roundRectPath } from './math';

/**
 * Subtle visual brand kit for Chessaos.com ("Chess, with chaos tiles.").
 * Shared across shorts so props, screens, and end-tags stay faithful to the
 * real monochrome-board + dashed-teal chaos-tile identity.
 */
export const CHESSAOS_BRAND = {
  name: 'Chessaos',
  domain: 'chessaos.com',
  url: 'https://chessaos.com',
  tagline: 'Chess, with chaos tiles.',
  iconAsset: './assets/aistudio/image_3f54a590.png',
  colors: {
    obsidian: '#0B0D0F',
    panel: '#121619',
    panelBorder: '#232B30',
    teal: '#28C9AA',
    tealBright: '#3EE6C5',
    tealDim: 'rgba(40, 201, 170, 0.28)',
    boardDark: '#474C52',
    boardLight: '#E3E6E9',
    white: '#F4F6F8',
    muted: '#8B969E',
  },
} as const;

/**
 * Draws a single monochrome chess square with an optional Chessaos "chaos tile"
 * overlay (dashed teal rounded-square border + centered hollow teal diamond).
 */
export function drawChaosTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  isLight: boolean,
  armed: boolean,
  alpha = 1
): void {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = isLight ? CHESSAOS_BRAND.colors.boardLight : CHESSAOS_BRAND.colors.boardDark;
  ctx.fillRect(x, y, size, size);

  if (armed) {
    const pad = Math.max(1.2, size * 0.08);
    const inner = size - pad * 2;
    ctx.strokeStyle = CHESSAOS_BRAND.colors.teal;
    ctx.lineWidth = Math.max(1, size * 0.065);
    ctx.setLineDash([Math.max(2, size * 0.14), Math.max(1.5, size * 0.11)]);
    roundRectPath(ctx, x + pad, y + pad, inner, inner, Math.max(1.5, size * 0.16));
    ctx.stroke();
    ctx.setLineDash([]);

    // Hollow centered chaos-tile diamond
    const cx = x + size * 0.5;
    const cy = y + size * 0.5;
    const dr = Math.max(2, size * 0.16);
    ctx.beginPath();
    ctx.moveTo(cx, cy - dr);
    ctx.lineTo(cx + dr, cy);
    ctx.lineTo(cx, cy + dr);
    ctx.lineTo(cx - dr, cy);
    ctx.closePath();
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Draws the Chessaos knight-in-dashed-diamond icon cleanly in Canvas 2D vectors.
 * Matches the official icon (white knight outlined in teal inside dashed square + diamond).
 */
export function drawChessaosEmblem(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  alpha = 1
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.globalAlpha *= alpha;

  const s = size / 24;
  ctx.scale(s, s);

  // Outer dashed rounded square
  ctx.strokeStyle = CHESSAOS_BRAND.colors.teal;
  ctx.lineWidth = 1.2;
  ctx.setLineDash([2.4, 2]);
  roundRectPath(ctx, -10.5, -10.5, 21, 21, 4.5);
  ctx.stroke();

  // Inner rotated dashed diamond
  ctx.save();
  ctx.rotate(Math.PI / 4);
  roundRectPath(ctx, -7.2, -7.2, 14.4, 14.4, 1.5);
  ctx.stroke();
  ctx.restore();
  ctx.setLineDash([]);

  // Minimal white knight silhouette with crisp teal rim
  ctx.fillStyle = CHESSAOS_BRAND.colors.white;
  ctx.strokeStyle = CHESSAOS_BRAND.colors.teal;
  ctx.lineWidth = 1.1;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-5.2, 6.2);
  ctx.lineTo(5.2, 6.2);
  ctx.lineTo(5.2, 4.2);
  ctx.lineTo(3.8, 3.6);
  ctx.quadraticCurveTo(5.4, -1.6, 2.2, -5.2);
  ctx.lineTo(-0.5, -7.2);
  ctx.lineTo(-1.8, -5.2);
  ctx.lineTo(-5.2, -2.1);
  ctx.quadraticCurveTo(-5.8, -0.4, -4.0, 0.2);
  ctx.lineTo(-1.4, -0.6);
  ctx.quadraticCurveTo(-3.2, 1.8, -4.4, 4.2);
  ctx.lineTo(-5.2, 4.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Knight eye dot
  ctx.fillStyle = CHESSAOS_BRAND.colors.obsidian;
  ctx.beginPath();
  ctx.arc(-2.0, -3.1, 0.85, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Draws the "Chessaos" wordmark with white "Chess" and chaos-tile teal "aos".
 */
export function drawChessaosWordmark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  fontSize = 13,
  align: 'left' | 'center' | 'right' = 'left'
): void {
  ctx.save();
  ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
  ctx.textBaseline = 'alphabetic';

  const w1 = ctx.measureText('Chess').width;
  const w2 = ctx.measureText('aos').width;
  const total = w1 + w2;

  let startX = x;
  if (align === 'center') startX = x - total * 0.5;
  if (align === 'right') startX = x - total;

  ctx.textAlign = 'left';
  ctx.fillStyle = CHESSAOS_BRAND.colors.white;
  ctx.fillText('Chess', startX, y);
  ctx.fillStyle = CHESSAOS_BRAND.colors.teal;
  ctx.fillText('aos', startX + w1, y);
  ctx.restore();
}
