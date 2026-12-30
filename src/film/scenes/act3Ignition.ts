import {
  clamp,
  easeInOutCubic,
  easeOutQuart,
  lerp,
  mulberry32,
  smoothstep,
} from '../math';
import type { RenderContextInfo } from '../types';

interface RainBead {
  x: number;
  y: number;
  speed: number;
  len: number;
}

interface Spark {
  angle: number;
  speed: number;
  life: number;
  size: number;
}

const rng = mulberry32(303);
const RAIN_BEADS: RainBead[] = Array.from({ length: 54 }, () => ({
  x: rng(),
  y: rng(),
  speed: 0.06 + rng() * 0.12,
  len: 6 + rng() * 14,
}));

const SPARKS: Spark[] = Array.from({ length: 34 }, () => ({
  angle: -Math.PI * 0.95 + rng() * Math.PI * 0.9,
  speed: 45 + rng() * 130,
  life: 0.55 + rng() * 0.85,
  size: 1.4 + rng() * 2.4,
}));

function drawGear(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  teeth: number,
  angle: number,
  fill: string,
  stroke: string
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.4;

  const innerR = radius * 0.82;
  const outerR = radius;
  ctx.beginPath();
  for (let i = 0; i < teeth; i++) {
    const a0 = (i / teeth) * Math.PI * 2;
    const a1 = ((i + 0.25) / teeth) * Math.PI * 2;
    const a2 = ((i + 0.5) / teeth) * Math.PI * 2;
    const a3 = ((i + 0.75) / teeth) * Math.PI * 2;
    if (i === 0) ctx.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
    else ctx.lineTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
    ctx.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
    ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    ctx.lineTo(Math.cos(a3) * innerR, Math.sin(a3) * innerR);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner spokes & hub
  ctx.fillStyle = '#0D1016';
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.54, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = fill;
  ctx.lineWidth = Math.max(2.5, radius * 0.1);
  for (let s = 0; s < 5; s++) {
    const sa = (s / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(sa) * radius * 0.6, Math.sin(sa) * radius * 0.6);
    ctx.stroke();
  }
  ctx.fillStyle = stroke;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawAct3Ignition(
  ctx: CanvasRenderingContext2D,
  info: RenderContextInfo
): void {
  const { width: w, height: h, actTime, actProgress, pointerX, pointerY, holdIntensity, codeLens } =
    info;

  // Dramatic timing:
  // 0..5.2s: quiet preparation in dark glass lantern room
  // 5.2s: match strike & ember burst
  // 5.6..10.5s: mantle blooms to full golden luminance
  // 8.2..26s: brass clockwork engages & Fresnel beams sweep continuously!
  const matchElapsed = actTime - 5.2;
  const ignitionBloom = easeOutQuart(clamp((actTime - 5.5) / 4.2, 0, 1));
  const spinSpeed = easeInOutCubic(clamp((actTime - 8.2) / 5.0, 0, 1));
  const lensAngle = Math.max(0, actTime - 8.2) * spinSpeed * 0.85;

  // Smooth pull-back from macro lens detail to full lantern room reveal
  const pullBack = easeInOutCubic(clamp((actTime - 6.0) / 14.0, 0, 1));
  const zoom = lerp(1.22, 1.0, pullBack) + holdIntensity * 0.04;
  const cx = w * 0.5 + pointerX * w * 0.015;
  const cy = h * 0.48 + pointerY * h * 0.012;

  ctx.save();
  ctx.translate(w * 0.5, h * 0.5);
  ctx.scale(zoom, zoom);
  ctx.translate(-w * 0.5, -h * 0.5);

  // 1. Dark storm sky visible through the 360-degree glass lantern room
  const bgGrad = ctx.createRadialGradient(cx, cy, h * 0.05, cx, cy, w * 0.72);
  bgGrad.addColorStop(
    0,
    `rgb(${Math.round(lerp(22, 68, ignitionBloom))}, ${Math.round(lerp(30, 52, ignitionBloom))}, ${Math.round(lerp(46, 36, ignitionBloom))})`
  );
  bgGrad.addColorStop(0.5, '#101724');
  bgGrad.addColorStop(1, '#06090F');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(-w * 0.2, -h * 0.2, w * 1.4, h * 1.4);

  // Driving storm rain outside the curved glass panes
  ctx.strokeStyle = 'rgba(176, 202, 232, 0.16)';
  ctx.lineWidth = 1.1;
  for (let i = 0; i < 80; i++) {
    const rx = ((i * 73.1 + actTime * 360) % (w + 120)) - 60;
    const ry = ((i * 119.3 + actTime * 740) % (h + 100)) - 50;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 12, ry + 32);
    ctx.stroke();
  }

  // Curved lantern room iron mullions & diagonal astragals
  ctx.strokeStyle = '#0A0D14';
  ctx.lineWidth = 5;
  const cols = 6;
  for (let i = 0; i <= cols; i++) {
    const mx = (i / cols) * w;
    ctx.beginPath();
    ctx.moveTo(mx, 0);
    ctx.lineTo(mx, h);
    ctx.stroke();
  }
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.14);
  ctx.lineTo(w, h * 0.14);
  ctx.moveTo(0, h * 0.84);
  ctx.lineTo(w, h * 0.84);
  ctx.stroke();

  // Rain droplets beading down the foreground glass panes
  for (const b of RAIN_BEADS) {
    const bx = b.x * w;
    const by = ((b.y + actTime * b.speed) % 1.05) * h;
    ctx.strokeStyle = `rgba(218, 224, 236, ${(0.18 + ignitionBloom * 0.18).toFixed(3)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(bx, by - b.len);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.fillStyle = `rgba(255, 226, 174, ${(0.15 + ignitionBloom * 0.35).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(bx, by, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Rotating Volumetric Golden Fresnel Beams (behind & through the lens)
  if (ignitionBloom > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    // Two opposing primary bullseye beams rotating smoothly
    const sweepCos = Math.cos(lensAngle);
    const sweepSin = Math.sin(lensAngle);
    const beamSpread = h * (0.19 + 0.05 * Math.abs(sweepSin));
    const beamIntensity = ignitionBloom * (0.72 + holdIntensity * 0.22);

    const drawBeam = (dir: 1 | -1, strength: number) => {
      const targetX = cx + dir * w * 0.85;
      const targetY = cy - h * 0.08 * sweepSin * dir;
      const grad = ctx.createLinearGradient(cx, cy, targetX, targetY);
      grad.addColorStop(0, `rgba(255, 236, 178, ${(0.72 * strength).toFixed(3)})`);
      grad.addColorStop(0.28, `rgba(246, 188, 92, ${(0.34 * strength).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(232, 160, 68, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(cx, cy - h * 0.055);
      ctx.lineTo(targetX, targetY - beamSpread);
      ctx.lineTo(targetX, targetY + beamSpread);
      ctx.lineTo(cx, cy + h * 0.055);
      ctx.closePath();
      ctx.fill();
    };

    const sideWeight = 0.45 + 0.55 * Math.abs(sweepCos);
    drawBeam(1, beamIntensity * sideWeight);
    drawBeam(-1, beamIntensity * sideWeight);

    // Direct camera flare when a bullseye panel sweeps across the viewer's lens!
    const frontPass = Math.pow(Math.max(0, Math.abs(sweepSin)), 5) * ignitionBloom;
    if (frontPass > 0.04) {
      const flare = ctx.createRadialGradient(cx, cy, 4, cx, cy, w * 0.52);
      flare.addColorStop(0, `rgba(255, 246, 212, ${(frontPass * 0.78).toFixed(3)})`);
      flare.addColorStop(0.22, `rgba(248, 194, 98, ${(frontPass * 0.36).toFixed(3)})`);
      flare.addColorStop(1, 'rgba(240, 172, 72, 0)');
      ctx.fillStyle = flare;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  // 3. Brass Clockwork Pedestal & Interlocking Gears (lower center)
  const pedTop = cy + h * 0.21;
  ctx.fillStyle = '#121318';
  ctx.fillRect(cx - w * 0.14, pedTop, w * 0.28, h - pedTop + 40);
  ctx.strokeStyle = `rgba(198, 148, 76, ${(0.35 + ignitionBloom * 0.45).toFixed(3)})`;
  ctx.lineWidth = 2;
  ctx.strokeRect(cx - w * 0.14, pedTop, w * 0.28, 12);

  // Rotating brass gear train
  const gearFill = `rgb(${Math.round(lerp(66, 152, ignitionBloom))}, ${Math.round(lerp(52, 112, ignitionBloom))}, ${Math.round(lerp(32, 54, ignitionBloom))})`;
  const gearEdge = `rgb(${Math.round(lerp(116, 224, ignitionBloom))}, ${Math.round(lerp(90, 174, ignitionBloom))}, ${Math.round(lerp(52, 92, ignitionBloom))})`;
  const gearAngle = lensAngle * 2.4;
  drawGear(ctx, cx - 54, pedTop + 46, 36, 14, gearAngle, gearFill, gearEdge);
  drawGear(ctx, cx + 6, pedTop + 56, 25, 10, -gearAngle * 1.4 + 0.2, gearFill, gearEdge);
  drawGear(ctx, cx + 52, pedTop + 42, 30, 12, gearAngle * 1.16, gearFill, gearEdge);

  // 4. First-Order Fresnel Glass Lens Assembly (Hero Centerpiece)
  const lensH = h * 0.43;
  const lensW = lensH * 0.78;

  // Outer brass frame & top crown
  ctx.fillStyle = '#1B1713';
  ctx.fillRect(cx - lensW * 0.56, cy - lensH * 0.56, lensW * 1.12, 14);
  ctx.fillRect(cx - lensW * 0.56, cy + lensH * 0.48, lensW * 1.12, 14);

  // Horizontal catadioptric crystal prism rows
  const prismRows = 11;
  for (let r = 0; r < prismRows; r++) {
    const f = r / (prismRows - 1) - 0.5;
    const py = cy + f * lensH * 0.88;
    const rowW = lensW * (1 - Math.abs(f) * 0.22);
    const shimmer = 0.5 + 0.5 * Math.sin(lensAngle * 3 + r * 0.9);
    const glassAlpha = lerp(0.24, 0.72, ignitionBloom) * (0.7 + 0.3 * shimmer);

    const pGrad = ctx.createLinearGradient(cx - rowW * 0.5, py, cx + rowW * 0.5, py);
    pGrad.addColorStop(0, `rgba(120, 152, 186, ${(0.22 + ignitionBloom * 0.2).toFixed(3)})`);
    pGrad.addColorStop(0.5, `rgba(255, 224, 154, ${glassAlpha.toFixed(3)})`);
    pGrad.addColorStop(1, `rgba(120, 152, 186, ${(0.22 + ignitionBloom * 0.2).toFixed(3)})`);

    ctx.fillStyle = pGrad;
    ctx.fillRect(cx - rowW * 0.5, py - 7, rowW, 11);
    ctx.strokeStyle = `rgba(255, 236, 194, ${(0.2 + ignitionBloom * 0.42).toFixed(3)})`;
    ctx.lineWidth = 1;
    ctx.strokeRect(cx - rowW * 0.5, py - 7, rowW, 11);
  }

  // Concentric rotating bullseye Fresnel rings (foreshortened horizontally as lens rotates!)
  for (let b = 0; b < 3; b++) {
    const panelAngle = lensAngle + (b * Math.PI * 2) / 3;
    const xOffset = Math.sin(panelAngle) * lensW * 0.46;
    const facing = Math.cos(panelAngle);
    if (facing < -0.15) continue;

    const scaleX = Math.max(0.12, facing);
    const bx = cx + xOffset;
    const rings = 5;

    ctx.save();
    ctx.translate(bx, cy);
    ctx.scale(scaleX, 1);
    for (let ring = rings; ring >= 1; ring--) {
      const rad = ring * (lensH * 0.068);
      ctx.strokeStyle = `rgba(255, 232, 174, ${((0.22 + ignitionBloom * 0.65) * facing).toFixed(3)})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = `rgba(255, 212, 124, ${((0.05 + ignitionBloom * 0.14) * facing).toFixed(3)})`;
      ctx.fill();
    }
    ctx.restore();
  }

  // Vertical brass stanchions framing the Fresnel drum
  ctx.strokeStyle = gearEdge;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(cx - lensW * 0.5, cy - lensH * 0.54);
  ctx.lineTo(cx - lensW * 0.5, cy + lensH * 0.5);
  ctx.moveTo(cx + lensW * 0.5, cy - lensH * 0.54);
  ctx.lineTo(cx + lensW * 0.5, cy + lensH * 0.5);
  ctx.stroke();

  // Central tungsten-oil mantle flame core
  const mantleRadius = lerp(6, lensH * 0.16, ignitionBloom);
  const mantlePulse = 1 + 0.04 * Math.sin(actTime * 14);
  const coreGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, mantleRadius * 2.8 * mantlePulse);
  coreGrad.addColorStop(0, `rgba(255, 252, 236, ${lerp(0.1, 1.0, ignitionBloom)})`);
  coreGrad.addColorStop(0.32, `rgba(255, 210, 118, ${lerp(0.05, 0.85, ignitionBloom)})`);
  coreGrad.addColorStop(1, 'rgba(240, 152, 54, 0)');
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, mantleRadius * 2.8 * mantlePulse, 0, Math.PI * 2);
  ctx.fill();

  // 5. Keeper's hand & match strike spark burst at actTime = 5.2s
  if (actTime < 8.5) {
    const reachIn = smoothstep(0.6, 4.4, actTime) * (1 - smoothstep(6.2, 8.2, actTime));
    if (reachIn > 0.01) {
      const handX = lerp(cx - lensW * 0.95, cx - 18, reachIn);
      const handY = cy + 36;
      ctx.strokeStyle = '#090B10';
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - lensW * 1.15, h * 0.85);
      ctx.quadraticCurveTo(handX - 40, handY + 24, handX, handY);
      ctx.stroke();
      // Matchstick
      ctx.strokeStyle = '#8B6B46';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(handX, handY);
      ctx.lineTo(handX + 16, handY - 12);
      ctx.stroke();
    }
  }

  if (matchElapsed >= 0 && matchElapsed < 1.5) {
    // Bright initial strike flash
    const flash = Math.exp(-matchElapsed * 5.2);
    const fg = ctx.createRadialGradient(cx, cy + 8, 2, cx, cy + 8, 110);
    fg.addColorStop(0, `rgba(255, 248, 214, ${flash.toFixed(3)})`);
    fg.addColorStop(0.4, `rgba(255, 174, 72, ${(flash * 0.65).toFixed(3)})`);
    fg.addColorStop(1, 'rgba(255, 140, 40, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(cx, cy + 8, 110, 0, Math.PI * 2);
    ctx.fill();

    // Flying ignition embers
    for (const sp of SPARKS) {
      if (matchElapsed > sp.life) continue;
      const p = matchElapsed / sp.life;
      const sx = cx + Math.cos(sp.angle) * sp.speed * matchElapsed;
      const sy = cy + 8 + Math.sin(sp.angle) * sp.speed * matchElapsed + 52 * matchElapsed * matchElapsed;
      ctx.fillStyle = `rgba(255, ${Math.round(lerp(236, 128, p))}, 72, ${(1 - p).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, sp.size * (1 - p * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Code Lens technical vector annotations
  if (codeLens) {
    ctx.strokeStyle = 'rgba(229, 169, 76, 0.6)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(cx - lensW * 0.56, cy - lensH * 0.56, lensW * 1.12, lensH * 1.12);
    // Beam vector line
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(lensAngle) * 180, cy + Math.sin(lensAngle) * 60);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(229, 169, 76, 0.92)';
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.fillText(
      `FRESNEL ROTATION ${((lensAngle * 57.3) % 360).toFixed(1)}° · MANTLE ${(ignitionBloom * 100).toFixed(0)}% · GEAR RATIO 14:10:12`,
      26,
      36
    );
  }

  ctx.restore();
}
