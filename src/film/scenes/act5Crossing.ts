import {
  clamp,
  easeInOutSine,
  evaluateWave,
  lerp,
  mulberry32,
  smoothstep,
} from '../math';
import type { RenderContextInfo } from '../types';

interface Star {
  x: number;
  y: number;
  r: number;
  phase: number;
}

interface HarborHouse {
  x: number;
  y: number;
  w: number;
  h: number;
  warmth: number;
}

const rng = mulberry32(5055);
const STARS: Star[] = Array.from({ length: 78 }, () => ({
  x: rng(),
  y: rng() * 0.48,
  r: 0.7 + rng() * 1.3,
  phase: rng() * Math.PI * 2,
}));

const HARBOR_LIGHTS: HarborHouse[] = Array.from({ length: 24 }, (_, i) => ({
  x: 0.72 + (i / 24) * 0.25 + (rng() - 0.5) * 0.014,
  y: 0.555 - Math.sin((i / 24) * Math.PI) * 0.055 + (rng() - 0.5) * 0.025,
  w: 3 + rng() * 4,
  h: 4 + rng() * 4,
  warmth: rng(),
}));

export function drawAct5Crossing(
  ctx: CanvasRenderingContext2D,
  info: RenderContextInfo
): void {
  const { width: w, height: h, actTime, actProgress, pointerX, pointerY, holdIntensity, codeLens } =
    info;

  // Panoramic horizontal follow from reef into sheltered harbor
  const panEase = easeInOutSine(actProgress);
  const camX = lerp(-w * 0.03, w * 0.035, panEase) + pointerX * w * 0.016;
  const zoom = lerp(1.06, 1.01, panEase) + holdIntensity * 0.03;

  ctx.save();
  ctx.translate(w * 0.5 - camX, h * 0.5 - pointerY * h * 0.01);
  ctx.scale(zoom, zoom);
  ctx.translate(-w * 0.5, -h * 0.5);

  const horizonY = h * 0.57;
  const skyClear = smoothstep(0.05, 0.88, actProgress);

  // 1. Clearing midnight-indigo sky
  const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
  skyGrad.addColorStop(0, '#070D1C');
  skyGrad.addColorStop(0.55, '#111F38');
  skyGrad.addColorStop(1, '#213552');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(-w * 0.2, -h * 0.2, w * 1.4, horizonY + h * 0.25);

  // Twinkling stars revealed as storm clouds drift out
  for (const s of STARS) {
    const sx = s.x * w;
    const sy = s.y * h;
    const twinkle = 0.5 + 0.5 * Math.sin(actTime * 1.9 + s.phase);
    const revealed = smoothstep(0, 0.65, skyClear + (1 - s.x) * 0.25);
    ctx.fillStyle = `rgba(238, 242, 252, ${(twinkle * revealed * 0.82).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Luminous silver crescent moon emerging upper center-right
  const moonX = w * 0.61;
  const moonY = h * 0.19;
  const moonVis = smoothstep(0.12, 0.55, actProgress);
  if (moonVis > 0.01) {
    const moonHalo = ctx.createRadialGradient(moonX, moonY, 6, moonX, moonY, 90);
    moonHalo.addColorStop(0, `rgba(220, 232, 250, ${(0.28 * moonVis).toFixed(3)})`);
    moonHalo.addColorStop(1, 'rgba(180, 206, 242, 0)');
    ctx.fillStyle = moonHalo;
    ctx.beginPath();
    ctx.arc(moonX, moonY, 90, 0, Math.PI * 2);
    ctx.fill();

    // Crescent via offscreen-free clipping trick (dark sky circle mask)
    ctx.fillStyle = `rgba(246, 244, 234, ${moonVis.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(moonX, moonY, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0D182D';
    ctx.beginPath();
    ctx.arc(moonX + 7, moonY - 4, 15, 0, Math.PI * 2);
    ctx.fill();
  }

  // Parting residual storm clouds sliding off to the right
  for (let i = 0; i < 8; i++) {
    const drift = actProgress * w * 0.42;
    const cx = w * (0.1 + i * 0.16) + drift;
    const cy = h * (0.16 + (i % 3) * 0.08);
    const alpha = lerp(0.58, 0.12, skyClear);
    ctx.fillStyle = `rgba(18, 28, 46, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(cx, cy, w * 0.14, h * 0.045, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Calming dark harbor water
  const waterGrad = ctx.createLinearGradient(0, horizonY, 0, h);
  waterGrad.addColorStop(0, '#172840');
  waterGrad.addColorStop(0.4, '#0D1829');
  waterGrad.addColorStop(1, '#060B14');
  ctx.fillStyle = waterGrad;
  ctx.fillRect(-w * 0.2, horizonY, w * 1.4, h - horizonY + h * 0.25);

  // Silver moon reflection on calming ripples
  if (moonVis > 0.05) {
    for (let r = 0; r < 22; r++) {
      const f = r / 21;
      const ry = lerp(horizonY + 4, h * 0.94, Math.pow(f, 1.45));
      const rw = lerp(12, 66, f) * (0.65 + 0.35 * Math.sin(actTime * 1.6 + r * 1.4));
      const sx = moonX + Math.sin(actTime * 1.8 + r) * 8 * f;
      ctx.fillStyle = `rgba(210, 226, 248, ${(lerp(0.32, 0.05, f) * moonVis).toFixed(3)})`;
      ctx.fillRect(sx - rw * 0.5, ry, rw, lerp(1.2, 3.2, f));
    }
  }

  // 3. Sheltered Harbor Hillside & Village Lights (right background)
  ctx.fillStyle = '#090F1A';
  ctx.beginPath();
  ctx.moveTo(w * 0.64, horizonY + 8);
  ctx.quadraticCurveTo(w * 0.78, horizonY - h * 0.12, w * 0.95, horizonY - h * 0.07);
  ctx.lineTo(w * 1.15, horizonY - h * 0.04);
  ctx.lineTo(w * 1.15, horizonY + 14);
  ctx.closePath();
  ctx.fill();

  // Warm glowing harbor village windows + shimmering vertical water reflections
  for (const hLight of HARBOR_LIGHTS) {
    const hx = hLight.x * w;
    const hy = hLight.y * h;
    const flick = 0.85 + 0.15 * Math.sin(actTime * 2.4 + hLight.x * 40);
    const col =
      hLight.warmth > 0.35
        ? `rgba(255, 204, 118, ${(0.88 * flick).toFixed(3)})`
        : `rgba(248, 224, 174, ${(0.78 * flick).toFixed(3)})`;
    ctx.fillStyle = col;
    ctx.fillRect(hx, hy, hLight.w, hLight.h);

    // Shimmering vertical water reflection column
    const refLen = 28 + hLight.warmth * 44;
    for (let seg = 0; seg < 6; seg++) {
      const sf = seg / 6;
      const ry = horizonY + 10 + sf * refLen;
      const rx = hx + Math.sin(actTime * 2.2 + seg * 1.3 + hx) * 3;
      ctx.fillStyle = `rgba(248, 192, 102, ${((1 - sf) * 0.28 * flick).toFixed(3)})`;
      ctx.fillRect(rx, ry, hLight.w * 1.2, 2.2);
    }
  }

  // 4. Left Headland & Lighthouse holding a steady bridge of light
  const lhX = w * 0.12;
  const lhBaseY = horizonY - h * 0.035;
  const lhTopY = lhBaseY - h * 0.22;

  ctx.fillStyle = '#080C14';
  ctx.beginPath();
  ctx.moveTo(-w * 0.15, h);
  ctx.lineTo(-w * 0.15, lhBaseY + 12);
  ctx.lineTo(w * 0.08, lhBaseY - 4);
  ctx.lineTo(w * 0.18, lhBaseY + 16);
  ctx.lineTo(w * 0.24, horizonY + 26);
  ctx.lineTo(-w * 0.15, horizonY + 40);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(lhX - 8, lhTopY, 16, lhBaseY - lhTopY + 8);
  ctx.fillRect(lhX - 12, lhTopY - 4, 24, 5);

  // Golden Lighthouse Bridge Beam guiding the ferry into the cove
  const ferryProgress = easeInOutSine(actProgress);
  const ferryX = lerp(w * 0.3, w * 0.77, ferryProgress);
  const calmAmp = lerp(8.5, 2.4, actProgress);
  const ferryY =
    horizonY + h * 0.17 + evaluateWave(ferryX, actTime * 0.7, calmAmp, 0.55, 1.5);

  const beamOriginX = lhX + 4;
  const beamOriginY = lhTopY - 10;
  const beamAngle = Math.atan2(ferryY - 16 - beamOriginY, ferryX - beamOriginX);

  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const beamLen = w * 0.95;
  const bx = beamOriginX + Math.cos(beamAngle) * beamLen;
  const by = beamOriginY + Math.sin(beamAngle) * beamLen;
  const perpX = -Math.sin(beamAngle);
  const perpY = Math.cos(beamAngle);

  const beamGrad = ctx.createLinearGradient(beamOriginX, beamOriginY, bx, by);
  beamGrad.addColorStop(0, 'rgba(255, 246, 206, 0.72)');
  beamGrad.addColorStop(0.4, 'rgba(246, 198, 108, 0.3)');
  beamGrad.addColorStop(1, 'rgba(232, 174, 82, 0)');
  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.moveTo(beamOriginX, beamOriginY - 4);
  ctx.lineTo(bx + perpX * h * 0.11, by + perpY * h * 0.11);
  ctx.lineTo(bx - perpX * h * 0.11, by - perpY * h * 0.11);
  ctx.lineTo(beamOriginX, beamOriginY + 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Golden sheen cast along the calm water beneath the beam
  const sheenGrad = ctx.createRadialGradient(ferryX, ferryY + 8, 8, ferryX, ferryY + 8, 160);
  sheenGrad.addColorStop(0, 'rgba(248, 202, 114, 0.24)');
  sheenGrad.addColorStop(1, 'rgba(248, 202, 114, 0)');
  ctx.fillStyle = sheenGrad;
  ctx.fillRect(ferryX - 160, ferryY - 40, 320, 120);

  // 5. Luminous silver-foam wake trailing cleanly behind the ferry
  ctx.save();
  ctx.strokeStyle = 'rgba(208, 224, 240, 0.34)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i <= 26; i++) {
    const f = i / 26;
    const wx = ferryX - 32 - f * w * 0.24;
    const wy = ferryY + 8 + Math.sin(actTime * 3.0 - f * 9) * (2 + f * 4);
    if (i === 0) ctx.moveTo(wx, wy);
    else ctx.lineTo(wx, wy);
  }
  ctx.stroke();
  ctx.restore();

  // 6. Night Ferry gliding peacefully toward the harbor
  const ferryScale = lerp(0.95, 0.66, actProgress);
  const gentleRoll = Math.sin(actTime * 1.4) * 0.035 * (1 - actProgress * 0.5);

  ctx.save();
  ctx.translate(ferryX, ferryY - 3);
  ctx.scale(ferryScale, ferryScale);
  ctx.rotate(gentleRoll);

  ctx.fillStyle = '#090D16';
  ctx.beginPath();
  ctx.moveTo(-42, -3);
  ctx.lineTo(44, -7);
  ctx.lineTo(34, 12);
  ctx.lineTo(-35, 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-14, -24, 24, 18);
  ctx.fillRect(-5, -36, 7, 13);

  // Warm illuminated cabin portholes
  ctx.fillStyle = '#FFD486';
  ctx.fillRect(-10, -20, 5, 4);
  ctx.fillRect(-1, -20, 5, 4);
  ctx.fillRect(6, -20, 4, 4);

  // Green starboard running light now visible as she turns safely into harbor!
  ctx.fillStyle = '#5CE6A0';
  ctx.beginPath();
  ctx.arc(36, -8, 2.8, 0, Math.PI * 2);
  ctx.fill();

  // Visual acoustic steam rings synced to the two gratitude horn blasts!
  // Audio ferryHorn cues at global 124.2s & 126.4s -> actTime 16.2s & 18.4s
  for (const hornT of [16.2, 18.4]) {
    const dt = actTime - hornT;
    if (dt >= 0 && dt < 2.1) {
      const p = dt / 2.1;
      ctx.strokeStyle = `rgba(246, 224, 178, ${((1 - p) * 0.58).toFixed(3)})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(-1, -38 - p * 18, 8 + p * 46, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Calm foreground wave planes
  for (let l = 0; l < 3; l++) {
    const baseY = horizonY + h * (0.24 + l * 0.11);
    const amp = lerp(7, 2.5, actProgress) * (1 + l * 0.25);
    ctx.beginPath();
    ctx.moveTo(-w * 0.15, h * 1.15);
    for (let x = -w * 0.15; x <= w * 1.15; x += 16) {
      const y = baseY + evaluateWave(x, actTime * 0.65, amp, 0.45, l * 2.1);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w * 1.15, h * 1.15);
    ctx.closePath();
    ctx.fillStyle = `rgba(${10 - l * 2}, ${18 - l * 3}, ${30 - l * 5}, ${0.72 + l * 0.1})`;
    ctx.fill();
  }

  // Code Lens technical annotations
  if (codeLens) {
    ctx.strokeStyle = 'rgba(229, 169, 76, 0.65)';
    ctx.lineWidth = 1.1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(beamOriginX, beamOriginY);
    ctx.lineTo(ferryX, ferryY);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ferryX, ferryY, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(229, 169, 76, 0.92)';
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.fillText(
      `HARBOR TRACKING · FERRY x=${Math.round(ferryX)} · SKY CLEAR ${(skyClear * 100).toFixed(0)}%`,
      26,
      36
    );
  }

  ctx.restore();
}
