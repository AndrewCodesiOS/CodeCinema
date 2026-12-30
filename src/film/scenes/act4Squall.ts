import {
  clamp,
  easeInOutSine,
  evaluateWave,
  evaluateWaveSlope,
  lerp,
  mulberry32,
  smoothstep,
} from '../math';
import type { RenderContextInfo } from '../types';

interface RainStreak {
  x: number;
  y: number;
  speed: number;
  len: number;
}

const rng = mulberry32(4044);
const STORM_RAIN: RainStreak[] = Array.from({ length: 160 }, () => ({
  x: rng(),
  y: rng(),
  speed: 1.0 + rng() * 0.65,
  len: 18 + rng() * 26,
}));

function drawLightningBolt(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  yEnd: number,
  seed: number,
  alpha: number
): void {
  const bRng = mulberry32(seed);
  ctx.save();
  ctx.strokeStyle = `rgba(225, 238, 255, ${alpha.toFixed(3)})`;
  ctx.shadowColor = 'rgba(154, 198, 255, 0.9)';
  ctx.shadowBlur = 18;
  ctx.lineWidth = 2.4;

  let cx = x0;
  let cy = y0;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  const steps = 11;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const ny = lerp(y0, yEnd, t);
    const nx = cx + (bRng() - 0.45) * 44;
    ctx.lineTo(nx, ny);
    // Occasional fork branch
    if (i === 4 || i === 7) {
      ctx.moveTo(nx, ny);
      ctx.lineTo(nx + (bRng() - 0.5) * 70, ny + 48);
      ctx.moveTo(nx, ny);
    }
    cx = nx;
    cy = ny;
  }
  ctx.stroke();
  ctx.restore();
}

