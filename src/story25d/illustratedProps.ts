import { CHESSAOS_BRAND, drawChaosTile, drawChessaosEmblem, drawChessaosWordmark } from '../story/chessaosBrand';
import { clamp, lerp, roundRectPath } from '../story/math';

export interface Point2D {
  x: number;
  y: number;
}

const INK = '#0D121D';

/* ============================================================================
 * 1. CERAMIC COFFEE MUG (with faint Chessaos emblem & curling 5 a.m. steam)
 * ========================================================================== */
export function drawIllustratedCoffeeMug(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  scale = 1
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Soft tabletop contact shadow
  ctx.fillStyle = 'rgba(6, 5, 8, 0.45)';
  ctx.beginPath();
  ctx.ellipse(2, 2.5, 19, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rising 5:00 a.m. steam tendrils
  for (let i = 0; i < 3; i++) {
    const p = (time * 0.3 + i * 0.33) % 1;
    const sx = Math.sin(time * 1.9 + i * 2.1) * 5.5 + (i - 1) * 5;
    const sy = -22 - p * 40;
    ctx.strokeStyle = `rgba(210, 230, 252, ${(Math.sin(p * Math.PI) * 0.28).toFixed(3)})`;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy + 14);
    ctx.quadraticCurveTo(sx + 6, sy + 4, sx - 2, sy - 8);
    ctx.stroke();
  }

  // Sculpted ceramic handle
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7.4;
  ctx.beginPath();
  ctx.arc(15, -14, 8.2, -Math.PI * 0.46, Math.PI * 0.46);
  ctx.stroke();
  ctx.strokeStyle = '#9BAAC0';
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.arc(15, -14, 8.2, -Math.PI * 0.46, Math.PI * 0.46);
  ctx.stroke();

  // Mug body with painted cel shading & pre-dawn window glint
  const grad = ctx.createLinearGradient(-15, 0, 15, 0);
  grad.addColorStop(0, '#D4E0EE');
  grad.addColorStop(0.26, '#9AAABF');
  grad.addColorStop(0.75, '#5D6C82');
  grad.addColorStop(1, '#374254');
  roundRectPath(ctx, -15, -30, 30, 32, 5);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Crisp left specular brush stroke
  ctx.fillStyle = 'rgba(226, 242, 255, 0.36)';
  roundRectPath(ctx, -12, -26, 3.2, 22, 1.5);
  ctx.fill();

  // Subtle Chessaos emblem printed on the ceramic mug
  drawChessaosEmblem(ctx, 1, -13.5, 13, 0.38);

  // Dark coffee liquid ellipse inside rim
  ctx.fillStyle = '#23140E';
  ctx.beginPath();
  ctx.ellipse(0, -28.5, 13, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.restore();
}

/* ============================================================================
 * 2. BRUSHED ALUMINUM LAPTOP + EXACT LID GRIP COORDINATE
 * ========================================================================== */
export function getLaptopLidGrip(x: number, y: number, openAmount: number, scale = 1): Point2D {
  const open = clamp(openAmount, 0, 1);
  const hingeX = 50;
  const hingeY = -3;
  const lidAngle = lerp(-Math.PI, -Math.PI * 0.34, open);
  const lidLen = 88;
  // Hand presses near the upper 78% of the aluminum lid spine
  const gx = hingeX + Math.cos(lidAngle) * (lidLen * 0.8);
  const gy = hingeY + Math.sin(lidAngle) * (lidLen * 0.8) - 4;
  return { x: x + gx * scale, y: y + gy * scale };
}

export function drawIllustratedLaptop(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  openAmount: number,
  scale = 1,
  angle = 0
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  const open = clamp(openAmount, 0, 1);

  // Grounded tabletop shadow (only while resting flat on table)
  if (Math.abs(angle) < 0.04) {
    ctx.fillStyle = 'rgba(6, 5, 8, 0.48)';
    ctx.beginPath();
    ctx.ellipse(0, 4.5, 64, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Brushed aluminum base deck
  const baseGrad = ctx.createLinearGradient(-58, -5, 58, 5);
  baseGrad.addColorStop(0, '#8598B2');
  baseGrad.addColorStop(0.5, '#5C6D85');
  baseGrad.addColorStop(1, '#3A4658');
  roundRectPath(ctx, -58, -5, 116, 10, 3.5);
  ctx.fillStyle = baseGrad;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Top metallic specular edge
  ctx.fillStyle = 'rgba(214, 236, 255, 0.4)';
  ctx.fillRect(-52, -4, 104, 1.8);

  // Subtle teal backlit keys when open
  if (open > 0.08) {
    ctx.fillStyle = `rgba(74, 230, 206, ${(0.55 * open).toFixed(2)})`;
    ctx.fillRect(-38, -6, 72, 2.2);
  }

  // Hinged aluminum display lid
  const hingeX = 50;
  const hingeY = -3;
  const lidAngle = lerp(-Math.PI, -Math.PI * 0.34, open);
  const lidLen = 88;
  const tipX = hingeX + Math.cos(lidAngle) * lidLen;
  const tipY = hingeY + Math.sin(lidAngle) * lidLen;

  // Volumetric teal-cyan glow cast left toward HIM's face
  if (open > 0.06) {
    const glow = ctx.createRadialGradient(
      (hingeX + tipX) * 0.5 - 10,
      (hingeY + tipY) * 0.5,
      6,
      (hingeX + tipX) * 0.5 - 48,
      (hingeY + tipY) * 0.5 - 12,
      148
    );
    glow.addColorStop(0, `rgba(78, 232, 210, ${(0.36 * open).toFixed(3)})`);
    glow.addColorStop(1, 'rgba(64, 180, 214, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(hingeX - 42, hingeY - 40, 148, 0, Math.PI * 2);
    ctx.fill();
  }

  // Inked aluminum lid spine
  ctx.strokeStyle = INK;
  ctx.lineWidth = 10.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hingeX, hingeY);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();

  ctx.strokeStyle = '#7D91AE';
  ctx.lineWidth = 6.2;
  ctx.beginPath();
  ctx.moveTo(hingeX, hingeY);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();

  // Glowing inner screen edge
  if (open > 0.05) {
    ctx.strokeStyle = `rgba(146, 246, 230, ${open.toFixed(2)})`;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(hingeX - 2, hingeY - 3);
    ctx.lineTo(tipX - 2, tipY + 1);
    ctx.stroke();
  }

  ctx.restore();
}

/* ============================================================================
 * 3. HALF-PACKED BACKPACK + EXACT MOVING BRASS ZIPPER GRIP COORDINATE
 * ========================================================================== */
export function getBackpackZipperGrip(
  x: number,
  y: number,
  zipProgress: number,
  scale = 1
): Point2D {
  const zp = clamp(zipProgress, 0, 1);
  const pullAngle = lerp(Math.PI * 1.16, Math.PI * 1.84, zp);
  const px = Math.cos(pullAngle) * 35;
  const py = -55 + Math.sin(pullAngle) * 35;
  return { x: x + px * scale, y: y + py * scale };
}

export function drawIllustratedBackpack(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  zipProgress: number,
  scale = 1
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  const zp = clamp(zipProgress, 0, 1);

  // Tabletop contact shadow
  ctx.fillStyle = 'rgba(6, 5, 8, 0.48)';
  ctx.beginPath();
  ctx.ellipse(0, 3.5, 49, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Half-packed spilled gray sweater & maroon sock tucking inside ONLY as zipper closes!
  if (zp < 0.94) {
    const peek = 1 - zp;
    ctx.save();
    ctx.translate(0, (1 - peek) * 22);

    ctx.fillStyle = '#738297';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.ellipse(-11, -78, 24, 14.5 * peek + 2, -0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Soft knit fold crease on sweater
    ctx.strokeStyle = '#4B586C';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-24, -76);
    ctx.quadraticCurveTo(-11, -83, 2, -77);
    ctx.stroke();

    // Maroon sock poking out right
    ctx.fillStyle = '#9E4652';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(17, -80, 12.5, 10 * peek + 2, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Top carry loop
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(0, -76, 11, Math.PI, 0);
  ctx.stroke();
  ctx.strokeStyle = '#2B3848';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, -76, 11, Math.PI, 0);
  ctx.stroke();

  // Main charcoal canvas backpack silhouette
  const bagGrad = ctx.createLinearGradient(-46, -78, 48, 0);
  bagGrad.addColorStop(0, '#3C4D62');
  bagGrad.addColorStop(0.35, '#283546');
  bagGrad.addColorStop(0.85, '#19222E');
  bagGrad.addColorStop(1, '#10161F');
  roundRectPath(ctx, -45, -76, 90, 78, 23);
  ctx.fillStyle = bagGrad;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Pre-dawn blue rim highlight on left canvas curve
  ctx.strokeStyle = 'rgba(138, 186, 240, 0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(-22, -53, 21, Math.PI * 1.02, Math.PI * 1.48);
  ctx.stroke();

  // Front zippered pocket with stitched seam
  roundRectPath(ctx, -33, -39, 66, 33, 10);
  ctx.fillStyle = '#1B2532';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(128, 154, 186, 0.24)';
  ctx.lineWidth = 1.1;
  ctx.setLineDash([4, 3]);
  roundRectPath(ctx, -29, -35, 58, 25, 7);
  ctx.stroke();
  ctx.setLineDash([]);

  // Curved top zipper track
  ctx.strokeStyle = zp < 0.85 ? '#080C12' : '#586E88';
  ctx.lineWidth = zp < 0.85 ? 4.4 : 2.4;
  ctx.beginPath();
  ctx.arc(0, -55, 35, Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();

  // Animated brushed brass zipper pull tab (exact IK target!)
  const pullAngle = lerp(Math.PI * 1.16, Math.PI * 1.84, zp);
  const px = Math.cos(pullAngle) * 35;
  const py = -55 + Math.sin(pullAngle) * 35;
  ctx.fillStyle = '#E6BA6C';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  roundRectPath(ctx, px - 4, py - 2.5, 8, 11, 2.5);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

/* ============================================================================
 * 4. ROLLED MONOCHROME CHESSAOS CHAOS-TILE VINYL BOARD + GRIP POINT
 * ========================================================================== */
export function getRolledBoardGrip(x: number, y: number, scale = 1): Point2D {
  return { x, y: y - 4 * scale };
}

export function drawIllustratedRolledBoard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  scale = 1
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  // Subtle shadow
  ctx.fillStyle = 'rgba(6, 5, 8, 0.4)';
  ctx.beginPath();
  ctx.ellipse(0, 8, 42, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rolled monochrome vinyl tube with official Chessaos board squares + teal chaos tiles!
  roundRectPath(ctx, -40, -10, 80, 20, 6);
  ctx.save();
  ctx.clip();
  for (let c = 0; c < 8; c++) {
    for (let r = 0; r < 2; r++) {
      const dark = (c + r) % 2 === 1;
      const isChaos = (c === 1 && r === 0) || (c === 5 && r === 1) || (c === 6 && r === 0);
      drawChaosTile(ctx, -40 + c * 10, -10 + r * 10, 10, dark, isChaos);
    }
  }
  // Cylindrical lighting shading over the rolled squares
  const cyl = ctx.createLinearGradient(0, -10, 0, 10);
  cyl.addColorStop(0, 'rgba(180, 218, 255, 0.25)');
  cyl.addColorStop(0.3, 'rgba(255, 255, 255, 0)');
  cyl.addColorStop(1, 'rgba(8, 12, 20, 0.58)');
  ctx.fillStyle = cyl;
  ctx.fillRect(-40, -10, 80, 20);
  ctx.restore();

  roundRectPath(ctx, -40, -10, 80, 20, 6);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Spiral rolled end-cap on left
  ctx.fillStyle = '#2B323E';
  ctx.beginPath();
  ctx.ellipse(-38, 0, 4.5, 9.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Matte black cinch band
  ctx.fillStyle = '#151B26';
  ctx.fillRect(-5, -10.5, 10, 21);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(-5, -10.5, 10, 21);

  ctx.restore();
}

/* ============================================================================
 * 5. TRAVEL CHESS CLOCK + GRIP POINT
 * ========================================================================== */
export function getChessClockGrip(x: number, y: number, scale = 1): Point2D {
  return { x, y: y - 16 * scale };
}

export function drawIllustratedChessClock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  inAir = false
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Soft contact shadow only when resting on the table
  if (!inAir) {
    ctx.fillStyle = 'rgba(6, 5, 8, 0.42)';
    ctx.beginPath();
    ctx.ellipse(0, 2, 28, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Twin brushed steel plungers
  ctx.fillStyle = '#CBD4E0';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  roundRectPath(ctx, -18, -32, 13, 6, 2);
  ctx.fill();
  ctx.stroke();
  roundRectPath(ctx, 5, -30, 13, 4, 2);
  ctx.fill();
  ctx.stroke();

  // Burgundy-walnut tournament clock casing
  const bodyGrad = ctx.createLinearGradient(-26, -27, 26, 0);
  bodyGrad.addColorStop(0, '#59332E');
  bodyGrad.addColorStop(0.5, '#3E221F');
  bodyGrad.addColorStop(1, '#261412');
  roundRectPath(ctx, -26, -27, 52, 28, 5);
  ctx.fillStyle = bodyGrad;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Twin recessed digital LCD faces
  for (const fx of [-12, 12]) {
    roundRectPath(ctx, fx - 10, -21, 20, 15, 2.5);
    ctx.fillStyle = '#9BBCA9';
    ctx.fill();
    ctx.strokeStyle = '#182420';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = '#142620';
    ctx.font = '700 7.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('5:00', fx, -11);
  }

  ctx.restore();
}

/* ============================================================================
 * 6. ANIMATED STEEL FOLDING CHAIR (Smoothly Folds 0..1!) + EXACT RAIL GRIP
 * ========================================================================== */
export function getFoldingChairGrip(
  x: number,
  y: number,
  foldProgress: number,
  scale = 1
): Point2D {
  const f = clamp(foldProgress, 0, 1);
  // Top steel rail center shifts slightly as chair collapses flat
  const gx = lerp(-10, 0, f);
  const gy = -94;
  return { x: x + gx * scale, y: y + gy * scale };
}

export function drawIllustratedFoldingChair(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  foldProgress: number,
  scale = 1,
  tiltAngle = 0
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tiltAngle);
  ctx.scale(scale, scale);

  const f = clamp(foldProgress, 0, 1);

  // Ground contact shadow (fades out when lifted/tilted)
  if (Math.abs(tiltAngle) < 0.08 && f < 0.85) {
    ctx.fillStyle = 'rgba(6, 5, 8, 0.36)';
    ctx.beginPath();
    ctx.ellipse(2, 3, lerp(34, 16, f), 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const drawTube = (x0: number, y0: number, x1: number, y1: number, w = 5.2) => {
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK;
    ctx.lineWidth = w + 3.2;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    ctx.strokeStyle = '#6B7E96';
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(188, 220, 255, 0.38)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x0 - 1, y0);
    ctx.lineTo(x1 - 1, y1);
    ctx.stroke();
  };

  // Back folding legs collapse neatly against front rails as f: 0 -> 1
  const spreadX = lerp(24, 3, f);
  drawTube(-14, -44, -14 + spreadX + 12, 0, 4.6);
  drawTube(6, -44, 6 + spreadX + 10, 0, 4.6);

  // Main backrest & front steel rails
  drawTube(-18, -94, -22, 0, 5.2);
  drawTube(16, -94, 12, 0, 5.2);
  // Top horizontal grip bar (exact IK grip target!)
  drawTube(-18, -94, 16, -94, 5.4);

  // Padded backrest panel
  roundRectPath(ctx, -19, -86, 36, 22, 4);
  ctx.fillStyle = '#252F40';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Hinged padded seat rotates smoothly upward into the frame as f: 0 -> 1!
  const seatAngle = lerp(0, -Math.PI * 0.46, f);
  ctx.save();
  ctx.translate(-14, -44);
  ctx.rotate(seatAngle);
  roundRectPath(ctx, -4, -4, 46, 9.5, 3.5);
  ctx.fillStyle = '#2B3648';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

/* ============================================================================
 * 7. SHOT 2a RAZOR-SHARP 2.5D CHESSAOS.COM LAPTOP SCREEN INSERT
 * ========================================================================== */
export function drawShot2ChessaosScreenInsert(
  ctx: CanvasRenderingContext2D,
  time: number,
  zoom: number
): void {
  ctx.save();
  ctx.translate(270, 515);
  ctx.scale(zoom, zoom);

  // Soft teal screen aura bathing the surrounding frame
  const aura = ctx.createRadialGradient(0, -10, 40, 0, -10, 310);
  aura.addColorStop(0, 'rgba(40, 201, 170, 0.28)');
  aura.addColorStop(0.55, 'rgba(34, 140, 175, 0.12)');
  aura.addColorStop(1, 'rgba(10, 20, 36, 0)');
  ctx.fillStyle = aura;
  ctx.fillRect(-320, -340, 640, 680);

  // Outer brushed aluminum laptop bezel
  const bezelW = 468;
  const bezelH = 308;
  const bx = -bezelW * 0.5;
  const by = -bezelH * 0.5 - 24;

  roundRectPath(ctx, bx - 10, by - 10, bezelW + 20, bezelH + 20, 18);
  const aluGrad = ctx.createLinearGradient(bx, by, bx + bezelW, by + bezelH);
  aluGrad.addColorStop(0, '#7E90A8');
  aluGrad.addColorStop(0.5, '#4A586B');
  aluGrad.addColorStop(1, '#2B3442');
  ctx.fillStyle = aluGrad;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // Inner matte black glass bezel
  roundRectPath(ctx, bx, by, bezelW, bezelH, 10);
  ctx.fillStyle = '#0B0F15';
  ctx.fill();

  // Tiny webcam dot
  ctx.fillStyle = '#253142';
  ctx.beginPath();
  ctx.arc(0, by + 7, 2.6, 0, Math.PI * 2);
  ctx.fill();

  // Crisp glowing Chessaos.com Live Sign-Ups Screen
  const sx = bx + 14;
  const sy = by + 16;
  const sw = bezelW - 28;
  const sh = bezelH - 30;

  ctx.save();
  roundRectPath(ctx, sx, sy, sw, sh, 5);
  ctx.clip();

  ctx.fillStyle = '#0B1017';
  ctx.fillRect(sx, sy, sw, sh);

  // Browser URL bar
  ctx.fillStyle = '#141B25';
  ctx.fillRect(sx, sy, sw, 30);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i === 0 ? '#5D697A' : '#3C4757';
    ctx.beginPath();
    ctx.arc(sx + 16 + i * 12, sy + 15, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }

  roundRectPath(ctx, sx + 58, sy + 6, sw - 74, 18, 4);
  ctx.fillStyle = '#0A0E14';
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.font = '600 11px "JetBrains Mono", monospace';
  ctx.fillStyle = '#9EB0C5';
  ctx.fillText(`${CHESSAOS_BRAND.domain} / live-signups`, sx + 68, sy + 18.5);

  // Header brand lockup (official Chessaos icon + wordmark)
  drawChessaosEmblem(ctx, sx + 26, sy + 56, 24, 1);
  drawChessaosWordmark(ctx, sx + 46, sy + 62, 18);

  ctx.textAlign = 'right';
  ctx.font = '500 10px "JetBrains Mono", monospace';
  ctx.fillStyle = 'rgba(170, 190, 212, 0.58)';
  ctx.fillText('05:00 AM · LIVE', sx + sw - 16, sy + 59);

  // Main hero metric card: TOTAL SIGN-UPS: 0
  roundRectPath(ctx, sx + 16, sy + 82, 232, 118, 8);
  ctx.fillStyle = '#111822';
  ctx.fill();
  ctx.strokeStyle = 'rgba(40, 201, 170, 0.25)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = '600 10px "JetBrains Mono", monospace';
  ctx.fillStyle = '#7C90A6';
  ctx.fillText('TOTAL SIGN-UPS', sx + 28, sy + 104);

  ctx.font = '700 68px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#F2F6FA';
  ctx.fillText('0', sx + 28, sy + 174);

  // Subtle flatline chart inside card
  const blink = Math.floor(time * 2.4) % 2 === 0;
  ctx.strokeStyle = CHESSAOS_BRAND.colors.teal;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sx + 88, sy + 162);
  ctx.lineTo(sx + 228, sy + 162);
  ctx.stroke();
  if (blink) {
    ctx.fillStyle = CHESSAOS_BRAND.colors.teal;
    ctx.beginPath();
    ctx.arc(sx + 228, sy + 162, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Right side: Mini monochrome Chessaos chaos-tile board preview!
  const gridX = sx + 266;
  const gridY = sy + 82;
  const cell = 38;
  roundRectPath(ctx, gridX - 4, gridY - 4, cell * 4 + 8, cell * 3 + 8, 6);
  ctx.fillStyle = '#131A24';
  ctx.fill();

  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      const dark = (r + c) % 2 === 1;
      const isChaos = (r === 0 && c === 2) || (r === 1 && c === 1) || (r === 2 && c === 3);
      drawChaosTile(ctx, gridX + c * cell, gridY + r * cell, cell, dark, isChaos);
    }
  }

  // Bottom visitor bar: POLAND (LAST VISIT): GONE
  roundRectPath(ctx, sx + 16, sy + 214, sw - 32, 46, 7);
  ctx.fillStyle = '#111822';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = '600 11px "JetBrains Mono", monospace';
  ctx.fillStyle = '#8FA4BC';
  ctx.fillText('ACTIVE VISITORS: 0', sx + 28, sy + 235);
  ctx.fillStyle = '#6C7D92';
  ctx.font = '500 10.5px "JetBrains Mono", monospace';
  ctx.fillText('POLAND (LAST VISIT 04:41 AM) · DISCONNECTED', sx + 28, sy + 251);

  ctx.textAlign = 'right';
  ctx.font = '700 11px "JetBrains Mono", monospace';
  ctx.fillStyle = '#E06C78';
  ctx.fillText('GONE', sx + sw - 28, sy + 242);

  // Subtle glass reflection sheen diagonally across LCD
  const sheen = ctx.createLinearGradient(sx, sy, sx + sw * 0.7, sy + sh);
  sheen.addColorStop(0, 'rgba(210, 238, 255, 0.08)');
  sheen.addColorStop(0.5, 'rgba(210, 238, 255, 0)');
  sheen.addColorStop(1, 'rgba(40, 201, 170, 0.05)');
  ctx.fillStyle = sheen;
  ctx.fillRect(sx, sy, sw, sh);

  ctx.restore();

  // Aluminum keyboard deck foreshortened below the screen
  ctx.beginPath();
  ctx.moveTo(bx - 10, by + bezelH + 10);
  ctx.lineTo(bx + bezelW + 10, by + bezelH + 10);
  ctx.lineTo(bx + bezelW + 52, by + bezelH + 74);
  ctx.lineTo(bx - 52, by + bezelH + 74);
  ctx.closePath();
  const deckGrad = ctx.createLinearGradient(0, by + bezelH + 10, 0, by + bezelH + 74);
  deckGrad.addColorStop(0, '#5A6B82');
  deckGrad.addColorStop(1, '#2D3746');
  ctx.fillStyle = deckGrad;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Dark keyboard keywell silhouette
  ctx.beginPath();
  ctx.moveTo(bx + 24, by + bezelH + 22);
  ctx.lineTo(bx + bezelW - 24, by + bezelH + 22);
  ctx.lineTo(bx + bezelW - 6, by + bezelH + 58);
  ctx.lineTo(bx + 6, by + bezelH + 58);
  ctx.closePath();
  ctx.fillStyle = '#141B26';
  ctx.fill();

  ctx.restore();
}
