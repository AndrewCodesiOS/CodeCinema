import kitchenCloseupUrl from '../assets/images/kitchen_closeup_bokeh_1798658952900.jpg';
import kitchenExitUrl from '../assets/images/kitchen_exit_backdrop_1798658955502.jpg';
import kitchenWideUrl from '../assets/images/kitchen_wide_backdrop_1798658952190.jpg';
import { clamp, lerp, mulberry32, roundRectPath } from '../story/math';

export type BackdropPlateId = 'wide' | 'closeup' | 'exit';

interface DustMote {
  x: number;
  y: number;
  r: number;
  speed: number;
  phase: number;
}

const rng = mulberry32(5009);
const DUST_MOTES: DustMote[] = Array.from({ length: 34 }, () => ({
  x: 20 + rng() * 440,
  y: 90 + rng() * 580,
  r: 0.9 + rng() * 1.9,
  speed: 5 + rng() * 9,
  phase: rng() * Math.PI * 2,
}));

export interface DoorGeometry25D {
  frameX: number;
  frameY: number;
  frameW: number;
  frameH: number;
  knobX: number;
  knobY: number;
}

/**
 * Computes the exact live screen coordinates of the painted front door & its brass doorknob
 * fitted seamlessly into `kitchen_exit_backdrop`'s hallway opening (`x: 392..540, y: 262..668`).
 */
export function getPaintedDoorMetrics(doorOpen: number): DoorGeometry25D {
  const frameX = 392;
  const frameY = 262;
  const frameW = 148;
  const frameH = 406;
  const open = clamp(doorOpen, 0, 1);

  // Door hinges on the right wall edge (x = 540), swinging cleanly outward into the hallway
  const leafWidth = lerp(frameW, 30, open);
  const leafLeftX = frameX + frameW - leafWidth;
  const knobX = leafLeftX + Math.max(8, leafWidth * 0.14);
  const knobY = frameY + frameH * 0.54;

  return { frameX, frameY, frameW, frameH, knobX, knobY };
}

/**
 * Preloads the three studio-painted 5:00 a.m. kitchen 9:16 plates so canvas compositing
 * runs smoothly at 60fps and exports cleanly via captureStream without tainting the canvas.
 */
export class StudioBackdropManager {
  private readonly images: Record<BackdropPlateId, HTMLImageElement>;
  private readonly loaded: Record<BackdropPlateId, boolean> = {
    wide: false,
    closeup: false,
    exit: false,
  };

