import { drawChaosTile, drawChessaosEmblem } from './chessaosBrand';
import { clamp, lerp, roundRectPath } from './math';

/* ============================================================================
 * PROPS: Coffee Mug, Laptop, Half-Packed Backpack, Rolled Vinyl Chess Board,
 * Travel Chess Clock, and Folding Kitchen Chair
 * ========================================================================== */

export function drawCoffeeMug(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  scale = 1
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Contact shadow on tabletop
  ctx.fillStyle = 'rgba(8, 5, 4, 0.45)';
  ctx.beginPath();
  ctx.ellipse(2, 2, 18, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Delicate curling 5 a.m. coffee steam
  for (let i = 0; i < 3; i++) {
    const p = (time * 0.32 + i * 0.33) % 1;
    const sx = Math.sin(time * 2.0 + i * 2.2) * 5 + (i - 1) * 5;
    const sy = -20 - p * 38;
    ctx.strokeStyle = `rgba(218, 232, 248, ${(Math.sin(p * Math.PI) * 0.28).toFixed(3)})`;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy + 14);
    ctx.quadraticCurveTo(sx + 6, sy + 5, sx - 2, sy - 7);
    ctx.stroke();
  }

  // Ceramic handle
  ctx.strokeStyle = '#9BA9BC';
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.arc(15, -14, 8, -Math.PI * 0.46, Math.PI * 0.46);
  ctx.stroke();

  // Mug body with blue pre-dawn rim highlight
  const mugGrad = ctx.createLinearGradient(-15, 0, 15, 0);
  mugGrad.addColorStop(0, '#CDD8E6');
  mugGrad.addColorStop(0.25, '#99A8BC');
  mugGrad.addColorStop(0.75, '#606F84');
  mugGrad.addColorStop(1, '#3D4858');
  roundRectPath(ctx, -15, -29, 30, 31, 4);
  ctx.fillStyle = mugGrad;
  ctx.fill();

  // Crisp glossy left rim glint
  ctx.fillStyle = 'rgba(220, 238, 255, 0.35)';
  ctx.fillRect(-12, -25, 3, 22);

  // Subtle dim Chessaos knight-in-diamond print on the ceramic mug
  drawChessaosEmblem(ctx, 1, -13, 12.5, 0.36);

  // Dark coffee liquid ellipse
  ctx.fillStyle = '#24150F';
  ctx.beginPath();
  ctx.ellipse(0, -27.5, 13, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawLaptopProp(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  openAmount: number,
  scale = 1
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  const open = clamp(openAmount, 0, 1);

  // Soft shadow on wood table
  ctx.fillStyle = 'rgba(8, 5, 4, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 62, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Brushed aluminum base chassis
  const baseGrad = ctx.createLinearGradient(-58, -5, 58, 5);
  baseGrad.addColorStop(0, '#6E7F98');
  baseGrad.addColorStop(0.5, '#536278');
  baseGrad.addColorStop(1, '#3B4758');
  roundRectPath(ctx, -58, -4, 116, 9, 3);
  ctx.fillStyle = baseGrad;
  ctx.fill();
  ctx.fillStyle = 'rgba(204, 232, 255, 0.32)';
  ctx.fillRect(-52, -4, 104, 1.8);

  // Keyboard recess faint teal-cyan backlight when open
  if (open > 0.1) {
    ctx.fillStyle = `rgba(92, 226, 206, ${(0.48 * open).toFixed(2)})`;
    ctx.fillRect(-38, -5, 72, 2);
  }

  // Hinged display lid rotating smoothly shut
  const hingeX = 50;
  const hingeY = -3;
  const lidAngle = lerp(-Math.PI, -Math.PI * 0.34, open);
  const lidLen = 88;
  const tipX = hingeX + Math.cos(lidAngle) * lidLen;
  const tipY = hingeY + Math.sin(lidAngle) * lidLen;

  // Volumetric cool teal-cyan screen light cast left toward HIM
  if (open > 0.08) {
    const glow = ctx.createRadialGradient(
      (hingeX + tipX) * 0.5 - 12,
      (hingeY + tipY) * 0.5,
      6,
      (hingeX + tipX) * 0.5 - 45,
      (hingeY + tipY) * 0.5 - 10,
      140
    );
    glow.addColorStop(0, `rgba(96, 226, 208, ${(0.34 * open).toFixed(3)})`);
    glow.addColorStop(1, 'rgba(72, 178, 214, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(hingeX - 38, hingeY - 40, 140, 0, Math.PI * 2);
    ctx.fill();
  }

  // Aluminum lid spine
  ctx.strokeStyle = '#7385A0';
  ctx.lineWidth = 6.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hingeX, hingeY);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();

  // Inner glowing LCD panel edge
  if (open > 0.05) {
    ctx.strokeStyle = `rgba(148, 240, 226, ${open.toFixed(2)})`;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(hingeX - 2, hingeY - 3);
    ctx.lineTo(tipX - 2, tipY + 1);
    ctx.stroke();
  }

  ctx.restore();
}

export function drawBackpackProp(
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

  // Contact shadow
  ctx.fillStyle = 'rgba(6, 4, 4, 0.48)';
  ctx.beginPath();
  ctx.ellipse(0, 3, 48, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Half-packed spilled sweater & striped sock poking out before zipped!
  if (zp < 0.92) {
    const peek = 1 - zp;
    ctx.save();
    ctx.translate(0, (1 - peek) * 20);
    ctx.fillStyle = '#6C7A8E';
    ctx.beginPath();
    ctx.ellipse(-11, -78, 23, 14 * peek + 2, -0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#4B5768';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Maroon-striped sock peeking out right
    ctx.fillStyle = '#9F4A54';
    ctx.beginPath();
    ctx.ellipse(17, -80, 12, 10 * peek + 2, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Main charcoal-canvas backpack body
  const bagGrad = ctx.createLinearGradient(-46, -78, 48, 0);
  bagGrad.addColorStop(0, '#324050');
  bagGrad.addColorStop(0.5, '#222D3B');
  bagGrad.addColorStop(1, '#141B24');
  roundRectPath(ctx, -45, -76, 90, 78, 23);
  ctx.fillStyle = bagGrad;
  ctx.fill();
  ctx.strokeStyle = '#44576D';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Top zipper arc + animated brass pull tab
  ctx.strokeStyle = zp < 0.82 ? '#090D14' : '#586D85';
  ctx.lineWidth = zp < 0.82 ? 4.2 : 2.2;
  ctx.beginPath();
  ctx.arc(0, -55, 35, Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();

  const pullAngle = lerp(Math.PI * 1.18, Math.PI * 1.85, zp);
  const px = Math.cos(pullAngle) * 35;
  const py = -55 + Math.sin(pullAngle) * 35;
  ctx.fillStyle = '#DDB064';
  roundRectPath(ctx, px - 3.5, py - 2, 7, 10, 2);
  ctx.fill();

  // Front zippered pouch + woven webbing straps
  roundRectPath(ctx, -31, -40, 62, 35, 10);
  ctx.fillStyle = '#18212D';
  ctx.fill();
  ctx.strokeStyle = '#334458';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#0F151D';
  ctx.fillRect(-20, -40, 6, 35);
  ctx.fillRect(14, -40, 6, 35);

  // Top webbing carry handle
  ctx.strokeStyle = '#151D27';
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.arc(0, -78, 11, Math.PI, 0);
  ctx.stroke();

  ctx.restore();
}

export function drawRolledChessBoard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle = -0.08,
  scale = 1
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  const len = 88;
  const rad = 11.5;

  // Tabletop contact shadow
  ctx.fillStyle = 'rgba(6, 4, 4, 0.42)';
  ctx.beginPath();
  ctx.ellipse(0, rad + 2, len * 0.48, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Monochrome Chessaos vinyl cylinder with subtle dashed-teal chaos tiles
  roundRectPath(ctx, -len * 0.5, -rad, len, rad * 2, 6);
  ctx.fillStyle = '#383E45';
  ctx.fill();

  ctx.save();
  ctx.clip();
  const sq = 11;
  for (let col = 0; col < 8; col++) {
    for (let row = 0; row < 2; row++) {
      const isLight = (col + row) % 2 === 0;
      const isChaosTile =
        (col === 1 && row === 0) ||
        (col === 2 && row === 1) ||
        (col === 5 && row === 0) ||
        (col === 6 && row === 1);
      drawChaosTile(ctx, -len * 0.5 + col * sq, -rad + row * sq, sq, isLight, isChaosTile, 0.95);
    }
  }
  const cylGrad = ctx.createLinearGradient(0, -rad, 0, rad);
  cylGrad.addColorStop(0, 'rgba(255,255,255,0.22)');
  cylGrad.addColorStop(0.45, 'rgba(0,0,0,0)');
  cylGrad.addColorStop(1, 'rgba(0,0,0,0.58)');
  ctx.fillStyle = cylGrad;
  ctx.fillRect(-len * 0.5, -rad, len, rad * 2);
  ctx.restore();

  // Center cinch band
  ctx.fillStyle = '#13171F';
  ctx.fillRect(-3.5, -rad - 1, 7, rad * 2 + 2);

  // Spiral hollow roll endcap
  ctx.fillStyle = '#0D1714';
  ctx.beginPath();
  ctx.ellipse(len * 0.5 - 2, 0, 5.2, rad, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#CFC7B2';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(len * 0.5 - 2, 0, 5, 0, Math.PI * 1.65);
  ctx.stroke();

  ctx.restore();
}

export function drawTravelChessClock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle = 0,
  scale = 1
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  // Twin plunger buttons
  ctx.fillStyle = '#D0D7E2';
  ctx.fillRect(-20, -18, 12, 5);
  ctx.fillRect(8, -16, 12, 3);

  // Burgundy-walnut tournament travel clock case
  roundRectPath(ctx, -30, -13, 60, 29, 5);
  ctx.fillStyle = '#33211E';
  ctx.fill();
  ctx.strokeStyle = '#795F55';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Dual LCD faces set to 5:00 blitz!
  ctx.fillStyle = '#92B2A2';
  ctx.fillRect(-24, -7, 21, 15);
  ctx.fillRect(3, -7, 21, 15);
  ctx.fillStyle = '#11201A';
  ctx.font = '700 8px "JetBrains Mono", monospace';
  ctx.fillText('5:00', -23, 3.5);
  ctx.fillText('5:00', 4, 3.5);

  ctx.restore();
}

export function drawFoldingChair(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  folded = false,
  scale = 1
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  ctx.strokeStyle = '#5B6B80';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';

  if (!folded) {
    // Contact shadow on kitchen floor
    ctx.fillStyle = 'rgba(4, 6, 12, 0.45)';
    ctx.beginPath();
    ctx.ellipse(2, 64, 34, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Open folding chair tubular steel legs + cross brace
    ctx.beginPath();
    ctx.moveTo(-28, -96);
    ctx.lineTo(-22, 62);
    ctx.moveTo(22, -4);
    ctx.lineTo(30, 62);
    ctx.moveTo(-24, 24);
    ctx.lineTo(25, 24);
    ctx.stroke();

    // Seat pad & contoured backrest
    roundRectPath(ctx, -26, -12, 56, 10, 3);
    ctx.fillStyle = '#252E3C';
    ctx.fill();
    roundRectPath(ctx, -34, -96, 14, 36, 3);
    ctx.fillStyle = '#252E3C';
    ctx.fill();
    ctx.strokeStyle = 'rgba(136, 178, 232, 0.2)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  } else {
    // Neatly folded flat metal chair carried under his arm
    ctx.beginPath();
    ctx.moveTo(-10, -72);
    ctx.lineTo(14, 64);
    ctx.moveTo(2, -72);
    ctx.lineTo(24, 64);
    ctx.stroke();

    ctx.fillStyle = '#252E3C';
    ctx.save();
    ctx.rotate(0.16);
    roundRectPath(ctx, -12, -56, 22, 42, 4);
    ctx.fill();
    roundRectPath(ctx, -10, -4, 24, 44, 4);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Helper for natural articulated hand silhouette (palm + sculpted fingers)
 */
function drawArticulatedHand(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  skinColor: string,
  scale = 1
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  ctx.fillStyle = skinColor;
  // Palm
  ctx.beginPath();
  ctx.ellipse(0, 0, 7.5, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Tapered fingers
  ctx.strokeStyle = skinColor;
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(3, -3.5);
  ctx.lineTo(12, -4.5);
  ctx.moveTo(4, -0.5);
  ctx.lineTo(13, -0.5);
  ctx.moveTo(3, 2.5);
  ctx.lineTo(11, 3.2);
  // Thumb
  ctx.moveTo(0, -5);
  ctx.lineTo(6, -9);
  ctx.stroke();

  ctx.restore();
}

/* ============================================================================
 * CHARACTER 1: HIM
 * Curly dark hair, stubble, black hoodie, dark sunglasses indoors, deadpan.
 * ========================================================================== */

export interface HimOptions {
  x: number;
  y: number;
  time?: number;
  scale?: number;
  facing?: 1 | -1;
  mouthOpen?: number;
  laptopGlow?: number;
  glassesAdjust?: number; // 0..1 right hand pushing up sunglasses
  reachTable?: { x: number; y: number } | null; // optional articulated hand target in local coords
  headTilt?: number;
  hasBackpack?: boolean;
  hasChessClock?: boolean;
  hasRolledBoard?: boolean;
  carryingChair?: boolean;
  walkCycle?: number;
  seated?: boolean;
}

export function drawHimHead(
  ctx: CanvasRenderingContext2D,
  opts: {
    x: number;
    y: number;
    scale: number;
    facing: 1 | -1;
    mouthOpen: number;
    laptopGlow: number;
    glassesSlip?: number;
    headTilt?: number;
  }
): void {
  const { x, y, scale, facing, mouthOpen, laptopGlow, glassesSlip = 0, headTilt = 0 } = opts;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * facing, scale);
  ctx.rotate(headTilt);

  // Neck + subtle sternocleidomastoid shadow
  ctx.fillStyle = '#B88D74';
  ctx.fillRect(-13, 18, 26, 28);
  ctx.fillStyle = 'rgba(14, 20, 34, 0.36)';
  ctx.beginPath();
  ctx.ellipse(0, 26, 14, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Back dark curl silhouette
  ctx.fillStyle = '#111016';
  const backCurls: [number, number, number][] = [
    [-26, -15, 16],
    [-29, 0, 13],
    [-23, 12, 11],
    [-16, -29, 17],
  ];
  for (const [cx, cy, r] of backCurls) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Refined anatomical head & jaw silhouette
  const skinGrad = ctx.createLinearGradient(-22, -24, 26, 22);
  skinGrad.addColorStop(0, '#966F5C');
  skinGrad.addColorStop(0.5, '#C89E84');
  skinGrad.addColorStop(1, laptopGlow > 0.1 ? '#BDD8E4' : '#B79789');
  ctx.fillStyle = skinGrad;
  ctx.beginPath();
  ctx.moveTo(-22, -16);
  ctx.quadraticCurveTo(-24, 10, -14, 25);
  ctx.quadraticCurveTo(2, 35, 18, 25);
  ctx.quadraticCurveTo(26, 13, 25, -8);
  ctx.quadraticCurveTo(24, -30, 0, -32);
  ctx.quadraticCurveTo(-20, -30, -22, -16);
  ctx.closePath();
  ctx.fill();

  // Sculpted ear + inner ear line
  ctx.fillStyle = '#AF846D';
  ctx.beginPath();
  ctx.ellipse(-22, 2, 5.5, 8.5, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(72, 46, 38, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(-22, 2, 3, -0.9, 1.1);
  ctx.stroke();

  // Jaw stubble wash + subtle micro-stubble texture
  ctx.fillStyle = 'rgba(24, 22, 30, 0.23)';
  ctx.beginPath();
  ctx.moveTo(-16, 11);
  ctx.quadraticCurveTo(2, 34, 21, 14);
  ctx.quadraticCurveTo(18, 29, 1, 31);
  ctx.quadraticCurveTo(-13, 27, -16, 11);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(20, 18, 26, 0.36)';
  for (let i = 0; i < 18; i++) {
    const sx = -11 + (i % 9) * 3.5;
    const sy = 15 + Math.floor(i / 9) * 5.2 + (i % 2) * 1.6;
    ctx.fillRect(sx, sy, 1.2, 1.2);
  }

  // Subtle cheekbone shadow & nose bridge
  ctx.fillStyle = 'rgba(84, 56, 46, 0.16)';
  ctx.beginPath();
  ctx.ellipse(-4, 6, 8, 4.5, 0.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(62, 42, 34, 0.6)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(10, -5);
  ctx.lineTo(14.5, 6);
  ctx.lineTo(9.5, 8);
  ctx.stroke();

  // Deadpan mouth (flat dry line, lip-synced cleanly to audio!)
  const mOpen = clamp(mouthOpen, 0, 1);
  if (mOpen > 0.08) {
    ctx.fillStyle = '#2B1A1D';
    ctx.beginPath();
    ctx.ellipse(9, 17.5, 7.6, 1.4 + mOpen * 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Subtle upper lip shadow
    ctx.strokeStyle = '#6A4540';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(2, 15.8);
    ctx.quadraticCurveTo(9, 14.5, 16, 16);
    ctx.stroke();
  } else {
    ctx.strokeStyle = '#583832';
    ctx.lineWidth = 2.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(2, 17.5);
    ctx.lineTo(16.5, 17.2);
    ctx.stroke();
  }

  // Iconic Indoor Dark Sunglasses + under-frame drop shadow
  const gY = -8 + glassesSlip * 4;
  ctx.save();
  ctx.translate(0, gY);

  // Soft shadow cast onto cheeks by sunglasses
  ctx.fillStyle = 'rgba(12, 14, 22, 0.28)';
  ctx.fillRect(-6, 6, 33, 5);

  // Temple arm & bridge
  ctx.strokeStyle = '#090B10';
  ctx.lineWidth = 3.3;
  ctx.beginPath();
  ctx.moveTo(-21, 0);
  ctx.lineTo(-4, 0);
  ctx.moveTo(8, 0);
  ctx.lineTo(15, 0);
  ctx.stroke();

  const drawLens = (lx: number, lw: number) => {
    roundRectPath(ctx, lx, -4.5, lw, 12.8, 3);
    ctx.fillStyle = '#06080D';
    ctx.fill();
    ctx.strokeStyle = '#2B3548';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Multi-band diagonal reflection (bright cyan laptop or cold pre-dawn blue!)
    ctx.save();
    ctx.clip();
    const refl =
      laptopGlow > 0.1
        ? `rgba(156, 234, 255, ${(0.5 * laptopGlow).toFixed(2)})`
        : 'rgba(136, 182, 238, 0.3)';
    ctx.fillStyle = refl;
    ctx.beginPath();
    ctx.moveTo(lx + 1, -6);
    ctx.lineTo(lx + 8, -6);
    ctx.lineTo(lx + 3, 10);
    ctx.lineTo(lx - 3, 10);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(lx + 10, -6);
    ctx.lineTo(lx + 12.5, -6);
    ctx.lineTo(lx + 8, 10);
    ctx.lineTo(lx + 6, 10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };
  drawLens(-7, 16.5);
  drawLens(14, 14.5);
  ctx.restore();

  // Layered Sculpted Dark Curly Hair Crown
  const topCurls: [number, number, number][] = [
    [-19, -26, 13.5],
    [-6, -35, 15.5],
    [9, -34, 14.5],
    [22, -26, 11.5],
    [-2, -25, 13],
    [13, -24, 12],
    [-15, -18, 10.5],
    [4, -27, 11],
  ];
  ctx.fillStyle = '#141319';
  for (const [cx, cy, r] of topCurls) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Cool blue pre-dawn rim catchlights along upper curl edges
  ctx.strokeStyle = 'rgba(116, 164, 224, 0.38)';
  ctx.lineWidth = 1.6;
  for (const [cx, cy, r] of topCurls.slice(0, 4)) {
    ctx.beginPath();
    ctx.arc(cx, cy, r - 1.5, Math.PI * 1.08, Math.PI * 1.75);
    ctx.stroke();
  }

  ctx.restore();
}

export function drawHimCharacter(
  ctx: CanvasRenderingContext2D,
  opts: HimOptions
): void {
  const {
    x,
    y,
    time = 0,
    scale = 1,
    facing = 1,
    mouthOpen = 0,
    laptopGlow = 0,
    glassesAdjust = 0,
    reachTable = null,
    headTilt = 0,
    hasBackpack = false,
    hasChessClock = false,
    hasRolledBoard = false,
    carryingChair = false,
    walkCycle = 0,
    seated = true,
  } = opts;

  // Subtle living breathing motion so characters never look static
  const breath = Math.sin(time * 1.8) * 1.6;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Grounded floor shadow when standing/walking
  if (!seated) {
    ctx.fillStyle = 'rgba(4, 6, 12, 0.48)';
    ctx.beginPath();
    ctx.ellipse(0, 68, 34, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Backpack slung behind shoulders when walking out
  if (hasBackpack) {
    ctx.save();
    ctx.translate(-facing * 38, -124 + breath * 0.5);
    ctx.rotate(-facing * 0.12);
    drawBackpackProp(ctx, 0, 42, 1, 0.84);
    ctx.restore();
  }

  // Standing / walking dark sweatpants + sneakers
  if (!seated) {
    const stride = Math.sin(walkCycle) * 24;
    const lift = Math.max(0, Math.cos(walkCycle)) * 7;
    const backLift = Math.max(0, -Math.cos(walkCycle)) * 7;

    // Back leg
    ctx.strokeStyle = '#11151F';
    ctx.lineWidth = 22;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-facing * 8, -32);
    ctx.lineTo(-facing * 8 - stride, 62 - backLift);
    ctx.stroke();
    // Back sneaker
    ctx.fillStyle = '#2A3240';
    ctx.beginPath();
    ctx.ellipse(-facing * 4 - stride, 66 - backLift, 14, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Front leg
    ctx.strokeStyle = '#181E2B';
    ctx.beginPath();
    ctx.moveTo(facing * 8, -32);
    ctx.lineTo(facing * 8 + stride, 62 - lift);
    ctx.stroke();
    // Front sneaker
    ctx.fillStyle = '#364052';
    ctx.beginPath();
    ctx.ellipse(facing * 12 + stride, 66 - lift, 14, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Heavyweight Black Hoodie torso (with shoulder seam highlights & cyan laptop bounce)
  const hoodieGrad = ctx.createLinearGradient(-46, -170, 50, -20);
  hoodieGrad.addColorStop(0, '#222836');
  hoodieGrad.addColorStop(0.45, '#131720');
  hoodieGrad.addColorStop(1, laptopGlow > 0.15 ? '#1B2D3E' : '#0A0D13');
  ctx.fillStyle = hoodieGrad;
  ctx.beginPath();
  ctx.moveTo(-37 * facing, -178 + breath);
  ctx.quadraticCurveTo(0, -189 + breath, 35 * facing, -172 + breath);
  ctx.quadraticCurveTo(51 * facing, -118, 45 * facing, -26);
  ctx.lineTo(-45 * facing, -26);
  ctx.quadraticCurveTo(-51 * facing, -118, -37 * facing, -178 + breath);
  ctx.closePath();
  ctx.fill();

  // Subtle kangaroo pocket seam & fabric crease
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-26 * facing, -46);
  ctx.lineTo(26 * facing, -46);
  ctx.moveTo(-18 * facing, -72);
  ctx.lineTo(18 * facing, -72);
  ctx.stroke();

  // Bunched hood collar folds around neck
  ctx.fillStyle = '#191E29';
  ctx.beginPath();
  ctx.ellipse(0, -176 + breath, 33, 14.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(124, 166, 224, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Hoodie drawstrings + subtle metal tips
  ctx.strokeStyle = '#6B768B';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(facing * 4, -165 + breath);
  ctx.lineTo(facing * 2, -116 + breath);
  ctx.moveTo(facing * 15, -165 + breath);
  ctx.lineTo(facing * 16, -120 + breath);
  ctx.stroke();
  ctx.fillStyle = '#A8B3C4';
  ctx.fillRect(facing * 2 - 1.5, -116 + breath, 3, 5);
  ctx.fillRect(facing * 16 - 1.5, -120 + breath, 3, 5);

  // Travel chess clock slung diagonally across hoodie
  if (hasChessClock) {
    ctx.strokeStyle = '#333C4C';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-facing * 24, -176 + breath);
    ctx.lineTo(facing * 36, -68 + breath);
    ctx.stroke();
    drawTravelChessClock(ctx, facing * 26, -78 + breath, facing * 0.22, 0.88);
  }

  // Rolled vinyl chess board tucked under his arm
  if (hasRolledBoard) {
    drawRolledChessBoard(ctx, facing * 20, -108 + breath, -0.25 * facing, 0.92);
  }

  // Head
  drawHimHead(ctx, {
    x: facing * 6,
    y: -214 + breath,
    scale: 1.05,
    facing,
    mouthOpen,
    laptopGlow,
    glassesSlip: glassesAdjust > 0.05 ? Math.sin(glassesAdjust * Math.PI) * -0.85 : 0,
    headTilt,
  });

  // Articulated Front Arm & Hand
  ctx.strokeStyle = '#161B26';
  ctx.lineWidth = 22;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (carryingChair) {
    ctx.beginPath();
    ctx.moveTo(-facing * 16, -158 + breath);
    ctx.lineTo(-facing * 8, -102 + breath);
    ctx.lineTo(facing * 14, -76 + breath);
    ctx.stroke();
    drawArticulatedHand(ctx, facing * 18, -74 + breath, facing * 0.3, '#C69D83', 0.95);
    drawFoldingChair(ctx, facing * 24, -62 + breath, true, 0.9);
  } else if (reachTable) {
    // Reaching cleanly to press laptop lid shut or slide backpack zipper!
    const elbowX = lerp(-facing * 12, reachTable.x, 0.45);
    const elbowY = lerp(-154, reachTable.y, 0.55) + 22;
    ctx.beginPath();
    ctx.moveTo(-facing * 12, -154 + breath);
    ctx.lineTo(elbowX, elbowY);
    ctx.lineTo(reachTable.x, reachTable.y);
    ctx.stroke();
    drawArticulatedHand(ctx, reachTable.x, reachTable.y, facing * 0.15, '#C69D83', 0.95);
  } else if (glassesAdjust > 0.02) {
    const lift = Math.sin(clamp(glassesAdjust, 0, 1) * Math.PI);
    const handX = lerp(facing * 36, facing * 25, lift);
    const handY = lerp(-80, -217 + breath, lift);
    const elbowX = lerp(facing * 18, facing * 48, lift);
    const elbowY = lerp(-105, -150 + breath, lift);
    ctx.beginPath();
    ctx.moveTo(-facing * 8, -154 + breath);
    ctx.lineTo(elbowX, elbowY);
    ctx.lineTo(handX, handY);
    ctx.stroke();
    drawArticulatedHand(ctx, handX, handY, -facing * 0.65, '#C89F86', 0.92);
  } else if (seated) {
    ctx.beginPath();
    ctx.moveTo(-facing * 16, -156 + breath);
    ctx.lineTo(facing * 4, -104 + breath);
    ctx.lineTo(facing * 46, -86 + breath);
    ctx.stroke();
    drawArticulatedHand(ctx, facing * 51, -86 + breath, 0.05, '#C49A80', 0.92);
  }

  ctx.restore();
}

/* ============================================================================
 * CHARACTER 2: HER
 * Curvier natural build, white tank top, open maroon knit cardigan,
 * high-waisted jeans, hair loosely tied back, hand on hip / forehead palm.
 * ========================================================================== */

export interface HerOptions {
  x: number;
  y: number;
  time?: number;
  scale?: number;
  facing?: 1 | -1;
  mouthOpen?: number;
  blink?: number;
  eyebrowLift?: number;
  eyeLookDown?: number;
  leanForward?: number;
  handOnHip?: boolean;
  foreheadPalm?: number;
}

export function drawHerHead(
  ctx: CanvasRenderingContext2D,
  opts: {
    x: number;
    y: number;
    scale: number;
    facing: 1 | -1;
    mouthOpen: number;
    blink: number;
    eyebrowLift: number;
    eyeLookDown: number;
    foreheadPalm?: number;
  }
): void {
  const {
    x,
    y,
    scale,
    facing,
    mouthOpen,
    blink,
    eyebrowLift,
    eyeLookDown,
    foreheadPalm = 0,
  } = opts;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * facing, scale);

  // Loosely tied-back messy bun + soft stray loops
  ctx.fillStyle = '#231817';
  ctx.beginPath();
  ctx.arc(-28, -14, 17.5, 0, Math.PI * 2);
  ctx.arc(-33, -24, 10, 0, Math.PI * 2);
  ctx.fill();
  // Maroon scrunchie tie
  ctx.strokeStyle = '#7A2738';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(-20, -14, 8.5, -0.75, 0.75);
  ctx.stroke();

  // Neck + soft collarbone shadow
  ctx.fillStyle = '#C99C85';
  ctx.fillRect(-10, 18, 20, 26);
  ctx.fillStyle = 'rgba(72, 46, 44, 0.2)';
  ctx.beginPath();
  ctx.ellipse(0, 25, 11, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Sculpted face contour with soft pre-dawn directional shading
  const skinGrad = ctx.createLinearGradient(-22, -28, 24, 24);
  skinGrad.addColorStop(0, '#BA8E78');
  skinGrad.addColorStop(0.52, '#DCAD96');
  skinGrad.addColorStop(1, '#C79B88');
  ctx.fillStyle = skinGrad;
  ctx.beginPath();
  ctx.moveTo(-21, -14);
  ctx.quadraticCurveTo(-22, 12, -12, 24.5);
  ctx.quadraticCurveTo(2, 33.5, 15.5, 24.5);
  ctx.quadraticCurveTo(24, 12, 23, -10);
  ctx.quadraticCurveTo(21, -30, 0, -31.5);
  ctx.quadraticCurveTo(-19, -30, -21, -14);
  ctx.closePath();
  ctx.fill();

  // Subtle warm blush & 5:00 a.m. tired under-eye shadows
  ctx.fillStyle = 'rgba(180, 102, 102, 0.12)';
  ctx.beginPath();
  ctx.ellipse(-5, 5, 7, 4, 0, 0, Math.PI * 2);
  ctx.ellipse(15, 5, 5.5, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(78, 56, 86, 0.34)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(-4, -1.5, 6.2, 0.22, Math.PI - 0.22);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(13, -1.5, 5.6, 0.22, Math.PI - 0.22);
  ctx.stroke();

  // Detailed expressive eyes with lashes & dual catchlights
  const drawEye = (ex: number, ey: number, ew: number) => {
    const lidClose = clamp(blink, 0, 1);
    const openH = lerp(5.0, 0.4, lidClose);

    ctx.fillStyle = '#EAE6E1';
    ctx.beginPath();
    ctx.ellipse(ex, ey, ew, openH, 0, 0, Math.PI * 2);
    ctx.fill();

    if (lidClose < 0.78) {
      const px = ex + 1.4;
      const py = ey + eyeLookDown * 2.2;
      // Warm hazel-brown iris
      ctx.fillStyle = '#3B2823';
      ctx.beginPath();
      ctx.arc(px, py, 3.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#151010';
      ctx.beginPath();
      ctx.arc(px, py, 1.7, 0, Math.PI * 2);
      ctx.fill();
      // Pre-dawn blue window catchlight
      ctx.fillStyle = 'rgba(204, 232, 255, 0.85)';
      ctx.beginPath();
      ctx.arc(px - 1.0, py - 1.0, 0.95, 0, Math.PI * 2);
      ctx.fill();
    }

    // Upper eyelid & subtle outer lash flick
    ctx.strokeStyle = '#2B1B1B';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(ex - ew - 1.2, ey - openH * 0.35);
    ctx.quadraticCurveTo(ex, ey - openH - 1.6, ex + ew + 1.6, ey - openH * 0.35);
    ctx.stroke();
  };
  drawEye(-4, -5, 6.2);
  drawEye(13, -5, 5.5);

  // Expressive sculpted eyebrows
  ctx.strokeStyle = '#291B19';
  ctx.lineWidth = 2.3;
  ctx.lineCap = 'round';
  const bTilt = eyebrowLift * 2.6;
  ctx.beginPath();
  ctx.moveTo(-11, -13 - bTilt * 0.4);
  ctx.quadraticCurveTo(-4, -15.5 - bTilt, 2, -13 + bTilt * 0.55);
  ctx.moveTo(8, -13 + bTilt * 0.55);
  ctx.quadraticCurveTo(13, -15.5 - bTilt, 19.5, -13 - bTilt * 0.4);
  ctx.stroke();

  // Delicate nose bridge + subtle nostril shadow
  ctx.strokeStyle = 'rgba(116, 76, 64, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(6, -4);
  ctx.lineTo(9.5, 5.5);
  ctx.lineTo(5.2, 7.2);
  ctx.stroke();

  // Lip-synced natural mouth with soft rose-muted lip tone
  const mOpen = clamp(mouthOpen, 0, 1);
  if (mOpen > 0.08) {
    ctx.fillStyle = '#4B2228';
    ctx.beginPath();
    ctx.ellipse(5, 16, 6.8, 1.5 + mOpen * 4.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#995C62';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  } else {
    ctx.strokeStyle = '#8A5056';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-1, 16.5);
    ctx.quadraticCurveTo(5, 15.2, 11.5, 17);
    ctx.stroke();
  }

  // Loosely tied-back hair crown + organic wispy temple strands
  ctx.fillStyle = '#251918';
  ctx.beginPath();
  ctx.moveTo(-22, -6);
  ctx.quadraticCurveTo(-24, -33, 0, -34.5);
  ctx.quadraticCurveTo(22.5, -33, 24.5, -14);
  ctx.quadraticCurveTo(12, -23, -4, -22);
  ctx.quadraticCurveTo(-16, -20, -22, -6);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#2A1D1C';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-17, -16);
  ctx.quadraticCurveTo(-24, -2, -16, 13);
  ctx.moveTo(-14, -18);
  ctx.quadraticCurveTo(-20, 0, -13, 8);
  ctx.moveTo(19, -18);
  ctx.quadraticCurveTo(25, -4, 21, 10);
  ctx.stroke();

  // Blue pre-dawn window rim catchlight on hair
  ctx.strokeStyle = 'rgba(128, 176, 236, 0.34)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, -14, 22.5, Math.PI * 1.12, Math.PI * 1.75);
  ctx.stroke();

  // Articulated hand gently resting on her forehead in the ending beat!
  if (foreheadPalm > 0.05) {
    const p = clamp(foreheadPalm, 0, 1);
    const hx = lerp(-36, 4, p);
    const hy = lerp(38, -22, p);
    drawArticulatedHand(ctx, hx, hy, -0.25, '#D7AB94', 1.05);
  }

  ctx.restore();
}

export function drawHerCharacter(
  ctx: CanvasRenderingContext2D,
  opts: HerOptions
): void {
  const {
    x,
    y,
    time = 0,
    scale = 1,
    facing = 1,
    mouthOpen = 0,
    blink = 0,
    eyebrowLift = 0,
    eyeLookDown = 0,
    leanForward = 0,
    handOnHip = true,
    foreheadPalm = 0,
  } = opts;

  const breath = Math.sin(time * 1.65 + 1.2) * 1.5;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Subtle floor shadow grounding her stance
  ctx.fillStyle = 'rgba(4, 6, 12, 0.44)';
  ctx.beginPath();
  ctx.ellipse(0, 128, 42, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  const leanAngle = leanForward * 0.11 * facing;

  // High-waisted blue denim jeans (curvier natural silhouette + denim stitching)
  const jeanGrad = ctx.createLinearGradient(-48, -44, 48, 120);
  jeanGrad.addColorStop(0, '#314B73');
  jeanGrad.addColorStop(0.55, '#223656');
  jeanGrad.addColorStop(1, '#142238');
  ctx.fillStyle = jeanGrad;
  ctx.beginPath();
  ctx.moveTo(-29, -46);
  ctx.lineTo(29, -46);
  ctx.quadraticCurveTo(50, -10, 47, 36);
  ctx.lineTo(39, 128);
  ctx.lineTo(4, 128);
  ctx.lineTo(0, 32);
  ctx.lineTo(-4, 128);
  ctx.lineTo(-39, 128);
  ctx.lineTo(-47, 36);
  ctx.quadraticCurveTo(-50, -10, -29, -46);
  ctx.closePath();
  ctx.fill();

  // High waistband, belt loops, pocket seams & brass button
  ctx.strokeStyle = 'rgba(148, 184, 232, 0.28)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-29, -36);
  ctx.lineTo(29, -36);
  ctx.moveTo(-34, -22);
  ctx.quadraticCurveTo(-24, -18, -18, -32);
  ctx.moveTo(34, -22);
  ctx.quadraticCurveTo(24, -18, 18, -32);
  ctx.stroke();
  ctx.fillStyle = '#BC9B62';
  ctx.beginPath();
  ctx.arc(0, -41, 2.6, 0, Math.PI * 2);
  ctx.fill();

  // Upper body pivoting smoothly from waist when leaning forward
  ctx.save();
  ctx.translate(0, -44);
  ctx.rotate(leanAngle);

  // Fitted White Ribbed Tank Top
  const tankGrad = ctx.createLinearGradient(-26, -124, 28, 2);
  tankGrad.addColorStop(0, '#DCE4EE');
  tankGrad.addColorStop(0.55, '#C0CCD9');
  tankGrad.addColorStop(1, '#92A2B8');
  ctx.fillStyle = tankGrad;
  ctx.beginPath();
  ctx.moveTo(-22, -126 + breath);
  ctx.quadraticCurveTo(0, -106 + breath, 22, -126 + breath);
  ctx.quadraticCurveTo(34, -72, 28, 2);
  ctx.lineTo(-28, 2);
  ctx.quadraticCurveTo(-34, -72, -22, -126 + breath);
  ctx.closePath();
  ctx.fill();

  // Subtle ribbed tank texture
  ctx.strokeStyle = 'rgba(100, 118, 142, 0.16)';
  ctx.lineWidth = 1;
  for (let rx = -18; rx <= 18; rx += 6) {
    ctx.beginPath();
    ctx.moveTo(rx, -110 + breath);
    ctx.lineTo(rx, 0);
    ctx.stroke();
  }

  // Collarbone & neck
  ctx.fillStyle = '#CFA28C';
  ctx.beginPath();
  ctx.moveTo(-18, -128 + breath);
  ctx.quadraticCurveTo(0, -104 + breath, 18, -128 + breath);
  ctx.lineTo(14, -142 + breath);
  ctx.lineTo(-14, -142 + breath);
  ctx.closePath();
  ctx.fill();

  // Open Maroon Knit Cardigan (rich burgundy wool drape + ribbed lapel bands)
  const cardGrad = ctx.createLinearGradient(-48, -134, 48, 42);
  cardGrad.addColorStop(0, '#842C3F');
  cardGrad.addColorStop(0.52, '#621F2F');
  cardGrad.addColorStop(1, '#3D121D');
  ctx.fillStyle = cardGrad;

  // Left panel
  ctx.beginPath();
  ctx.moveTo(-37, -132 + breath);
  ctx.lineTo(-16, -134 + breath);
  ctx.quadraticCurveTo(-11, -52, -18, 44);
  ctx.lineTo(-47, 40);
  ctx.quadraticCurveTo(-49, -56, -37, -132 + breath);
  ctx.closePath();
  ctx.fill();

  // Right panel
  ctx.beginPath();
  ctx.moveTo(16, -134 + breath);
  ctx.lineTo(37, -132 + breath);
  ctx.quadraticCurveTo(49, -56, 47, 40);
  ctx.lineTo(18, 44);
  ctx.quadraticCurveTo(11, -52, 16, -134 + breath);
  ctx.closePath();
  ctx.fill();

  // Vertical knit-rib cardigan lines + front placket trim
  ctx.strokeStyle = 'rgba(26, 7, 13, 0.36)';
  ctx.lineWidth = 1.5;
  for (const px of [-37, -29, -21, 21, 29, 37]) {
    ctx.beginPath();
    ctx.moveTo(px, -124 + breath);
    ctx.lineTo(px * 1.07, 36);
    ctx.stroke();
  }
  // Soft cool blue rim light along cardigan shoulder facing window
  ctx.strokeStyle = 'rgba(136, 178, 232, 0.22)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-37, -132 + breath);
  ctx.quadraticCurveTo(-47, -70, -47, 26);
  ctx.stroke();

  // Head
  drawHerHead(ctx, {
    x: facing * 2,
    y: -168 + breath,
    scale: 1.02,
    facing,
    mouthOpen,
    blink,
    eyebrowLift,
    eyeLookDown,
    foreheadPalm,
  });

  // Left arm: Exhausted Hand-On-Hip pose with articulated hand
  ctx.strokeStyle = '#6E2435';
  ctx.lineWidth = 18;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (handOnHip) {
    ctx.beginPath();
    ctx.moveTo(-35, -122 + breath);
    ctx.lineTo(-57, -68 + breath);
    ctx.lineTo(-34, -16);
    ctx.stroke();
    drawArticulatedHand(ctx, -31, -14, 0.35, '#D2A58F', 0.9);
  } else {
    ctx.beginPath();
    ctx.moveTo(-35, -122 + breath);
    ctx.lineTo(-45, -42);
    ctx.stroke();
  }

  // Right arm: either relaxed down OR rising slowly to her forehead!
  if (foreheadPalm > 0.04) {
    const p = clamp(foreheadPalm, 0, 1);
    const elbowX = lerp(42, 48, p);
    const elbowY = lerp(-56, -112 + breath, p);
    const handX = lerp(38, 10, p);
    const handY = lerp(-6, -184 + breath, p);
    ctx.beginPath();
    ctx.moveTo(35, -122 + breath);
    ctx.lineTo(elbowX, elbowY);
    ctx.lineTo(handX, handY);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(35, -122 + breath);
    ctx.lineTo(44, -52);
    ctx.lineTo(36, 4);
    ctx.stroke();
    drawArticulatedHand(ctx, 36, 9, Math.PI * 0.48, '#CFA28C', 0.88);
  }

  ctx.restore();
  ctx.restore();
}
