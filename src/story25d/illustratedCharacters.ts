import { clamp, lerp, roundRectPath } from '../story/math';
import {
  drawIKIllustratedArm,
  type HandPose,
  type IK2DResult,
  type IllustratedArmStyle,
} from './ik2d';
import {
  drawIllustratedBackpack,
  drawIllustratedChessClock,
  drawIllustratedRolledBoard,
  type Point2D,
} from './illustratedProps';

const INK = '#0D121E';

/* ============================================================================
 * CHARACTER 1: HIM (Production-Grade Studio 2D/2.5D Rig with Smooth 2-Bone IK)
 * ========================================================================== */

export interface HimStudioOptions {
  x: number; // Ground/hip reference X
  y: number; // Hip center Y (standing ~658, seated ~684)
  time: number;
  scale?: number;
  facing?: 1 | -1; // +1 faces right, -1 faces left
  seated?: boolean;
  walkCycle?: number;
  torsoLean?: number; // Radians lean forward
  headTilt?: number; // Radians head pitch
  mouthOpen?: number; // 0..1 waveform lip-sync
  laptopGlow?: number; // 0..1 cyan bounce light from chessaos.com
  glassesSlip?: number; // 0..1 slight slide down nose before hand nudges up
  glassesGlint?: number; // 0..1 crisp diagonal specular blade-glint sweeping inside lenses
  // Equipped travel gear
  hasBackpack?: boolean;
  hasChessClock?: boolean;
  hasRolledBoard?: boolean;
  // World-space 2D IK hand targets (if omitted, arm relaxes naturally)
  backHandTarget?: Point2D | null;
  backHandPose?: HandPose;
  backHandAngle?: number;
  frontHandTarget?: Point2D | null;
  frontHandPose?: HandPose;
  frontHandAngle?: number;
  // Layering flags for 2.5D foreground-table over-reach occlusion (e.g. Shot 4)
  hideFrontArm?: boolean;
  frontArmOnly?: boolean;
}

export interface HimPoseMetrics {
  glassesGrip: Point2D;
  frontShoulder: Point2D;
  backShoulder: Point2D;
  frontHandResult: IK2DResult | null;
  backHandResult: IK2DResult | null;
}

/**
 * Computes exact live world-space coordinates of HIM's shoulders and sunglasses frame corner
 * so IK hands land pixel-exact on his sunglasses without guessing.
 */
export function getHimAnchors(opts: {
  x: number;
  y: number;
  scale?: number;
  facing?: 1 | -1;
  torsoLean?: number;
  headTilt?: number;
  glassesSlip?: number;
  time: number;
}): { glassesGrip: Point2D; frontShoulder: Point2D; backShoulder: Point2D } {
  const s = opts.scale ?? 1;
  const f = opts.facing ?? 1;
  const breath = Math.sin(opts.time * 1.9) * 1.2;
  const lean = opts.torsoLean ?? 0;
  const headTilt = opts.headTilt ?? 0;
  const slip = opts.glassesSlip ?? 0;

  const rotPt = (lx: number, ly: number, ang: number, ox: number, oy: number): Point2D => {
    const c = Math.cos(ang);
    const sn = Math.sin(ang);
    return {
      x: ox + (lx * c - ly * sn) * s * f,
      y: oy + (lx * sn + ly * c) * s,
    };
  };

  // Shoulders seated snugly inside his hoodie shoulder line
  const frontShoulder = rotPt(-22, -92 + breath, lean, opts.x, opts.y);
  const backShoulder = rotPt(23, -91 + breath, lean, opts.x, opts.y);

  const headBase = rotPt(4, -121 + breath, lean, opts.x, opts.y);
  const glassesGrip = rotPt(16, -24 + slip * 4.5, lean + headTilt, headBase.x, headBase.y);

  return { glassesGrip, frontShoulder, backShoulder };
}

