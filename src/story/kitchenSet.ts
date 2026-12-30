import { clamp, lerp, mulberry32, roundRectPath } from './math';

export interface KitchenBackdropOptions {
  time: number;
  laptopGlow: number; // 0..1 cyan bounce light
  doorOpenAmount?: number; // 0..1 front door swing
  showDoorway?: boolean;
  cameraShiftX?: number;
}

interface DustSpec {
  x: number;
  y: number;
  r: number;
  speed: number;
  phase: number;
}

const rng = mulberry32(5001);
const KITCHEN_DUST: DustSpec[] = Array.from({ length: 28 }, () => ({
  x: 35 + rng() * 380,
  y: 120 + rng() * 520,
  r: 0.9 + rng() * 1.6,
  speed: 6 + rng() * 10,
  phase: rng() * Math.PI * 2,
}));

/**
 * Cinema-grade 5:00 a.m. dimly lit kitchen backdrop (540x960 logical canvas).
 * Features pre-dawn blue window light shafts, floating dust motes, glossy subway tiles,
 * cabinets, glowing 5:00 stove clock, hanging unlit pendant lamp, and perspective tile floor.
 */
export function drawKitchenBackground(
  ctx: CanvasRenderingContext2D,
  opts: KitchenBackdropOptions
): void {
  const w = 540;
  const h = 960;
  const { time, laptopGlow, doorOpenAmount = 0, showDoorway = false, cameraShiftX = 0 } = opts;

  ctx.save();
  ctx.translate(cameraShiftX, 0);

  // 1. Deep pre-dawn ambient wall gradient
  const wallGrad = ctx.createLinearGradient(0, 0, w, 660);
  wallGrad.addColorStop(0, '#0B1322');
  wallGrad.addColorStop(0.38, '#121E32');
  wallGrad.addColorStop(0.75, '#0E1728');
  wallGrad.addColorStop(1, '#080D16');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(-90, 0, w + 180, 645);

  // 2. Perspective Kitchen Tile Floor (y = 638 .. 960) — grounds characters & chairs cleanly!
  const floorTop = 638;
  const floorGrad = ctx.createLinearGradient(0, floorTop, 0, h);
  floorGrad.addColorStop(0, '#0C121D');
  floorGrad.addColorStop(0.4, '#111A29');
  floorGrad.addColorStop(1, '#070B12');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(-90, floorTop, w + 180, h - floorTop + 40);

  // Subtle floor tile perspective grid lines
  ctx.strokeStyle = 'rgba(114, 152, 204, 0.075)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 8; i++) {
    const t = i / 7;
    const y = lerp(floorTop, h, Math.pow(t, 1.35));
    ctx.beginPath();
    ctx.moveTo(-90, y);
    ctx.lineTo(w + 90, y);
    ctx.stroke();
  }
  const vpX = 250;
  const vpY = 470;
  for (let col = -4; col <= 10; col++) {
    const bx = col * 86;
    ctx.beginPath();
    ctx.moveTo(lerp(vpX, bx, 0.35), floorTop);
    ctx.lineTo(bx, h + 20);
    ctx.stroke();
  }

  // Soft blue pre-dawn window reflection cast onto the kitchen floor
  const floorReflect = ctx.createLinearGradient(60, floorTop, 360, floorTop + 260);
  floorReflect.addColorStop(0, 'rgba(92, 148, 218, 0.14)');
  floorReflect.addColorStop(1, 'rgba(92, 148, 218, 0)');
  ctx.fillStyle = floorReflect;
  ctx.beginPath();
  ctx.moveTo(24, floorTop);
  ctx.lineTo(240, floorTop);
  ctx.lineTo(420, floorTop + 250);
  ctx.lineTo(120, floorTop + 250);
  ctx.closePath();
  ctx.fill();

  // 3. Glossy Subway Tile Backsplash Band
  ctx.fillStyle = '#0D1726';
  ctx.fillRect(-80, 382, w + 160, 152);
  ctx.strokeStyle = 'rgba(148, 190, 240, 0.065)';
  ctx.lineWidth = 1;
  for (let row = 0; row < 7; row++) {
    const y = 386 + row * 21;
    ctx.beginPath();
    ctx.moveTo(-70, y);
    ctx.lineTo(w + 70, y);
    ctx.stroke();
    const off = row % 2 === 0 ? 0 : 22;
    for (let x = -70 + off; x < w + 70; x += 44) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 21);
      ctx.stroke();
    }
  }
  // Subtle blue sheen across backsplash tiles near window
  const tileSheen = ctx.createLinearGradient(28, 390, 280, 520);
  tileSheen.addColorStop(0, 'rgba(110, 168, 236, 0.16)');
  tileSheen.addColorStop(1, 'rgba(110, 168, 236, 0)');
  ctx.fillStyle = tileSheen;
  ctx.fillRect(28, 382, 260, 152);

  // 4. Tall Kitchen Window (upper left) with atmospheric 5:00 a.m. blue dawn sky
  const winX = 24;
  const winY = 92;
  const winW = 192;
  const winH = 266;

  // Ambient bloom on surrounding wall
  const winAura = ctx.createRadialGradient(
    winX + winW * 0.5,
    winY + winH * 0.5,
    24,
    winX + winW * 0.5,
    winY + winH * 0.5,
    340
  );
  winAura.addColorStop(0, 'rgba(78, 138, 218, 0.36)');
  winAura.addColorStop(0.5, 'rgba(42, 82, 146, 0.15)');
  winAura.addColorStop(1, 'rgba(12, 22, 38, 0)');
  ctx.fillStyle = winAura;
  ctx.fillRect(-60, 0, w + 120, 720);

  // Pre-dawn sky glass gradient
  const skyGrad = ctx.createLinearGradient(winX, winY, winX, winY + winH);
  skyGrad.addColorStop(0, '#0F203E');
  skyGrad.addColorStop(0.45, '#203F6E');
  skyGrad.addColorStop(0.82, '#3D699E');
  skyGrad.addColorStop(1, '#5D8BB8');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(winX, winY, winW, winH);

  // Soft pre-dawn clouds drifting outside window
  ctx.fillStyle = 'rgba(138, 184, 232, 0.16)';
  ctx.beginPath();
  ctx.ellipse(winX + 55 + Math.sin(time * 0.12) * 8, winY + 124, 58, 12, 0, 0, Math.PI * 2);
  ctx.ellipse(winX + 138 - Math.sin(time * 0.1) * 6, winY + 96, 48, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Distant apartment building silhouettes + water tower outside
  ctx.fillStyle = '#0D192E';
  ctx.fillRect(winX, winY + 184, 70, 82);
  ctx.fillRect(winX + 76, winY + 202, 58, 64);
  ctx.fillRect(winX + 138, winY + 174, 54, 92);
  // One lonely warm apartment light across the street
  ctx.fillStyle = 'rgba(244, 198, 124, 0.5)';
  ctx.fillRect(winX + 20, winY + 208, 9, 13);
  ctx.fillRect(winX + 154, winY + 196, 8, 12);

  // Pulled-up Venetian blind slats & pull cord
  ctx.fillStyle = '#18263C';
  for (let b = 0; b < 6; b++) {
    ctx.fillRect(winX + 2, winY + 4 + b * 9, winW - 4, 4.5);
  }
  ctx.strokeStyle = 'rgba(170, 198, 232, 0.32)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(winX + winW - 14, winY + 54);
  ctx.lineTo(winX + winW - 14, winY + 148);
  ctx.stroke();

  // Crisp window frame & mullions with blue edge rim
  ctx.strokeStyle = '#131D2E';
  ctx.lineWidth = 9;
  ctx.strokeRect(winX, winY, winW, winH);
  ctx.strokeStyle = 'rgba(130, 180, 236, 0.22)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(winX + 4, winY + 4, winW - 8, winH - 8);
  ctx.strokeStyle = '#131D2E';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(winX + winW * 0.5, winY);
  ctx.lineTo(winX + winW * 0.5, winY + winH);
  ctx.moveTo(winX, winY + winH * 0.52);
  ctx.lineTo(winX + winW, winY + winH * 0.52);
  ctx.stroke();

  // Window sill & trailing potted plant
  ctx.fillStyle = '#192538';
  ctx.fillRect(winX - 10, winY + winH + 2, winW + 20, 14);
  ctx.fillStyle = '#2B3A4E';
  ctx.fillRect(winX - 10, winY + winH + 2, winW + 20, 2);
  // Terracotta-in-shadow pot & leaves
  ctx.fillStyle = '#231A1D';
  ctx.beginPath();
  ctx.moveTo(winX + 20, winY + winH + 2);
  ctx.lineTo(winX + 16, winY + winH - 22);
  ctx.lineTo(winX + 42, winY + winH - 22);
  ctx.lineTo(winX + 38, winY + winH + 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#11222A';
  ctx.beginPath();
  ctx.ellipse(winX + 22, winY + winH - 30, 13, 8, -0.4, 0, Math.PI * 2);
  ctx.ellipse(winX + 37, winY + winH - 28, 12, 7, 0.35, 0, Math.PI * 2);
  ctx.ellipse(winX + 29, winY + winH - 38, 9, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // 5. Upper Kitchen Cabinets & Shelf (center-right)
  const cabX = 248;
  const cabY = 78;
  const cabW = showDoorway ? 166 : 244;
  ctx.fillStyle = '#101928';
  ctx.fillRect(cabX, cabY, cabW, 214);
  ctx.strokeStyle = '#1E2D44';
  ctx.lineWidth = 2;
  const panelW = (cabW - 22) * 0.5;
  ctx.strokeRect(cabX + 7, cabY + 10, panelW, 194);
  ctx.strokeRect(cabX + 15 + panelW, cabY + 10, panelW, 194);
  // Brushed pulls
  ctx.fillStyle = '#405674';
  ctx.fillRect(cabX + panelW - 2, cabY + 152, 4, 24);
  ctx.fillRect(cabX + panelW + 20, cabY + 152, 4, 24);

  // Subtle hanging pendant lamp silhouette (turned OFF in the dark)
  ctx.strokeStyle = '#162030';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(214, 0);
  ctx.lineTo(214, 62);
  ctx.stroke();
  ctx.fillStyle = '#111824';
  ctx.beginPath();
  ctx.moveTo(182, 92);
  ctx.quadraticCurveTo(214, 52, 246, 92);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(118, 168, 232, 0.25)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(182, 92);
  ctx.quadraticCurveTo(214, 52, 246, 92);
  ctx.stroke();

  // 6. Lower Countertop, Utensil Crock & Microwave with Glowing "5:00" Clock
  const counterEnd = showDoorway ? 416 : w + 80;
  ctx.fillStyle = '#0B121D';
  ctx.fillRect(-80, 534, counterEnd + 80, 106);
  ctx.fillStyle = '#182436';
  ctx.fillRect(-80, 526, counterEnd + 80, 11);
  ctx.fillStyle = 'rgba(130, 178, 236, 0.14)';
  ctx.fillRect(-80, 526, counterEnd + 80, 1.5);

  // Microwave & crisp glowing teal "5:00" LED clock
  const mwX = showDoorway ? 268 : 302;
  const mwY = 456;
  roundRectPath(ctx, mwX, mwY, 130, 72, 6);
  ctx.fillStyle = '#0A1019';
  ctx.fill();
  ctx.strokeStyle = '#1F2F47';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.fillStyle = '#060A11';
  ctx.fillRect(mwX + 8, mwY + 9, 76, 54);
  ctx.fillStyle = '#07131A';
  ctx.fillRect(mwX + 90, mwY + 13, 33, 17);

  // Subtle green-teal LED spill around "5:00"
  const ledGlow = ctx.createRadialGradient(mwX + 106, mwY + 21, 2, mwX + 106, mwY + 21, 28);
  ledGlow.addColorStop(0, 'rgba(95, 224, 184, 0.28)');
  ledGlow.addColorStop(1, 'rgba(95, 224, 184, 0)');
  ctx.fillStyle = ledGlow;
  ctx.beginPath();
  ctx.arc(mwX + 106, mwY + 21, 28, 0, Math.PI * 2);
  ctx.fill();

  const blinkColon = Math.floor(time * 2) % 2 === 0;
  ctx.fillStyle = '#6AEBC3';
  ctx.font = '600 10.5px "JetBrains Mono", monospace';
  ctx.fillText(blinkColon ? '5:00' : '5 00', mwX + 93, mwY + 25);

  // Utensil jar & kettle silhouette on counter
  ctx.fillStyle = '#172334';
  ctx.fillRect(184, 494, 24, 32);
  ctx.strokeStyle = '#2B3E57';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(190, 494);
  ctx.lineTo(186, 474);
  ctx.moveTo(202, 494);
  ctx.lineTo(207, 476);
  ctx.stroke();

  // 7. Right-Side Front Doorway (Shot 6 exit walkway!)
  if (showDoorway) {
    const doorX = 424;
    const doorY = 148;
    const doorW = 104;
    const doorH = 492;

    // Door frame molding
    ctx.fillStyle = '#172437';
    ctx.fillRect(doorX - 10, doorY - 10, doorW + 20, doorH + 10);
    ctx.strokeStyle = 'rgba(128, 174, 228, 0.14)';
    ctx.lineWidth = 1;
    ctx.strokeRect(doorX - 10, doorY - 10, doorW + 20, doorH + 10);

    // Dim cool exterior hallway visible behind open door
    const hallGrad = ctx.createLinearGradient(doorX, doorY, doorX + doorW, doorY + doorH);
    hallGrad.addColorStop(0, '#070B14');
    hallGrad.addColorStop(0.6, '#13223A');
    hallGrad.addColorStop(1, '#1E3557');
    ctx.fillStyle = hallGrad;
    ctx.fillRect(doorX, doorY, doorW, doorH);

    // Swinging solid wooden/painted front door leaf
    const leafW = lerp(doorW, 18, clamp(doorOpenAmount, 0, 1));
    const leafX = doorX + doorW - leafW;
    ctx.fillStyle = '#152031';
    ctx.fillRect(leafX, doorY, leafW, doorH);
    ctx.strokeStyle = '#263852';
    ctx.lineWidth = 2;
    ctx.strokeRect(leafX + 6, doorY + 24, Math.max(2, leafW - 12), 185);
    ctx.strokeRect(leafX + 6, doorY + 232, Math.max(2, leafW - 12), 210);

    // Brass deadbolt & doorknob
    ctx.fillStyle = '#B5945C';
    ctx.beginPath();
    ctx.arc(leafX + 12, doorY + 266, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8F7447';
    ctx.beginPath();
    ctx.arc(leafX + 12, doorY + 242, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // 8. Volumetric pre-dawn blue window light shaft + floating 5 a.m. dust motes
  const beamGrad = ctx.createLinearGradient(winX + 40, winY + 60, winX + 390, winY + 540);
  beamGrad.addColorStop(0, 'rgba(124, 178, 242, 0.16)');
  beamGrad.addColorStop(0.55, 'rgba(84, 138, 206, 0.06)');
  beamGrad.addColorStop(1, 'rgba(84, 138, 206, 0)');
  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.moveTo(winX, winY + winH);
  ctx.lineTo(winX + winW, winY + 24);
  ctx.lineTo(winX + 490, winY + 540);
  ctx.lineTo(winX + 165, winY + 640);
  ctx.closePath();
  ctx.fill();

  for (const d of KITCHEN_DUST) {
    const dx = d.x + Math.sin(time * 0.65 + d.phase) * 9;
    const dy = d.y + ((time * d.speed) % 90) - 45;
    const pulse = 0.4 + 0.6 * Math.sin(time * 1.6 + d.phase);
    ctx.fillStyle = `rgba(176, 212, 250, ${(0.2 * pulse).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(dx, dy, d.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ambient cyan laptop bounce light washing the room when lid is open
  if (laptopGlow > 0.01) {
    const glow = ctx.createRadialGradient(210, 650, 14, 210, 630, 290);
    glow.addColorStop(0, `rgba(128, 218, 255, ${(0.24 * laptopGlow).toFixed(3)})`);
    glow.addColorStop(0.5, `rgba(72, 152, 220, ${(0.1 * laptopGlow).toFixed(3)})`);
    glow.addColorStop(1, 'rgba(20, 60, 110, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 320, w, 640);
  }

  ctx.restore();
}

/**
 * Draws the walnut wooden kitchen table with perspective legs, floor shadow,
 * realistic wood grain, and customizable horizontal bounds (so Shot 6 leaves a clear
 * walkway on the right to the front door!).
 */
export function drawWoodenTable(
  ctx: CanvasRenderingContext2D,
  topY: number,
  laptopGlow: number,
  bounds?: { left: number; right: number; depth?: number }
): void {
  const left = bounds?.left ?? 14;
  const right = bounds?.right ?? 526;
  const depth = bounds?.depth ?? 128;
  const bottomY = topY + depth;
  const flare = 22;

  // Grounded soft shadow on floor beneath table
  ctx.fillStyle = 'rgba(3, 5, 10, 0.52)';
  ctx.beginPath();
  ctx.ellipse(
    (left + right) * 0.5,
    bottomY + 135,
    (right - left) * 0.52,
    24,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();

  // Back & front sturdy walnut legs
  ctx.fillStyle = '#18100C';
  ctx.fillRect(left + 22, bottomY, 18, 146);
  ctx.fillRect(right - 40, bottomY, 18, 146);
  ctx.fillStyle = '#251913';
  ctx.fillRect(left + 22, bottomY, 4, 146);
  ctx.fillRect(right - 40, bottomY, 4, 146);

  // Tabletop perspective surface
  const topGrad = ctx.createLinearGradient(0, topY, 0, bottomY);
  topGrad.addColorStop(0, '#4A3327');
  topGrad.addColorStop(0.5, '#37251C');
  topGrad.addColorStop(1, '#251913');
  ctx.fillStyle = topGrad;
  ctx.beginPath();
  ctx.moveTo(left, topY);
  ctx.lineTo(right, topY);
  ctx.lineTo(right + flare, bottomY);
  ctx.lineTo(left - flare, bottomY);
  ctx.closePath();
  ctx.fill();

  // Organic walnut wood grain planks
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(18, 10, 6, 0.34)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 6; i++) {
    const gy = topY + 16 + i * (depth / 6);
    ctx.beginPath();
    ctx.moveTo(left - flare, gy);
    ctx.bezierCurveTo(
      lerp(left, right, 0.33),
      gy + (i % 2 === 0 ? 4 : -4),
      lerp(left, right, 0.66),
      gy - 3,
      right + flare,
      gy + 2
    );
    ctx.stroke();
  }

  // Cyan laptop bounce light pool on tabletop
  if (laptopGlow > 0.02) {
    const cx = lerp(left, right, 0.45);
    const refGrad = ctx.createRadialGradient(cx, topY + 42, 8, cx, topY + 42, 140);
    refGrad.addColorStop(0, `rgba(148, 228, 255, ${(0.3 * laptopGlow).toFixed(3)})`);
    refGrad.addColorStop(1, 'rgba(100, 180, 235, 0)');
    ctx.fillStyle = refGrad;
    ctx.fillRect(left - flare, topY, right - left + flare * 2, depth);
  }
  ctx.restore();

  // Subtle blue window catchlight along back edge of table
  ctx.fillStyle = 'rgba(148, 192, 242, 0.18)';
  ctx.fillRect(left, topY, right - left, 2.2);

  // Thick front beveled apron edge
  const edgeGrad = ctx.createLinearGradient(0, bottomY, 0, bottomY + 22);
  edgeGrad.addColorStop(0, '#2B1D16');
  edgeGrad.addColorStop(1, '#160E0B');
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(left - flare, bottomY, right - left + flare * 2, 22);
}
