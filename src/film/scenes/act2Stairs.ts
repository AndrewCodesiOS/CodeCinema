import {
  clamp,
  easeInOutSine,
  lerp,
  mulberry32,
  solveTwoBoneIK,
} from '../math';
import type { RenderContextInfo } from '../types';

interface DustMote {
  x: number;
  y: number;
  r: number;
  speed: number;
  phase: number;
}

const rng = mulberry32(202);
const DUST: DustMote[] = Array.from({ length: 48 }, () => ({
  x: rng(),
  y: rng(),
  r: 0.9 + rng() * 1.9,
  speed: 0.015 + rng() * 0.025,
  phase: rng() * Math.PI * 2,
}));

export function drawAct2Stairs(
  ctx: CanvasRenderingContext2D,
  info: RenderContextInfo
): void {
  const { width: w, height: h, actTime, actProgress, pointerX, pointerY, holdIntensity, codeLens } =
    info;

  // Vertical climb offset in virtual pixels (keeper climbs 62 iron steps)
  const climbScroll = actTime * 54;
  const centerX = w * 0.5 + pointerX * w * 0.014;
  const towerW = Math.min(w * 0.48, h * 0.95);
  const leftWall = centerX - towerW * 0.5;
  const rightWall = centerX + towerW * 0.5;

  // Occasional distant storm lightning outside the tower windows
  const flash1 = Math.max(0, 1 - Math.abs(actTime - 11.4) * 6.5);
  const flash2 = Math.max(0, 1 - Math.abs(actTime - 21.8) * 7.5);
  const stormFlash = clamp(flash1 + flash2, 0, 1);

  // 1. Stormy dusk sky outside left & right of the stone tower cross-section
  const outGrad = ctx.createLinearGradient(0, 0, 0, h);
  outGrad.addColorStop(0, stormFlash > 0.1 ? '#293954' : '#090D16');
  outGrad.addColorStop(1, stormFlash > 0.1 ? '#394D6B' : '#121926');
  ctx.fillStyle = outGrad;
  ctx.fillRect(0, 0, w, h);

  // Diagonal exterior rain streaks flanking the tower
  ctx.strokeStyle = `rgba(170, 194, 224, ${(0.12 + stormFlash * 0.18).toFixed(3)})`;
  ctx.lineWidth = 1;
  for (let i = 0; i < 65; i++) {
    const rx = ((i * 97.3 + actTime * 280) % (w + 100)) - 50;
    if (rx > leftWall && rx < rightWall) continue;
    const ry = ((i * 151.7 + actTime * 680) % (h + 80)) - 40;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 9, ry + 26);
    ctx.stroke();
  }

  // 2. Tower interior curved stone wall cylinder
  const wallGrad = ctx.createLinearGradient(leftWall, 0, rightWall, 0);
  wallGrad.addColorStop(0, '#090A0E');
  wallGrad.addColorStop(0.22, '#1A1C22');
  wallGrad.addColorStop(0.5, '#25262B');
  wallGrad.addColorStop(0.78, '#1A1C22');
  wallGrad.addColorStop(1, '#090A0E');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(leftWall, 0, towerW, h);

  // Scrolling ashlar stone masonry courses
  const courseH = 34;
  const courseOffset = climbScroll % courseH;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.lineWidth = 1.4;
  for (let row = -1; row < h / courseH + 2; row++) {
    const y = row * courseH + courseOffset;
    ctx.beginPath();
    ctx.moveTo(leftWall, y);
    ctx.lineTo(rightWall, y);
    ctx.stroke();

    const brickCols = 7;
    const stagger = (Math.floor(climbScroll / courseH) + row) % 2 === 0 ? 0 : 0.5;
    for (let c = 0; c < brickCols; c++) {
      const bx = leftWall + ((c + stagger) / brickCols) * towerW;
      if (bx > leftWall + 4 && bx < rightWall - 4) {
        ctx.beginPath();
        ctx.moveTo(bx, y);
        ctx.lineTo(bx, y + courseH);
        ctx.stroke();
      }
    }
  }

  // Narrow arched lancet storm windows scrolled vertically along left & right masonry
  const windowSpacing = h * 0.68;
  for (let k = -1; k <= 3; k++) {
    const wy = ((k * windowSpacing + climbScroll * 0.85) % (windowSpacing * 4)) - windowSpacing * 0.6;
    const onLeft = (Math.floor((k * windowSpacing + climbScroll * 0.85) / windowSpacing) + k) % 2 === 0;
    const wx = onLeft ? leftWall + towerW * 0.14 : rightWall - towerW * 0.21;
    const ww = towerW * 0.075;
    const wh = h * 0.19;

    // Deep stone embrasure
    ctx.fillStyle = '#080B12';
    ctx.beginPath();
    ctx.moveTo(wx, wy + wh);
    ctx.lineTo(wx, wy + ww * 0.5);
    ctx.arc(wx + ww * 0.5, wy + ww * 0.5, ww * 0.5, Math.PI, 0);
    ctx.lineTo(wx + ww, wy + wh);
    ctx.closePath();
    ctx.fill();

    // Stormy sky glass pane
    const paneGrad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
    paneGrad.addColorStop(0, stormFlash > 0.05 ? 'rgba(182, 210, 255, 0.72)' : '#1D2D46');
    paneGrad.addColorStop(1, stormFlash > 0.05 ? 'rgba(130, 165, 220, 0.55)' : '#111B2D');
    ctx.fillStyle = paneGrad;
    ctx.beginPath();
    ctx.moveTo(wx + 4, wy + wh - 4);
    ctx.lineTo(wx + 4, wy + ww * 0.5 + 2);
    ctx.arc(wx + ww * 0.5, wy + ww * 0.5 + 2, ww * 0.5 - 4, Math.PI, 0);
    ctx.lineTo(wx + ww - 4, wy + wh - 4);
    ctx.closePath();
    ctx.fill();

    // Cool moonlight / lightning shaft spilling into the stone stairwell
    const shaftDir = onLeft ? 1 : -1;
    const shaftGrad = ctx.createLinearGradient(
      wx + ww * 0.5,
      wy + wh * 0.4,
      wx + shaftDir * towerW * 0.42,
      wy + wh * 1.2
    );
    shaftGrad.addColorStop(
      0,
      `rgba(136, 174, 226, ${(0.11 + stormFlash * 0.24).toFixed(3)})`
    );
    shaftGrad.addColorStop(1, 'rgba(136, 174, 226, 0)');
    ctx.fillStyle = shaftGrad;
    ctx.beginPath();
    ctx.moveTo(wx + (onLeft ? ww : 0), wy + 6);
    ctx.lineTo(wx + shaftDir * towerW * 0.45, wy + wh * 0.85);
    ctx.lineTo(wx + shaftDir * towerW * 0.45, wy + wh * 1.45);
    ctx.lineTo(wx + (onLeft ? ww : 0), wy + wh);
    ctx.closePath();
    ctx.fill();
  }

  // 3. Central cast-iron spiral newel column
  const colW = towerW * 0.055;
  const colGrad = ctx.createLinearGradient(centerX - colW, 0, centerX + colW, 0);
  colGrad.addColorStop(0, '#090B10');
  colGrad.addColorStop(0.45, '#252932');
  colGrad.addColorStop(1, '#07090D');
  ctx.fillStyle = colGrad;
  ctx.fillRect(centerX - colW * 0.5, 0, colW, h);

  // 4. Spiral staircase sweeps (back flights first, then keeper, then front flights)
  const strideHz = 1 / 0.92; // synced with audio footsteps!
  const cycle = actTime * strideHz * Math.PI * 2;
  const keeperY = h * 0.57 + pointerY * h * 0.015;
  const keeperX = centerX - towerW * 0.12 + Math.sin(actTime * 0.35) * (towerW * 0.05);

  // Draw slanted iron stair runs scrolling smoothly downward as camera ascends
  const flightSpacing = h * 0.42;
  const drawStairFlight = (baseY: number, isFront: boolean) => {
    const steps = 14;
    const startX = isFront ? leftWall + 8 : rightWall - 8;
    const endX = isFront ? rightWall - 8 : leftWall + 8;
    const rise = flightSpacing * 0.5;

    ctx.strokeStyle = isFront ? '#1B1F29' : '#10131A';
    ctx.lineWidth = isFront ? 3.5 : 2.2;

    // Stringer beam
    ctx.beginPath();
    ctx.moveTo(startX, baseY + rise * 0.5);
    ctx.lineTo(endX, baseY - rise * 0.5);
    ctx.stroke();

    // Handrail & vertical balusters
    const railH = h * 0.09;
    ctx.strokeStyle = isFront ? '#2D313D' : '#161922';
    ctx.lineWidth = isFront ? 2.4 : 1.5;
    ctx.beginPath();
    ctx.moveTo(startX, baseY + rise * 0.5 - railH);
    ctx.lineTo(endX, baseY - rise * 0.5 - railH);
    ctx.stroke();

    for (let s = 0; s <= steps; s++) {
      const f = s / steps;
      const sx = lerp(startX, endX, f);
      const sy = lerp(baseY + rise * 0.5, baseY - rise * 0.5, f);
      // Step tread
      ctx.fillStyle = isFront ? '#181C24' : '#0E1118';
      ctx.fillRect(sx - 12, sy - 3, 24, 6);
      // Baluster
      if (s % 2 === 0) {
        ctx.strokeStyle = isFront ? 'rgba(54, 58, 70, 0.7)' : 'rgba(28, 32, 42, 0.5)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx, sy - railH);
        ctx.stroke();
      }
    }
  };

  for (let i = -2; i <= 4; i++) {
    const by = ((i * flightSpacing + climbScroll) % (flightSpacing * 5)) - flightSpacing;
    drawStairFlight(by, false);
  }

  // 5. Lightkeeper's articulated climbing silhouette + brass oil lantern
  const bodyBob = Math.abs(Math.sin(cycle * 0.5)) * -6;
  const hipX = keeperX;
  const hipY = keeperY - 56 + bodyBob;
  const shoulderX = hipX + 10;
  const shoulderY = hipY - 46;

  // Compute lantern position with gentle pendulum swing
  const lanternSwing = Math.sin(cycle * 0.5 - 0.6) * 0.22 + pointerX * 0.14;
  const handX = shoulderX + 34 + Math.cos(cycle * 0.5) * 3;
  const handY = shoulderY + 26 + Math.sin(cycle * 0.5) * 4;
  const lanternX = handX + Math.sin(lanternSwing) * 24;
  const lanternY = handY + Math.cos(lanternSwing) * 24;

  // Warm flickering radial lantern illumination across the curved stone tower!
  const flicker =
    0.92 +
    0.08 * Math.sin(actTime * 11.4) * Math.cos(actTime * 6.7) +
    holdIntensity * 0.18;
  const lightRadius = towerW * (0.72 + holdIntensity * 0.14) * flicker;
  const lanternGlow = ctx.createRadialGradient(
    lanternX,
    lanternY,
    4,
    lanternX,
    lanternY,
    lightRadius
  );
  lanternGlow.addColorStop(0, 'rgba(255, 224, 152, 0.85)');
  lanternGlow.addColorStop(0.18, 'rgba(240, 166, 74, 0.42)');
  lanternGlow.addColorStop(0.55, 'rgba(182, 102, 42, 0.14)');
  lanternGlow.addColorStop(1, 'rgba(182, 102, 42, 0)');

  ctx.save();
  ctx.beginPath();
  ctx.rect(leftWall, 0, towerW, h);
  ctx.clip();
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = lanternGlow;
  ctx.fillRect(leftWall, 0, towerW, h);
  ctx.restore();

  // Compute 2-bone IK legs stepping upward right-to-left or left-to-right
  const strideLen = 28;
  const stepLift = 15;
  const phaseA = cycle * 0.5;
  const phaseB = phaseA + Math.PI;

  const footATargetX = hipX + Math.sin(phaseA) * strideLen;
  const footATargetY =
    keeperY - Math.sin(phaseA) * 14 - Math.max(0, Math.cos(phaseA)) * stepLift;
  const footBTargetX = hipX + Math.sin(phaseB) * strideLen;
  const footBTargetY =
    keeperY - Math.sin(phaseB) * 14 - Math.max(0, Math.cos(phaseB)) * stepLift;

  const legA = solveTwoBoneIK(hipX, hipY, footATargetX, footATargetY, 32, 31, -1);
  const legB = solveTwoBoneIK(hipX, hipY, footBTargetX, footBTargetY, 32, 31, -1);

  // Draw stairs flight passing right under keeper's feet
  const keeperStairY = keeperY + 4;
  ctx.strokeStyle = '#1E222D';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(leftWall, keeperStairY + towerW * 0.2);
  ctx.lineTo(rightWall, keeperStairY - towerW * 0.2);
  ctx.stroke();

  // Draw back leg
  ctx.strokeStyle = '#090B10';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(hipX, hipY);
  ctx.lineTo(legB.kneeX, legB.kneeY);
  ctx.lineTo(legB.footX, legB.footY);
  ctx.stroke();

  // Draw front leg
  ctx.strokeStyle = '#0E1118';
  ctx.beginPath();
  ctx.moveTo(hipX, hipY);
  ctx.lineTo(legA.kneeX, legA.kneeY);
  ctx.lineTo(legA.footX, legA.footY);
  ctx.stroke();

  // Heavy wool peacoat / oilskin coat torso with swaying hem
  const coatSway = Math.sin(phaseA) * 6;
  ctx.fillStyle = '#0D1017';
  ctx.beginPath();
  ctx.moveTo(shoulderX - 15, shoulderY - 4);
  ctx.lineTo(shoulderX + 14, shoulderY + 2);
  ctx.quadraticCurveTo(hipX + 20, hipY + 14, hipX + 18 + coatSway * 0.4, hipY + 26);
  ctx.lineTo(hipX - 24 - coatSway, hipY + 22);
  ctx.quadraticCurveTo(hipX - 20, hipY - 12, shoulderX - 15, shoulderY - 4);
  ctx.closePath();
  ctx.fill();

  // Warm rim highlight along coat edge facing the lantern
  ctx.strokeStyle = 'rgba(244, 182, 92, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(shoulderX + 13, shoulderY + 2);
  ctx.quadraticCurveTo(hipX + 20, hipY + 14, hipX + 17 + coatSway * 0.4, hipY + 25);
  ctx.stroke();

  // Head & brimmed sea cap
  const headX = shoulderX + 5;
  const headY = shoulderY - 16;
  ctx.fillStyle = '#0D1017';
  ctx.beginPath();
  ctx.arc(headX, headY, 11.5, 0, Math.PI * 2);
  ctx.fill();
  // Cap brim
  ctx.beginPath();
  ctx.ellipse(headX + 4, headY - 6, 15, 4.2, -0.15, 0, Math.PI * 2);
  ctx.fill();

  // Cold visible breath mist puffing gently every ~3 seconds
  const breathCycle = (actTime * 0.34) % 1;
  if (breathCycle < 0.55) {
    const bp = breathCycle / 0.55;
    ctx.fillStyle = `rgba(220, 212, 200, ${(Math.sin(bp * Math.PI) * 0.22).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(headX + 16 + bp * 24, headY + 2 - bp * 12, 4 + bp * 10, 0, Math.PI * 2);
    ctx.fill();
  }

  // Extended arm holding the brass oil lantern
  ctx.strokeStyle = '#0E1118';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(shoulderX + 4, shoulderY + 6);
  ctx.quadraticCurveTo(shoulderX + 19, shoulderY + 24, handX, handY);
  ctx.stroke();

  // Brass lantern handle & glowing glass cage
  ctx.strokeStyle = '#C99446';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(handX, handY);
  ctx.lineTo(lanternX, lanternY - 9);
  ctx.stroke();

  // Lantern cap & base
  ctx.fillStyle = '#2B2118';
  ctx.fillRect(lanternX - 7, lanternY - 10, 14, 3);
  ctx.fillRect(lanternX - 8, lanternY + 7, 16, 4);
  // Glowing lantern flame core
  ctx.fillStyle = '#FFF0C4';
  ctx.beginPath();
  ctx.ellipse(lanternX, lanternY - 1, 5.5, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Foreground iron railing passing in front of keeper for depth
  for (let i = -1; i <= 3; i++) {
    const by = ((i * flightSpacing + climbScroll + flightSpacing * 0.5) % (flightSpacing * 5)) - flightSpacing;
    if (Math.abs(by - keeperY) > h * 0.26) {
      drawStairFlight(by, true);
    }
  }

  // 6. Floating golden dust motes illuminated near the lantern
  for (const d of DUST) {
    const dx = leftWall + d.x * towerW + Math.sin(actTime * 0.9 + d.phase) * 14;
    const dy = ((d.y * h + climbScroll * 0.35 + actTime * d.speed * 140) % h);
    const dist = Math.hypot(dx - lanternX, dy - lanternY);
    const lit = clamp(1 - dist / (lightRadius * 0.7), 0, 1);
    if (lit > 0.05) {
      ctx.fillStyle = `rgba(255, 224, 152, ${(lit * 0.72).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(dx, dy, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Heavy masonry outer tower wall framing edges (architectural cross-section cut)
  ctx.fillStyle = '#07080C';
  ctx.fillRect(leftWall - 12, 0, 14, h);
  ctx.fillRect(rightWall - 2, 0, 14, h);

  // Subtle step counter progress bar only in Code Lens mode
  if (codeLens) {
    const stepNum = Math.min(62, Math.max(1, Math.round(lerp(1, 62, actProgress))));
    ctx.strokeStyle = 'rgba(229, 169, 76, 0.75)';
    ctx.lineWidth = 1.4;
    // Draw IK leg skeletons
    const drawBone = (x1: number, y1: number, x2: number, y2: number) => {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.fillStyle = '#E5A94C';
      ctx.beginPath();
      ctx.arc(x2, y2, 3, 0, Math.PI * 2);
      ctx.fill();
    };
    drawBone(hipX, hipY, legA.kneeX, legA.kneeY);
    drawBone(legA.kneeX, legA.kneeY, legA.footX, legA.footY);
    drawBone(hipX, hipY, legB.kneeX, legB.kneeY);
    drawBone(legB.kneeX, legB.kneeY, legB.footX, legB.footY);
    drawBone(shoulderX, shoulderY, handX, handY);
    drawBone(handX, handY, lanternX, lanternY);

    // Light falloff circle
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(229, 169, 76, 0.35)';
    ctx.beginPath();
    ctx.arc(lanternX, lanternY, lightRadius * 0.45, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(229, 169, 76, 0.9)';
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.fillText(
      `2-BONE IK STRIDE · STEP ${stepNum}/62 · PENDULUM θ=${(lanternSwing * 57.3).toFixed(1)}°`,
      leftWall + 18,
      36
    );
  }
}
