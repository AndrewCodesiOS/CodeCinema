import {
  clamp,
  easeInOutSine,
  evaluateWave,
  fbm1D,
  lerp,
  mulberry32,
  smoothstep,
} from '../math';
import type { RenderContextInfo } from '../types';

interface CloudPuff {
  x: number;
  y: number;
  rx: number;
  ry: number;
  speed: number;
  alpha: number;
}

interface Bird {
  x0: number;
  y0: number;
  speed: number;
  phase: number;
  scale: number;
}

const rng = mulberry32(101);
const CLOUDS: CloudPuff[] = Array.from({ length: 14 }, () => ({
  x: rng() * 1.4 - 0.2,
  y: 0.08 + rng() * 0.36,
  rx: 0.09 + rng() * 0.14,
  ry: 0.022 + rng() * 0.036,
  speed: 0.0025 + rng() * 0.004,
  alpha: 0.16 + rng() * 0.22,
}));

const BIRDS: Bird[] = Array.from({ length: 7 }, (_, i) => ({
  x0: 0.14 + i * 0.032 + (i % 2) * 0.01,
  y0: 0.26 + Math.abs(i - 3) * 0.024 + (rng() - 0.5) * 0.015,
  speed: 0.0125 + rng() * 0.0015,
  phase: rng() * Math.PI * 2,
  scale: 0.72 + (1 - Math.abs(i - 3) / 4) * 0.45,
}));