export function drawHimStudioHead(
  ctx: CanvasRenderingContext2D,
  opts: {
    mouthOpen: number;
    laptopGlow: number;
    glassesSlip?: number;
    glassesGlint?: number;
    scale?: number;
  }
): void {
  const { mouthOpen, laptopGlow, glassesSlip = 0, glassesGlint = 0, scale = 1 } = opts;

  ctx.save();
  ctx.scale(scale, scale);

  // Smooth sculpted neck bridging seamlessly down into hoodie collar (zero gap!)
  const neckGrad = ctx.createLinearGradient(-12, -10, 14, 18);
  neckGrad.addColorStop(0, '#DBA98F');
  neckGrad.addColorStop(0.55, '#C59077');
  neckGrad.addColorStop(1, '#986955');
  ctx.beginPath();
  ctx.moveTo(-12, -14);
  ctx.quadraticCurveTo(-13, 6, -15, 22);
  ctx.quadraticCurveTo(0, 26, 14, 21);
  ctx.quadraticCurveTo(12, 4, 12, -12);
  ctx.closePath();
  ctx.fillStyle = neckGrad;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.9;
  ctx.stroke();

  // Soft jaw shadow cast onto neck
  ctx.fillStyle = 'rgba(72, 42, 36, 0.28)';
  ctx.beginPath();
  ctx.ellipse(2, 2, 11, 5.5, -0.08, 0, Math.PI * 2);
  ctx.fill();

  // Flowing dark wavy back-hair silhouette behind skull & nape (smooth Bezier, zero bubble blobs!)
  ctx.fillStyle = '#14151D';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.95;
  ctx.beginPath();
  ctx.moveTo(-16, -48);
  ctx.bezierCurveTo(-30, -44, -34, -26, -27, -11);
  ctx.bezierCurveTo(-24, -4, -18, -3, -14, -7);
  ctx.lineTo(-10, -44);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Smooth sculpted 3/4 face plane & jawline
  const faceGrad = ctx.createLinearGradient(-20, -56, 26, 4);
  faceGrad.addColorStop(0, '#ECC1A9');
  faceGrad.addColorStop(0.5, '#D8A58B');
  faceGrad.addColorStop(1, '#B17E67');

  ctx.beginPath();
  ctx.moveTo(-17, -45);
  ctx.bezierCurveTo(-22, -28, -20, -10, -12, -1);
  ctx.bezierCurveTo(-5, 6, 8, 7, 15, 3);
  ctx.bezierCurveTo(22, -1, 24.5, -11, 24.5, -21);
  ctx.bezierCurveTo(25.5, -35, 20, -49, 8, -54);
  ctx.bezierCurveTo(-4, -58, -13, -53, -17, -45);
  ctx.closePath();
  ctx.fillStyle = faceGrad;
  ctx.fill();

  // Dynamic teal-cyan Chessaos laptop light cast onto his front cheek & jaw
  if (laptopGlow > 0.03) {
    ctx.save();
    ctx.clip();
    const lg = ctx.createRadialGradient(26, -15, 2, 22, -15, 38);
    lg.addColorStop(0, `rgba(104, 244, 224, ${(0.42 * laptopGlow).toFixed(3)})`);
    lg.addColorStop(1, 'rgba(60, 190, 210, 0)');
    ctx.fillStyle = lg;
    ctx.fillRect(-26, -62, 58, 74);
    ctx.restore();
  }

  // Subtle soft painted jawline stubble
  ctx.save();
  ctx.clip();
  ctx.fillStyle = 'rgba(48, 36, 36, 0.18)';
  ctx.beginPath();
  ctx.ellipse(7, -2.5, 19, 10.5, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Clean ink face contour + cool 5 a.m. pre-dawn window rim highlight on left cheek
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.95;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-17, -45);
  ctx.bezierCurveTo(-22, -28, -20, -10, -12, -1);
  ctx.bezierCurveTo(-5, 6, 8, 7, 15, 3);
  ctx.bezierCurveTo(22, -1, 24.5, -11, 24.5, -21);
  ctx.bezierCurveTo(25.5, -35, 20, -49, 8, -54);
  ctx.bezierCurveTo(-4, -58, -13, -53, -17, -45);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(142, 200, 252, 0.36)';
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-16.5, -34);
  ctx.quadraticCurveTo(-18.5, -18, -12.5, -5);
  ctx.stroke();

  // Sculpted ear
  ctx.fillStyle = '#D9A78E';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.ellipse(-17.5, -21, 5.0, 8.0, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#9E6F5A';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(-17.5, -21, 2.8, -0.7, 1.5);
  ctx.stroke();

  // Refined sculpted nose bridge & shadow plane
  ctx.fillStyle = 'rgba(168, 114, 92, 0.42)';
  ctx.beginPath();
  ctx.moveTo(15.5, -25);
  ctx.quadraticCurveTo(21.5, -17.5, 18.5, -13.5);
  ctx.lineTo(13.5, -14.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.55;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(16.2, -23.5);
  ctx.quadraticCurveTo(21.5, -17, 17.5, -13.8);
  ctx.stroke();

  // Deadpan lip-synced mouth
  const mOpen = clamp(mouthOpen, 0, 1);
  if (mOpen > 0.07) {
    ctx.fillStyle = '#2B161B';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(12, -5.2, 6.2, 1.4 + mOpen * 4.6, 0.03, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (mOpen > 0.35) {
      ctx.fillStyle = '#ECE7E0';
      ctx.fillRect(8.5, -5.2 - mOpen * 3.6, 7, 1.9);
    }
  } else {
    ctx.strokeStyle = '#553632';
    ctx.lineWidth = 2.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(5.8, -5.2);
    ctx.quadraticCurveTo(12, -4.5, 17.5, -5.8);
    ctx.stroke();
  }

  // Glossy Indoor Wayfarer Sunglasses (with live teal Chessaos screen reflection!)
  ctx.save();
  ctx.translate(0, glassesSlip * 4.5);

  ctx.strokeStyle = '#0A0D14';
  ctx.lineWidth = 3.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-17.5, -25.5);
  ctx.lineTo(1, -25.8);
  ctx.stroke();

  const drawLens = (lx: number, lw: number) => {
    roundRectPath(ctx, lx, -32.2, lw, 12.2, 4);
    const lensGrad = ctx.createLinearGradient(lx, -33, lx + lw, -20);
    lensGrad.addColorStop(0, '#070B12');
    lensGrad.addColorStop(0.55, '#131D2B');
    lensGrad.addColorStop(1, '#06090F');
    ctx.fillStyle = lensGrad;
    ctx.fill();
    ctx.strokeStyle = '#05070B';
    ctx.lineWidth = 2.3;
    ctx.stroke();

    // Subtle top frame chamfer specular highlight
    ctx.strokeStyle = 'rgba(182, 214, 246, 0.25)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(lx + 2.5, -31.8);
    ctx.lineTo(lx + lw - 2.5, -31.8);
    ctx.stroke();

    ctx.save();
    roundRectPath(ctx, lx + 1.5, -30.7, lw - 3, 9.2, 2.5);
    ctx.clip();
    ctx.fillStyle =
      laptopGlow > 0.08
        ? `rgba(88, 242, 220, ${(0.46 * laptopGlow).toFixed(2)})`
        : 'rgba(160, 206, 250, 0.26)';
    ctx.beginPath();
    ctx.moveTo(lx + 2, -31);
    ctx.lineTo(lx + 8.2, -31);
    ctx.lineTo(lx + 3.8, -20);
    ctx.lineTo(lx - 1, -20);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(220, 242, 255, 0.2)';
    ctx.beginPath();
    ctx.moveTo(lx + 10.2, -31);
    ctx.lineTo(lx + 12.6, -31);
    ctx.lineTo(lx + 8.8, -20);
    ctx.lineTo(lx + 6.8, -20);
    ctx.closePath();
    ctx.fill();

    // Crisp diagonal anime/cinema specular blade-gleam strictly clipped inside the dark lens
    if (glassesGlint > 0.01 && glassesGlint < 0.99) {
      const gx = lerp(lx - 10, lx + lw + 12, glassesGlint);
      const bladeAlpha = Math.sin(glassesGlint * Math.PI) * 0.92;
      ctx.fillStyle = `rgba(232, 252, 255, ${bladeAlpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(gx, -31.5);
      ctx.lineTo(gx + 5.2, -31.5);
      ctx.lineTo(gx - 0.8, -19.5);
      ctx.lineTo(gx - 6.0, -19.5);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = `rgba(148, 250, 236, ${(bladeAlpha * 0.55).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(gx + 6.5, -31.5);
      ctx.lineTo(gx + 8.6, -31.5);
      ctx.lineTo(gx + 2.6, -19.5);
      ctx.lineTo(gx + 0.5, -19.5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };

  drawLens(1, 15.5);
  drawLens(19, 12.5);

  ctx.strokeStyle = '#080B10';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(16, -27.8);
  ctx.quadraticCurveTo(18, -29.8, 20, -27.8);
  ctx.stroke();
  ctx.restore();

  // Sculpted Organic Wavy/Curly Hair Crown (smooth studio Bezier silhouette — zero bubble circles!)
  const hairGrad = ctx.createLinearGradient(-24, -64, 24, -34);
  hairGrad.addColorStop(0, '#2B2C3B');
  hairGrad.addColorStop(0.45, '#1A1B26');
  hairGrad.addColorStop(1, '#11121A');

  ctx.fillStyle = hairGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.95;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-21, -28);
  ctx.bezierCurveTo(-29, -39, -27, -54, -15, -60);
  ctx.bezierCurveTo(-9, -66, 2, -68, 10, -63);
  ctx.bezierCurveTo(18, -64, 26, -55, 25, -45);
  ctx.bezierCurveTo(28, -41, 25, -36, 20, -37);
  // Swept organic curls cleanly ABOVE his sunglasses brow line
  ctx.bezierCurveTo(15, -43, 8, -40, 2, -43);
  ctx.bezierCurveTo(-5, -40, -10, -42, -13, -34);
  ctx.bezierCurveTo(-15, -28, -17, -25, -21, -28);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Delicate hand-drawn interior hair wave creases & cool 5 a.m. pre-dawn rim strands
  ctx.strokeStyle = 'rgba(140, 198, 252, 0.34)';
  ctx.lineWidth = 1.7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-17, -56);
  ctx.quadraticCurveTo(-5, -64, 8, -60);
  ctx.moveTo(-22, -44);
  ctx.quadraticCurveTo(-16, -52, -6, -53);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(10, 12, 20, 0.55)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-6, -56);
  ctx.quadraticCurveTo(3, -53, 12, -55);
  ctx.moveTo(4, -49);
  ctx.quadraticCurveTo(12, -48, 19, -44);
  ctx.stroke();

  ctx.restore();
}

export function drawHimStudio(ctx: CanvasRenderingContext2D, opts: HimStudioOptions): HimPoseMetrics {
  const {
    x,
    y,
    time,
    scale = 1,
    facing = 1,
    seated = false,
    walkCycle = 0,
    torsoLean = 0,
    headTilt = 0,
    mouthOpen = 0,
    laptopGlow = 0,
    glassesSlip = 0,
    glassesGlint = 0,
    hasBackpack = false,
    hasChessClock = false,
    hasRolledBoard = false,
    backHandTarget = null,
    backHandPose = 'relaxed',
    backHandAngle,
    frontHandTarget = null,
    frontHandPose = 'relaxed',
    frontHandAngle,
    hideFrontArm = false,
    frontArmOnly = false,
  } = opts;

  const anchors = getHimAnchors({ x, y, scale, facing, torsoLean, headTilt, glassesSlip, time });
  const breath = Math.sin(time * 1.9) * 1.2;

  const armStyle: IllustratedArmStyle = {
    sleeveBase: '#202633',
    sleeveShadow: '#11151F',
    sleeveRim: '#496182',
    inkColor: INK,
    skinBase: '#E5B69D',
    skinShadow: '#B8846D',
    upperWidth: 13.5 * scale,
    lowerWidth: 10.8 * scale,
    cuffColor: '#191E2A',
    wristRatio: 0.72,
  };

  if (frontArmOnly) {
    const defaultFrontTarget: Point2D = seated
      ? { x: x + facing * 26 * scale, y: y - 4 * scale }
      : {
          x: x + facing * (-6 + Math.sin(walkCycle) * 22) * scale,
          y: y + 18 * scale,
        };
    const fTarget = frontHandTarget ?? defaultFrontTarget;
    const frontHandResult = drawIKIllustratedArm(
      ctx,
      anchors.frontShoulder.x,
      anchors.frontShoulder.y,
      fTarget.x,
      fTarget.y,
      56 * scale,
      52 * scale,
      facing === 1 ? 1 : -1,
      armStyle,
      frontHandPose,
      scale,
      frontHandAngle
    );
    return {
      glassesGrip: anchors.glassesGrip,
      frontShoulder: anchors.frontShoulder,
      backShoulder: anchors.backShoulder,
      frontHandResult,
      backHandResult: null,
    };
  }

  // 1. BACK ARM (drawn behind torso — continuous organic IK sleeve!)
  const defaultBackTarget: Point2D = seated
    ? { x: x + facing * 42 * scale, y: y - 10 * scale }
    : {
        x: x + facing * (14 - Math.sin(walkCycle) * 24) * scale,
        y: y + 16 * scale,
      };
  const bTarget = backHandTarget ?? defaultBackTarget;
  const backHandResult = drawIKIllustratedArm(
    ctx,
    anchors.backShoulder.x,
    anchors.backShoulder.y,
    bTarget.x,
    bTarget.y,
    56 * scale,
    52 * scale,
    facing === 1 ? 1 : -1,
    {
      ...armStyle,
      sleeveBase: '#171C27',
      sleeveRim: '#2E3C52',
    },
    backHandPose,
    scale,
    backHandAngle
  );

  // 2. EQUIPPED BACKPACK (worn behind his hoodie back in Shot 6)
  if (hasBackpack) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale * facing, scale);
    ctx.rotate(torsoLean);
    drawIllustratedBackpack(ctx, -38, -28 + breath, 1.0, 0.86);
    ctx.restore();
  }

  // 3. SMOOTH ARTICULATED LEGS & SCULPTED SNEAKERS
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * facing, scale);

  const drawLeg = (hipX: number, stride: number, isFront: boolean) => {
    const pantBase = isFront ? '#1B212E' : '#131823';
    const pantRim = isFront ? '#3E5474' : '#26344A';

    if (seated) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 25;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(hipX, 2);
      ctx.quadraticCurveTo(hipX + 46, 4, hipX + 52, 82);
      ctx.stroke();

      ctx.strokeStyle = pantBase;
      ctx.lineWidth = 20.8;
      ctx.stroke();

      roundRectPath(ctx, hipX + 40, 76, 36, 15, 7);
      ctx.fillStyle = isFront ? '#30394A' : '#222836';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.9;
      ctx.stroke();
      ctx.fillStyle = '#C8D0DC';
      ctx.fillRect(hipX + 41, 88, 34, 3.5);
    } else {
      const kneeX = hipX + Math.sin(stride) * 23;
      const kneeY = 48 - Math.abs(Math.sin(stride)) * 5;
      const footX = hipX + Math.sin(stride) * 42;
      const footY = 98 - Math.max(0, Math.sin(stride)) * 7;

      // Ground contact shadow
      ctx.fillStyle = 'rgba(6, 7, 12, 0.36)';
      ctx.beginPath();
      ctx.ellipse(footX + 6, 106, 20, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = INK;
      ctx.lineWidth = 24;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(hipX, 0);
      ctx.quadraticCurveTo(kneeX + 2, kneeY, footX, footY);
      ctx.stroke();

      ctx.strokeStyle = pantBase;
      ctx.lineWidth = 20;
      ctx.stroke();

      if (isFront) {
        ctx.strokeStyle = pantRim;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(hipX - 7.5, 6);
        ctx.quadraticCurveTo(kneeX - 7.5, kneeY, footX - 7.5, footY - 4);
        ctx.stroke();
      }

      roundRectPath(ctx, footX - 10, footY - 2, 36, 14, 6.5);
      ctx.fillStyle = isFront ? '#323C4E' : '#232A38';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.9;
      ctx.stroke();
      ctx.fillStyle = '#CBD3DF';
      roundRectPath(ctx, footX - 10, footY + 9, 36, 4.2, 2);
      ctx.fill();
    }
  };

  drawLeg(12, -Math.sin(walkCycle) * 0.7, false);
  drawLeg(-10, Math.sin(walkCycle) * 0.7, true);

  // 4. HEAVYWEIGHT BLACK FLEECE HOODIE TORSO
  ctx.save();
  ctx.rotate(torsoLean);
  ctx.translate(0, breath);

  const torsoGrad = ctx.createLinearGradient(-34, -108, 36, 8);
  torsoGrad.addColorStop(0, '#313B4F');
  torsoGrad.addColorStop(0.24, '#202634');
  torsoGrad.addColorStop(0.75, '#171C27');
  torsoGrad.addColorStop(1, '#0F131C');

  ctx.beginPath();
  ctx.moveTo(-29, -96);
  ctx.bezierCurveTo(-14, -108, 14, -108, 30, -94);
  ctx.bezierCurveTo(37, -56, 36, -18, 32, 7);
  ctx.quadraticCurveTo(0, 14, -33, 7);
  ctx.bezierCurveTo(-38, -20, -37, -58, -29, -96);
  ctx.closePath();
  ctx.fillStyle = torsoGrad;
  ctx.fill();

  if (laptopGlow > 0.04) {
    ctx.save();
    ctx.clip();
    const lg = ctx.createRadialGradient(34, -46, 6, 30, -46, 54);
    lg.addColorStop(0, `rgba(74, 232, 208, ${(0.28 * laptopGlow).toFixed(3)})`);
    lg.addColorStop(1, 'rgba(60, 180, 210, 0)');
    ctx.fillStyle = lg;
    ctx.fillRect(-40, -112, 82, 128);
    ctx.restore();
  }

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.0;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Pre-dawn cool rim highlight along left hoodie shoulder & flank
  ctx.strokeStyle = 'rgba(138, 194, 248, 0.34)';
  ctx.lineWidth = 1.9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-27, -93);
  ctx.bezierCurveTo(-35, -56, -34, -22, -31, 3);
  ctx.stroke();

  // Ribbed waist hem & kangaroo pocket creases
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-29, -6);
  ctx.quadraticCurveTo(0, 0, 29, -6);
  ctx.stroke();

  ctx.strokeStyle = '#0E121B';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-18, -32);
  ctx.quadraticCurveTo(2, -35, 22, -31);
  ctx.lineTo(26, -8);
  ctx.moveTo(-18, -32);
  ctx.lineTo(-22, -8);
  ctx.stroke();

  // Relaxed draped hood collar wrapping cleanly around his neck base
  ctx.fillStyle = '#1B212E';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.95;
  ctx.beginPath();
  ctx.moveTo(-26, -98);
  ctx.bezierCurveTo(-24, -114, 16, -115, 20, -98);
  ctx.bezierCurveTo(10, -90, -14, -90, -26, -98);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#7E8BA0';
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(4, -94);
  ctx.quadraticCurveTo(5, -72, 3, -54);
  ctx.moveTo(14, -93);
  ctx.quadraticCurveTo(17, -72, 15, -56);
  ctx.stroke();

  if (hasBackpack) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 11.2;
    ctx.beginPath();
    ctx.moveTo(-14, -100);
    ctx.quadraticCurveTo(2, -62, -12, -14);
    ctx.stroke();
    ctx.strokeStyle = '#253040';
    ctx.lineWidth = 7.2;
    ctx.stroke();
  }

  // Strapless travel chess clock tucked cleanly into his hoodie front kangaroo pocket!
  if (hasChessClock) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(-26, -54, 56, 36);
    ctx.clip();
    drawIllustratedChessClock(ctx, 4, -12, 0.72, true);
    ctx.restore();

    // Front hoodie pocket lip overlapping cleanly over the lower half of the clock
    ctx.fillStyle = '#181E2A';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.65;
    ctx.beginPath();
    ctx.moveTo(-19, -22);
    ctx.quadraticCurveTo(2, -24, 23, -21);
    ctx.lineTo(25, -7);
    ctx.quadraticCurveTo(2, -4, -21, -7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  if (hasRolledBoard) {
    drawIllustratedRolledBoard(ctx, -12, -32, -0.22, 0.88);
  }

  // 5. STUDIO HEAD (seated smoothly inside draped hood collar!)
  ctx.save();
  ctx.translate(4, -121);
  ctx.rotate(headTilt);
  drawHimStudioHead(ctx, { mouthOpen, laptopGlow, glassesSlip, glassesGlint, scale: 1 });
  ctx.restore();

  // Front draped hoodie-collar lip overlapping cleanly across neck base
  ctx.fillStyle = '#1E2534';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(-25, -98);
  ctx.quadraticCurveTo(-2, -91, 19, -98);
  ctx.quadraticCurveTo(18, -89, -2, -88);
  ctx.quadraticCurveTo(-20, -89, -25, -98);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore(); // end torso
  ctx.restore(); // end character root

  // 6. FRONT ARM (continuous organic IK sleeve!)
  let frontHandResult: IK2DResult | null = null;
  if (!hideFrontArm) {
    const defaultFrontTarget: Point2D = seated
      ? { x: x + facing * 26 * scale, y: y - 4 * scale }
      : {
          x: x + facing * (-6 + Math.sin(walkCycle) * 22) * scale,
          y: y + 18 * scale,
        };
    const fTarget = frontHandTarget ?? defaultFrontTarget;
    frontHandResult = drawIKIllustratedArm(
      ctx,
      anchors.frontShoulder.x,
      anchors.frontShoulder.y,
      fTarget.x,
      fTarget.y,
      56 * scale,
      52 * scale,
      facing === 1 ? 1 : -1,
      armStyle,
      frontHandPose,
      scale,
      frontHandAngle
    );
  }

  return {
    glassesGrip: anchors.glassesGrip,
    frontShoulder: anchors.frontShoulder,
    backShoulder: anchors.backShoulder,
    frontHandResult,
    backHandResult,
  };
}

