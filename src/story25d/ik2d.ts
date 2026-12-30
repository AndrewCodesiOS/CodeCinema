import { clamp } from '../story/math';

export interface IK2DResult {
  elbowX: number;
  elbowY: number;
  handX: number;
  handY: number;
  upperAngle: number;
  lowerAngle: number;
}

/**
 * Exact analytical 2D 2-bone Inverse Kinematics solver.
 * Places the wrist/hand cleanly on `(targetX, targetY)` while bending the elbow
 * naturally in `bendDir` (+1 or -1) with zero stretching or detached joints.
 */
export function solveTwoBoneIK2D(
  shoulderX: number,
  shoulderY: number,
  targetX: number,
  targetY: number,
  upperLen: number,
  lowerLen: number,
  bendDir: 1 | -1
): IK2DResult {
  const dx = targetX - shoulderX;
  const dy = targetY - shoulderY;
  const rawDist = Math.hypot(dx, dy);
  const maxReach = (upperLen + lowerLen) * 0.992;
  const minReach = Math.abs(upperLen - lowerLen) + 6;
  const dist = clamp(rawDist, minReach, maxReach);

  const baseAngle = rawDist < 0.001 ? Math.PI * 0.5 : Math.atan2(dy, dx);
  const cosA = clamp(
    (upperLen * upperLen + dist * dist - lowerLen * lowerLen) / (2 * upperLen * dist),
    -1,
    1
  );
  const angleOffset = Math.acos(cosA);
  const upperAngle = baseAngle + bendDir * angleOffset;

  const elbowX = shoulderX + Math.cos(upperAngle) * upperLen;
  const elbowY = shoulderY + Math.sin(upperAngle) * upperLen;

  const clampedHandX = shoulderX + Math.cos(baseAngle) * dist;
  const clampedHandY = shoulderY + Math.sin(baseAngle) * dist;
  const lowerAngle = Math.atan2(clampedHandY - elbowY, clampedHandX - elbowX);

  return {
    elbowX,
    elbowY,
    handX: clampedHandX,
    handY: clampedHandY,
    upperAngle,
    lowerAngle,
  };
}

export type HandPose = 'open' | 'pinch' | 'grip' | 'relaxed' | 'flat';

export interface IllustratedArmStyle {
  sleeveBase: string;
  sleeveShadow: string;
  sleeveRim: string;
  inkColor: string;
  skinBase: string;
  skinShadow: string;
  upperWidth: number;
  lowerWidth: number;
  cuffColor?: string;
  /** Optional subtle forearm taper ratio for slender wrists (default 0.66) */
  wristRatio?: number;
}

/**
 * Draws a single continuous, organic feature-animation sleeve from shoulder -> elbow -> wrist.
 * Eliminates disconnected "paper-doll sausage" seams at the elbow and produces smooth,
 * fluid hand-drawn curves with natural cloth tension, cel shading, and a delicate elbow fold.
 */