export function drawAct4Squall(
  ctx: CanvasRenderingContext2D,
  info: RenderContextInfo
): void {
  const { width: w, height: h, actTime, actProgress, pointerX, pointerY, holdIntensity, codeLens } =
    info;

  // Lightning flashes arrive ~0.55s before their synced Web Audio thunder rumbles
  // Audio thunder cues at global 81.4s, 92.6s, 101.8s -> actTime 5.4s, 16.6s, 25.8s
  const strikes = [
    { t: 4.85, x: w * 0.62, seed: 91 },
    { t: 16.05, x: w * 0.78, seed: 137 },
    { t: 25.25, x: w * 0.44, seed: 211 },
  ];
  let lightning = 0;
  let activeStrike: (typeof strikes)[number] | null = null;
  for (const s of strikes) {
    const dt = actTime - s.t;
    if (dt >= 0 && dt < 0.42) {
      const doubleFlash =
        Math.exp(-dt * 12) + 0.65 * Math.exp(-Math.pow((dt - 0.16) * 14, 2));
      if (doubleFlash > lightning) {
        lightning = clamp(doubleFlash, 0, 1);
        activeStrike = s;
      }
    }
  }

  // Subtle handheld storm sway + dramatic push-in
  const swayX = Math.sin(actTime * 1.9) * 5 + Math.cos(actTime * 3.1) * 2.5;
  const swayY = Math.cos(actTime * 2.3) * 4;
  const zoom = lerp(1.02, 1.11, easeInOutSine(actProgress)) + holdIntensity * 0.04;

  ctx.save();
  ctx.translate(w * 0.5 + swayX - pointerX * w * 0.015, h * 0.5 + swayY - pointerY * h * 0.01);
  ctx.scale(zoom, zoom);
  ctx.translate(-w * 0.5, -h * 0.5);

  const horizonY = h * 0.53;

  // 1. Tempest sky + lightning illumination
  const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
  const skyBoost = Math.round(lightning * 95);
  skyGrad.addColorStop(0, `rgb(${7 + skyBoost * 0.6}, ${12 + skyBoost * 0.75}, ${22 + skyBoost})`);
  skyGrad.addColorStop(
    0.55,
    `rgb(${16 + skyBoost * 0.7}, ${26 + skyBoost * 0.85}, ${42 + skyBoost})`
  );
  skyGrad.addColorStop(
    1,
    `rgb(${28 + skyBoost * 0.8}, ${40 + skyBoost * 0.9}, ${56 + skyBoost})`
  );
  ctx.fillStyle = skyGrad;
  ctx.fillRect(-w * 0.2, -h * 0.2, w * 1.4, horizonY + h * 0.25);

  // Towering storm cumulonimbus banks
  for (let i = 0; i < 9; i++) {
    const cx = (((i * 0.16 + actTime * 0.012) % 1.35) - 0.18) * w;
    const cy = h * (0.14 + (i % 3) * 0.1);
    const rx = w * (0.15 + (i % 2) * 0.08);
    const ry = h * (0.09 + (i % 3) * 0.03);
    ctx.fillStyle = `rgba(${10 + Math.round(lightning * 48)}, ${16 + Math.round(lightning * 62)}, ${26 + Math.round(lightning * 88)}, 0.72)`;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Forked lightning bolt during peak strike
  if (activeStrike && lightning > 0.22) {
    drawLightningBolt(
      ctx,
      activeStrike.x,
      h * 0.03,
      horizonY + 12,
      activeStrike.seed,
      lightning
    );
  }

  // 2. Distant headland & Lighthouse on the far left sending its rescue beam
  const lhX = w * 0.085;
  const lhBaseY = horizonY - h * 0.03;
  const lhTopY = lhBaseY - h * 0.21;

  ctx.fillStyle = '#070A10';
  ctx.beginPath();
  ctx.moveTo(-w * 0.15, h);
  ctx.lineTo(-w * 0.15, lhBaseY + 10);
  ctx.lineTo(w * 0.05, lhBaseY - 4);
  ctx.lineTo(w * 0.135, lhBaseY + 12);
  ctx.lineTo(w * 0.19, horizonY + 24);
  ctx.lineTo(-w * 0.15, horizonY + 35);
  ctx.closePath();
  ctx.fill();

  // Lighthouse silhouette shaft
  ctx.fillRect(lhX - 8, lhTopY, 16, lhBaseY - lhTopY + 8);
  ctx.fillRect(lhX - 12, lhTopY - 4, 24, 5);
  // Blazing lantern crown
  const lanternGlow = ctx.createRadialGradient(lhX, lhTopY - 10, 2, lhX, lhTopY - 10, 68);
  lanternGlow.addColorStop(0, 'rgba(255, 250, 224, 0.98)');
  lanternGlow.addColorStop(0.28, 'rgba(248, 194, 92, 0.6)');
  lanternGlow.addColorStop(1, 'rgba(240, 160, 60, 0)');
  ctx.fillStyle = lanternGlow;
  ctx.beginPath();
  ctx.arc(lhX, lhTopY - 10, 68, 0, Math.PI * 2);
  ctx.fill();

  // Searchlight sweep angle: sweeps dramatically, then locks onto the ferry & shoals after actTime=15.5s!
  const lockFactor = smoothstep(14.5, 19.0, actTime);
  const freeSweep = Math.sin(actTime * 0.65 - 0.8) * 0.28;
  const targetAngle = 0.145; // points directly across ferry toward the jagged reef
  const beamAngle = lerp(0.06 + freeSweep, targetAngle, lockFactor);

  // 3. Background turbulent ocean planes
  const seaGrad = ctx.createLinearGradient(0, horizonY, 0, h);
  seaGrad.addColorStop(0, '#121E2E');
  seaGrad.addColorStop(0.45, '#0B1421');
  seaGrad.addColorStop(1, '#050910');
  ctx.fillStyle = seaGrad;
  ctx.fillRect(-w * 0.2, horizonY, w * 1.4, h - horizonY + h * 0.25);

  const drawStormWave = (
    baseY: number,
    amp: number,
    chop: number,
    phase: number,
    fillColor: string,
    foamAlpha: number
  ) => {
    ctx.beginPath();
    ctx.moveTo(-w * 0.15, h * 1.2);
    for (let x = -w * 0.15; x <= w * 1.15; x += 12) {
      const y = baseY + evaluateWave(x, actTime * 1.18, amp, chop, phase);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w * 1.15, h * 1.2);
    ctx.closePath();
    ctx.fillStyle = fillColor;
    ctx.fill();

    // Wind-torn foam crest
    ctx.strokeStyle = `rgba(${190 + Math.round(lightning * 65)}, ${212 + Math.round(lightning * 40)}, 232, ${foamAlpha.toFixed(3)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let x = -w * 0.15; x <= w * 1.15; x += 14) {
      const y = baseY + evaluateWave(x, actTime * 1.18, amp, chop, phase);
      if (x === -w * 0.15) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  };

  drawStormWave(horizonY + h * 0.05, 8, 1.0, 0.4, '#111E2E', 0.16);
  drawStormWave(horizonY + h * 0.13, 13, 1.15, 2.1, '#0D1726', 0.24);

  // 4. Jagged Shoal Rocks emerging from the churning surf (right third — danger!)
  const reefX = w * 0.78;
  const reefY = horizonY + h * 0.2;
  const beamLitReef = clamp(1 - Math.abs(beamAngle - targetAngle) * 7.5, 0, 1);

  ctx.fillStyle = '#070A10';
  ctx.beginPath();
  ctx.moveTo(reefX - 58, reefY + 46);
  ctx.lineTo(reefX - 38, reefY - 18);
  ctx.lineTo(reefX - 14, reefY - 4);
  ctx.lineTo(reefX + 6, reefY - 42);
  ctx.lineTo(reefX + 30, reefY - 12);
  ctx.lineTo(reefX + 54, reefY - 26);
  ctx.lineTo(reefX + 76, reefY + 46);
  ctx.closePath();
  ctx.fill();

  // Golden highlight along reef edges when the lighthouse beam hits them!
  if (beamLitReef > 0.05 || lightning > 0.15) {
    const rimA = Math.max(beamLitReef * 0.85, lightning * 0.65);
    ctx.strokeStyle =
      beamLitReef > lightning
        ? `rgba(255, 214, 128, ${rimA.toFixed(3)})`
        : `rgba(200, 224, 255, ${rimA.toFixed(3)})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(reefX - 42, reefY + 12);
    ctx.lineTo(reefX - 38, reefY - 18);
    ctx.lineTo(reefX - 14, reefY - 4);
    ctx.lineTo(reefX + 6, reefY - 42);
    ctx.stroke();
  }

  // Exploding white sea-spray bursting off the shoal rocks
  for (let i = 0; i < 18; i++) {
    const spCycle = (actTime * 0.85 + i * 0.19) % 1;
    const sx = reefX - 32 + (i % 6) * 16 - spCycle * 24;
    const sy = reefY - Math.sin(spCycle * Math.PI) * (24 + (i % 4) * 14);
    ctx.fillStyle = `rgba(${210 + Math.round(beamLitReef * 45)}, ${220 + Math.round(beamLitReef * 20)}, ${232 - Math.round(beamLitReef * 35)}, ${(Math.sin(spCycle * Math.PI) * 0.42).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 2.5 + spCycle * 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. The Lost Night Ferry pitching dynamically on the mid-ocean wave plane!
  const ferryWaveBase = horizonY + h * 0.21;
  const ferryAmp = 18;
  // Ferry drifts closer to reef, then begins turning back cleanly after beam locks on!
  const driftPhase = smoothstep(0, 0.58, actProgress);
  const turnBack = smoothstep(0.62, 1.0, actProgress);
  const ferryX = lerp(w * 0.36, w * 0.57, driftPhase) - turnBack * w * 0.05;
  const ferryY = ferryWaveBase + evaluateWave(ferryX, actTime * 1.18, ferryAmp, 1.25, 3.6);
  const ferrySlope = evaluateWaveSlope(ferryX, actTime * 1.18, ferryAmp, 1.25, 3.6);

  ctx.save();
  ctx.translate(ferryX, ferryY - 4);
  ctx.rotate(clamp(ferrySlope * 0.9, -0.34, 0.34));

  // Hull silhouette
  ctx.fillStyle = '#090D14';
  ctx.beginPath();
  ctx.moveTo(-46, -4);
  ctx.lineTo(48, -9);
  ctx.lineTo(36, 13);
  ctx.lineTo(-38, 13);
  ctx.closePath();
  ctx.fill();

  // Wheelhouse & deck cabin
  ctx.fillRect(-16, -27, 26, 20);
  ctx.fillRect(-30, -18, 14, 12);
  // Funnel & mast
  ctx.fillRect(-6, -41, 8, 15);
  ctx.strokeStyle = '#182232';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(16, -8);
  ctx.lineTo(16, -44);
  ctx.stroke();

  // Warm glowing wheelhouse windows
  ctx.fillStyle = '#FFD280';
  ctx.fillRect(-11, -22, 6, 5);
  ctx.fillRect(-1, -22, 6, 5);
  ctx.fillRect(-25, -14, 5, 4);

  // Port (red) and masthead (white) running lights
  const blink = 0.65 + 0.35 * Math.sin(actTime * 6.5);
  ctx.fillStyle = `rgba(255, 76, 68, ${blink.toFixed(3)})`;
  ctx.beginPath();
  ctx.arc(38, -10, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(255, 244, 210, ${blink.toFixed(3)})`;
  ctx.beginPath();
  ctx.arc(16, -45, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Golden rim illumination on hull when lighthouse beam sweeps over ferry
  if (beamLitReef > 0.08) {
    ctx.strokeStyle = `rgba(255, 216, 132, ${(beamLitReef * 0.78).toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-46, -4);
    ctx.lineTo(48, -9);
    ctx.stroke();
  }
  ctx.restore();

  // Mid & foreground storm swells partially overlapping the ferry hull
  drawStormWave(ferryWaveBase + 8, ferryAmp, 1.25, 3.6, '#09121E', 0.34);
  drawStormWave(horizonY + h * 0.35, 24, 1.35, 5.1, '#060B13', 0.28);

  // 6. Volumetric Golden Searchlight Cone slicing through the storm rain!
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const beamOriginX = lhX + 4;
  const beamOriginY = lhTopY - 10;
  const beamLen = w * 1.15;
  const bx = beamOriginX + Math.cos(beamAngle) * beamLen;
  const by = beamOriginY + Math.sin(beamAngle) * beamLen;
  const perpX = -Math.sin(beamAngle);
  const perpY = Math.cos(beamAngle);
  const spreadEnd = h * (0.14 + holdIntensity * 0.03);

  const beamGrad = ctx.createLinearGradient(beamOriginX, beamOriginY, bx, by);
  beamGrad.addColorStop(0, 'rgba(255, 244, 200, 0.78)');
  beamGrad.addColorStop(0.32, 'rgba(248, 198, 102, 0.36)');
  beamGrad.addColorStop(0.75, 'rgba(232, 168, 72, 0.16)');
  beamGrad.addColorStop(1, 'rgba(232, 168, 72, 0)');

  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.moveTo(beamOriginX, beamOriginY - 5);
  ctx.lineTo(bx + perpX * spreadEnd, by + perpY * spreadEnd);
  ctx.lineTo(bx - perpX * spreadEnd, by - perpY * spreadEnd);
  ctx.lineTo(beamOriginX, beamOriginY + 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 7. Driving slanted storm rain curtains (brightened when passing through the golden beam!)
  ctx.lineWidth = 1.2;
  for (const r of STORM_RAIN) {
    const rx = (((r.x - actTime * 0.42 * r.speed) % 1.2) + 1.2) % 1.2 * w - w * 0.1;
    const ry = ((r.y + actTime * 1.45 * r.speed) % 1.15) * h - h * 0.05;

    // Check rough angular proximity to searchlight cone
    const angleToRain = Math.atan2(ry - beamOriginY, rx - beamOriginX);
    const inBeam =
      rx > beamOriginX && Math.abs(angleToRain - beamAngle) < 0.095 ? 1 : 0;

    ctx.strokeStyle = inBeam
      ? 'rgba(255, 224, 152, 0.44)'
      : `rgba(176, 202, 234, ${(0.18 + lightning * 0.25).toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - r.len * 0.38, ry + r.len);
    ctx.stroke();
  }

  // Code Lens technical overlays
  if (codeLens) {
    ctx.strokeStyle = 'rgba(229, 169, 76, 0.72)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 4]);
    // Searchlight center axis
    ctx.beginPath();
    ctx.moveTo(beamOriginX, beamOriginY);
    ctx.lineTo(bx, by);
    ctx.stroke();
    // Ferry pitch tangent vector
    ctx.beginPath();
    ctx.moveTo(ferryX - 70 * Math.cos(ferrySlope), ferryY - 70 * Math.sin(ferrySlope));
    ctx.lineTo(ferryX + 70 * Math.cos(ferrySlope), ferryY + 70 * Math.sin(ferrySlope));
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(229, 169, 76, 0.92)';
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.fillText(
      `WAVE PITCH ${(ferrySlope * 57.3).toFixed(1)}° · BEAM LOCK ${(lockFactor * 100).toFixed(0)}% · 160 RAIN VECTORS`,
      26,
      36
    );
  }

  ctx.restore();
}