/* ============================================================================
 * CHARACTER 2: HER (Production-Grade Feature-Film Studio 2D/2.5D Rig!)
 * - 100% seamless sculpted anatomy (continuous neck -> trapezius -> collarbones
 *   -> shoulders -> torso — ZERO floating head or missing skin gaps!)
 * - 100% anatomically verified outward hand-on-hip & forehead-palm 2-bone IK
 * - Flowing continuous Bezier cardigan sleeves & natural curvy denim silhouette
 * - 100% open, expressive, luminous studio face (sleek swept-back hair + bun)
 * ========================================================================== */

export interface HerStudioOptions {
  x: number;
  y: number; // Hip center Y
  time: number;
  scale?: number;
  facing?: 1 | -1; // -1 faces left toward HIM, +1 faces right toward door
  leanForward?: number; // 0..1 gentle lean in Shot 3
  headTilt?: number;
  mouthOpen?: number; // 0..1 waveform lip-sync
  blink?: number; // 0..1 eyelid close
  eyebrowLift?: number; // -1 furrowed disbelief .. +1 raised confusion
  eyeLookX?: number; // -1..1
  eyeLookY?: number; // -1..1 (+1 looks down at bag / empty chair!)
  handOnHip?: boolean;
  foreheadPalm?: number; // 0..1 smooth IK arc to flush palm on forehead!
}

