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

interface MorningGull {
  x0: number;
  y0: number;
  vx: number;
  vy: number;
  phase: number;
  scale: number;
}

const rng = mulberry32(6066);
const GULLS: MorningGull[] = Array.from({ length: 11 }, (_, i) => ({
  x0: 0.66 + (rng() - 0.5) * 0.14,
  y0: 0.42 + (rng() - 0.5) * 0.1,
  vx: -0.015 - rng() * 0.012,
  vy: -0.004 - rng() * 0.006,
  phase: rng() * Math.PI * 2 + i,
  scale: 0.65 + rng() * 0.55,
}));

export function drawAct6Dawn(
  ctx: CanvasRenderingContext2D,
  info: RenderContextInfo
): void {
  const { width: w, height: h, actTime, actProgress, pointerX, pointerY, holdIntensity, codeLens } =
    info;

  // Serene crane pull-back mirroring Act I's headland composition
  const camEase = easeInOutSine(actProgress);
  const zoom = lerp(1.12, 1.0, camEase) + holdIntensity * 0.03;
  const camX = lerp(w * 0.03, -w * 0.015, camEase) + pointerX * w * 0.015;
  const camY = lerp(-h * 0.01, h * 0.01, camEase) + pointerY * h * 0.01;

  ctx.save();
  ctx.translate(w * 0.5 - camX, h * 0.5 - camY);
  ctx.scale(zoom, zoom);
  ctx.translate(-w * 0.5, -h * 0.5);

  const horizonY = h * 0.62;
  const sunrise = smoothstep(0, 0.9, actProgress);

  // 1. Pastel rose-gold dawn sky blooming over the calm sea
  const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
  skyGrad.addColorStop(
    0,
    `rgb(${Math.round(lerp(36, 62, sunrise))}, ${Math.round(lerp(52, 86, sunrise))}, ${Math.round(lerp(82, 118, sunrise))})`
  );
  skyGrad.addColorStop(
    0.45,
    `rgb(${Math.round(lerp(116, 174, sunrise))}, ${Math.round(lerp(96, 134, sunrise))}, ${Math.round(lerp(122, 146, sunrise))})`
  );
  skyGrad.addColorStop(
    0.78,
    `rgb(${Math.round(lerp(204, 238, sunrise))}, ${Math.round(lerp(144, 176, sunrise))}, ${Math.round(lerp(132, 146, sunrise))})`
  );
  skyGrad.addColorStop(
    1,
    `rgb(${Math.round(lerp(244, 255, sunrise))}, ${Math.round(lerp(196, 224, sunrise))}, ${Math.round(lerp(144, 168, sunrise))})`
  );
  ctx.fillStyle = skyGrad;
  ctx.fillRect(-w * 0.2, -h * 0.2, w * 1.4, horizonY + h * 0.25);

  // Rising sun disk crowning the eastern horizon (left-center)
  const sunX = w * 0.31;
  const sunY = lerp(horizonY + 18, horizonY - 22, sunrise);
  const sunAura = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, w * 0.44);
  sunAura.addColorStop(0, 'rgba(255, 246, 218, 0.92)');
  sunAura.addColorStop(0.18, 'rgba(255, 212, 152, 0.56)');
  sunAura.addColorStop(0.55, 'rgba(240, 166, 136, 0.18)');
  sunAura.addColorStop(1, 'rgba(240, 166, 136, 0)');
  ctx.fillStyle = sunAura;
  ctx.fillRect(0, 0, w, horizonY + h * 0.05);

  ctx.fillStyle = 'rgba(255, 249, 230, 0.95)';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 22, 0, Math.PI * 2);
  ctx.fill();

  // Soft high cirrus ribbons catching rose-gold light
  for (let i = 0; i < 9; i++) {
    const cx = w * (0.08 + i * 0.12) + actTime * 2.2;
    const cy = h * (0.14 + (i % 3) * 0.09);
    ctx.fillStyle = 'rgba(255, 222, 198, 0.22)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, w * 0.11, h * 0.016, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant hazy sea stacks
  ctx.fillStyle = 'rgba(92, 86, 108, 0.36)';
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  for (let x = 0; x <= w * 0.55; x += 12) {
    const n = fbm1D(x * 0.006 + 4.1, 3);
    const mound = Math.max(0, Math.sin((x / (w * 0.55)) * Math.PI)) * h * 0.065;
    ctx.lineTo(x, horizonY - mound * (0.65 + 0.5 * n));
  }
  ctx.lineTo(w * 0.55, horizonY);
  ctx.closePath();
  ctx.fill();

  // 2. Mirror-glass calm dawn sea reflecting the rose-gold sky
  const seaGrad = ctx.createLinearGradient(0, horizonY, 0, h);
  seaGrad.addColorStop(0, '#E8B89A');
  seaGrad.addColorStop(0.22, '#A78A98');
  seaGrad.addColorStop(0.58, '#4E5B74');
  seaGrad.addColorStop(1, '#263246');
  ctx.fillStyle = seaGrad;
  ctx.fillRect(-w * 0.2, horizonY, w * 1.4, h - horizonY + h * 0.25);

  // Liquid gold sun reflection path on glassy water
  for (let r = 0; r < 34; r++) {
    const t = r / 33;
    const y = lerp(horizonY + 2, h * 0.96, Math.pow(t, 1.45));
    const width = lerp(34, w * 0.24, t) * (0.72 + 0.28 * Math.sin(actTime * 1.2 + r * 1.9));
    const drift = Math.sin(actTime * 1.1 + r * 1.4) * 6 * t;
    ctx.fillStyle = `rgba(255, 238, 194, ${(lerp(0.65, 0.08, t)).toFixed(3)})`;
    ctx.fillRect(sunX - width * 0.5 + drift, y, width, lerp(1.4, 3.4, t));
  }

  // Whisper-gentle glassy ripples
  for (let l = 0; l < 4; l++) {
    const baseY = horizonY + h * (0.07 + l * 0.09);
    ctx.strokeStyle = `rgba(255, 234, 210, ${(0.16 - l * 0.025).toFixed(3)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = -w * 0.1; x <= w * 1.1; x += 20) {
      const wy = baseY + evaluateWave(x, actTime * 0.35, 1.6 + l * 0.6, 0.3, l * 1.7);
      if (x === -w * 0.1) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();
  }

  // 3. Basalt Headland & Lighthouse (Bookend composition of Act I)
  const lhX = w * 0.72;
  const cliffTopY = horizonY - h * 0.055;

  // Soft mirrored reflection of the lighthouse & cliff in the glassy water
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = '#1E2738';
  ctx.fillRect(lhX - w * 0.015, horizonY + 8, w * 0.03, h * 0.26);
  ctx.restore();

  // Headland cliff silhouette with warm sunrise rim light
  ctx.fillStyle = '#1B2230';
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

  ctx.strokeStyle = 'rgba(255, 214, 166, 0.42)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(w * 0.54, horizonY + h * 0.18);
  ctx.lineTo(w * 0.59, horizonY + h * 0.06);
  ctx.lineTo(w * 0.635, cliffTopY + h * 0.025);
  ctx.lineTo(w * 0.68, cliffTopY);
  ctx.stroke();

  // Keeper's cottage
  const cotX = lhX + w * 0.036;
  const cotY = cliffTopY + h * 0.006;
  const cotW = w * 0.062;
  const cotH = h * 0.058;
  ctx.fillStyle = '#1F2635';
  ctx.fillRect(cotX, cotY - cotH, cotW, cotH);
  ctx.beginPath();
  ctx.moveTo(cotX - 5, cotY - cotH);
  ctx.lineTo(cotX + cotW * 0.5, cotY - cotH - h * 0.034);
  ctx.lineTo(cotX + cotW + 5, cotY - cotH);
  ctx.closePath();
  ctx.fill();

  // Tapered stone lighthouse shaft catching morning peach light on its western edge
  const towerH = h * 0.36;
  const baseW = w * 0.036;
  const topW = w * 0.022;
  const towerTopY = cliffTopY - towerH;

  const towerGrad = ctx.createLinearGradient(lhX - baseW * 0.5, 0, lhX + baseW * 0.5, 0);
  towerGrad.addColorStop(0, '#8A7678');
  towerGrad.addColorStop(0.32, '#343A4A');
  towerGrad.addColorStop(1, '#19202D');
  ctx.fillStyle = towerGrad;
  ctx.beginPath();
  ctx.moveTo(lhX - baseW * 0.5, cliffTopY + 6);
  ctx.lineTo(lhX - topW * 0.5, towerTopY);
  ctx.lineTo(lhX + topW * 0.5, towerTopY);
  ctx.lineTo(lhX + baseW * 0.5, cliffTopY + 6);
  ctx.closePath();
  ctx.fill();

  // Gallery deck, lantern glass room & cupola
  ctx.fillStyle = '#19202D';
  ctx.fillRect(lhX - topW * 0.85, towerTopY - 6, topW * 1.7, 7);
  const roomH = h * 0.044;
  ctx.fillStyle = 'rgba(255, 224, 184, 0.34)';
  ctx.fillRect(lhX - topW * 0.46, towerTopY - 6 - roomH, topW * 0.92, roomH);
  ctx.strokeStyle = '#181E2B';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(lhX - topW * 0.46, towerTopY - 6 - roomH, topW * 0.92, roomH);
  ctx.fillStyle = '#181E2B';
  ctx.beginPath();
  ctx.arc(lhX, towerTopY - 6 - roomH, topW * 0.5, Math.PI, 0);
  ctx.fill();

  // Final beam gently dimming out during the first 7 seconds of dawn
  const beamFade = 1 - smoothstep(0.5, 7.5, actTime);
  if (beamFade > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const lanternY = towerTopY - 6 - roomH * 0.5;
    const beamGrad = ctx.createLinearGradient(lhX, lanternY, lhX - w * 0.52, lanternY + h * 0.05);
    beamGrad.addColorStop(0, `rgba(255, 240, 192, ${(0.55 * beamFade).toFixed(3)})`);
    beamGrad.addColorStop(1, 'rgba(255, 220, 152, 0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(lhX, lanternY - 5);
    ctx.lineTo(lhX - w * 0.55, lanternY - h * 0.07);
    ctx.lineTo(lhX - w * 0.55, lanternY + h * 0.12);
    ctx.lineTo(lhX, lanternY + 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 4. Tiny silhouetted lightkeeper walking slowly down the cliff ridge toward the cottage
  const walkP = smoothstep(0.22, 0.92, actProgress);
  if (walkP > 0.01) {
    const kx = lerp(lhX + w * 0.012, cotX + w * 0.012, walkP);
    const ky = cliffTopY + lerp(0, h * 0.006, walkP);
    const bob = Math.abs(Math.sin(actTime * 4.5)) * 1.4;
    ctx.fillStyle = '#121824';
    // Tiny silhouette figure
    ctx.fillRect(kx - 2.2, ky - 14 - bob, 4.4, 11);
    ctx.beginPath();
    ctx.arc(kx, ky - 17 - bob, 2.5, 0, Math.PI * 2);
    ctx.fill();
    // Unlit brass lantern swaying lightly at his side
    ctx.fillStyle = '#D4A55D';
    ctx.fillRect(kx + 3.5, ky - 7 - bob, 2.2, 3.2);
  }

  // 5. Soaring white coastal gulls wheeling through the morning light
  ctx.strokeStyle = 'rgba(255, 248, 240, 0.88)';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  for (const g of GULLS) {
    const gx = (g.x0 + actTime * g.vx) * w;
    const gy = (g.y0 + actTime * g.vy + Math.sin(actTime * 1.5 + g.phase) * 0.014) * h;
    const flap = Math.sin(actTime * 5.8 + g.phase) * 4.2 * g.scale;
    const span = 8 * g.scale;
    ctx.beginPath();
    ctx.moveTo(gx - span, gy - flap);
    ctx.quadraticCurveTo(gx - span * 0.45, gy - 2.5 * g.scale - flap * 0.35, gx, gy);
    ctx.quadraticCurveTo(gx + span * 0.45, gy - 2.5 * g.scale - flap * 0.35, gx + span, gy - flap);
    ctx.stroke();
  }

  // Code Lens technical overlay
  if (codeLens) {
    ctx.strokeStyle = 'rgba(229, 169, 76, 0.6)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    ctx.lineTo(w, horizonY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(229, 169, 76, 0.92)';
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.fillText(
      `DAWN BOOKEND · SUN ELEVATION ${(sunrise * 100).toFixed(0)}% · LAMP OUTPUT ${(beamFade * 100).toFixed(0)}%`,
      26,
      36
    );
  }

  ctx.restore();
}