function drawContinuousSleeve(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  ex: number,
  ey: number,
  hx: number,
  hy: number,
  rShoulder: number,
  rElbow: number,
  rWrist: number,
  style: IllustratedArmStyle
): void {
  const uDx = ex - sx;
  const uDy = ey - sy;
  const uLen = Math.hypot(uDx, uDy);
  const lDx = hx - ex;
  const lDy = hy - ey;
  const lLen = Math.hypot(lDx, lDy);
  if (uLen < 1 || lLen < 1) return;

  // Unit tangent vectors along upper arm & forearm
  const ux = uDx / uLen;
  const uy = uDy / uLen;
  const lx = lDx / lLen;
  const ly = lDy / lLen;

  // Left (+90° CCW) unit normals
  const unx = -uy;
  const uny = ux;
  const lnx = -ly;
  const lny = lx;

  // Bisector normal at elbow (clamped miter so sharp bends stay smooth & anatomical!)
  let bnx = unx + lnx;
  let bny = uny + lny;
  const bLen = Math.hypot(bnx, bny);
  if (bLen < 0.08) {
    bnx = unx;
    bny = uny;
  } else {
    bnx /= bLen;
    bny /= bLen;
  }
  const dot = clamp(unx * bnx + uny * bny, 0.58, 1);
  const elbowR = rElbow / Math.max(0.72, dot);

  // Determine which side of the elbow is the outer bend vs inner crease
  const cross = ux * ly - uy * lx; // >0 means bend turns left (inner crease on left normal)
  const outerSign = cross >= 0 ? -1 : 1;

  // Shoulder cap anchor points
  const sL = { x: sx + unx * rShoulder, y: sy + uny * rShoulder };
  const sR = { x: sx - unx * rShoulder, y: sy - uny * rShoulder };

  // Elbow side control points (outer elbow slightly fuller, inner crease gently pinched)
  const eLScale = outerSign === 1 ? 1.06 : 0.84;
  const eRScale = outerSign === -1 ? 1.06 : 0.84;
  const eL = { x: ex + bnx * elbowR * eLScale, y: ey + bny * elbowR * eLScale };
  const eR = { x: ex - bnx * elbowR * eRScale, y: ey - bny * elbowR * eRScale };

  // Wrist anchor points
  const wL = { x: hx + lnx * rWrist, y: hy + lny * rWrist };
  const wR = { x: hx - lnx * rWrist, y: hy - lny * rWrist };

  // Mid-segment smooth contour handles (adds gentle bicep/forearm fullness)
  const uMidX = (sx + ex) * 0.5;
  const uMidY = (sy + ey) * 0.5;
  const uMidR = (rShoulder + rElbow) * 0.52;
  const uMidL = { x: uMidX + unx * uMidR, y: uMidY + uny * uMidR };
  const uMidRgt = { x: uMidX - unx * uMidR, y: uMidY - uny * uMidR };

  const lMidX = (ex + hx) * 0.5;
  const lMidY = (ey + hy) * 0.5;
  const lMidR = (rElbow + rWrist) * 0.51;
  const lMidL = { x: lMidX + lnx * lMidR, y: lMidY + lny * lMidR };
  const lMidRgt = { x: lMidX - lnx * lMidR, y: lMidY - lny * lMidR };

  // Directional studio cel gradient across arm (cool 5 a.m. window rim on left, deep shadow on right)
  const minX = Math.min(sx, ex, hx) - rShoulder;
  const maxX = Math.max(sx, ex, hx) + rShoulder;
  const grad = ctx.createLinearGradient(minX, sy, maxX, hy);
  grad.addColorStop(0, style.sleeveRim);
  grad.addColorStop(0.24, style.sleeveBase);
  grad.addColorStop(0.78, style.sleeveBase);
  grad.addColorStop(1, style.sleeveShadow);

  ctx.save();
  ctx.beginPath();

  // Smooth rounded shoulder cap
  const shoulderAng = Math.atan2(uy, ux);
  ctx.arc(sx, sy, rShoulder, shoulderAng + Math.PI * 0.5, shoulderAng - Math.PI * 0.5, false);

  // Side 1 (R side from shoulder -> elbow -> wrist)
  ctx.quadraticCurveTo(uMidRgt.x, uMidRgt.y, eR.x, eR.y);
  ctx.quadraticCurveTo(lMidRgt.x, lMidRgt.y, wR.x, wR.y);

  // Smooth wrist end
  const wristAng = Math.atan2(ly, lx);
  ctx.arc(hx, hy, rWrist, wristAng - Math.PI * 0.5, wristAng + Math.PI * 0.5, false);

  // Side 2 (L side from wrist -> elbow -> shoulder)
  ctx.quadraticCurveTo(lMidL.x, lMidL.y, eL.x, eL.y);
  ctx.quadraticCurveTo(uMidL.x, uMidL.y, sL.x, sL.y);
  ctx.closePath();

  ctx.fillStyle = grad;
  ctx.fill();

  // Crisp studio ink contour (smooth line joins, zero elbow circle artifact!)
  ctx.strokeStyle = style.inkColor;
  ctx.lineWidth = 1.85;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();

  // Subtle hand-drawn inner-elbow cloth crease when arm bends noticeably
  const bendMag = Math.abs(cross);
  if (bendMag > 0.22) {
    const innerPt = outerSign === 1 ? eR : eL;
    const creaseDirX = ex - innerPt.x;
    const creaseDirY = ey - innerPt.y;
    ctx.strokeStyle = style.sleeveShadow;
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    ctx.moveTo(innerPt.x + creaseDirX * 0.08, innerPt.y + creaseDirY * 0.08);
    ctx.quadraticCurveTo(
      innerPt.x + creaseDirX * 0.45,
      innerPt.y + creaseDirY * 0.45,
      innerPt.x + creaseDirX * 0.72 + lx * 3,
      innerPt.y + creaseDirY * 0.72 + ly * 3
    );
    ctx.stroke();
  }

  ctx.restore();
  void sR;
}

/**
 * Draws an expressive, gracefully sculpted studio-animated hand at (x, y) oriented along `angle`.
 */