/**
 * Draws HER's expressive, luminous, 100%-unobstructed studio-illustrated head.
 * Note: Neck is drawn seamlessly by the parent body/portrait bridge so head & shoulders
 * form one solid anatomical piece with zero floating seams!
 */
export function drawHerStudioHead(
  ctx: CanvasRenderingContext2D,
  opts: {
    mouthOpen: number;
    blink: number;
    eyebrowLift: number;
    eyeLookX: number;
    eyeLookY: number;
    scale?: number;
    detailed?: boolean;
    includeNeck?: boolean;
  }
): void {
  const {
    mouthOpen,
    blink,
    eyebrowLift,
    eyeLookX,
    eyeLookY,
    scale = 1,
    detailed = false,
    includeNeck = true,
  } = opts;

  ctx.save();
  ctx.scale(scale, scale);

  // 1. COZY MESSY BUN & SLEEK BACK HAIR (strictly behind skull, zero stray hair on face!)
  const backHairGrad = ctx.createLinearGradient(-44, -56, -8, -8);
  backHairGrad.addColorStop(0, '#362321');
  backHairGrad.addColorStop(0.55, '#251717');
  backHairGrad.addColorStop(1, '#180F10');

  ctx.fillStyle = backHairGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.9;
  ctx.lineJoin = 'round';

  // Sculpted organic messy bun behind crown
  ctx.beginPath();
  ctx.moveTo(-22, -46);
  ctx.bezierCurveTo(-36, -56, -48, -46, -44, -32);
  ctx.bezierCurveTo(-40, -21, -26, -21, -19, -30);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Soft bun twist highlights
  ctx.strokeStyle = 'rgba(136, 186, 240, 0.24)';
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-40, -42);
  ctx.quadraticCurveTo(-34, -48, -26, -44);
  ctx.stroke();

  // Maroon velvet scrunchie hugging the bun base
  ctx.fillStyle = '#85273D';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.ellipse(-22, -36, 6.2, 10.5, 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Smooth back-of-head brunette mass tucked behind her nape
  ctx.fillStyle = '#231616';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(-19, -44);
  ctx.bezierCurveTo(-30, -34, -29, -12, -16, -4);
  ctx.lineTo(-8, -14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 2. OPTIONAL CONTINUOUS NECK BASE (for standalone use; body/portrait also bridges full trapezius!)
  if (includeNeck) {
    const neckGrad = ctx.createLinearGradient(-10, -8, 12, 22);
    neckGrad.addColorStop(0, '#EEC3AD');
    neckGrad.addColorStop(0.55, '#DAA68F');
    neckGrad.addColorStop(1, '#BE8974');
    ctx.beginPath();
    ctx.moveTo(-9.5, -10);
    ctx.quadraticCurveTo(-10, 8, -11.5, 22);
    ctx.quadraticCurveTo(0, 25, 10.5, 21);
    ctx.quadraticCurveTo(9, 6, 9, -10);
    ctx.closePath();
    ctx.fillStyle = neckGrad;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Soft chin shadow cast onto upper neck
    ctx.fillStyle = 'rgba(98, 56, 50, 0.24)';
    ctx.beginPath();
    ctx.ellipse(2, 0, 9.5, 4.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. SMOOTH FEATURE-ANIMATION FACE SILHOUETTE (soft cheek, delicate chin, luminous skin)
  const skinGrad = ctx.createLinearGradient(-20, -54, 24, 5);
  skinGrad.addColorStop(0, '#F7D0BC');
  skinGrad.addColorStop(0.52, '#E8B8A1');
  skinGrad.addColorStop(1, '#C7917B');

  ctx.beginPath();
  ctx.moveTo(-16, -44);
  ctx.bezierCurveTo(-20, -28, -19, -11, -10, -1);
  ctx.bezierCurveTo(-3, 6, 8, 6.5, 14.5, 2.5);
  ctx.bezierCurveTo(21.5, -2, 24.5, -12, 24, -22);
  ctx.bezierCurveTo(24.5, -36, 18.5, -49, 6, -54);
  ctx.bezierCurveTo(-5, -57, -13, -52, -16, -44);
  ctx.closePath();
  ctx.fillStyle = skinGrad;
  ctx.fill();

  // Soft painterly cheek warmth + gentle chin highlight
  ctx.fillStyle = 'rgba(214, 122, 118, 0.16)';
  ctx.beginPath();
  ctx.ellipse(3.5, -14.5, 7.2, 4.0, 0, 0, Math.PI * 2);
  ctx.ellipse(19.5, -14.5, 4.4, 3.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Clean smooth ink contour + soft 5 a.m. window rim highlight along left jaw
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.85;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-16, -44);
  ctx.bezierCurveTo(-20, -28, -19, -11, -10, -1);
  ctx.bezierCurveTo(-3, 6, 8, 6.5, 14.5, 2.5);
  ctx.bezierCurveTo(21.5, -2, 24.5, -12, 24, -22);
  ctx.bezierCurveTo(24.5, -36, 18.5, -49, 6, -54);
  ctx.bezierCurveTo(-5, -57, -13, -52, -16, -44);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(154, 208, 255, 0.34)';
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-15.5, -34);
  ctx.quadraticCurveTo(-17.5, -17, -10, -3.5);
  ctx.stroke();

  // Delicate sculpted ear
  ctx.fillStyle = '#E8B8A1';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(-16, -20, 4.4, 7.0, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#B27E6A';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(-16, -20, 2.4, -0.6, 1.4);
  ctx.stroke();

  // 4. LUMINOUS EXPRESSIVE HAZEL EYES (100% open & unobstructed!)
  const drawEye = (ex: number, ey: number, rx: number, isFar: boolean) => {
    const openH = lerp(detailed ? 6.2 : 5.6, 0.55, clamp(blink, 0, 1));

    // Subtle 5:00 a.m. tired under-eye tint
    ctx.strokeStyle = 'rgba(110, 74, 112, 0.24)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ex, ey + 2.3, rx * 0.9, 0.2, Math.PI - 0.2);
    ctx.stroke();

    if (openH > 1.2) {
      // Smooth almond sclera
      ctx.fillStyle = '#F7F4EF';
      ctx.beginPath();
      ctx.ellipse(ex, ey, rx, openH, 0, 0, Math.PI * 2);
      ctx.fill();

      // Clipped iris + pupil + studio dual catchlights
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(ex, ey, rx, openH, 0, 0, Math.PI * 2);
      ctx.clip();

      const px = ex + eyeLookX * 2.4;
      const py = ey + eyeLookY * 2.3;
      const irisR = detailed ? 4.45 : 3.9;
      const irisGrad = ctx.createRadialGradient(px, py - 1, 0.5, px, py, irisR);
      irisGrad.addColorStop(0, '#855A3E');
      irisGrad.addColorStop(0.62, '#4F3222');
      irisGrad.addColorStop(1, '#261610');
      ctx.fillStyle = irisGrad;
      ctx.beginPath();
      ctx.arc(px, py, irisR, 0, Math.PI * 2);
      ctx.fill();

      // Warm lower-iris amber rim bounce
      ctx.strokeStyle = 'rgba(208, 152, 92, 0.42)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(px, py, irisR * 0.72, 0.25, Math.PI - 0.25);
      ctx.stroke();

      // Pupil
      ctx.fillStyle = '#110B0A';
      ctx.beginPath();
      ctx.arc(px, py, irisR * 0.48, 0, Math.PI * 2);
      ctx.fill();

      // Crisp dual catchlights
      ctx.fillStyle = '#F4FAFF';
      ctx.beginPath();
      ctx.arc(px - 1.35, py - 1.45, detailed ? 1.55 : 1.3, 0, Math.PI * 2);
      ctx.fill();
      if (detailed) {
        ctx.beginPath();
        ctx.arc(px + 1.3, py + 1.15, 0.72, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Sweeping studio upper lash line + gentle outer wing
      ctx.strokeStyle = '#170E11';
      ctx.lineWidth = detailed ? 2.4 : 2.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.ellipse(ex, ey, rx + 0.4, openH, 0, Math.PI * 1.05, Math.PI * 1.96);
      ctx.stroke();

      if (!isFar) {
        ctx.beginPath();
        ctx.moveTo(ex - rx - 0.2, ey - 1.0);
        ctx.lineTo(ex - rx - 2.4, ey - 2.6);
        ctx.stroke();
      }

      // Soft upper eyelid crease
      ctx.strokeStyle = 'rgba(132, 82, 70, 0.4)';
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.arc(ex, ey - 1.6, rx * 0.94, Math.PI * 1.16, Math.PI * 1.84);
      ctx.stroke();
    } else {
      // Smooth closed tired eyelid curve
      ctx.strokeStyle = '#170E11';
      ctx.lineWidth = 2.1;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ex - rx, ey + 1.1);
      ctx.quadraticCurveTo(ex, ey + 3.2, ex + rx, ey + 1.1);
      ctx.stroke();
    }
  };

  drawEye(3, -23.5, 6.4, false);
  drawEye(18.2, -23.5, 5.1, true);

  // 5. SCULPTED EXPRESSIVE EYEBROWS (cleanly below swept-back hairline!)
  const browY = -33.2 - eyebrowLift * 2.4;
  ctx.strokeStyle = '#2B1B19';
  ctx.lineWidth = detailed ? 2.6 : 2.25;
  ctx.lineCap = 'round';

  ctx.beginPath();
  ctx.moveTo(-3.2, browY + eyebrowLift * 1.4);
  ctx.quadraticCurveTo(3, browY - 2.3, 9.4, browY - eyebrowLift * 1.6);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(13.8, browY - eyebrowLift * 1.6);
  ctx.quadraticCurveTo(18.2, browY - 2.0, 22.8, browY + eyebrowLift * 1.3);
  ctx.stroke();

  // 6. DELICATE SCULPTED NOSE
  ctx.strokeStyle = '#A67260';
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(13.6, -22.5);
  ctx.quadraticCurveTo(17.5, -16.2, 14.2, -14.2);
  ctx.stroke();
  if (detailed) {
    ctx.fillStyle = 'rgba(255, 232, 220, 0.35)';
    ctx.beginPath();
    ctx.ellipse(15.2, -16.2, 1.3, 0.9, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 7. EXPRESSIVE ROSE LIPS (synced live to her voice!)
  const mOpen = clamp(mouthOpen, 0, 1);
  if (mOpen > 0.06) {
    ctx.fillStyle = '#4B1D26';
    ctx.strokeStyle = '#944854';
    ctx.lineWidth = 1.55;
    ctx.beginPath();
    ctx.ellipse(11, -5.8, 6.2, 1.5 + mOpen * 4.4, 0.02, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (mOpen > 0.35) {
      ctx.fillStyle = '#F3EDE7';
      ctx.fillRect(7.5, -5.8 - mOpen * 3.3, 7, 1.8);
    }
  } else {
    ctx.strokeStyle = '#A0505B';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(5.2, -5.8);
    ctx.quadraticCurveTo(11, -4.8, 16.2, -6.2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(248, 206, 208, 0.34)';
    ctx.beginPath();
    ctx.ellipse(10.8, -4.0, 3.2, 1.05, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 8. SLEEK SWEPT-BACK HAIR CROWN (strictly ABOVE y = -41, 100% clear of forehead & eyes!)
  const hairGrad = ctx.createLinearGradient(-22, -58, 18, -26);
  hairGrad.addColorStop(0, '#412C29');
  hairGrad.addColorStop(0.48, '#2A1B19');
  hairGrad.addColorStop(1, '#1A1111');

  ctx.fillStyle = hairGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.9;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-20, -24);
  ctx.bezierCurveTo(-24, -46, -8, -58, 7, -57);
  ctx.bezierCurveTo(16, -56, 22, -49, 20, -44);
  // Swept cleanly UP & BACK along upper hairline (well above eyebrows!)
  ctx.bezierCurveTo(12, -47, 1, -46, -7, -41);
  ctx.bezierCurveTo(-13, -36, -15, -28, -14.5, -21);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Studio hair sheen ribbon + pre-dawn cool rim along crown
  ctx.strokeStyle = 'rgba(144, 198, 250, 0.32)';
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-16, -42);
  ctx.quadraticCurveTo(-5, -54, 9, -53.5);
  ctx.stroke();

  // Subtle delicate wisp tucked cleanly BEHIND her ear (never near eye!)
  ctx.strokeStyle = '#2B1B19';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(-13.5, -34);
  ctx.quadraticCurveTo(-11.5, -23, -14, -14);
  ctx.stroke();

  ctx.restore();
}

export function drawHerStudio(ctx: CanvasRenderingContext2D, opts: HerStudioOptions): void {
  const {
    x,
    y,
    time,
    scale = 1,
    facing = -1,
    leanForward = 0,
    headTilt = 0,
    mouthOpen = 0,
    blink = 0,
    eyebrowLift = 0,
    eyeLookX = 0,
    eyeLookY = 0,
    handOnHip = true,
    foreheadPalm = 0,
  } = opts;

  const breath = Math.sin(time * 1.7 + 0.8) * 1.1;
  const leanRad = leanForward * 0.14;

  // Exact world-space anatomical anchor helper (matches waist pivot inside ctx transform!)
  const rotPt = (lx: number, ly: number, ang: number, ox: number, oy: number): Point2D => {
    const c = Math.cos(ang);
    const sn = Math.sin(ang);
    return {
      x: ox + (lx * c - ly * sn) * scale * facing,
      y: oy + (lx * sn + ly * c) * scale,
    };
  };

  // Shoulders seated cleanly INSIDE her cardigan shoulder contour!
  const frontShoulder = rotPt(-21, -87 + breath, leanRad, x, y);
  const backShoulder = rotPt(18, -86 + breath, leanRad, x, y);
  const hipAnchor: Point2D = { x: x - facing * 22 * scale, y: y - 8 * scale };
  const headBase = rotPt(3, -118 + breath, leanRad, x, y);
  const foreheadAnchor = rotPt(14, -37, leanRad + headTilt, headBase.x, headBase.y);

  const cardiganArmStyle: IllustratedArmStyle = {
    sleeveBase: '#7E2538',
    sleeveShadow: '#491220',
    sleeveRim: '#B44B60',
    inkColor: INK,
    skinBase: '#F0C5AE',
    skinShadow: '#C59079',
    upperWidth: 10.6 * scale,
    lowerWidth: 8.6 * scale,
    cuffColor: '#651B2C',
    wristRatio: 0.64,
  };

  // 1. BACK ARM (drawn behind torso when relaxed at side; lifted in front for forehead palm!)
  const relaxedBackTarget: Point2D = {
    x: x + facing * 24 * scale,
    y: y - 2 * scale,
  };
  const backTarget: Point2D =
    foreheadPalm > 0.01
      ? {
          x:
            lerp(relaxedBackTarget.x, foreheadAnchor.x, foreheadPalm) +
            facing * Math.sin(foreheadPalm * Math.PI) * 24 * scale,
          y:
            lerp(relaxedBackTarget.y, foreheadAnchor.y, foreheadPalm) -
            Math.sin(foreheadPalm * Math.PI) * 14 * scale,
        }
      : relaxedBackTarget;

  // Anatomically verified bendDir = facing:
  // - Relaxed: gentle natural bend slightly behind/along torso
  // - Forehead palm: elbow sweeps naturally FORWARD in front of her chest, forearm angles up to brow!
  if (foreheadPalm <= 0.04) {
    drawIKIllustratedArm(
      ctx,
      backShoulder.x,
      backShoulder.y,
      backTarget.x,
      backTarget.y,
      45 * scale,
      43 * scale,
      facing,
      {
        ...cardiganArmStyle,
        sleeveBase: '#631B2C',
        sleeveRim: '#8A3144',
      },
      'relaxed',
      scale * 0.9
    );
  }

  // 2. SEAMLESS BODY: CURVY HIGH-WAISTED DENIM + SLIPPERS + CONTINUOUS SKIN BRIDGE
  //    + WHITE RIBBED TANK TOP + FLOWING DRAPED MAROON CARDIGAN
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * facing, scale);

  // Ground contact shadow beneath her feet
  ctx.fillStyle = 'rgba(6, 7, 12, 0.36)';
  ctx.beginPath();
  ctx.ellipse(0, 108, 30, 5.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // High-waisted blue denim jeans (smooth natural curves!)
  const denimGrad = ctx.createLinearGradient(-32, -16, 28, 104);
  denimGrad.addColorStop(0, '#4E6E96');
  denimGrad.addColorStop(0.45, '#354E70');
  denimGrad.addColorStop(1, '#203048');

  // Back denim leg
  ctx.fillStyle = '#263854';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.9;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(4, -4);
  ctx.bezierCurveTo(25, 16, 24, 58, 19, 100);
  ctx.lineTo(4, 100);
  ctx.bezierCurveTo(6, 56, 4, 28, 0, 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Front denim leg & sculpted hip curve
  ctx.fillStyle = denimGrad;
  ctx.beginPath();
  ctx.moveTo(-22, -15);
  ctx.bezierCurveTo(-34, 4, -28, 30, -22, 54);
  ctx.bezierCurveTo(-19, 72, -17, 86, -15, 100);
  ctx.lineTo(2, 100);
  ctx.bezierCurveTo(4, 62, 7, 36, 12, 20);
  ctx.bezierCurveTo(23, 4, 21, -10, 19, -15);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Soft denim seam highlight & brass waistband button
  ctx.strokeStyle = 'rgba(138, 184, 236, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-22, -10);
  ctx.bezierCurveTo(-30, 8, -24, 34, -18, 64);
  ctx.stroke();

  ctx.strokeStyle = '#1D2B40';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-21, -8);
  ctx.quadraticCurveTo(0, -4.5, 18, -8);
  ctx.stroke();
  ctx.fillStyle = '#DCB56B';
  ctx.beginPath();
  ctx.arc(8, -11, 2.3, 0, Math.PI * 2);
  ctx.fill();

  // Cozy house slippers grounded flat at y = 104
  for (const fx of [11, -7]) {
    roundRectPath(ctx, fx - 12, 96, 28, 11, 5.5);
    ctx.fillStyle = '#332A32';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.75;
    ctx.stroke();
  }

  // Upper body pivoting smoothly at waist
  ctx.save();
  ctx.rotate(leanRad);
  ctx.translate(0, breath);

  // 2A-0. BACK CARDIGAN SHAWL COLLAR (strictly BEHIND her neck — never crossing her throat!)
  ctx.fillStyle = '#561626';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.85;
  ctx.beginPath();
  ctx.moveTo(-16, -99);
  ctx.quadraticCurveTo(2, -106, 16, -98);
  ctx.lineTo(15, -90);
  ctx.quadraticCurveTo(2, -94, -15, -91);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 2A. CONTINUOUS SCULPTED NECK, TRAPEZIUS, COLLARBONES & UPPER CHEST SKIN BRIDGE!
  // Connects seamlessly from head skull (-126) -> neck -> sloping shoulders (-92) -> upper chest (-70)
  // so her head is 100% solid and NEVER floats or leaks background pixels!
  const chestSkinGrad = ctx.createLinearGradient(-22, -120, 22, -68);
  chestSkinGrad.addColorStop(0, '#F4CBB6');
  chestSkinGrad.addColorStop(0.5, '#E4B49D');
  chestSkinGrad.addColorStop(1, '#C5907A');

  ctx.fillStyle = chestSkinGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.85;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-6, -126);
  ctx.quadraticCurveTo(-7.5, -108, -10, -102);
  // Smooth sloping trapezius out to back/left shoulder
  ctx.bezierCurveTo(-17, -99, -24, -95, -26, -86);
  ctx.lineTo(-22, -68);
  ctx.lineTo(22, -68);
  // Smooth sloping trapezius out to front/right shoulder
  ctx.lineTo(23, -86);
  ctx.bezierCurveTo(22, -95, 16, -99, 12, -102);
  ctx.quadraticCurveTo(11, -110, 11.5, -126);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Soft chin shadow cast onto upper neck + delicate collarbone accents
  ctx.fillStyle = 'rgba(98, 56, 50, 0.22)';
  ctx.beginPath();
  ctx.ellipse(3, -115, 9.5, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(154, 98, 86, 0.42)';
  ctx.lineWidth = 1.15;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-11, -93);
  ctx.quadraticCurveTo(-3, -90, 2, -92);
  ctx.moveTo(15, -93);
  ctx.quadraticCurveTo(9, -90, 5, -92);
  ctx.stroke();

  // 2B. FITTED WHITE RIBBED TANK TOP (with clean straps hugging her shoulders!)
  const tankGrad = ctx.createLinearGradient(-22, -96, 24, -10);
  tankGrad.addColorStop(0, '#EFF4FB');
  tankGrad.addColorStop(0.55, '#D1DAE7');
  tankGrad.addColorStop(1, '#A5B1C2');
  ctx.fillStyle = tankGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.85;
  ctx.beginPath();
  ctx.moveTo(-19, -95);
  ctx.lineTo(-13, -95);
  // Smooth scoop neckline showing her natural collarbones above
  ctx.bezierCurveTo(-9, -81, 10, -81, 13, -95);
  ctx.lineTo(18, -94);
  ctx.bezierCurveTo(25, -68, 24, -48, 21, -34);
  ctx.bezierCurveTo(19, -22, 19, -15, 19, -12);
  ctx.quadraticCurveTo(0, -8, -21, -12);
  ctx.bezierCurveTo(-24, -44, -23, -72, -19, -95);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Subtle ribbed tank knit lines
  ctx.strokeStyle = 'rgba(86, 100, 122, 0.14)';
  ctx.lineWidth = 1;
  for (let rx = -10; rx <= 12; rx += 5.5) {
    ctx.beginPath();
    ctx.moveTo(rx, -81);
    ctx.lineTo(rx, -14);
    ctx.stroke();
  }

  // 2C. DRAPED OPEN MAROON KNIT CARDIGAN (soft curved lapels hugging seamlessly around her shoulders!)
  const cardGrad = ctx.createLinearGradient(-34, -98, 28, 14);
  cardGrad.addColorStop(0, '#9E344C');
  cardGrad.addColorStop(0.38, '#7A2236');
  cardGrad.addColorStop(1, '#4C1321');

  // Far-side draped cardigan panel (viewer-front side)
  ctx.fillStyle = '#601A2B';
  ctx.beginPath();
  ctx.moveTo(12, -98);
  ctx.bezierCurveTo(24, -95, 28, -82, 28, -62);
  ctx.bezierCurveTo(31, -30, 31, -4, 29, 12);
  ctx.quadraticCurveTo(21, 14, 14, 10);
  ctx.bezierCurveTo(17, -34, 16, -68, 12, -98);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Near-side draped cardigan panel (catching pre-dawn cool blue rim light!)
  ctx.fillStyle = cardGrad;
  ctx.beginPath();
  ctx.moveTo(-11, -99);
  ctx.bezierCurveTo(-24, -97, -31, -86, -32, -64);
  ctx.bezierCurveTo(-35, -34, -34, -6, -32, 11);
  ctx.quadraticCurveTo(-20, 15, -7, 13);
  ctx.bezierCurveTo(-4, -26, -5, -66, -11, -99);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Soft vertical knit lapel fold & cool 5 a.m. rim highlight
  ctx.strokeStyle = 'rgba(54, 12, 22, 0.45)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-13, -92);
  ctx.bezierCurveTo(-10, -56, -11, -22, -13, 10);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(154, 202, 250, 0.34)';
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-22, -93);
  ctx.bezierCurveTo(-31, -66, -33, -28, -31, 7);
  ctx.stroke();

  // 3. EXPRESSIVE STUDIO HEAD (seated seamlessly onto the continuous neck/trapezius bridge!)
  ctx.save();
  ctx.translate(3, -118);
  ctx.rotate(headTilt);
  drawHerStudioHead(ctx, {
    mouthOpen,
    blink,
    eyebrowLift,
    eyeLookX,
    eyeLookY,
    scale: 1,
    detailed: scale > 1.25,
    includeNeck: false,
  });
  ctx.restore();

  ctx.restore(); // end waist
  ctx.restore(); // end character root

  // 4. FRONT ARM (Hand-on-hip via exact 2-bone IK with OUTWARD anatomical elbow bendDir = facing!)
  const frontTarget: Point2D = handOnHip
    ? hipAnchor
    : { x: x - facing * 24 * scale, y: y + 4 * scale };
  const hipHandAngle = handOnHip
    ? facing === -1
      ? Math.PI - 0.2
      : 0.2
    : undefined;

  drawIKIllustratedArm(
    ctx,
    frontShoulder.x,
    frontShoulder.y,
    frontTarget.x,
    frontTarget.y,
    46 * scale,
    44 * scale,
    facing, // Anatomically outward elbow! (-1 bends viewer-RIGHT when facing left; +1 bends viewer-LEFT when facing right!)
    cardiganArmStyle,
    handOnHip ? 'grip' : 'relaxed',
    scale * 0.9,
    hipHandAngle
  );

  // Subtle shoulder cap blend over the front shoulder origin so the sleeve melts cleanly into her cardigan!
  ctx.save();
  ctx.fillStyle = '#892B40';
  ctx.beginPath();
  ctx.ellipse(
    frontShoulder.x,
    frontShoulder.y - 1.5 * scale,
    10.5 * scale,
    8.2 * scale,
    facing * 0.25,
    0,
    Math.PI * 2
  );
  ctx.fill();
  ctx.strokeStyle = 'rgba(154, 202, 250, 0.3)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(frontShoulder.x, frontShoulder.y - 1.5 * scale, 9.2 * scale, Math.PI * 1.1, Math.PI * 1.75);
  ctx.stroke();
  ctx.restore();

  // 5. FOREHEAD-PALM ARM (drawn cleanly in front of her face so her palm lands flush on her brow!)
  if (foreheadPalm > 0.04) {
    drawIKIllustratedArm(
      ctx,
      backShoulder.x,
      backShoulder.y,
      backTarget.x,
      backTarget.y,
      46 * scale,
      44 * scale,
      facing, // Elbow bends naturally FORWARD & DOWN in front of her chest!
      cardiganArmStyle,
      'flat',
      scale * 0.92,
      facing === -1 ? -0.35 : Math.PI + 0.35
    );
  }
}

/**
 * Dedicated Theatrical Feature-Film Portrait Renderer for Shot 5 (21.8–26.5s)
 * Seamless neck -> collarbones -> shoulders -> white ribbed tank -> draped maroon cardigan
 * with rich painterly detail and 100% unobstructed face!
 */
export function drawHerStudioPortrait(
  ctx: CanvasRenderingContext2D,
  opts: {
    x: number;
    y: number;
    time: number;
    mouthOpen: number;
    blink: number;
    eyebrowLift: number;
    eyeLookX?: number;
    eyeLookY?: number;
    headTilt?: number;
    scale?: number;
  }
): void {
  const {
    x,
    y,
    time,
    mouthOpen,
    blink,
    eyebrowLift,
    eyeLookX = 0,
    eyeLookY = 0,
    headTilt = 0,
    scale = 2.65,
  } = opts;
  const breath = Math.sin(time * 1.6) * 1.8;

  ctx.save();
  ctx.translate(x, y + breath);
  ctx.scale(scale, scale);

  // 0. BACK CARDIGAN COLLAR (strictly BEHIND her neck — never crossing her throat!)
  ctx.fillStyle = '#531524';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.45;
  ctx.beginPath();
  ctx.moveTo(-18, 22);
  ctx.quadraticCurveTo(0, 15, 18, 22);
  ctx.lineTo(17, 30);
  ctx.quadraticCurveTo(0, 25, -17, 30);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 1. CONTINUOUS SCULPTED NECK, TRAPEZIUS, COLLARBONES & NATURAL SLENDER SHOULDERS
  // Proportions match her full-body rig (~1.65x head width instead of oversized shoulders!)
  const chestGrad = ctx.createLinearGradient(-32, -8, 32, 58);
  chestGrad.addColorStop(0, '#F5CEB9');
  chestGrad.addColorStop(0.5, '#E4B39B');
  chestGrad.addColorStop(1, '#BF8A75');

  ctx.fillStyle = chestGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.45;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-8.5, -8);
  ctx.bezierCurveTo(-9, 10, -11, 18, -22, 23);
  ctx.bezierCurveTo(-32, 27, -38, 34, -41, 52);
  ctx.lineTo(41, 52);
  ctx.bezierCurveTo(38, 34, 32, 27, 22, 23);
  ctx.bezierCurveTo(11, 18, 9, 10, 8.5, -8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Soft chin shadow cast naturally onto upper neck
  ctx.fillStyle = 'rgba(102, 58, 52, 0.24)';
  ctx.beginPath();
  ctx.ellipse(-1, 8, 9.5, 4.6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Delicate collarbone accents
  ctx.strokeStyle = 'rgba(154, 96, 84, 0.42)';
  ctx.lineWidth = 1.0;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-19, 25.5);
  ctx.quadraticCurveTo(-9, 28.5, -3.5, 27);
  ctx.moveTo(19, 25.5);
  ctx.quadraticCurveTo(9, 28.5, 3.5, 27);
  ctx.stroke();

  // 2. FITTED WHITE RIBBED TANK TOP (natural slender torso with gentle waist taper)
  const tankGrad = ctx.createLinearGradient(-26, 22, 26, 175);
  tankGrad.addColorStop(0, '#F0F5FC');
  tankGrad.addColorStop(0.58, '#CFD9E6');
  tankGrad.addColorStop(1, '#9BA9BC');
  ctx.fillStyle = tankGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.45;
  ctx.beginPath();
  ctx.moveTo(-26, 24);
  ctx.lineTo(-17, 22.5);
  // Natural scoop neckline showing her collarbones above
  ctx.bezierCurveTo(-11, 41, 11, 41, 17, 22.5);
  ctx.lineTo(26, 24);
  ctx.bezierCurveTo(30, 58, 29, 92, 24, 130);
  ctx.bezierCurveTo(22, 148, 23, 168, 25, 190);
  ctx.lineTo(-25, 190);
  ctx.bezierCurveTo(-23, 168, -22, 148, -24, 130);
  ctx.bezierCurveTo(-29, 92, -30, 58, -26, 24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Subtle ribbed tank knit lines
  ctx.strokeStyle = 'rgba(84, 98, 120, 0.13)';
  ctx.lineWidth = 0.75;
  for (let rx = -14; rx <= 14; rx += 5.5) {
    ctx.beginPath();
    ctx.moveTo(rx, 38);
    ctx.lineTo(rx, 186);
    ctx.stroke();
  }

  // 3. DRAPED OPEN MAROON KNIT CARDIGAN & RELAXED UPPER SLEEVES (slender, natural silhouette!)
  const cardGradLeft = ctx.createLinearGradient(-48, 20, -10, 185);
  cardGradLeft.addColorStop(0, '#A1364E');
  cardGradLeft.addColorStop(0.45, '#762034');
  cardGradLeft.addColorStop(1, '#46121F');

  const cardGradRight = ctx.createLinearGradient(10, 20, 48, 185);
  cardGradRight.addColorStop(0, '#6B1C2F');
  cardGradRight.addColorStop(0.55, '#531524');
  cardGradRight.addColorStop(1, '#360D17');

  for (const sx of [-1, 1]) {
    ctx.fillStyle = sx === -1 ? cardGradLeft : cardGradRight;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.45;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(sx * 14, 21);
    // Natural rounded female shoulder curve (reaches ±44, NOT ±88!)
    ctx.bezierCurveTo(sx * 30, 22, sx * 42, 31, sx * 45, 52);
    // Relaxed cardigan sleeve hanging smoothly down beside her waist
    ctx.bezierCurveTo(sx * 48, 88, sx * 47, 136, sx * 44, 190);
    ctx.lineTo(sx * 15, 190);
    // Open draped front lapel curving softly along the white ribbed tank top
    ctx.bezierCurveTo(sx * 17, 132, sx * 18, 66, sx * 14, 21);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Subtle sleeve-to-torso inner crease separating her hanging arm from her cardigan body!
    ctx.strokeStyle = 'rgba(32, 8, 15, 0.45)';
    ctx.lineWidth = 1.15;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx * 32, 62);
    ctx.bezierCurveTo(sx * 33, 102, sx * 31, 146, sx * 29, 186);
    ctx.stroke();
  }

  // Cool 5 a.m. window rim highlight along left cardigan shoulder & outer sleeve
  ctx.strokeStyle = 'rgba(150, 204, 255, 0.34)';
  ctx.lineWidth = 1.3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-17, 22);
  ctx.bezierCurveTo(-32, 24, -41, 34, -44, 56);
  ctx.bezierCurveTo(-46, 92, -46, 134, -43, 184);
  ctx.stroke();

  // 4. DETAILED EXPRESSIVE STUDIO HEAD (seated seamlessly onto the continuous neck!)
  ctx.save();
  ctx.translate(0, 6);
  ctx.rotate(headTilt);
  ctx.scale(-1, 1);
  drawHerStudioHead(ctx, {
    mouthOpen,
    blink,
    eyebrowLift,
    eyeLookX,
    eyeLookY,
    scale: 1,
    detailed: true,
    includeNeck: false,
  });
  ctx.restore();

  ctx.restore();
}