export function drawAct1Dusk(
  ctx: CanvasRenderingContext2D,
  info: RenderContextInfo
): void {
  const { width: w, height: h, actTime, actProgress, pointerX, pointerY, holdIntensity, codeLens } =
    info;

  // Slow cinematic crane-in over 24 seconds
  const camEase = easeInOutSine(actProgress);
  const zoom = lerp(1.0, 1.13, camEase) + holdIntensity * 0.035;
  const camX = lerp(-w * 0.025, w * 0.035, camEase) + pointerX * w * 0.018;
  const camY = lerp(h * 0.015, -h * 0.012, camEase) + pointerY * h * 0.012;

  ctx.save();
  ctx.translate(w * 0.5 - camX, h * 0.5 - camY);
  ctx.scale(zoom, zoom);
  ctx.translate(-w * 0.5, -h * 0.5);

  const horizonY = h * 0.62;
  // Dusk deepens subtly through the act
  const duskShift = smoothstep(0, 1, actProgress);

  // 1. Twilight sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
  skyGrad.addColorStop(0, `rgb(${Math.round(lerp(18, 10, duskShift))}, ${Math.round(lerp(28, 17, duskShift))}, ${Math.round(lerp(52, 34, duskShift))})`);
  skyGrad.addColorStop(0.45, `rgb(${Math.round(lerp(54, 34, duskShift))}, ${Math.round(lerp(48, 36, duskShift))}, ${Math.round(lerp(76, 56, duskShift))})`);
  skyGrad.addColorStop(0.78, `rgb(${Math.round(lerp(154, 114, duskShift))}, ${Math.round(lerp(90, 68, duskShift))}, ${Math.round(lerp(82, 66, duskShift))})`);
  skyGrad.addColorStop(1, `rgb(${Math.round(lerp(232, 184, duskShift))}, ${Math.round(lerp(148, 104, duskShift))}, ${Math.round(lerp(88, 66, duskShift))})`);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(-w * 0.2, -h * 0.2, w * 1.4, horizonY + h * 0.25);

  // Warm setting sun glow just below the western horizon (left-center)
  const sunX = w * 0.31;
  const sunGlow = ctx.createRadialGradient(
    sunX,
    horizonY + h * 0.02,
    w * 0.01,
    sunX,
    horizonY,
    w * 0.42
  );
  sunGlow.addColorStop(0, `rgba(255, 206, 134, ${lerp(0.68, 0.42, duskShift)})`);
  sunGlow.addColorStop(0.32, `rgba(232, 138, 78, ${lerp(0.36, 0.2, duskShift)})`);
  sunGlow.addColorStop(1, 'rgba(232, 138, 78, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, w, horizonY + h * 0.1);

  // First faint evening stars appearing high in the dusk sky
  const starAlpha = smoothstep(0.2, 0.9, actProgress);
  if (starAlpha > 0.01) {
    const sRng = mulberry32(404);
    for (let i = 0; i < 38; i++) {
      const sx = sRng() * w;
      const sy = sRng() * horizonY * 0.55;
      const twinkle = 0.55 + 0.45 * Math.sin(actTime * (1.2 + sRng() * 2) + i);
      ctx.fillStyle = `rgba(244, 238, 224, ${(starAlpha * twinkle * 0.65).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 0.7 + sRng() * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 2. Backlit twilight cloud bands
  for (const c of CLOUDS) {
    const cx = (((c.x + actTime * c.speed) % 1.45) - 0.22) * w - pointerX * w * 0.008;
    const cy = c.y * h;
    const rx = c.rx * w;
    const ry = c.ry * h;

    const cg = ctx.createLinearGradient(cx, cy - ry, cx, cy + ry);
    cg.addColorStop(0, `rgba(38, 34, 56, ${c.alpha})`);
    cg.addColorStop(0.75, `rgba(88, 58, 74, ${c.alpha * 0.85})`);
    cg.addColorStop(1, `rgba(236, 152, 92, ${c.alpha * 0.65})`);
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. Distant misty sea-stacks (left horizon)
  ctx.fillStyle = `rgba(30, 32, 48, ${lerp(0.52, 0.7, duskShift)})`;
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  for (let x = 0; x <= w * 0.55; x += 12) {
    const n = fbm1D(x * 0.006 + 4.1, 3);
    const mound = Math.max(0, Math.sin((x / (w * 0.55)) * Math.PI)) * h * 0.065;
    const y = horizonY - mound * (0.65 + 0.5 * n);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w * 0.55, horizonY);
  ctx.closePath();
  ctx.fill();

  // 4. Multi-layered twilight ocean
  const seaGrad = ctx.createLinearGradient(0, horizonY, 0, h);
  seaGrad.addColorStop(0, '#36324A');
  seaGrad.addColorStop(0.25, '#1D2539');
  seaGrad.addColorStop(0.65, '#101826');
  seaGrad.addColorStop(1, '#080C14');
  ctx.fillStyle = seaGrad;
  ctx.fillRect(-w * 0.2, horizonY, w * 1.4, h - horizonY + h * 0.25);

  // Shimmering sunset reflection path across water
  for (let row = 0; row < 28; row++) {
    const t = row / 27;
    const y = lerp(horizonY + 2, h * 0.96, Math.pow(t, 1.45));
    const spread = lerp(w * 0.04, w * 0.22, t);
    const shimmer = Math.sin(actTime * 2.1 + row * 1.7) * 14;
    const width = spread * (0.55 + 0.45 * Math.sin(actTime * 1.4 + row * 2.3));
    const alpha = lerp(0.46, 0.06, t) * lerp(1, 0.65, duskShift);
    ctx.fillStyle = `rgba(246, 174, 102, ${alpha.toFixed(3)})`;
    ctx.fillRect(sunX - width * 0.5 + shimmer * t, y, width, lerp(1.5, 4.2, t));
  }

  // Rolling foreground wave contours
  const waveLayers = 5;
  for (let l = 0; l < waveLayers; l++) {
    const depth = (l + 1) / waveLayers;
    const baseY = lerp(horizonY + h * 0.04, h * 0.95, Math.pow(depth, 1.35));
    const amp = lerp(2.2, 11.5, depth);
    ctx.beginPath();
    ctx.moveTo(-w * 0.1, h * 1.15);
    for (let x = -w * 0.1; x <= w * 1.1; x += 14) {
      const wy = baseY + evaluateWave(x, actTime * (0.55 + depth * 0.35), amp, 0.6, l * 1.8);
      ctx.lineTo(x, wy);
    }
    ctx.lineTo(w * 1.1, h * 1.15);
    ctx.closePath();
    ctx.fillStyle = `rgba(${Math.round(lerp(24, 9, depth))}, ${Math.round(lerp(33, 14, depth))}, ${Math.round(lerp(52, 24, depth))}, ${lerp(0.55, 0.92, depth)})`;
    ctx.fill();

    // Subtle specular crest line
    ctx.strokeStyle = `rgba(220, 176, 142, ${(0.08 + depth * 0.07).toFixed(3)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = -w * 0.1; x <= w * 1.1; x += 18) {
      const wy = baseY + evaluateWave(x, actTime * (0.55 + depth * 0.35), amp, 0.6, l * 1.8);
      if (x === -w * 0.1) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();
  }

  // 5. Sea mist band hugging the base of the cliff
  const mistGrad = ctx.createLinearGradient(0, horizonY - h * 0.04, 0, horizonY + h * 0.14);
  mistGrad.addColorStop(0, 'rgba(180, 152, 146, 0)');
  mistGrad.addColorStop(0.5, 'rgba(164, 142, 144, 0.14)');
  mistGrad.addColorStop(1, 'rgba(20, 26, 40, 0)');
  ctx.fillStyle = mistGrad;
  ctx.fillRect(0, horizonY - h * 0.04, w, h * 0.18);

  // 6. Basalt headland cliff & Lighthouse (right-of-center rule of thirds)
  const lhX = w * 0.72;
  const cliffTopY = horizonY - h * 0.055;

  // Cliff silhouette
  ctx.fillStyle = '#0B0F17';
  ctx.beginPath();
  ctx.moveTo(w * 0.48, h * 1.15);
  ctx.lineTo(w * 0.54, horizonY + h * 0.18);
  ctx.lineTo(w * 0.59, horizonY + h * 0.06);
  ctx.lineTo(w * 0.635, cliffTopY + h * 0.025);
  ctx.lineTo(w * 0.68, cliffTopY);
  ctx.lineTo(w * 0.79, cliffTopY + h * 0.008);
  ctx.lineTo(w * 0.9, cliffTopY + h * 0.045);
  ctx.lineTo(w * 1.15, cliffTopY + h * 0.09);
  ctx.lineTo(w * 1.15, h * 1.15);
  ctx.closePath();
  ctx.fill();

  // Warm rim highlight along western cliff edge facing sunset
  ctx.strokeStyle = 'rgba(224, 142, 88, 0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(w * 0.54, horizonY + h * 0.18);
  ctx.lineTo(w * 0.59, horizonY + h * 0.06);
  ctx.lineTo(w * 0.635, cliffTopY + h * 0.025);
  ctx.lineTo(w * 0.68, cliffTopY);
  ctx.stroke();

  // Keeper's stone cottage tucked beside the tower
  const cotX = lhX + w * 0.036;
  const cotY = cliffTopY + h * 0.006;
  const cotW = w * 0.062;
  const cotH = h * 0.058;
  ctx.fillStyle = '#0D121B';
  ctx.fillRect(cotX, cotY - cotH, cotW, cotH);
  // Pitched roof
  ctx.beginPath();
  ctx.moveTo(cotX - 5, cotY - cotH);
  ctx.lineTo(cotX + cotW * 0.5, cotY - cotH - h * 0.034);
  ctx.lineTo(cotX + cotW + 5, cotY - cotH);
  ctx.closePath();
  ctx.fill();
  // Chimney
  const chimX = cotX + cotW * 0.74;
  const chimTopY = cotY - cotH - h * 0.038;
  ctx.fillRect(chimX, chimTopY, 6, h * 0.028);

  // Soft curling chimney smoke
  for (let i = 0; i < 12; i++) {
    const p = ((actTime * 0.22 + i / 12) % 1);
    const sx = chimX + 3 + Math.sin(actTime * 1.1 + i * 0.9) * (6 + p * 18) + p * 34;
    const sy = chimTopY - p * h * 0.13;
    const rad = 3 + p * 15;
    ctx.fillStyle = `rgba(176, 166, 174, ${(Math.sin(p * Math.PI) * 0.18).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Warm cottage window glow (flickers softly like hearth fire)
  const flicker = 0.88 + 0.12 * Math.sin(actTime * 7.3) * Math.cos(actTime * 3.1);
  const winX = cotX + cotW * 0.26;
  const winY = cotY - cotH * 0.56;
  const winGlow = ctx.createRadialGradient(winX + 5, winY + 5, 1, winX + 5, winY + 5, 36);
  winGlow.addColorStop(0, `rgba(255, 198, 108, ${(0.55 * flicker).toFixed(3)})`);
  winGlow.addColorStop(1, 'rgba(255, 160, 72, 0)');
  ctx.fillStyle = winGlow;
  ctx.fillRect(winX - 30, winY - 30, 70, 70);
  ctx.fillStyle = `rgba(255, 212, 132, ${(0.95 * flicker).toFixed(3)})`;
  ctx.fillRect(winX, winY, 10, 12);
  ctx.fillRect(winX + 18, winY, 10, 12);

  // Lighthouse tower
  const towerH = h * 0.36;
  const baseW = w * 0.036;
  const topW = w * 0.022;
  const towerTopY = cliffTopY - towerH;

  // Tapered masonry shaft with sunset rim shading
  const towerGrad = ctx.createLinearGradient(lhX - baseW * 0.5, 0, lhX + baseW * 0.5, 0);
  towerGrad.addColorStop(0, '#3D313B');
  towerGrad.addColorStop(0.28, '#1B1F2C');
  towerGrad.addColorStop(1, '#0A0D15');
  ctx.fillStyle = towerGrad;
  ctx.beginPath();
  ctx.moveTo(lhX - baseW * 0.5, cliffTopY + 6);
  ctx.lineTo(lhX - topW * 0.5, towerTopY);
  ctx.lineTo(lhX + topW * 0.5, towerTopY);
  ctx.lineTo(lhX + baseW * 0.5, cliffTopY + 6);
  ctx.closePath();
  ctx.fill();

  // Gallery deck & iron railing
  ctx.fillStyle = '#0B0F17';
  ctx.fillRect(lhX - topW * 0.85, towerTopY - 6, topW * 1.7, 7);
  ctx.strokeStyle = '#1E2534';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(lhX - topW * 0.82, towerTopY - 15, topW * 1.64, 9);

  // Lantern glass room (unlit yet — dusk silhouette with faint golden reflection)
  const roomH = h * 0.044;
  ctx.fillStyle = 'rgba(218, 166, 118, 0.24)';
  ctx.fillRect(lhX - topW * 0.46, towerTopY - 6 - roomH, topW * 0.92, roomH);
  // Glass mullions
  ctx.strokeStyle = '#090C13';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(lhX - topW * 0.46, towerTopY - 6 - roomH, topW * 0.92, roomH);
  ctx.beginPath();
  ctx.moveTo(lhX, towerTopY - 6 - roomH);
  ctx.lineTo(lhX, towerTopY - 6);
  ctx.stroke();

  // Cupola dome & weathervane spire
  ctx.fillStyle = '#090C13';
  ctx.beginPath();
  ctx.arc(lhX, towerTopY - 6 - roomH, topW * 0.5, Math.PI, 0);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(lhX, towerTopY - 6 - roomH - topW * 0.5);
  ctx.lineTo(lhX, towerTopY - 6 - roomH - topW * 0.5 - 16);
  ctx.stroke();

  // Tiny warm lantern moving into the base tower doorway near the end of Act I
  const doorProgress = smoothstep(0.62, 0.95, actProgress);
  if (doorProgress > 0.01) {
    const glowA = Math.sin(doorProgress * Math.PI) * 0.85;
    const doorY = cliffTopY - h * 0.018;
    const dg = ctx.createRadialGradient(lhX, doorY, 1, lhX, doorY, 24);
    dg.addColorStop(0, `rgba(255, 198, 102, ${glowA.toFixed(3)})`);
    dg.addColorStop(1, 'rgba(255, 164, 72, 0)');
    ctx.fillStyle = dg;
    ctx.beginPath();
    ctx.arc(lhX, doorY, 24, 0, Math.PI * 2);
    ctx.fill();
  }

  // 7. Gliding dusk seabirds
  ctx.strokeStyle = 'rgba(22, 20, 34, 0.82)';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  for (const b of BIRDS) {
    const bx = (b.x0 + actTime * b.speed) * w;
    const by = (b.y0 + Math.sin(actTime * 1.1 + b.phase) * 0.012) * h;
    const flap = Math.sin(actTime * 5.2 + b.phase) * 4.5 * b.scale;
    const span = 8.5 * b.scale;
    ctx.beginPath();
    ctx.moveTo(bx - span, by - flap);
    ctx.quadraticCurveTo(bx - span * 0.45, by - 3 * b.scale - flap * 0.4, bx, by);
    ctx.quadraticCurveTo(bx + span * 0.45, by - 3 * b.scale - flap * 0.4, bx + span, by - flap);
    ctx.stroke();
  }

  // Optional Code Lens procedural geometry annotations
  if (codeLens) {
    ctx.strokeStyle = 'rgba(229, 169, 76, 0.5)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    // Horizon line
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    ctx.lineTo(w, horizonY);
    ctx.stroke();
    // Lighthouse vertical axis
    ctx.beginPath();
    ctx.moveTo(lhX, towerTopY - 40);
    ctx.lineTo(lhX, cliffTopY + 30);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(229, 169, 76, 0.85)';
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.fillText(`HORIZON y=${Math.round(horizonY)}px · 5-LAYER SINE OCEAN`, 24, horizonY - 8);
    ctx.fillText(
      `CAM ZOOM ${zoom.toFixed(3)}x · CRANE(${Math.round(camX)}, ${Math.round(camY)})`,
      lhX - 110,
      towerTopY - 48
    );
  }

  ctx.restore();
}
