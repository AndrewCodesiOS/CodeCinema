import {
  clamp,
  easeInOutCubic,
  easeOutCubic,
  getSpeechMouthOpen,
  lerp,
  roundRectPath,
  smoothstep,
} from '../story/math';
import {
  getActiveDialogue,
  SHORT_DURATION,
  type PivotRenderOptions,
  type Speaker,
} from '../story/types';
import {
  drawHerStudio,
  drawHerStudioPortrait,
  drawHimStudio,
  getHimAnchors,
} from './illustratedCharacters';
import {
  drawIllustratedBackpack,
  drawIllustratedChessClock,
  drawIllustratedCoffeeMug,
  drawIllustratedFoldingChair,
  drawIllustratedLaptop,
  drawIllustratedRolledBoard,
  drawShot2ChessaosScreenInsert,
  getBackpackZipperGrip,
  getChessClockGrip,
  getFoldingChairGrip,
  getLaptopLidGrip,
  getRolledBoardGrip,
  type Point2D,
} from './illustratedProps';
import {
  drawAnimatedPaintedDoor,
  drawPaintedWalnutTable,
  getPaintedDoorMetrics,
  StudioBackdropManager,
} from './illustratedStage';

export const CANVAS_W = 540;
export const CANVAS_H = 960;

/**
 * Natural organic blinking curve (returns 0 open .. 1 closed).
 */
function getNaturalBlink(time: number, offset = 0): number {
  const period = 4.1;
  const phase = (time + offset) % period;
  if (phase > 0.17) return 0;
  return Math.sin((phase / 0.17) * Math.PI);
}

/**
 * Studio-Illustrated 2D/2.5D Cinema Engine for "The Pivot" (9:16 vertical, 1080×1920 at dpr=2).
 *
 * Features:
 * - Hand-painted gouache 5:00 a.m. kitchen backdrops with smooth 2.5D camera parallax
 * - Cel-shaded, studio-inked, rim-lit illustrated characters with 100% unobstructed faces
 * - Exact analytical 2-bone Inverse Kinematics (IK) hand-to-object contact on every prop
 * - Strict causal physics (no prop moves before a hand touches it, zero body/table clipping)
 * - Subtle Chessaos.com in-world presence ONLY on his laptop screen & props (no opening title, no end-card)
 */
export class PivotFilmEngine25D {
  private readonly backdrops = new StudioBackdropManager();
  private readonly grainCanvas: HTMLCanvasElement | null;

  constructor() {
    this.grainCanvas = this.createFilmGrainTile();
  }

  public async waitUntilReady(): Promise<void> {
    await this.backdrops.waitUntilReady();
  }