export function drawIllustratedHand(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  pose: HandPose,
  skinBase: string,
  skinShadow: string,
  inkColor: string,
  scale = 1,
  flipThumb: 1 | -1 = 1
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale * flipThumb);

  const grad = ctx.createLinearGradient(-3, -7, 13, 7);
  grad.addColorStop(0, skinBase);
  grad.addColorStop(1, skinShadow);
  ctx.fillStyle = grad;
  ctx.strokeStyle = inkColor;
  ctx.lineWidth = 1.55;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (pose === 'grip' || pose === 'pinch') {
    // Sculpted curled fingers gripping a handle, knob, chair bar, or pinching glasses/zipper
    ctx.beginPath();
    ctx.moveTo(-2, -4.4);
    ctx.bezierCurveTo(3, -6.2, 11.5, -5.6, 12.2, -1.2);
    ctx.bezierCurveTo(12.6, 3.2, 9.5, 5.8, 4.2, 5.6);
    ctx.bezierCurveTo(0.8, 5.4, -2, 3.6, -2, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Soft knuckle/finger crease lines
    ctx.strokeStyle = skinShadow;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(4.2, -2.8);
    ctx.lineTo(10.2, -2.2);
    ctx.moveTo(4.6, 0.2);
    ctx.lineTo(10.8, 0.4);
    ctx.moveTo(4.2, 3.0);
    ctx.lineTo(9.4, 2.9);
    ctx.stroke();

    // Opposing thumb wrapping cleanly
    ctx.fillStyle = skinBase;
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(5.2, -5.0, 5.0, 2.5, 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (pose === 'flat' || pose === 'open') {
    // Graceful open hand pressing flat on laptop lid or resting flush against forehead
    ctx.beginPath();
    ctx.moveTo(-2, -4.6);
    ctx.bezierCurveTo(4, -6.0, 10.5, -5.4, 14.2, -3.4);
    ctx.bezierCurveTo(16.2, -2.0, 16.0, 0.4, 14.8, 2.2);
    ctx.bezierCurveTo(13.6, 4.4, 9.8, 5.6, 4.2, 5.4);
    ctx.bezierCurveTo(0.6, 5.2, -2, 4.2, -2, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Delicate finger lines
    ctx.strokeStyle = 'rgba(32, 20, 24, 0.28)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(8.2, -2.0);
    ctx.lineTo(14.4, -1.8);
    ctx.moveTo(8.5, 0.5);
    ctx.lineTo(14.6, 0.7);
    ctx.moveTo(7.4, 2.7);
    ctx.lineTo(12.6, 3.0);
    ctx.stroke();

    // Graceful thumb
    ctx.fillStyle = skinBase;
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(3.8, -5.4, 4.6, 2.1, -0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    // Soft relaxed studio silhouette hand
    ctx.beginPath();
    ctx.moveTo(-2, -4.2);
    ctx.bezierCurveTo(4.5, -5.4, 10.6, -4.2, 12.6, -1.4);
    ctx.bezierCurveTo(13.8, 1.0, 11.4, 4.6, 6.2, 5.0);
    ctx.bezierCurveTo(1.8, 5.2, -2, 3.8, -2, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = skinBase;
    ctx.beginPath();
    ctx.ellipse(3.8, -4.8, 4.0, 2.0, -0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Solves 2-bone IK and renders a smooth, continuous feature-animation arm + cuff + hand
 * whose fingers land directly on `(targetX, targetY)`.
 */
export function drawIKIllustratedArm(
  ctx: CanvasRenderingContext2D,
  shoulderX: number,
  shoulderY: number,
  targetX: number,
  targetY: number,
  upperLen: number,
  lowerLen: number,
  bendDir: 1 | -1,
  style: IllustratedArmStyle,
  pose: HandPose = 'relaxed',
  handScale = 1,
  handAngleOverride?: number
): IK2DResult {
  // Pull wrist back smoothly so palm/fingertips land cleanly ON the target pixel
  const dx = targetX - shoulderX;
  const dy = targetY - shoulderY;
  const rawDist = Math.hypot(dx, dy);
  const pullback = pose === 'flat' || pose === 'open' ? 9.5 * handScale : 6.5 * handScale;
  const wx = rawDist > pullback + 6 ? targetX - (dx / rawDist) * pullback : targetX;
  const wy = rawDist > pullback + 6 ? targetY - (dy / rawDist) * pullback : targetY;

  const ik = solveTwoBoneIK2D(shoulderX, shoulderY, wx, wy, upperLen, lowerLen, bendDir);

  const wristRatio = style.wristRatio ?? 0.66;
  const rShoulder = style.upperWidth;
  const rElbow = (style.upperWidth * 0.45 + style.lowerWidth * 0.55);
  const rWrist = style.lowerWidth * wristRatio;

  // 1. Single seamless organic sleeve from shoulder -> elbow -> wrist!
  drawContinuousSleeve(
    ctx,
    shoulderX,
    shoulderY,
    ik.elbowX,
    ik.elbowY,
    ik.handX,
    ik.handY,
    rShoulder,
    rElbow,
    rWrist,
    style
  );

  // 2. Soft tapered knit cuff band at wrist
  if (style.cuffColor) {
    ctx.save();
    ctx.translate(ik.handX, ik.handY);
    ctx.rotate(ik.lowerAngle);
    ctx.fillStyle = style.cuffColor;
    ctx.strokeStyle = style.inkColor;
    ctx.lineWidth = 1.45;
    ctx.beginPath();
    ctx.roundRect(-5.5, -rWrist * 1.04, 6.2, rWrist * 2.08, 2.5);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 3. Expressive sculpted hand landing cleanly on target!
  const handAngle = handAngleOverride !== undefined ? handAngleOverride : ik.lowerAngle;
  drawIllustratedHand(
    ctx,
    ik.handX,
    ik.handY,
    handAngle,
    pose,
    style.skinBase,
    style.skinShadow,
    style.inkColor,
    handScale,
    bendDir
  );

  return ik;
}
