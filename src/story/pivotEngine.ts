import {
  drawBackpackProp,
  drawCoffeeMug,
  drawFoldingChair,
  drawHerCharacter,
  drawHerHead,
  drawHimCharacter,
  drawLaptopProp,
  drawRolledChessBoard,
  drawTravelChessClock,
} from './characters';
import {
  CHESSAOS_BRAND,
  drawChaosTile,
  drawChessaosEmblem,
  drawChessaosWordmark,
} from './chessaosBrand';
import { drawKitchenBackground, drawWoodenTable } from './kitchenSet';
import {
  clamp,
  easeInOutCubic,
  easeOutCubic,
  getSpeechMouthOpen,
  lerp,
  mulberry32,
  roundRectPath,
  smoothstep,
} from './math';
import {
  getActiveDialogue,
  getShotAtTime,
  SHORT_DURATION,
  type PivotRenderOptions,
} from './types';

export const CANVAS_W = 540;
export const CANVAS_H = 960;

export class PivotFilmEngine {
  private grainCanvas: HTMLCanvasElement | null = null;
  private grainPattern: CanvasPattern | null = null;
  private frameCount = 0;

  private ensureGrain(ctx: CanvasRenderingContext2D): void {
    if (this.grainCanvas) return;
    const size = 140;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const gctx = c.getContext('2d');
    if (!gctx) return;
    const img = gctx.createImageData(size, size);
    const rng = mulberry32(500);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.floor(rng() * 255);
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 18;
    }
    gctx.putImageData(img, 0, 0);
    this.grainCanvas = c;
    this.grainPattern = ctx.createPattern(c, 'repeat');
  }

  public render(ctx: CanvasRenderingContext2D, opts: PivotRenderOptions): void {
    const {
      time,
      captionsOn,
      safeZones,
      liveVoiceLevel = 0,
      liveVoiceSpeaker = null,
    } = opts;

    this.frameCount++;
    this.ensureGrain(ctx);

    const t = clamp(time, 0, SHORT_DURATION);
    const shot = getShotAtTime(t);
    const dialogue = getActiveDialogue(t);

    // Use real recorded voice audio amplitude for lip-sync whenever active,
    // otherwise fall back smoothly to procedural syllable animation.
    const herSpeaking = dialogue?.speaker === 'HER';
    const himSpeaking = dialogue?.speaker === 'HIM';
    const herMouth =
      liveVoiceSpeaker === 'HER'
        ? clamp(liveVoiceLevel * 1.35, 0, 1)
        : getSpeechMouthOpen(t, herSpeaking);
    const himMouth =
      liveVoiceSpeaker === 'HIM'
        ? clamp(liveVoiceLevel * 1.35, 0, 1)
        : getSpeechMouthOpen(t, himSpeaking);

    ctx.save();
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

    switch (shot.id) {
      case 1:
        this.drawShot1Wide(ctx, t, herMouth);
        break;
      case 2:
        this.drawShot2LaptopZero(ctx, t, himMouth);
        break;
      case 3:
        this.drawShot3HerLean(ctx, t, herMouth);
        break;
      case 4:
        this.drawShot4DramaticPack(ctx, t, himMouth);
        break;
      case 5:
        this.drawShot5HerCloseUp(ctx, t, herMouth);
        break;
      case 6:
      default:
        this.drawShot6DoorwayExit(ctx, t, himMouth);
        break;
    }
    ctx.restore();

    // Subtle organic 35mm cinema film grain
    if (this.grainPattern) {
      ctx.save();
      const ox = (this.frameCount * 29) % 140;
      const oy = (this.frameCount * 53) % 140;
      ctx.globalAlpha = 0.25;
      ctx.translate(-ox, -oy);
      ctx.fillStyle = this.grainPattern;
      ctx.fillRect(ox, oy, CANVAS_W + 140, CANVAS_H + 140);
      ctx.restore();
    }

    // Moody 5:00 a.m. lens vignette
    const vig = ctx.createRadialGradient(
      CANVAS_W * 0.5,
      CANVAS_H * 0.45,
      195,
      CANVAS_W * 0.5,
      CANVAS_H * 0.5,
      585
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(0.76, 'rgba(5, 8, 15, 0.22)');
    vig.addColorStop(1, 'rgba(4, 6, 12, 0.62)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Subtle opening title card ("5:00 A.M. / THE PIVOT") fading out cleanly
    if (t < 1.8) {
      const a = 1 - smoothstep(1.1, 1.8, t);
      ctx.save();
      ctx.globalAlpha = a * 0.92;
      ctx.fillStyle = '#E8ECF4';
      ctx.font = '500 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('5:00 A.M.', CANVAS_W * 0.5, 86);
      ctx.font = '600 30px "Cormorant Garamond", Georgia, serif';
      ctx.fillText('THE PIVOT', CANVAS_W * 0.5, 118);
      ctx.restore();
    }

    // Crisp burned-in vertical social captions
    if (captionsOn && dialogue) {
      this.drawBurnedCaption(
        ctx,
        dialogue.speaker,
        dialogue.text,
        t - dialogue.start,
        dialogue.end - t
      );
    }

    // Optional TikTok / Reels / Shorts safe-zone framing guide
    if (safeZones) {
      this.drawSafeZoneOverlay(ctx);
    }

    // Whisper-subtle closing indie credit ("chessaos.com") on the final forehead-palm beat
    if (t > 32.7 && t < SHORT_DURATION - 0.15) {
      const creditIn = smoothstep(32.7, 33.35, t);
      const creditOut = 1 - smoothstep(SHORT_DURATION - 0.9, SHORT_DURATION - 0.2, t);
      const ca = Math.min(creditIn, creditOut) * 0.72;
      if (ca > 0.02) {
        ctx.save();
        ctx.globalAlpha = ca;
        drawChessaosEmblem(ctx, CANVAS_W * 0.5 - 52, 134, 15, 0.95);
        ctx.fillStyle = '#DCE4EA';
        ctx.font = '500 12px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(CHESSAOS_BRAND.domain, CANVAS_W * 0.5 - 38, 138);
        ctx.restore();
      }
    }

    // Subtle fade-in at 0:00 and serene fade-out at 0:34.5–0:35.4
    let fadeBlack = 0;
    if (t < 0.35) fadeBlack = 1 - t / 0.35;
    if (t > SHORT_DURATION - 0.85) {
      fadeBlack = Math.max(fadeBlack, (t - (SHORT_DURATION - 0.85)) / 0.85);
    }
    if (fadeBlack > 0.01) {
      ctx.fillStyle = `rgba(5, 7, 12, ${clamp(fadeBlack, 0, 1).toFixed(3)})`;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    }
  }

  /* --------------------------------------------------------------------------
   * SHOT 1 (0:00 – 0:04.2): Wide vertical kitchen establishing shot.
   * She stands behind him in the dim kitchen (hand on hip), staring down.
   * ------------------------------------------------------------------------ */
  private drawShot1Wide(ctx: CanvasRenderingContext2D, t: number, herMouth: number): void {
    const p = clamp(t / 4.2, 0, 1);
    const zoom = lerp(1.0, 1.03, p);

    ctx.save();
    ctx.translate(CANVAS_W * 0.5, CANVAS_H * 0.5);
    ctx.scale(zoom, zoom);
    ctx.translate(-CANVAS_W * 0.5, -CANVAS_H * 0.5);

    drawKitchenBackground(ctx, { time: t, laptopGlow: 1.0 });

    // HER standing behind him in the dim kitchen, staring down at him & his bag
    const blink = Math.abs(t - 2.3) < 0.11 ? 1 : 0;
    drawHerCharacter(ctx, {
      x: 344,
      y: 594,
      time: t,
      scale: 1.05,
      facing: -1,
      mouthOpen: herMouth,
      blink,
      eyebrowLift: 0.35,
      eyeLookDown: 0.85,
      handOnHip: true,
    });

    // Folding kitchen chair positioned properly behind the table
    drawFoldingChair(ctx, 118, 704, false, 1.04);

    // HIM seated behind the wooden table, deadpan in indoor sunglasses
    drawHimCharacter(ctx, {
      x: 146,
      y: 726,
      time: t,
      scale: 1.04,
      facing: 1,
      mouthOpen: 0,
      laptopGlow: 1.0,
      seated: true,
    });

    // Walnut wooden kitchen table in foreground (naturally occluding lower bodies!)
    drawWoodenTable(ctx, 648, 1.0);

    // Props resting on the wooden table
    drawCoffeeMug(ctx, 114, 695, t, 0.95);
    drawLaptopProp(ctx, 238, 684, 1.0, 1.02);
    drawBackpackProp(ctx, 396, 700, 0.0, 1.02);
    drawRolledChessBoard(ctx, 336, 718, -0.14, 0.96);

    ctx.restore();
  }

  /* --------------------------------------------------------------------------
   * SHOT 2 (0:04.2 – 0:09.0): Medium close-up over glowing laptop.
   * Laptop displays "TOTAL SIGN-UPS: 0" & "Poland: 0". He adjusts sunglasses.
   * ------------------------------------------------------------------------ */
  private drawShot2LaptopZero(ctx: CanvasRenderingContext2D, t: number, himMouth: number): void {
    const localT = t - 4.2;
    const zoom = lerp(1.0, 1.05, clamp(localT / 4.8, 0, 1));

    ctx.save();
    ctx.translate(CANVAS_W * 0.5, CANVAS_H * 0.45);
    ctx.scale(zoom, zoom);
    ctx.translate(-CANVAS_W * 0.5, -CANVAS_H * 0.45);

    drawKitchenBackground(ctx, { time: t, laptopGlow: 1.0, cameraShiftX: 40 });

    // HIM medium close-up, deadpan behind sunglasses, slowly adjusting them
    const glassesAdjust = smoothstep(1.25, 2.15, localT) * (1 - smoothstep(2.6, 3.65, localT));
    drawHimCharacter(ctx, {
      x: 245,
      y: 774,
      time: t,
      scale: 1.82,
      facing: 1,
      mouthOpen: himMouth,
      laptopGlow: 1.0,
      glassesAdjust,
      headTilt: 0.055,
      seated: true,
    });

    // Crisp elevated laptop analytics screen inset in lower foreground
    const scrX = 56;
    const scrY = 630;
    const scrW = 428;
    const scrH = 184;

    ctx.save();
    // Subtle Chessaos teal-cyan display aura spilling onto his hoodie & frame
    const scrHalo = ctx.createRadialGradient(270, 720, 20, 270, 720, 270);
    scrHalo.addColorStop(0, 'rgba(64, 214, 192, 0.24)');
    scrHalo.addColorStop(0.55, 'rgba(84, 174, 220, 0.12)');
    scrHalo.addColorStop(1, 'rgba(40, 120, 150, 0)');
    ctx.fillStyle = scrHalo;
    ctx.fillRect(0, 510, CANVAS_W, 420);

    // Brushed metallic laptop display bezel
    roundRectPath(ctx, scrX, scrY, scrW, scrH, 13);
    ctx.fillStyle = '#07090B';
    ctx.fill();
    ctx.strokeStyle = '#36444D';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Authentic Chessaos.com dark charcoal dashboard surface
    roundRectPath(ctx, scrX + 10, scrY + 10, scrW - 20, scrH - 20, 7);
    const uiGrad = ctx.createLinearGradient(scrX, scrY, scrX, scrY + scrH);
    uiGrad.addColorStop(0, '#121619');
    uiGrad.addColorStop(1, '#090B0D');
    ctx.fillStyle = uiGrad;
    ctx.fill();

    // Top browser bar with chessaos.com URL + crisp Chessaos wordmark & emblem
    ctx.fillStyle = '#171C20';
    ctx.fillRect(scrX + 10, scrY + 10, scrW - 20, 25);
    ctx.fillStyle = 'rgba(40, 201, 170, 0.14)';
    ctx.fillRect(scrX + 10, scrY + 34, scrW - 20, 1);

    drawChessaosEmblem(ctx, scrX + 24, scrY + 22.5, 13, 0.95);
    ctx.fillStyle = '#9BA7AE';
    ctx.font = '500 10.5px "JetBrains Mono", monospace';
    ctx.fillText('chessaos.com / live-signups', scrX + 36, scrY + 26);
    drawChessaosWordmark(ctx, scrX + scrW - 22, scrY + 26.5, 11.5, 'right');

    // Giant stark "0" sign-ups counter
    ctx.fillStyle = '#85939C';
    ctx.font = '600 10.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('TOTAL SIGN-UPS', scrX + 26, scrY + 62);

    ctx.fillStyle = '#F2F6F8';
    ctx.font = '600 74px "JetBrains Mono", monospace';
    ctx.fillText('0', scrX + 26, scrY + 140);

    // Subtle chaos-tile status tagline beneath the zero
    ctx.fillStyle = '#28C9AA';
    ctx.font = '500 9.5px "JetBrains Mono", monospace';
    ctx.fillText('16 TILES ARMED', scrX + 26, scrY + 158);

    // Flatline chart + Poland: 0 detail
    const gx = scrX + 144;
    const gy = scrY + 140;
    const chartW = 190;
    ctx.strokeStyle = 'rgba(139, 150, 158, 0.24)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(gx, gy - 68);
    ctx.lineTo(gx, gy);
    ctx.lineTo(gx + chartW, gy);
    ctx.stroke();

    // Dead flatline right along zero in Chessaos teal
    ctx.strokeStyle = CHESSAOS_BRAND.colors.teal;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(gx, gy - 2);
    ctx.lineTo(gx + chartW - 4, gy - 2);
    ctx.stroke();

    ctx.fillStyle = '#8E9CA5';
    ctx.font = '500 10.5px "JetBrains Mono", monospace';
    ctx.fillText('TODAY: 0  ·  ALL TIME: 0', gx + 8, scrY + 76);
    ctx.fillStyle = '#CFD8DE';
    ctx.fillText('POLAND (LAST VISIT): GONE', gx + 8, scrY + 98);

    // Miniature 2x2 Chessaos chaos-tile board preview tucked in right corner
    const mbX = scrX + scrW - 68;
    const mbY = scrY + 114;
    const tileS = 22;
    drawChaosTile(ctx, mbX, mbY, tileS, true, true, 0.92);
    drawChaosTile(ctx, mbX + tileS, mbY, tileS, false, false, 0.92);
    drawChaosTile(ctx, mbX, mbY + tileS, tileS, false, false, 0.92);
    drawChaosTile(ctx, mbX + tileS, mbY + tileS, tileS, true, true, 0.92);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1;
    ctx.strokeRect(mbX, mbY, tileS * 2, tileS * 2);

    // Subtle glass glare streak across display
    ctx.save();
    roundRectPath(ctx, scrX + 10, scrY + 10, scrW - 20, scrH - 20, 7);
    ctx.clip();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.beginPath();
    ctx.moveTo(scrX + 290, scrY);
    ctx.lineTo(scrX + 370, scrY);
    ctx.lineTo(scrX + 270, scrY + scrH);
    ctx.lineTo(scrX + 190, scrY + scrH);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.restore();
    ctx.restore();
  }

  /* --------------------------------------------------------------------------
   * SHOT 3 (0:09.0 – 0:13.6): Medium shot on HER leaning in slightly,
   * genuinely confused, glancing down at the half-packed bag & vinyl board.
   * ------------------------------------------------------------------------ */
  private drawShot3HerLean(ctx: CanvasRenderingContext2D, t: number, herMouth: number): void {
    const localT = t - 9.0;
    const lean = easeInOutCubic(clamp(localT / 1.4, 0, 1));
    const blink = Math.abs(localT - 2.1) < 0.1 ? 1 : 0;

    ctx.save();
    drawKitchenBackground(ctx, { time: t, laptopGlow: 0.72, cameraShiftX: -50 });

    drawHerCharacter(ctx, {
      x: 282,
      y: 740,
      time: t,
      scale: 1.56,
      facing: -1,
      mouthOpen: herMouth,
      blink,
      eyebrowLift: 0.55,
      eyeLookDown: lerp(0.35, 1.0, lean),
      leanForward: lean,
      handOnHip: true,
    });

    // Lower edge of walnut table with half-packed bag & rolled vinyl chess board
    drawWoodenTable(ctx, 792, 0.7);
    drawBackpackProp(ctx, 180, 845, 0.0, 1.18);
    drawRolledChessBoard(ctx, 326, 862, -0.1, 1.15);

    ctx.restore();
  }

  /* --------------------------------------------------------------------------
   * SHOT 4 (0:13.6 – 0:21.8): Dramatic action shot on HIM!
   * Articulated hand physically closes laptop (CLICK!), zips backpack, and
   * slings the travel chess clock over his black hoodie shoulder!
   * ------------------------------------------------------------------------ */
  private drawShot4DramaticPack(ctx: CanvasRenderingContext2D, t: number, himMouth: number): void {
    const localT = t - 13.6;
    const laptopOpen = 1 - easeInOutCubic(clamp((localT - 0.25) / 1.1, 0, 1));
    const zipProgress = easeInOutCubic(clamp((localT - 2.0) / 1.8, 0, 1));
    const clockSling = easeOutCubic(clamp((localT - 4.1) / 1.3, 0, 1));
    const boardGrab = easeOutCubic(clamp((localT - 5.4) / 0.9, 0, 1));

    const zoom = lerp(1.0, 1.08, clamp(localT / 8.2, 0, 1));

    // Compute realistic articulated hand target so he physically pushes the laptop lid & pulls zipper!
    let reachTable: { x: number; y: number } | null = null;
    if (localT >= 0.1 && localT <= 1.65) {
      // Pressing laptop lid down cleanly
      const closeP = clamp((localT - 0.25) / 1.1, 0, 1);
      reachTable = {
        x: lerp(52, 42, closeP),
        y: lerp(-94, -44, closeP),
      };
    } else if (localT >= 1.85 && localT <= 4.0) {
      // Sliding backpack zipper cleanly across the top arc
      const zp = clamp((localT - 2.0) / 1.8, 0, 1);
      reachTable = {
        x: lerp(96, 134, zp),
        y: lerp(-76, -68, zp),
      };
    }

    ctx.save();
    ctx.translate(CANVAS_W * 0.5, CANVAS_H * 0.52);
    ctx.scale(zoom, zoom);
    ctx.translate(-CANVAS_W * 0.5, -CANVAS_H * 0.52);

    drawKitchenBackground(ctx, { time: t, laptopGlow: laptopOpen });

    drawHimCharacter(ctx, {
      x: 204,
      y: 744,
      time: t,
      scale: 1.48,
      facing: 1,
      mouthOpen: himMouth,
      laptopGlow: laptopOpen,
      reachTable,
      hasChessClock: clockSling > 0.55,
      hasRolledBoard: boardGrab > 0.65,
      seated: true,
    });

    // Foreground wooden tabletop
    drawWoodenTable(ctx, 682, laptopOpen);
    drawCoffeeMug(ctx, 84, 728, t, 1.05);
    drawLaptopProp(ctx, 212, 718, laptopOpen, 1.16);
    drawBackpackProp(ctx, 396, 738, zipProgress, 1.15);

    if (boardGrab <= 0.65) {
      drawRolledChessBoard(
        ctx,
        lerp(336, 265, boardGrab),
        lerp(752, 645, boardGrab),
        lerp(-0.1, -0.35, boardGrab),
        1.1
      );
    }

    if (clockSling <= 0.55) {
      drawTravelChessClock(
        ctx,
        lerp(454, 290, clockSling),
        lerp(748, 560, clockSling),
        lerp(0, 0.3, clockSling),
        1.0
      );
    }

    // Crisp subtle visual impact lines on the dramatic laptop CLICK
    if (localT > 1.3 && localT < 1.65) {
      const a = 1 - (localT - 1.3) / 0.35;
      ctx.strokeStyle = `rgba(218, 232, 248, ${(a * 0.65).toFixed(3)})`;
      ctx.lineWidth = 2;
      for (const ang of [-2.4, -1.6, -0.8]) {
        ctx.beginPath();
        ctx.moveTo(212 + Math.cos(ang) * 28, 712 + Math.sin(ang) * 28);
        ctx.lineTo(212 + Math.cos(ang) * 44, 712 + Math.sin(ang) * 44);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  /* --------------------------------------------------------------------------
   * SHOT 5 (0:21.8 – 0:26.5): Tight portrait close-up on HER face.
   * Soft blue window bokeh, pure disbelief mixed with 5:00 a.m. exhaustion.
   * ------------------------------------------------------------------------ */
  private drawShot5HerCloseUp(ctx: CanvasRenderingContext2D, t: number, herMouth: number): void {
    const localT = t - 21.8;
    const slowPush = lerp(1.0, 1.075, clamp(localT / 4.7, 0, 1));
    const breath = Math.sin(t * 1.6) * 3;
    const slowBlink =
      Math.abs(localT - 1.6) < 0.14
        ? 1
        : Math.abs(localT - 3.9) < 0.14
          ? 1
          : 0.22;

    ctx.save();
    ctx.translate(CANVAS_W * 0.5, CANVAS_H * 0.44);
    ctx.scale(slowPush, slowPush);
    ctx.translate(-CANVAS_W * 0.5, -CANVAS_H * 0.44);

    // Shallow depth-of-field atmospheric pre-dawn blue backdrop
    const bgGrad = ctx.createRadialGradient(125, 250, 20, 270, 440, 560);
    bgGrad.addColorStop(0, '#31568C');
    bgGrad.addColorStop(0.42, '#14233B');
    bgGrad.addColorStop(1, '#070C15');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Soft cinema bokeh circles from pre-dawn window & stove clock
    const bokehs: [number, number, number, string][] = [
      [84, 210, 54, 'rgba(136, 188, 248, 0.12)'],
      [148, 290, 38, 'rgba(154, 204, 255, 0.1)'],
      [440, 540, 44, 'rgba(106, 235, 195, 0.08)'], // blurred 5:00 stove LED bokeh!
      [460, 220, 62, 'rgba(84, 134, 202, 0.09)'],
    ];
    for (const [bx, by, br, col] of bokehs) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }

    // Blurred window pane mullions
    ctx.fillStyle = 'rgba(8, 14, 26, 0.35)';
    ctx.fillRect(0, 320, CANVAS_W, 24);
    ctx.fillRect(156, 0, 22, 600);

    // Shoulders framing the portrait: ribbed white tank + open maroon knit cardigan
    ctx.save();
    ctx.translate(274, 712 + breath);
    const cardGrad = ctx.createLinearGradient(-190, -100, 190, 260);
    cardGrad.addColorStop(0, '#842C3F');
    cardGrad.addColorStop(0.55, '#5D1E2C');
    cardGrad.addColorStop(1, '#371019');
    ctx.fillStyle = cardGrad;
    ctx.beginPath();
    ctx.moveTo(-178, 280);
    ctx.quadraticCurveTo(-172, -40, -90, -106);
    ctx.lineTo(90, -106);
    ctx.quadraticCurveTo(172, -40, 178, 280);
    ctx.closePath();
    ctx.fill();

    // Knit vertical texture ribs on cardigan shoulders
    ctx.strokeStyle = 'rgba(26, 7, 13, 0.34)';
    ctx.lineWidth = 3;
    for (const rx of [-140, -116, -94, 94, 116, 140]) {
      ctx.beginPath();
      ctx.moveTo(rx, -78);
      ctx.lineTo(rx * 1.06, 260);
      ctx.stroke();
    }

    // White tank top center scoop
    ctx.fillStyle = '#CFD9E6';
    ctx.beginPath();
    ctx.moveTo(-76, -104);
    ctx.quadraticCurveTo(0, -14, 76, -104);
    ctx.lineTo(96, 280);
    ctx.lineTo(-96, 280);
    ctx.closePath();
    ctx.fill();

    // Neck & collarbone
    ctx.fillStyle = '#D1A38D';
    ctx.beginPath();
    ctx.moveTo(-66, -108);
    ctx.quadraticCurveTo(0, -24, 66, -108);
    ctx.lineTo(44, -172);
    ctx.lineTo(-44, -172);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // High-detail close-up portrait of HER face
    drawHerHead(ctx, {
      x: 274,
      y: 432 + breath * 0.65,
      scale: 3.45,
      facing: -1,
      mouthOpen: herMouth,
      blink: slowBlink,
      eyebrowLift: -0.48,
      eyeLookDown: 0.14,
    });

    ctx.restore();
  }

  /* --------------------------------------------------------------------------
   * SHOT 6 (0:26.5 – 0:35.4): FIXED SPATIAL STAGING!
   * Wooden table sits on the left-center foreground (x: 16..348), leaving an
   * open kitchen floor walkway on the right to the front doorway (x: 424..528).
   * HIM stands up BEHIND the table on the floor, grabs the folding chair off
   * the floor, walks BEHIND the table onto the open floor walkway, pauses at
   * the doorway, delivers his line, clicks the front door shut!
   * ------------------------------------------------------------------------ */
  private drawShot6DoorwayExit(ctx: CanvasRenderingContext2D, t: number, himMouth: number): void {
    const localT = t - 26.5;

    // 0.0 – 0.65s: Stands up cleanly behind the wooden table on the kitchen floor
    // 0.65 – 1.15s: Folds & lifts the folding chair off the floor
    // 1.15 – 2.55s: Walks BEHIND the table along the floor walkway to the right doorway
    // 2.55 – 5.95s: Pauses motionless in doorway, turns head back for Sicilian Defense line
    // 5.95 – 6.32s: Steps out into hall & front door swings shut with a crisp CLICK
    // 6.32 – 8.9s: She stares at the empty chair spot & slowly puts hand on forehead
    const standP = easeInOutCubic(clamp(localT / 0.68, 0, 1));
    const grabChairP = easeInOutCubic(clamp((localT - 0.62) / 0.5, 0, 1));
    const walkP = easeInOutCubic(clamp((localT - 1.12) / 1.42, 0, 1));
    const exitStep = smoothstep(5.9, 6.28, localT);
    const doorOpen =
      smoothstep(2.05, 2.5, localT) * (1 - smoothstep(6.02, 6.34, localT));
    const foreheadPalm = easeInOutCubic(clamp((localT - 6.85) / 1.2, 0, 1));

    drawKitchenBackground(ctx, {
      time: t,
      laptopGlow: 0,
      showDoorway: true,
      doorOpenAmount: doorOpen,
    });

    // LAYER 1 (FLOOR BEHIND TABLE): HER standing on the kitchen floor watching him walk past
    const herFacing: 1 | -1 = localT < 6.25 ? 1 : -1;
    const eyeDownAtEmptyChair = smoothstep(6.35, 6.95, localT);
    const blink = Math.abs(localT - 6.65) < 0.14 ? 1 : 0;

    drawHerCharacter(ctx, {
      x: 244,
      y: 598,
      time: t,
      scale: 0.98,
      facing: herFacing,
      mouthOpen: 0,
      blink,
      eyebrowLift: foreheadPalm > 0.2 ? -0.52 : 0.15,
      eyeLookDown: eyeDownAtEmptyChair,
      handOnHip: foreheadPalm < 0.08,
      foreheadPalm,
    });

    // LAYER 2 (FLOOR BEHIND TABLE): Folding chair before he lifts it, OR empty floor spot after!
    if (grabChairP < 0.6) {
      drawFoldingChair(ctx, 108, 704, false, 0.98);
    } else {
      // Subtle empty-chair indentation / shadow spot on the floor beside the table
      ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
      ctx.beginPath();
      ctx.ellipse(108, 764, 30, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // LAYER 3 (FLOOR BEHIND TABLE -> OPEN RIGHT WALKWAY):
    // HIM is drawn BEFORE drawWoodenTable so his legs stay physically BEHIND the table
    // while passing behind it, then emerge cleanly on the open kitchen floor to the right!
    if (exitStep < 0.98) {
      // Seated at x=126 behind table -> steps back slightly on floor -> walks across floor behind table -> doorway at x=456!
      const himX = lerp(126, 456, walkP) + exitStep * 68;
      // Grounded Y stays on the kitchen floor plane (never climbing onto tabletop!):
      // Seated hip height y=698 -> standing on floor behind table y=658 -> slightly deeper toward back doorway y=586!
      const himY = lerp(698, 658, standP) - walkP * 68;
      const himScale = lerp(0.98, 0.88, walkP);
      const isWalking = localT > 1.12 && localT < 2.55;
      const walkCycle = isWalking ? (localT - 1.12) * 8.6 : 0;
      const facingAtDoor: 1 | -1 = localT > 2.65 && localT < 5.9 ? -1 : 1;

      ctx.save();
      ctx.globalAlpha = 1 - exitStep;
      drawHimCharacter(ctx, {
        x: himX,
        y: himY,
        time: t,
        scale: himScale,
        facing: facingAtDoor,
        mouthOpen: himMouth,
        laptopGlow: 0,
        hasBackpack: true,
        hasChessClock: true,
        hasRolledBoard: true,
        carryingChair: grabChairP >= 0.6,
        walkCycle,
        seated: standP < 0.3,
      });
      ctx.restore();
    }

    // LAYER 4 (FOREGROUND): Wooden table occupying left-center (x: 16..344),
    // occluding characters behind it & leaving x: 365..530 completely open walkway to the front door!
    drawWoodenTable(ctx, 680, 0, { left: 16, right: 344, depth: 108 });
    drawCoffeeMug(ctx, 98, 720, t, 0.9);
    drawLaptopProp(ctx, 212, 712, 0.0, 0.96);

    // Subtle acoustic "CLICK" door-latch visual beat at 6.32s
    if (localT > 6.28 && localT < 6.85) {
      const p = (localT - 6.28) / 0.57;
      ctx.strokeStyle = `rgba(176, 206, 242, ${((1 - p) * 0.48).toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(438, 414, 8 + p * 34, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  /* --------------------------------------------------------------------------
   * Burned-in Social-Ready Vertical Subtitles
   * ------------------------------------------------------------------------ */
  private drawBurnedCaption(
    ctx: CanvasRenderingContext2D,
    speaker: 'HER' | 'HIM',
    text: string,
    elapsed: number,
    remaining: number
  ): void {
    const fadeIn = clamp(elapsed / 0.16, 0, 1);
    const fadeOut = clamp(remaining / 0.18, 0, 1);
    const alpha = Math.min(fadeIn, fadeOut);

    ctx.save();
    ctx.globalAlpha = alpha;

    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    const maxW = 428;
    const words = text.split(' ');
    const lines: string[] = [];
    let current = '';
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > maxW && current) {
        lines.push(current);
        current = word;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);

    const lineH = 29;
    const padX = 18;
    const padY = 12;
    const boxW = Math.min(
      468,
      Math.max(...lines.map((l) => ctx.measureText(l).width)) + padX * 2
    );
    const boxH = lines.length * lineH + padY * 2 + 18;
    const boxX = (CANVAS_W - boxW) * 0.5;
    const boxY = 796 - boxH * 0.2;

    roundRectPath(ctx, boxX, boxY, boxW, boxH, 10);
    ctx.fillStyle = 'rgba(7, 10, 16, 0.8)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.fillStyle = speaker === 'HER' ? '#E8A5B2' : '#8FD8FA';
    ctx.fillText(speaker, CANVAS_W * 0.5, boxY + 19);

    ctx.font = '600 21px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#F5F3EE';
    lines.forEach((line, idx) => {
      ctx.fillText(line, CANVAS_W * 0.5, boxY + 44 + idx * lineH);
    });

    ctx.restore();
  }

  private drawSafeZoneOverlay(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.strokeStyle = 'rgba(229, 169, 76, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([5, 5]);
    ctx.strokeRect(26, 118, CANVAS_W - 110, CANVAS_H - 310);
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(229, 169, 76, 0.85)';
    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.fillText('9:16 SOCIAL SAFE ZONE (REELS / TIKTOK / SHORTS)', 34, 110);
    ctx.fillText('RIGHT UI ICONS', CANVAS_W - 96, 520);
    ctx.fillText('BOTTOM CAPTION UI ZONE', 34, CANVAS_H - 172);
    ctx.restore();
  }
}