  constructor() {
    const load = (id: BackdropPlateId, src: string) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        this.loaded[id] = true;
      };
      img.src = src;
      return img;
    };

    this.images = {
      wide: load('wide', kitchenWideUrl),
      closeup: load('closeup', kitchenCloseupUrl),
      exit: load('exit', kitchenExitUrl),
    };
  }

  public async waitUntilReady(): Promise<void> {
    const entries = Object.entries(this.images) as [BackdropPlateId, HTMLImageElement][];
    await Promise.all(
      entries.map(async ([id, img]) => {
        if (this.loaded[id] || (img.complete && img.naturalWidth > 0)) {
          this.loaded[id] = true;
          return;
        }
        await new Promise<void>((resolve) => {
          const done = () => {
            if (img.naturalWidth > 0) this.loaded[id] = true;
            resolve();
          };
          img.addEventListener('load', done, { once: true });
          img.addEventListener('error', done, { once: true });
        });
      })
    );
  }

  public drawBackdrop(
    ctx: CanvasRenderingContext2D,
    plate: BackdropPlateId,
    opts: {
      time: number;
      laptopGlow: number;
      panX?: number;
      panY?: number;
      zoom?: number;
      darken?: number;
    }
  ): void {
    const { time, laptopGlow, panX = 0, panY = 0, zoom = 1.04, darken = 0 } = opts;
    const w = 540;
    const h = 960;

    ctx.save();

    // Rich 5 a.m. deep slate fallback base
    const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
    baseGrad.addColorStop(0, '#0B1424');
    baseGrad.addColorStop(0.6, '#101C30');
    baseGrad.addColorStop(1, '#070B13');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);

    // Draw bespoke studio-painted 9:16 artwork with smooth 2.5D parallax transform
    const img = this.images[plate];
    if (this.loaded[plate] && img.naturalWidth > 0) {
      ctx.save();
      ctx.translate(w * 0.5 + panX, h * 0.5 + panY);
      ctx.scale(zoom, zoom);
      ctx.drawImage(img, -w * 0.5, -h * 0.5, w, h);
      ctx.restore();
    }

    // Subtle dark atmosphere grading if requested (for close-up separation)
    if (darken > 0.01) {
      ctx.fillStyle = `rgba(6, 10, 18, ${clamp(darken, 0, 0.7).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    // Live animated blinking 5:00 LED microwave clock pulse on wide plate
    if (plate === 'wide') {
      const blink = Math.floor(time * 2) % 2 === 0 ? 1 : 0.45;
      const ledGrad = ctx.createRadialGradient(330 + panX, 421 + panY, 2, 330 + panX, 421 + panY, 24);
      ledGrad.addColorStop(0, `rgba(92, 240, 200, ${(0.24 * blink).toFixed(3)})`);
      ledGrad.addColorStop(1, 'rgba(92, 240, 200, 0)');
      ctx.fillStyle = ledGrad;
      ctx.beginPath();
      ctx.arc(330 + panX, 421 + panY, 24, 0, Math.PI * 2);
      ctx.fill();
    }

    // Dynamic teal-cyan Chessaos laptop glow bouncing gently across the 5 a.m. kitchen!
    if (laptopGlow > 0.02) {
      const lg = ctx.createRadialGradient(210, 675, 16, 210, 620, 320);
      lg.addColorStop(0, `rgba(62, 220, 198, ${(0.22 * laptopGlow).toFixed(3)})`);
      lg.addColorStop(0.55, `rgba(48, 168, 206, ${(0.1 * laptopGlow).toFixed(3)})`);
      lg.addColorStop(1, 'rgba(30, 100, 160, 0)');
      ctx.fillStyle = lg;
      ctx.fillRect(0, 240, w, h - 240);
    }

    // Live drifting volumetric dust motes sparkling in the painted pre-dawn window beam!
    ctx.save();
    for (const d of DUST_MOTES) {
      const mx = d.x + Math.sin(time * 0.45 + d.phase) * 14 + panX * 1.15;
      const my = d.y - ((time * d.speed + d.phase * 15) % 140) + 70 + panY * 1.15;
      // Stronger visibility inside the left-to-center diagonal window beam
      const inBeam = clamp(1 - Math.abs(mx - (120 + (my - 140) * 0.45)) / 180, 0.15, 1);
      const twinkle = 0.45 + 0.55 * Math.sin(time * 1.8 + d.phase);
      ctx.fillStyle = `rgba(178, 216, 255, ${(0.34 * inBeam * twinkle).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(mx, my, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.restore();
  }
}

/**
 * Draws the animated hand-painted wooden apartment front door leaf fitted cleanly
 * into the right-side hallway opening of `kitchen_exit_backdrop`.
 * Swings smoothly open to reveal the warm painted hallway behind it, and clicks shut!
 */
export function drawAnimatedPaintedDoor(
  ctx: CanvasRenderingContext2D,
  doorOpen: number
): DoorGeometry25D {
  const m = getPaintedDoorMetrics(doorOpen);
  const open = clamp(doorOpen, 0, 1);
  const leafWidth = lerp(m.frameW, 30, open);
  const leafLeftX = m.frameX + m.frameW - leafWidth;

  ctx.save();

  // Soft floor light spill from the warm painted hallway whenever the door swings open!
  if (open > 0.04) {
    const spill = ctx.createLinearGradient(m.frameX + 80, m.frameY + m.frameH, m.frameX - 70, m.frameY + m.frameH + 135);
    spill.addColorStop(0, `rgba(218, 178, 134, ${(0.24 * open).toFixed(3)})`);
    spill.addColorStop(1, 'rgba(218, 178, 134, 0)');
    ctx.fillStyle = spill;
    ctx.beginPath();
    ctx.moveTo(m.frameX + 4, m.frameY + m.frameH);
    ctx.lineTo(m.frameX + m.frameW, m.frameY + m.frameH);
    ctx.lineTo(m.frameX + m.frameW - 10, m.frameY + m.frameH + 140);
    ctx.lineTo(m.frameX - 88 * open, m.frameY + m.frameH + 110);
    ctx.closePath();
    ctx.fill();
  }

  // Painted dark slate-walnut apartment door leaf
  const doorGrad = ctx.createLinearGradient(leafLeftX, m.frameY, m.frameX + m.frameW, m.frameY);
  doorGrad.addColorStop(0, open > 0.25 ? '#263448' : '#182334');
  doorGrad.addColorStop(0.65, '#131C2B');
  doorGrad.addColorStop(1, '#0C121D');

  // Subtle 2.5D perspective skew when swung open
  const topDrop = open * 16;
  const botRise = open * 10;

  ctx.beginPath();
  ctx.moveTo(leafLeftX, m.frameY + topDrop);
  ctx.lineTo(m.frameX + m.frameW, m.frameY);
  ctx.lineTo(m.frameX + m.frameW, m.frameY + m.frameH);
  ctx.lineTo(leafLeftX, m.frameY + m.frameH - botRise);
  ctx.closePath();
  ctx.fillStyle = doorGrad;
  ctx.fill();
  ctx.strokeStyle = '#0A0F18';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Molded recessed door panels (scale naturally with foreshortened door width)
  if (leafWidth > 38) {
    const padX = leafWidth * 0.16;
    const panelW = leafWidth - padX * 2;
    ctx.strokeStyle = 'rgba(130, 168, 214, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(leafLeftX + padX, m.frameY + 28 + topDrop * 0.7, panelW, 148);
    ctx.strokeRect(leafLeftX + padX, m.frameY + 206 + topDrop * 0.4, panelW, 162);
  }

  // Leading-edge thickness bevel when open
  if (open > 0.08) {
    ctx.fillStyle = '#33465E';
    ctx.fillRect(leafLeftX - 4, m.frameY + topDrop, 4.5, m.frameH - topDrop - botRise);
  }

  // Tactile Brushed Brass Doorknob + Backplate + Deadbolt (exact IK grip target!)
  ctx.fillStyle = '#7E6439';
  ctx.beginPath();
  ctx.ellipse(m.knobX, m.knobY, 6, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  const knobGrad = ctx.createRadialGradient(m.knobX - 2, m.knobY - 2, 1, m.knobX, m.knobY, 7);
  knobGrad.addColorStop(0, '#F5D692');
  knobGrad.addColorStop(0.65, '#C89B4C');
  knobGrad.addColorStop(1, '#6E5123');
  ctx.fillStyle = knobGrad;
  ctx.beginPath();
  ctx.arc(m.knobX, m.knobY, 6.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#181410';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Deadbolt above knob
  ctx.fillStyle = '#B8924C';
  ctx.beginPath();
  ctx.arc(m.knobX, m.knobY - 26, 3.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  return m;
}

/**
 * Draws the hand-painted 2.5D foreground walnut kitchen table with pre-dawn window sheen,
 * rich wood grain planks, beveled front lip, sturdy legs, and dynamic laptop bounce reflection.
 */
export function drawPaintedWalnutTable(
  ctx: CanvasRenderingContext2D,
  tableTopY: number,
  laptopGlow: number,
  opts?: { left?: number; right?: number; depth?: number }
): void {
  const left = opts?.left ?? -18;
  const right = opts?.right ?? 558;
  const depth = opts?.depth ?? 112;
  const width = right - left;
  const frontY = tableTopY + depth;

  ctx.save();

  // Deep grounded floor shadow beneath the table
  const floorShad = ctx.createLinearGradient(0, frontY + 12, 0, 960);
  floorShad.addColorStop(0, 'rgba(4, 6, 12, 0.72)');
  floorShad.addColorStop(1, 'rgba(4, 6, 12, 0.18)');
  ctx.fillStyle = floorShad;
  ctx.fillRect(left + 12, frontY + 14, width - 24, 960 - frontY);

  // Sturdy walnut legs reaching the floor cleanly
  const legW = 20;
  const legPositions = [left + 26, right - 46];
  for (const lx of legPositions) {
    const legGrad = ctx.createLinearGradient(lx, 0, lx + legW, 0);
    legGrad.addColorStop(0, '#3C271B');
    legGrad.addColorStop(0.45, '#251710');
    legGrad.addColorStop(1, '#140C08');
    ctx.fillStyle = legGrad;
    ctx.fillRect(lx, frontY + 14, legW, 960 - frontY);
    ctx.strokeStyle = '#0B0807';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(lx, frontY + 14, legW, 960 - frontY);
  }

  // Under-table apron rail
  ctx.fillStyle = '#1B110C';
  ctx.fillRect(left + 18, frontY + 14, width - 36, 22);
  ctx.strokeStyle = '#0A0706';
  ctx.lineWidth = 1.8;
  ctx.strokeRect(left + 18, frontY + 14, width - 36, 22);

  // Trapezoidal 2.5D tabletop plane
  const topGrad = ctx.createLinearGradient(left, tableTopY, right, frontY);
  topGrad.addColorStop(0, '#4E3628');
  topGrad.addColorStop(0.32, '#3C271C');
  topGrad.addColorStop(0.75, '#2B1B13');
  topGrad.addColorStop(1, '#1E130D');

  ctx.beginPath();
  ctx.moveTo(left + 16, tableTopY);
  ctx.lineTo(right - 16, tableTopY);
  ctx.lineTo(right, frontY);
  ctx.lineTo(left, frontY);
  ctx.closePath();
  ctx.fillStyle = topGrad;
  ctx.fill();

  // Hand-painted wood plank seams & organic grain strokes
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(18, 10, 7, 0.35)';
  ctx.lineWidth = 1.4;
  for (let i = 1; i <= 4; i++) {
    const gy = lerp(tableTopY, frontY, i / 5);
    ctx.beginPath();
    ctx.moveTo(left, gy);
    ctx.lineTo(right, gy);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(130, 96, 72, 0.14)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 16; i++) {
    const gy = tableTopY + 7 + i * (depth / 16);
    ctx.beginPath();
    ctx.moveTo(left + (i * 47) % 90, gy);
    ctx.quadraticCurveTo(left + width * 0.5, gy + Math.sin(i * 1.4) * 3, right, gy);
    ctx.stroke();
  }

  // Cool 5:00 a.m. pre-dawn window sheen across left tabletop
  const winSheen = ctx.createLinearGradient(left, tableTopY, left + width * 0.6, frontY);
  winSheen.addColorStop(0, 'rgba(128, 178, 238, 0.18)');
  winSheen.addColorStop(1, 'rgba(128, 178, 238, 0)');
  ctx.fillStyle = winSheen;
  ctx.fillRect(left, tableTopY, width, depth);

  // Dynamic teal bounce reflection from open Chessaos laptop screen!
  if (laptopGlow > 0.02) {
    const glowX = left + width * 0.48;
    const lg = ctx.createRadialGradient(glowX, tableTopY + depth * 0.38, 10, glowX, tableTopY + depth * 0.42, 160);
    lg.addColorStop(0, `rgba(76, 232, 208, ${(0.32 * laptopGlow).toFixed(3)})`);
    lg.addColorStop(1, 'rgba(42, 170, 200, 0)');
    ctx.fillStyle = lg;
    ctx.fillRect(left, tableTopY, width, depth);
  }
  ctx.restore();

  // Crisp studio-inked tabletop outline + cool rim highlight along rear edge
  ctx.beginPath();
  ctx.moveTo(left + 16, tableTopY);
  ctx.lineTo(right - 16, tableTopY);
  ctx.lineTo(right, frontY);
  ctx.lineTo(left, frontY);
  ctx.closePath();
  ctx.strokeStyle = '#0B0807';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(156, 198, 245, 0.24)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(left + 18, tableTopY + 1.5);
  ctx.lineTo(right - 18, tableTopY + 1.5);
  ctx.stroke();

  // Thick beveled wooden front lip
  const lipGrad = ctx.createLinearGradient(0, frontY, 0, frontY + 17);
  lipGrad.addColorStop(0, '#442D20');
  lipGrad.addColorStop(0.5, '#2A1B13');
  lipGrad.addColorStop(1, '#160E0A');
  roundRectPath(ctx, left, frontY, width, 17, 3);
  ctx.fillStyle = lipGrad;
  ctx.fill();
  ctx.strokeStyle = '#0B0807';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.restore();
}