  private createFilmGrainTile(): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    const tile = document.createElement('canvas');
    tile.width = 128;
    tile.height = 128;
    const gctx = tile.getContext('2d');
    if (!gctx) return null;
    const img = gctx.createImageData(128, 128);
    let seed = 4219;
    for (let i = 0; i < img.data.length; i += 4) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const v = (seed >>> 24) & 255;
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = Math.min(255, v + 8);
      img.data[i + 3] = 28;
    }
    gctx.putImageData(img, 0, 0);
    return tile;
  }

  private getMouthForSpeaker(speaker: Speaker, opts: PivotRenderOptions): number {
    const activeLine = getActiveDialogue(opts.time);
    const liveLevel = opts.liveVoiceLevel ?? 0;

    if (opts.liveVoiceSpeaker === speaker && liveLevel > 0.015) {
      return clamp(liveLevel * 1.45, 0.08, 1);
    }
    if (opts.hasRealVoiceTrack) {
      return 0;
    }
    const isSpeaking = opts.isPlaying && activeLine?.speaker === speaker;
    return getSpeechMouthOpen(opts.time, isSpeaking);
  }

  public render(ctx: CanvasRenderingContext2D, opts: PivotRenderOptions): void {
    const t = clamp(opts.time, 0, SHORT_DURATION);
    const herMouth = this.getMouthForSpeaker('HER', opts);
    const himMouth = this.getMouthForSpeaker('HIM', opts);

    ctx.save();
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

    // Route to exact choreographed 2.5D shot
    if (t < 4.2) {
      this.renderShot1WideKitchen(ctx, t, herMouth, himMouth);
    } else if (t < 9.0) {
      this.renderShot2ZeroSignups(ctx, t, t - 4.2, himMouth);
    } else if (t < 13.6) {
      this.renderShot3ShuttingDown(ctx, t, t - 9.0, herMouth);
    } else if (t < 21.8) {
      this.renderShot4MovingToCentralPark(ctx, t, t - 13.6, himMouth);
    } else if (t < 26.5) {
      this.renderShot5PureDisbelief(ctx, t, t - 21.8, herMouth);
    } else {
      this.renderShot6SicilianDefense(ctx, t, t - 26.5, herMouth, himMouth);
    }

    // Subtle 35mm organic cinema texture + moody 5:00 a.m. vignette
    this.renderCinemaGrade(ctx, t);

    // Crisp burned-in vertical subtitles
    if (opts.captionsOn) {
      this.renderCaptions(ctx, t);
    }

    // Optional 9:16 TikTok/Reels/Shorts safe-zone guide
    if (opts.safeZones) {
      this.renderSafeZones(ctx);
    }

    // Clean fade-out at 0:35 (NO opening title card, NO slow fade-in, NO website end-card!)
    if (t > SHORT_DURATION - 0.95) {
      const a = smoothstep(SHORT_DURATION - 0.95, SHORT_DURATION - 0.08, t);
      ctx.fillStyle = `rgba(4, 6, 10, ${a.toFixed(3)})`;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    }

    ctx.restore();
  }

  /* ==========================================================================
   * SHOT 1 (0.0 – 4.2s): 0.5s 3-Beat Viral Cold-Open -> Wide 5:00 a.m. Kitchen!
   * Beat 1 (0.00 – 0.18s): Macro dark kitchen clock snapping 4:59 -> 5:00 AM!
   * Beat 2 (0.18 – 0.34s): Hard whip-cut to HIM deadpan in indoor sunglasses
   *                        with a crisp diagonal lens-clipped gleam (zero circles!).
   * Beat 3 (0.34 – 0.54s): Explosive whip-zoom snap-out into the full kitchen
   *                        right as HER starts "Why are you packing a suitcase at 5 a.m.?"
   * ======================================================================== */
  private drawHookClockSnap(ctx: CanvasRenderingContext2D, t: number): void {
    const flipped = t >= 0.065;
    const flipAge = Math.max(0, t - 0.065);
    const snapJolt =
      flipped && flipAge < 0.09
        ? Math.sin((flipAge / 0.09) * Math.PI * 2.5) * (1 - flipAge / 0.09) * 8
        : 0;
    const zoom = lerp(1.02, 1.11, clamp(t / 0.18, 0, 1)) + (flipped && flipAge < 0.05 ? 0.045 : 0);

    // Dark moody 5:00 a.m. kitchen bokeh behind the brushed-steel microwave clock bezel
    this.backdrops.drawBackdrop(ctx, 'closeup', {
      time: t,
      laptopGlow: 0.2,
      zoom: 1.18,
      darken: 0.62,
    });

    ctx.save();
    ctx.translate(CANVAS_W * 0.5 + snapJolt * 0.45, CANVAS_H * 0.47 + snapJolt * 0.7);
    ctx.rotate(flipped ? -0.018 : -0.032);
    ctx.scale(zoom, zoom);

    // Brushed gunmetal microwave/oven fascia spanning full width
    const housingW = 510;
    const housingH = 264;
    roundRectPath(ctx, -housingW * 0.5, -housingH * 0.5, housingW, housingH, 22);
    const metalGrad = ctx.createLinearGradient(0, -housingH * 0.5, 0, housingH * 0.5);
    metalGrad.addColorStop(0, '#232A38');
    metalGrad.addColorStop(0.45, '#151923');
    metalGrad.addColorStop(1, '#0D1017');
    ctx.fillStyle = metalGrad;
    ctx.fill();
    ctx.strokeStyle = '#3B465C';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Subtle brushed steel horizontal sheen
    ctx.fillStyle = 'rgba(210, 228, 255, 0.045)';
    ctx.fillRect(-housingW * 0.5 + 16, -housingH * 0.5 + 12, housingW - 32, 34);

    // Recessed glossy black acrylic LED display window
    const screenW = 438;
    const screenH = 186;
    roundRectPath(ctx, -screenW * 0.5, -screenH * 0.5, screenW, screenH, 14);
    ctx.fillStyle = '#070407';
    ctx.fill();
    ctx.strokeStyle = '#040508';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Crimson LED phosphor glow inside the glass window
    const glowIntensity = flipped ? (flipAge < 0.06 ? 0.58 : 0.34) : 0.2;
    const redGlow = ctx.createRadialGradient(0, 0, 14, 0, 0, 235);
    redGlow.addColorStop(0, `rgba(255, 42, 62, ${glowIntensity.toFixed(3)})`);
    redGlow.addColorStop(0.55, `rgba(220, 24, 48, ${(glowIntensity * 0.36).toFixed(3)})`);
    redGlow.addColorStop(1, 'rgba(220, 24, 48, 0)');
    ctx.fillStyle = redGlow;
    ctx.fillRect(-screenW * 0.5, -screenH * 0.5, screenW, screenH);

    // Faint unlit ghost 88:88 LED segments for hyper-tactile digital clock realism
    ctx.save();
    ctx.font = '800 118px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(95, 18, 26, 0.24)';
    ctx.fillText('8:88', -16, 4);

    // Blazing crimson live time: 4:59 -> SNAP-FLIP -> 5:00!
    const timeText = flipped ? '5:00' : '4:59';
    ctx.shadowColor = flipped ? '#FF2942' : '#E0243C';
    ctx.shadowBlur = flipped ? (flipAge < 0.05 ? 36 : 22) : 14;
    ctx.fillStyle = flipped ? '#FF465C' : '#F0364D';
    ctx.fillText(timeText, -16, 4);

    // Hot white-red LED filament core for crisp punch
    ctx.shadowBlur = 0;
    ctx.fillStyle = flipped ? 'rgba(255, 212, 218, 0.72)' : 'rgba(255, 180, 190, 0.45)';
    ctx.fillText(timeText, -16, 4);

    // Glowing red "AM" LED dot + label on right side of display
    ctx.fillStyle = flipped ? '#FF4C62' : '#D93045';
    ctx.beginPath();
    ctx.arc(160, -34, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '800 26px "JetBrains Mono", monospace';
    ctx.fillText('AM', 168, 2);
    ctx.restore();

    // Subtle diagonal acrylic glass specular reflection across display
    ctx.save();
    roundRectPath(ctx, -screenW * 0.5, -screenH * 0.5, screenW, screenH, 14);
    ctx.clip();
    ctx.fillStyle = 'rgba(215, 232, 255, 0.075)';
    ctx.beginPath();
    ctx.moveTo(-220, -95);
    ctx.lineTo(-40, -95);
    ctx.lineTo(-155, 95);
    ctx.lineTo(-240, 95);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.restore();

    // Crimson alarm-snap impact pulse right when 4:59 flips to 5:00!
    if (flipped && flipAge < 0.07) {
      const pulse = (1 - flipAge / 0.07) * 0.24;
      ctx.fillStyle = `rgba(255, 58, 78, ${pulse.toFixed(3)})`;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    }
  }

  private drawHookSunglassesCut(ctx: CanvasRenderingContext2D, t: number): void {
    const subP = clamp((t - 0.18) / 0.16, 0, 1);
    const pushZoom = lerp(1.03, 1.13, easeOutCubic(subP));
    const impactShake =
      subP < 0.35 ? Math.sin((subP / 0.35) * Math.PI * 2) * (1 - subP / 0.35) * 4.5 : 0;

    // Dark pre-dawn bokeh kitchen background with electric cyan laptop glow
    this.backdrops.drawBackdrop(ctx, 'closeup', {
      time: t,
      laptopGlow: 1.0,
      zoom: lerp(1.12, 1.2, subP),
      darken: 0.3,
    });

    ctx.save();
    ctx.translate(CANVAS_W * 0.5 + impactShake * 0.5, CANVAS_H * 0.48 + impactShake);
    ctx.rotate(lerp(-0.052, -0.022, easeOutCubic(subP)));
    ctx.scale(pushZoom, pushZoom);
    ctx.translate(-CANVAS_W * 0.5, -CANVAS_H * 0.48);

    // Native-resolution, razor-sharp dramatic portrait close-up of HIM wearing dark sunglasses indoors!
    // Zero floating circles — uses the clean lens-clipped diagonal `glassesGlint` sweep instead!
    drawHimStudio(ctx, {
      x: 244,
      y: 842,
      time: t,
      scale: 2.42,
      facing: 1,
      seated: true,
      torsoLean: 0.05,
      headTilt: -0.03,
      mouthOpen: 0,
      laptopGlow: 1.0,
      glassesSlip: 0,
      glassesGlint: clamp((subP - 0.08) / 0.78, 0, 1),
      backHandTarget: { x: 420, y: 920 },
      frontHandTarget: { x: 340, y: 930 },
    });

    ctx.restore();

    // Subtle dramatic cinema focus speed-lines around outer screen borders only (keeps face 100% clean!)
    ctx.save();
    ctx.strokeStyle = `rgba(176, 236, 255, ${(0.22 * (1 - subP * 0.35)).toFixed(3)})`;
    ctx.lineWidth = 2.1;
    ctx.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2 + 0.1;
      const r0 = 235 + (i % 3) * 28;
      const r1 = 440 + (i % 2) * 120;
      ctx.beginPath();
      ctx.moveTo(CANVAS_W * 0.5 + Math.cos(ang) * r0, CANVAS_H * 0.46 + Math.sin(ang) * r0);
      ctx.lineTo(CANVAS_W * 0.5 + Math.cos(ang) * r1, CANVAS_H * 0.46 + Math.sin(ang) * r1);
      ctx.stroke();
    }
    ctx.restore();

    // Crisp 1-frame white cut flash on entry to sell the hard whip-cut
    if (subP < 0.22) {
      const flashA = (1 - subP / 0.22) * 0.28;
      ctx.fillStyle = `rgba(215, 248, 255, ${flashA.toFixed(3)})`;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    }
  }

  private renderShot1WideKitchen(
    ctx: CanvasRenderingContext2D,
    t: number,
    herMouth: number,
    himMouth: number
  ): void {
    // Beat 1 (0.00 – 0.18s): Instant 4:59 -> 5:00 AM digital kitchen clock snap!
    if (t < 0.18) {
      this.drawHookClockSnap(ctx, t);
      return;
    }

    // Beat 2 (0.18 – 0.34s): Instant hard whip-cut to HIM deadpan in indoor sunglasses!
    if (t < 0.34) {
      this.drawHookSunglassesCut(ctx, t);
      return;
    }

    const p = clamp(t / 4.2, 0, 1);

    // Beat 3 (0.34 – 0.54s): Explosive whip-zoom snap-out into the full 5:00 a.m. kitchen reveal!
    const snapOutP = easeOutCubic(clamp((t - 0.34) / 0.2, 0, 1));
    const hookZoom = t < 0.55 ? lerp(2.05, 1.0, snapOutP) : 1.0;
    const hookTilt = t < 0.55 ? lerp(-0.04, 0, snapOutP) : 0;
    const settleShake =
      t >= 0.48 && t < 0.58
        ? Math.sin(((t - 0.48) / 0.1) * Math.PI * 2) * (1 - (t - 0.48) / 0.1) * 4.2
        : 0;

    ctx.save();
    if (hookZoom > 1.001 || Math.abs(settleShake) > 0.05) {
      const fx = 212;
      const fy = 610;
      ctx.translate(
        lerp(CANVAS_W * 0.5, fx, snapOutP) + settleShake * 0.5,
        lerp(CANVAS_H * 0.5, fy, snapOutP) + settleShake
      );
      ctx.rotate(hookTilt);
      ctx.scale(hookZoom, hookZoom);
      ctx.translate(-fx, -fy);
    }

    // Layer 1: Painted 5:00 a.m. wide kitchen backdrop with slow 2.5D push-in
    this.backdrops.drawBackdrop(ctx, 'wide', {
      time: t,
      laptopGlow: 0.92,
      zoom: lerp(1.03, 1.075, p),
      panX: lerp(-3, 3, p),
      panY: lerp(2, -4, p),
    });

    // Layer 2: Midground characters behind the foreground walnut table
    const camShiftX = lerp(-2, 2, p);

    // HER standing right-of-center behind table, hand locked on hip, looking down at HIM & bag
    drawHerStudio(ctx, {
      x: 382 + camShiftX * 1.15,
      y: 604,
      time: t,
      scale: 0.95,
      facing: -1,
      leanForward: smoothstep(0.6, 2.2, t) * 0.25,
      headTilt: 0.08,
      mouthOpen: herMouth,
      blink: getNaturalBlink(t, 1.4),
      eyebrowLift: 0.35,
      eyeLookX: -0.45,
      eyeLookY: 0.45,
      handOnHip: true,
    });

    // HIM seated on his steel folding chair left-of-center behind table
    const laptopX = 196 + camShiftX * 1.4;
    const laptopY = 724;
    drawIllustratedFoldingChair(ctx, 134 + camShiftX * 1.15, 772, 0, 0.96);
    drawHimStudio(ctx, {
      x: 146 + camShiftX * 1.15,
      y: 690,
      time: t,
      scale: 0.96,
      facing: 1,
      seated: true,
      torsoLean: 0.08,
      headTilt: 0.05,
      mouthOpen: himMouth,
      laptopGlow: 0.95,
      backHandTarget: { x: laptopX - 16, y: laptopY - 10 },
      backHandPose: 'flat',
      frontHandTarget: { x: laptopX - 34, y: laptopY - 8 },
      frontHandPose: 'flat',
    });

    // Layer 3: Foreground 2.5D walnut table + compact cluster of HIS gear right beside him (matches Shot 4!)
    drawPaintedWalnutTable(ctx, 692, 0.95, { left: -16, right: 556, depth: 112 });

    // Subtle coffee mug with faint Chessaos emblem & rising steam
    drawIllustratedCoffeeMug(ctx, 102 + camShiftX * 1.4, 738, t, 0.94);
    // Open brushed aluminum laptop casting teal Chessaos glow onto him
    drawIllustratedLaptop(ctx, laptopX, laptopY, 1.0, 0.92);
    // Rolled monochrome Chessaos chaos-tile vinyl chess board
    drawIllustratedRolledBoard(ctx, 246 + camShiftX * 1.4, 758, -0.08, 0.9);
    // Half-packed charcoal backpack (sweater & maroon sock spilling out)
    drawIllustratedBackpack(ctx, 298 + camShiftX * 1.4, 728, 0.0, 0.92);
    // Travel chess clock right next to his backpack
    drawIllustratedChessClock(ctx, 348 + camShiftX * 1.4, 744, 0.88, false);

    ctx.restore(); // end whip-zoom snap-out transform

    // Crisp radial whip-zoom speed streaks during the 0.34–0.51s snap-out reveal
    if (t >= 0.34 && t <= 0.52) {
      const whipBell = Math.sin(((t - 0.34) / 0.18) * Math.PI);
      ctx.save();
      ctx.strokeStyle = `rgba(184, 236, 255, ${(whipBell * 0.28).toFixed(3)})`;
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      for (let i = 0; i < 18; i++) {
        const ang = (i / 18) * Math.PI * 2 + 0.14;
        const r0 = 165 + (i % 3) * 35;
        const r1 = 380 + (i % 2) * 140;
        ctx.beginPath();
        ctx.moveTo(CANVAS_W * 0.5 + Math.cos(ang) * r0, CANVAS_H * 0.48 + Math.sin(ang) * r0);
        ctx.lineTo(CANVAS_W * 0.5 + Math.cos(ang) * r1, CANVAS_H * 0.48 + Math.sin(ang) * r1);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  /* ==========================================================================
   * SHOT 2 (4.2 – 9.0s): "Zero sign-ups. Not even the guy from Poland."
   * Beat 2a (4.2 – 5.85s): Razor-sharp Chessaos.com laptop screen insert.
   * Beat 2b (5.85 – 9.0s): Low-angle close-up on HIM; strict causal IK hand
   * rises onto his sunglasses frame FIRST, then nudges them up smoothly!
   * ======================================================================== */
  private renderShot2ZeroSignups(
    ctx: CanvasRenderingContext2D,
    t: number,
    localT: number,
    himMouth: number
  ): void {
    const isScreenInsert = localT < 1.65;

    if (isScreenInsert) {
      const p = clamp(localT / 1.65, 0, 1);
      this.backdrops.drawBackdrop(ctx, 'closeup', {
        time: t,
        laptopGlow: 1.0,
        zoom: lerp(1.04, 1.09, p),
        darken: 0.28,
      });

      drawShot2ChessaosScreenInsert(ctx, t, lerp(0.98, 1.035, easeOutCubic(p)));
      return;
    }

    // Beat 2b: Tight cinematic close-up on HIM behind his glowing laptop lid
    const subT = localT - 1.65; // 0 .. 3.15s
    const subP = clamp(subT / 3.15, 0, 1);

    this.backdrops.drawBackdrop(ctx, 'closeup', {
      time: t,
      laptopGlow: 1.0,
      zoom: lerp(1.05, 1.11, subP),
      panX: lerp(4, -5, subP),
      darken: 0.14,
    });

    // Strict Causal IK Choreography for Sunglasses Adjustment:
    // 1. Hand lifts from resting laptop edge to exact `glassesGrip` (0.30 -> 0.85s)
    // 2. ONLY AFTER contact, sunglasses slide smoothly up (`glassesSlip: 1 -> 0`, 0.88 -> 1.38s)
    //    while his pinched fingers stay pixel-locked to the moving frame corner!
    // 3. Hand lowers smoothly back down (1.48 -> 2.10s)
    const reachUp = easeInOutCubic(clamp((subT - 0.3) / 0.55, 0, 1));
    const nudgeUp = easeInOutCubic(clamp((subT - 0.88) / 0.5, 0, 1));
    const lowerDown = easeInOutCubic(clamp((subT - 1.48) / 0.62, 0, 1));
    const handLock = reachUp * (1 - lowerDown);
    const glassesSlip = 1 - nudgeUp;

    const himX = 216;
    const himY = 746;
    const himScale = 1.9;
    const himLean = 0.06;
    const himHeadTilt = lerp(0.06, -0.02, nudgeUp);

    const anchors = getHimAnchors({
      x: himX,
      y: himY,
      scale: himScale,
      facing: 1,
      torsoLean: himLean,
      headTilt: himHeadTilt,
      glassesSlip,
      time: t,
    });

    const restHand: Point2D = { x: 292, y: 806 };
    const activeHandTarget: Point2D = {
      x: lerp(restHand.x, anchors.glassesGrip.x, handLock) + Math.sin(handLock * Math.PI) * 18,
      y: lerp(restHand.y, anchors.glassesGrip.y, handLock),
    };

    // Steel folding chair directly beneath & behind HIM (no sitting on air!)
    drawIllustratedFoldingChair(ctx, 184, 858, 0, 1.85);

    // HIM seated cleanly on his folding chair behind the walnut kitchen table
    drawHimStudio(ctx, {
      x: himX,
      y: himY,
      time: t,
      scale: himScale,
      facing: 1,
      seated: true,
      torsoLean: himLean,
      headTilt: himHeadTilt,
      mouthOpen: himMouth,
      laptopGlow: 1.0,
      glassesSlip,
      backHandTarget: { x: 342, y: 794 },
      backHandPose: 'flat',
      hideFrontArm: true,
    });

    // Foreground walnut kitchen tabletop supporting his open glowing Chessaos laptop
    drawPaintedWalnutTable(ctx, 796, 1.0, { left: -30, right: 570, depth: 170 });
    drawIllustratedLaptop(ctx, 358, 868, 1.0, 1.55);

    // Foreground IK arm lifting cleanly over the tabletop onto his sunglasses frame!
    drawHimStudio(ctx, {
      x: himX,
      y: himY,
      time: t,
      scale: himScale,
      facing: 1,
      seated: true,
      torsoLean: himLean,
      headTilt: himHeadTilt,
      mouthOpen: himMouth,
      laptopGlow: 1.0,
      glassesSlip,
      frontHandTarget: activeHandTarget,
      frontHandPose: handLock > 0.55 ? 'pinch' : 'relaxed',
      frontHandAngle: handLock > 0.55 ? -0.45 : undefined,
      frontArmOnly: true,
    });
  }

  /* ==========================================================================
   * SHOT 3 (9.0 – 13.6s): "So you're finally shutting the website down?"
   * Medium close-up on HER leaning forward slightly, confused, glancing down
   * at the half-packed bag and rolled Chessaos board.
   * ======================================================================== */
  private renderShot3ShuttingDown(
    ctx: CanvasRenderingContext2D,
    t: number,
    localT: number,
    herMouth: number
  ): void {
    const p = clamp(localT / 4.6, 0, 1);

    this.backdrops.drawBackdrop(ctx, 'closeup', {
      time: t,
      laptopGlow: 0.45,
      zoom: lerp(1.04, 1.1, p),
      panX: lerp(-6, 4, p),
      darken: 0.12,
    });

    const leanP = easeInOutCubic(clamp((localT - 0.35) / 1.4, 0, 1));
    // She glances down at the bag mid-sentence, then back up at him
    const glanceDown =
      smoothstep(0.6, 1.1, localT) * (1 - smoothstep(2.15, 2.7, localT));

    // True medium close-up framing (mid-thigh up extending cleanly past y=960 — never floating!)
    drawHerStudio(ctx, {
      x: 316,
      y: 816,
      time: t,
      scale: 1.82,
      facing: -1,
      leanForward: leanP * 0.65,
      headTilt: lerp(0.04, 0.13, glanceDown),
      mouthOpen: herMouth,
      blink: getNaturalBlink(t, 0.6),
      eyebrowLift: lerp(0.28, 0.52, leanP),
      eyeLookX: -0.35,
      eyeLookY: lerp(0.18, 0.72, glanceDown),
      handOnHip: true,
    });
  }

  /* ==========================================================================
   * SHOT 4 (13.6 – 21.8s): "No. I'm moving to New York... Central Park. Forever."
   * 5 STRICT CAUSAL 2-BONE IK BEATS (Zero prop moves before his hand lands on it!):
   *   1. Laptop clicks shut (0.00 – 1.25s) -> laptop glow dies cleanly
   *   2. Closed laptop lifted & slid straight into open backpack (1.25 – 2.70s)
   *   3. Backpack zips shut sealing laptop & clothes inside (2.70 – 4.45s)
   *   4. Strapless chess clock picked up & slipped into hoodie pocket (4.45 – 6.20s)
   *   5. Rolled monochrome Chessaos board grabbed & tucked under arm (6.20 – 8.20s)
   * ======================================================================== */
  private renderShot4MovingToCentralPark(
    ctx: CanvasRenderingContext2D,
    t: number,
    localT: number,
    himMouth: number
  ): void {
    const p = clamp(localT / 8.2, 0, 1);

    // Causal progress curves (strictly gated AFTER hand arrives on each grip point!)
    const lidCloseP = easeInOutCubic(clamp((localT - 0.42) / 0.72, 0, 1));
    const laptopOpen = 1 - lidCloseP;
    const laptopGlow = clamp(laptopOpen, 0, 1);

    // Beat 2: Lift closed laptop over bag opening (1.32 -> 2.02s), then slide down inside (2.02 -> 2.60s)
    const laptopLiftP = easeInOutCubic(clamp((localT - 1.32) / 0.7, 0, 1));
    const laptopSlideP = easeInOutCubic(clamp((localT - 2.02) / 0.56, 0, 1));
    const laptopPackedInBag = localT >= 2.6;

    // Beat 3: Zip backpack shut AFTER laptop is inside!
    const zipP = easeInOutCubic(clamp((localT - 3.06) / 1.16, 0, 1));

    // Beat 4: Lift strapless chess clock cleanly into his hoodie front pocket
    const clockLiftP = easeInOutCubic(clamp((localT - 4.82) / 1.0, 0, 1));
    const clockEquipped = localT >= 5.84;

    // Beat 5: Grab rolled monochrome Chessaos board & tuck under arm
    const boardLiftP = easeInOutCubic(clamp((localT - 6.52) / 0.9, 0, 1));
    const boardEquipped = localT >= 7.45;

    // Layer 1: Wide painted kitchen backdrop zoomed into a crisp medium 2.5D frame
    this.backdrops.drawBackdrop(ctx, 'wide', {
      time: t,
      laptopGlow,
      zoom: lerp(1.13, 1.19, p),
      panX: lerp(16, 4, p),
      panY: lerp(-24, -30, p),
    });

    // Exact left-to-right tabletop continuity matching Shots 1 & 3 (all within ergonomic IK reach!):
    // Mug (112) -> Laptop (206) -> Rolled Board (248) -> Backpack (294) -> Chess Clock (338)
    const tableTopY = 648;
    const laptopTablePos: Point2D = { x: 206, y: 678 };
    const boardTablePos: Point2D = { x: 248, y: 696 };
    const bagPos: Point2D = { x: 294, y: 678 };
    const clockTablePos: Point2D = { x: 338, y: 678 };

    // Subtle organic body lean toward whichever prop he is actively packing
    const leanForLaptop =
      smoothstep(0.05, 0.4, localT) * (1 - smoothstep(2.45, 2.75, localT)) * 0.22;
    const leanForBag =
      smoothstep(2.65, 3.0, localT) * (1 - smoothstep(4.2, 4.45, localT)) * 0.26;
    const leanForClock =
      smoothstep(4.42, 4.78, localT) * (1 - smoothstep(5.78, 6.1, localT)) * 0.24;
    const leanForBoard =
      smoothstep(6.12, 6.46, localT) * (1 - smoothstep(7.42, 7.8, localT)) * 0.16;

    const torsoLean = 0.06 + leanForLaptop + leanForBag + leanForClock + leanForBoard;
    const himX =
      178 +
      leanForLaptop * 64 * laptopLiftP +
      leanForBag * 96 +
      leanForClock * 112 +
      leanForBoard * 36;
    const himY = 678;
    const himScale = 1.26;

    // Live laptop position, scale & tilt as he lifts it and slides it cleanly INSIDE the open backpack!
    const bagSlotTop: Point2D = { x: bagPos.x - 2, y: bagPos.y - 106 };
    const bagSlotInside: Point2D = { x: bagPos.x - 2, y: bagPos.y - 44 };
    const liveLaptopPos: Point2D =
      laptopSlideP > 0
        ? {
            x: lerp(bagSlotTop.x, bagSlotInside.x, laptopSlideP),
            y: lerp(bagSlotTop.y, bagSlotInside.y, laptopSlideP),
          }
        : {
            x: lerp(laptopTablePos.x, bagSlotTop.x, laptopLiftP),
            y:
              lerp(laptopTablePos.y, bagSlotTop.y, laptopLiftP) -
              Math.sin(laptopLiftP * Math.PI) * 20,
          };
    const liveLaptopAngle = lerp(0, -Math.PI * 0.48, laptopLiftP);
    const liveLaptopScale = lerp(0.92, 0.72, laptopSlideP);

    // Exact grip points for each beat
    const lidGrip = getLaptopLidGrip(laptopTablePos.x, laptopTablePos.y, laptopOpen, 0.92);
    // When laptop is tilted vertically into bag, his hand grips its upper aluminum edge cleanly!
    const laptopCarryGrip: Point2D = {
      x: liveLaptopPos.x + Math.cos(liveLaptopAngle) * (36 * liveLaptopScale),
      y: liveLaptopPos.y + Math.sin(liveLaptopAngle) * (36 * liveLaptopScale),
    };
    const zipGrip = getBackpackZipperGrip(bagPos.x, bagPos.y, zipP, 0.92);
    const clockGripTable = getChessClockGrip(clockTablePos.x, clockTablePos.y, 0.9);
    const clockPocketAnchor: Point2D = { x: himX + 6, y: himY - 18 };
    const boardGripTable = getRolledBoardGrip(boardTablePos.x, boardTablePos.y, 0.9);
    const boardUnderArmAnchor: Point2D = { x: himX - 10, y: himY - 42 };

    const restHand: Point2D = { x: himX + 34, y: himY - 12 };

    // Live animated chess clock & rolled board positions while carried by his hand!
    const liveClockPos: Point2D = {
      x: lerp(clockTablePos.x, clockPocketAnchor.x, clockLiftP),
      y:
        lerp(clockTablePos.y, clockPocketAnchor.y, clockLiftP) -
        Math.sin(clockLiftP * Math.PI) * 30,
    };
    const liveClockGrip = getChessClockGrip(liveClockPos.x, liveClockPos.y, 0.9);

    const liveBoardPos: Point2D = {
      x: lerp(boardTablePos.x, boardUnderArmAnchor.x, boardLiftP),
      y:
        lerp(boardTablePos.y, boardUnderArmAnchor.y, boardLiftP) -
        Math.sin(boardLiftP * Math.PI) * 26,
    };
    const liveBoardGrip = getRolledBoardGrip(liveBoardPos.x, liveBoardPos.y, 0.9);

    // Solve exact front-hand IK target & pose across all 5 sequential beats (zero pops!)
    let frontTarget: Point2D = restHand;
    let frontPose: 'relaxed' | 'flat' | 'pinch' | 'grip' = 'relaxed';
    let frontAngle: number | undefined;

    if (localT < 1.25) {
      // Beat 1: Reach to lid -> push laptop lid flat shut
      const reach = easeInOutCubic(clamp((localT - 0.04) / 0.38, 0, 1));
      frontTarget = {
        x: lerp(restHand.x, lidGrip.x, reach),
        y: lerp(restHand.y, lidGrip.y, reach) - Math.sin(reach * Math.PI) * 12 * (1 - lidCloseP),
      };
      frontPose = reach > 0.45 ? 'flat' : 'relaxed';
      frontAngle = reach > 0.45 ? 0.24 : undefined;
    } else if (localT < 2.7) {
      // Beat 2: Grip closed laptop -> lift & slide cleanly down into open backpack!
      const shiftGrip = easeInOutCubic(clamp((localT - 1.22) / 0.14, 0, 1));
      const release = easeInOutCubic(clamp((localT - 2.48) / 0.22, 0, 1));
      const heldPt: Point2D = {
        x: lerp(lidGrip.x, laptopCarryGrip.x, shiftGrip),
        y: lerp(lidGrip.y, laptopCarryGrip.y, shiftGrip),
      };
      frontTarget = {
        x: lerp(heldPt.x, zipGrip.x, release),
        y: lerp(heldPt.y, zipGrip.y, release),
      };
      frontPose = release > 0.65 ? 'pinch' : 'grip';
    } else if (localT < 4.45) {
      // Beat 3: Pinch brass zipper -> drag along curved arc -> release
      const reach = easeInOutCubic(clamp((localT - 2.7) / 0.34, 0, 1));
      const release = easeInOutCubic(clamp((localT - 4.22) / 0.22, 0, 1));
      const startPt = zipGrip;
      frontTarget = {
        x: lerp(lerp(startPt.x, zipGrip.x, reach), restHand.x, release),
        y: lerp(lerp(startPt.y, zipGrip.y, reach), restHand.y, release),
      };
      frontPose = release < 0.55 ? 'pinch' : 'relaxed';
    } else if (localT < 6.18) {
      // Beat 4: Reach to strapless chess clock -> lift cleanly into hoodie kangaroo pocket!
      const reach = easeInOutCubic(clamp((localT - 4.45) / 0.34, 0, 1));
      const release = easeInOutCubic(clamp((localT - 5.84) / 0.3, 0, 1));
      const targetPt = clockLiftP > 0 ? liveClockGrip : clockGripTable;
      const w = reach * (1 - release);
      frontTarget = {
        x: lerp(restHand.x, targetPt.x, w),
        y: lerp(restHand.y, targetPt.y, w),
      };
      frontPose = w > 0.45 ? 'grip' : 'relaxed';
    } else {
      // Beat 5: Reach to rolled Chessaos board -> lift & tuck securely under arm!
      const reach = easeInOutCubic(clamp((localT - 6.18) / 0.32, 0, 1));
      const release = easeInOutCubic(clamp((localT - 7.46) / 0.42, 0, 1));
      const targetPt = boardLiftP > 0 ? liveBoardGrip : boardGripTable;
      const w = reach * (1 - release);
      frontTarget = {
        x: lerp(restHand.x, targetPt.x, w),
        y: lerp(restHand.y, targetPt.y, w),
      };
      frontPose = w > 0.45 ? 'grip' : 'relaxed';
    }

    // Layer 2: Steel folding chair + HIM seated behind walnut table (legs & lower torso occluded by table!)
    drawIllustratedFoldingChair(ctx, 160, 782, 0, 1.22);
    drawHimStudio(ctx, {
      x: himX,
      y: himY,
      time: t,
      scale: himScale,
      facing: 1,
      seated: true,
      torsoLean,
      headTilt: 0.06,
      mouthOpen: himMouth,
      laptopGlow,
      hasChessClock: clockEquipped,
      hasRolledBoard: boardEquipped,
      backHandTarget: { x: himX + 62, y: tableTopY + 14 },
      backHandPose: 'flat',
      hideFrontArm: true,
    });

    // Layer 3: Foreground 2.5D Walnut Table + Tabletop Props
    drawPaintedWalnutTable(ctx, tableTopY, laptopGlow, { left: -20, right: 560, depth: 142 });

    drawIllustratedCoffeeMug(ctx, 114, 702, t, 0.94);

    // When laptop is sliding down INTO the open backpack, clip strictly ABOVE the bag floor
    // and draw BEHIND the front canvas body so it disappears cleanly inside (never poking out below!)
    if (!laptopPackedInBag && laptopSlideP > 0.02) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(bagPos.x - 42, 0, 84, bagPos.y - 16);
      ctx.clip();
      drawIllustratedLaptop(
        ctx,
        liveLaptopPos.x,
        liveLaptopPos.y,
        0,
        liveLaptopScale,
        liveLaptopAngle
      );
      ctx.restore();
    }

    drawIllustratedBackpack(ctx, bagPos.x, bagPos.y, zipP, 0.92);

    // While resting on table or lifting over the bag, draw laptop cleanly in front of the table
    if (!laptopPackedInBag && laptopSlideP <= 0.02) {
      drawIllustratedLaptop(
        ctx,
        liveLaptopPos.x,
        liveLaptopPos.y,
        laptopOpen,
        liveLaptopScale,
        liveLaptopAngle
      );
    }

    // Draw strapless chess clock on table (or mid-flight in his hand) until tucked in hoodie pocket
    if (!clockEquipped) {
      drawIllustratedChessClock(
        ctx,
        liveClockPos.x,
        liveClockPos.y,
        0.9,
        clockLiftP > 0.05
      );
    }

    // Draw rolled monochrome Chessaos board on table (or mid-flight in his hand) until tucked under arm
    if (!boardEquipped) {
      drawIllustratedRolledBoard(
        ctx,
        liveBoardPos.x,
        liveBoardPos.y,
        lerp(-0.08, -0.22, boardLiftP),
        0.9
      );
    }

    // Layer 4: HIM's foreground 2-bone IK arm reaching cleanly OVER the tabletop onto every prop!
    drawHimStudio(ctx, {
      x: himX,
      y: himY,
      time: t,
      scale: himScale,
      facing: 1,
      seated: true,
      torsoLean,
      headTilt: 0.06,
      mouthOpen: himMouth,
      laptopGlow,
      frontHandTarget: frontTarget,
      frontHandPose: frontPose,
      frontHandAngle: frontAngle,
      frontArmOnly: true,
    });

    // Subtle acoustic impact ring right when laptop snaps shut (t ≈ 1.12s)
    if (localT >= 1.08 && localT <= 1.38) {
      const rp = clamp((localT - 1.08) / 0.3, 0, 1);
      ctx.save();
      ctx.strokeStyle = `rgba(180, 224, 255, ${((1 - rp) * 0.42).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(laptopTablePos.x + 12, laptopTablePos.y - 6, 10 + rp * 26, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  /* ==========================================================================
   * SHOT 5 (21.8 – 26.5s): "You're going to play strangers in the park for
   * the rest of your life?"
   * Theatrical feature-film close-up portrait on HER—pure disbelief + 5 a.m.
   * exhaustion, 100% open unobstructed face!
   * ======================================================================== */
  private renderShot5PureDisbelief(
    ctx: CanvasRenderingContext2D,
    t: number,
    localT: number,
    herMouth: number
  ): void {
    const p = clamp(localT / 4.7, 0, 1);

    this.backdrops.drawBackdrop(ctx, 'closeup', {
      time: t,
      laptopGlow: 0,
      zoom: lerp(1.04, 1.13, p),
      panX: lerp(-4, 4, p),
      darken: 0.16,
    });

    // Slow tired blink right after she finishes her question (3.95 – 4.32s)
    const tiredBlink =
      localT > 3.92 && localT < 4.34
        ? Math.sin(((localT - 3.92) / 0.42) * Math.PI)
        : getNaturalBlink(t, 2.2);

    const headShake = Math.sin(clamp((localT - 1.8) / 1.1, 0, 1) * Math.PI * 2) * 0.035;

    drawHerStudioPortrait(ctx, {
      x: 274,
      y: 536,
      time: t,
      mouthOpen: herMouth,
      blink: tiredBlink,
      eyebrowLift: lerp(-0.55, -0.78, p),
      eyeLookX: -0.18,
      eyeLookY: 0.06,
      headTilt: -0.02 + headShake,
      scale: lerp(2.56, 2.68, p),
    });
  }

  /* ==========================================================================
   * SHOT 6 (26.5 – 35.4s): "I'll send postcards. Tell the landlords I'm
   * playing the Sicilian Defense now."
   * Strict 2.5D layered depth + causal IK physics:
   *   1. HIM stands cleanly beside his chair (never walking through it),
   *      hands locked on top rail -> folds chair flat -> lifts into hand!
   *   2. Walks across open right kitchen floor (in front of HER, behind table!)
   *   3. Hand touches brass doorknob FIRST -> swings painted door open
   *   4. Pauses cleanly in open doorway turning back toward HER to deliver line
   *   5. Steps into warm painted hallway (clipped inside doorway!) & pulls door shut
   *   6. HER looks down at the empty chair spot & lifts palm flush onto forehead!
   * ======================================================================== */
  private renderShot6SicilianDefense(
    ctx: CanvasRenderingContext2D,
    t: number,
    localT: number,
    herMouth: number,
    himMouth: number
  ): void {
    const p = clamp(localT / 8.9, 0, 1);

    // Causal animation timelines for Shot 6
    const standP = easeInOutCubic(clamp(localT / 0.52, 0, 1));
    const chairFoldP = easeInOutCubic(clamp((localT - 0.6) / 0.48, 0, 1));
    const chairLiftP = easeInOutCubic(clamp((localT - 1.08) / 0.28, 0, 1));
    const walkP = easeInOutCubic(clamp((localT - 1.28) / 1.38, 0, 1));
    const turnToHerP = easeInOutCubic(clamp((localT - 3.05) / 0.22, 0, 1));
    const exitWalkP = easeInOutCubic(clamp((localT - 5.82) / 0.58, 0, 1));

    // Door opens ONLY AFTER hand reaches knob (2.42 -> 2.72s reach, 2.74 -> 3.18s swing open!)
    const doorOpenSwing = easeInOutCubic(clamp((localT - 2.74) / 0.44, 0, 1));
    const doorCloseSwing = easeInOutCubic(clamp((localT - 6.04) / 0.44, 0, 1));
    const doorOpenP = doorOpenSwing * (1 - doorCloseSwing);

    // Layer 1: Painted 5:00 a.m. exit kitchen backdrop (with warm hallway opening on right!)
    this.backdrops.drawBackdrop(ctx, 'exit', {
      time: t,
      laptopGlow: 0,
      zoom: lerp(1.01, 1.03, p),
      panX: 0,
      panY: 0,
    });

    // Animated painted front door leaf fitted into x: 392..540, y: 262..668
    const door = getPaintedDoorMetrics(doorOpenP);
    // When HIM has stepped inside the doorway, draw HIM clipped inside the doorway BEFORE closing door leaf!
    const himInsideDoorway = exitWalkP > 0.08;

    if (!himInsideDoorway) {
      drawAnimatedPaintedDoor(ctx, doorOpenP);
    }

    // Layer 2: HER standing back-center on rear kitchen floor (depth-sorted BEHIND HIM's walking lane!)
    // She watches him walk right to the door, then after the door clicks shut (6.55s) looks down at
    // the empty chair spot by the table and raises her palm flush onto her forehead!
    const watchHimRight = smoothstep(1.3, 2.4, localT) * (1 - smoothstep(6.48, 6.95, localT));
    const lookAtEmptySpot = smoothstep(6.55, 7.1, localT);
    const foreheadPalm = easeInOutCubic(clamp((localT - 7.18) / 0.78, 0, 1));

    drawHerStudio(ctx, {
      x: 232,
      y: 576,
      time: t,
      scale: 0.86,
      facing: watchHimRight > 0.5 ? 1 : -1,
      leanForward: 0,
      headTilt: lerp(0.02, 0.14, lookAtEmptySpot),
      mouthOpen: herMouth,
      blink:
        foreheadPalm > 0.82
          ? smoothstep(0.82, 0.98, foreheadPalm)
          : getNaturalBlink(t, 0.9),
      eyebrowLift: lerp(-0.35, -0.72, lookAtEmptySpot),
      eyeLookX: watchHimRight > 0.5 ? 0.55 : -0.45,
      eyeLookY: lerp(0.05, 0.82, lookAtEmptySpot),
      handOnHip: true,
      foreheadPalm,
    });

    // Subtle empty floor spot shadow beside table where the folding chair used to sit
    if (chairLiftP > 0.2) {
      ctx.save();
      ctx.fillStyle = `rgba(110, 152, 204, ${(0.1 * chairLiftP * (0.4 + 0.6 * lookAtEmptySpot)).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(104, 766, 26, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Layer 3: Folding chair & HIM (equipped with backpack, chess clock & rolled board!)
    const chairOrigin: Point2D = { x: 104, y: 764 };
    const chairScale = 0.94;
    const chairStillOnFloor = chairLiftP < 0.05;

    if (chairStillOnFloor) {
      drawIllustratedFoldingChair(ctx, chairOrigin.x, chairOrigin.y, chairFoldP, chairScale, 0);
    }

    // HIM's smooth position, scale, and walk cycle across the room & out the door
    let himX: number;
    let himY: number;
    let himScale: number;
    let himFacing: 1 | -1 = 1;
    let walkCycle = 0;

    if (localT < 1.28) {
      // Rising smoothly & stepping cleanly right of the chair before folding it
      himX = lerp(124, 146, standP);
      himY = lerp(684, 672, standP);
      himScale = 0.94;
      walkCycle = standP * Math.PI * 0.6;
    } else if (localT < 5.82) {
      // Walking smoothly across open right kitchen floor to the open doorway
      const doorStepP = easeInOutCubic(clamp((localT - 2.74) / 0.48, 0, 1));
      himX = lerp(146, 372, walkP) + doorStepP * 38;
      himY = lerp(672, 578, walkP);
      himScale = lerp(0.94, 0.88, walkP);
      himFacing = turnToHerP > 0.5 ? -1 : 1;
      walkCycle = walkP * Math.PI * 4.2 + doorStepP * Math.PI * 0.8;
    } else {
      // Stepping cleanly through open doorway into warm painted hallway
      himX = lerp(410, 488, exitWalkP);
      himY = lerp(578, 574, exitWalkP);
      himScale = lerp(0.88, 0.84, exitWalkP);
      himFacing = 1;
      walkCycle = exitWalkP * Math.PI * 2.2;
    }

    const chairGrip = getFoldingChairGrip(chairOrigin.x, chairOrigin.y, chairFoldP, chairScale);

    // Solve HIM's two IK hands in Shot 6:
    // - Hand A (Chair hand): touches chair top rail -> folds it -> carries folded chair naturally at side!
    // - Hand B (Door hand): reaches to exact `(door.knobX, door.knobY)` BEFORE opening door, tracks knob!
    let frontHandTarget: Point2D | null = null;
    let frontHandPose: 'relaxed' | 'grip' = 'relaxed';
    let backHandTarget: Point2D | null = null;
    let backHandPose: 'relaxed' | 'grip' = 'relaxed';

    const reachChair = easeInOutCubic(clamp((localT - 0.12) / 0.42, 0, 1));
    const carriedChairHand: Point2D = {
      x: himX + (himFacing === 1 ? -14 : 24) * himScale,
      y: himY + 18 * himScale - chairLiftP * 14 * himScale,
    };

    if (localT < 1.38) {
      // Front hand lands directly on folding chair top rail & lifts it!
      frontHandTarget = {
        x: lerp(himX + 18, lerp(chairGrip.x, carriedChairHand.x, chairLiftP), reachChair),
        y: lerp(himY - 6, lerp(chairGrip.y, carriedChairHand.y, chairLiftP), reachChair),
      };
      frontHandPose = reachChair > 0.45 ? 'grip' : 'relaxed';
    } else if (himFacing === 1) {
      // Carrying folded chair in his front hand while walking right
      frontHandTarget = carriedChairHand;
      frontHandPose = 'grip';
    } else {
      // Turned back toward HER in the open doorway: holds folded chair cleanly in his front hand!
      frontHandTarget = { x: himX + 26 * himScale, y: himY + 8 * himScale };
      frontHandPose = 'grip';
    }

    // Door-knob IK hand (back hand when facing right -> reaches to knob BEFORE door moves!)
    const knobReach = easeInOutCubic(clamp((localT - 2.42) / 0.3, 0, 1));
    const knobRelease = easeInOutCubic(clamp((localT - 3.22) / 0.25, 0, 1));
    const knobCloseReach = easeInOutCubic(clamp((localT - 5.9) / 0.18, 0, 1));
    const knobLock = Math.max(knobReach * (1 - knobRelease), knobCloseReach * (1 - doorCloseSwing * 0.6));

    if (knobLock > 0.02 && himFacing === 1) {
      const restBack: Point2D = { x: himX + 24 * himScale, y: himY + 12 * himScale };
      backHandTarget = {
        x: lerp(restBack.x, door.knobX, knobLock),
        y: lerp(restBack.y, door.knobY, knobLock),
      };
      backHandPose = knobLock > 0.45 ? 'grip' : 'relaxed';
    }

    const drawHimAndCarriedChair = () => {
      const pose = drawHimStudio(ctx, {
        x: himX,
        y: himY,
        time: t,
        scale: himScale,
        facing: himFacing,
        seated: localT < 0.14,
        walkCycle,
        torsoLean: localT >= 0.42 && localT <= 1.12 ? -0.06 : 0.04,
        headTilt: himFacing === -1 ? -0.02 : 0.02,
        mouthOpen: himMouth,
        laptopGlow: 0,
        hasBackpack: true,
        hasChessClock: true,
        hasRolledBoard: true,
        frontHandTarget,
        frontHandPose,
        backHandTarget,
        backHandPose,
      });

      // Once lifted off floor, attach folded chair DIRECTLY to his solved IK hand coordinate!
      if (!chairStillOnFloor && pose.frontHandResult) {
        const hx = pose.frontHandResult.handX;
        const hy = pose.frontHandResult.handY;
        const carryScale = himScale * 0.92;
        const sway = Math.sin(walkCycle) * 0.06 + (himFacing === 1 ? -0.08 : 0.08);
        // Chair's top handle sits at local (0, -94 * carryScale), so translate chair origin below his gripping hand!
        drawIllustratedFoldingChair(
          ctx,
          hx,
          hy + 94 * carryScale,
          1.0,
          carryScale,
          sway
        );
      }
    };

    if (himInsideDoorway) {
      // Clip HIM cleanly inside the hallway doorway opening as he exits, then draw closing door OVER him!
      if (doorOpenP > 0.04) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(door.frameX, door.frameY - 10, door.frameW, door.frameH + 14);
        ctx.clip();
        drawHimAndCarriedChair();
        ctx.restore();
      }
      drawAnimatedPaintedDoor(ctx, doorOpenP);
    } else {
      drawHimAndCarriedChair();
    }

    // Crisp acoustic door-latch click ring at 6.46s
    if (localT >= 6.42 && localT <= 6.82) {
      const rp = clamp((localT - 6.42) / 0.4, 0, 1);
      ctx.save();
      ctx.strokeStyle = `rgba(224, 196, 146, ${((1 - rp) * 0.52).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(door.knobX, door.knobY, 8 + rp * 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Layer 4: Foreground left-side walnut table + steaming coffee mug (laptop is packed in his backpack!)
    // Cleanly occludes HIM's legs when he rises behind the table while leaving x = 336..540 open floor!
    drawPaintedWalnutTable(ctx, 678, 0, { left: 4, right: 336, depth: 112 });
    drawIllustratedCoffeeMug(ctx, 92, 720, t, 0.9);
  }

  /* ==========================================================================
   * CINEMA TEXTURE, MOODY 5 A.M. VIGNETTE, CAPTIONS & SAFE ZONES
   * ======================================================================== */
  private renderCinemaGrade(ctx: CanvasRenderingContext2D, t: number): void {
    // Soft theatrical 5:00 a.m. lens vignette
    const vig = ctx.createRadialGradient(
      CANVAS_W * 0.5,
      CANVAS_H * 0.46,
      CANVAS_W * 0.34,
      CANVAS_W * 0.5,
      CANVAS_H * 0.5,
      CANVAS_H * 0.65
    );
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(0.74, 'rgba(4, 7, 14, 0.16)');
    vig.addColorStop(1, 'rgba(3, 5, 11, 0.56)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Subtle organic 35mm film grain
    if (this.grainCanvas) {
      ctx.save();
      ctx.globalAlpha = 0.22;
      const ox = -((Math.floor(t * 24) * 37) % 128);
      const oy = -((Math.floor(t * 24) * 53) % 128);
      for (let gx = ox; gx < CANVAS_W; gx += 128) {
        for (let gy = oy; gy < CANVAS_H; gy += 128) {
          ctx.drawImage(this.grainCanvas, gx, gy);
        }
      }
      ctx.restore();
    }
  }

  private renderCaptions(ctx: CanvasRenderingContext2D, t: number): void {
    const line = getActiveDialogue(t);
    if (!line) return;

    const fadeIn = smoothstep(line.start, line.start + 0.14, t);
    const fadeOut = 1 - smoothstep(line.end - 0.16, line.end, t);
    const alpha = clamp(fadeIn * fadeOut, 0, 1);
    if (alpha <= 0.01) return;

    ctx.save();
    ctx.globalAlpha = alpha;

    const fontSize = 21;
    const lineHeight = 28;
    const maxWidth = 424;
    ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif`;

    // Word-wrap neatly for 9:16 vertical readability
    const words = line.text.split(' ');
    const lines: string[] = [];
    let current = '';
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);

    const padX = 20;
    const padY = 12;
    const boxW = Math.min(
      maxWidth + padX * 2,
      Math.max(...lines.map((l) => ctx.measureText(l).width)) + padX * 2 + 10
    );
    const boxH = lines.length * lineHeight + padY * 2 + 14;
    const boxX = (CANVAS_W - boxW) * 0.5;
    const boxY = 816 - boxH * 0.5;

    // Subtle dark cinema backing card
    roundRectPath(ctx, boxX, boxY, boxW, boxH, 10);
    ctx.fillStyle = 'rgba(7, 10, 16, 0.8)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Discreet speaker tag
    const accent = line.speaker === 'HER' ? '#E8A5B2' : '#7ADBB8';
    ctx.textAlign = 'center';
    ctx.font = '700 10.5px "JetBrains Mono", monospace';
    ctx.fillStyle = accent;
    ctx.fillText(line.speaker, CANVAS_W * 0.5, boxY + 18);

    // Subtitle lines
    ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif`;
    ctx.fillStyle = '#F6F4EF';
    lines.forEach((l, idx) => {
      ctx.fillText(l, CANVAS_W * 0.5, boxY + 42 + idx * lineHeight);
    });

    ctx.restore();
  }

  private renderSafeZones(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.strokeStyle = 'rgba(229, 169, 76, 0.65)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([6, 6]);
    // 9:16 social safe area (top 115px, bottom 220px, right 78px icons)
    ctx.strokeRect(26, 115, CANVAS_W - 104, CANVAS_H - 335);
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(229, 169, 76, 0.85)';
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('9:16 SAFE FRAME (REELS / SHORTS / TIKTOK)', 32, 106);
    ctx.restore();
  }
}
