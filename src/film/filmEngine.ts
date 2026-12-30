import { clamp, mulberry32 } from './math';
import { drawAct1Dusk } from './scenes/act1Dusk';
import { drawAct2Stairs } from './scenes/act2Stairs';
import { drawAct3Ignition } from './scenes/act3Ignition';
import { drawAct4Squall } from './scenes/act4Squall';
import { drawAct5Crossing } from './scenes/act5Crossing';
import { drawAct6Dawn } from './scenes/act6Dawn';
import {
  FILM_DURATION,
  getActForTime,
  type RenderContextInfo,
} from './types';

export interface RenderFrameParams {
  time: number;
  width: number;
  height: number;
  pointerX: number;
  pointerY: number;
  holdIntensity: number;
  codeLens: boolean;
  showActCards: boolean;
  audioSpectrum?: Uint8Array;
}

export class FilmEngine {
  private grainCanvas: HTMLCanvasElement | null = null;
  private grainPattern: CanvasPattern | null = null;
  private frameCounter = 0;

  private ensureGrainTexture(ctx: CanvasRenderingContext2D): void {
    if (this.grainCanvas) return;
    const size = 160;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const gctx = c.getContext('2d');
    if (!gctx) return;
    const img = gctx.createImageData(size, size);
    const rng = mulberry32(9001);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.floor(rng() * 255);
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 20;
    }
    gctx.putImageData(img, 0, 0);
    this.grainCanvas = c;
    this.grainPattern = ctx.createPattern(c, 'repeat');
  }

  public render(ctx: CanvasRenderingContext2D, params: RenderFrameParams): void {
    const {
      time,
      width,
      height,
      pointerX,
      pointerY,
      holdIntensity,
      codeLens,
      showActCards,
      audioSpectrum,
    } = params;

    if (width <= 0 || height <= 0) return;

    this.frameCounter++;
    this.ensureGrainTexture(ctx);

    const clampedTime = clamp(time, 0, FILM_DURATION);
    const act = getActForTime(clampedTime);
    const actDuration = Math.max(0.001, act.end - act.start);
    const actTime = clamp(clampedTime - act.start, 0, actDuration);
    const actProgress = clamp(actTime / actDuration, 0, 1);

    const info: RenderContextInfo = {
      width,
      height,
      time: clampedTime,
      actTime,
      actProgress,
      act,
      pointerX,
      pointerY,
      holdIntensity,
      codeLens,
      audioSpectrum,
    };

    // 1. Render active procedural act
    ctx.save();
    switch (act.id) {
      case 1:
        drawAct1Dusk(ctx, info);
        break;
      case 2:
        drawAct2Stairs(ctx, info);
        break;
      case 3:
        drawAct3Ignition(ctx, info);
        break;
      case 4:
        drawAct4Squall(ctx, info);
        break;
      case 5:
        drawAct5Crossing(ctx, info);
        break;
      case 6:
      default:
        drawAct6Dawn(ctx, info);
        break;
    }
    ctx.restore();

    // 2. Subtle organic 35mm film grain
    if (this.grainPattern) {
      ctx.save();
      const ox = (this.frameCounter * 37) % 160;
      const oy = (this.frameCounter * 61) % 160;
      ctx.globalAlpha = 0.32;
      ctx.translate(-ox, -oy);
      ctx.fillStyle = this.grainPattern;
      ctx.fillRect(ox, oy, width + 160, height + 160);
      ctx.restore();
    }

    // 3. Soft anamorphic edge vignette
    const vig = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      Math.min(width, height) * 0.36,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.72
    );
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(0.75, 'rgba(5, 6, 10, 0.22)');
    vig.addColorStop(1, 'rgba(4, 5, 8, 0.62)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);

    // 4. Optional subtle act opening title card (fades gently in upper-left at start of each act)
    if (showActCards && actTime > 0.6 && actTime < 3.6) {
      const fadeIn = clamp((actTime - 0.6) / 0.7, 0, 1);
      const fadeOut = clamp((3.6 - actTime) / 0.85, 0, 1);
      const alpha = Math.min(fadeIn, fadeOut) * 0.86;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#F2EFE9';
      ctx.font = '500 13px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`Act ${act.roman}`, 32, 42);
      ctx.font = '400 italic 22px "Cormorant Garamond", Georgia, serif';
      ctx.fillText(act.title, 32, 68);
      ctx.restore();
    }

    // 5. Optional Code Lens cinematography grid & live audio spectrum
    if (codeLens) {
      this.drawCodeLensOverlay(ctx, info);
    }

    // 6. Smooth dip-to-black transitions between acts and at start/end of film
    let blackAlpha = 0;
    const fadeDur = 0.85;
    if (actTime < fadeDur) {
      blackAlpha = Math.max(blackAlpha, 1 - actTime / fadeDur);
    }
    const remaining = act.end - clampedTime;
    if (remaining < fadeDur) {
      blackAlpha = Math.max(blackAlpha, 1 - remaining / fadeDur);
    }
    // Longer serene fade-out at the very end of the film
    if (clampedTime > FILM_DURATION - 2.2) {
      blackAlpha = Math.max(
        blackAlpha,
        clamp((clampedTime - (FILM_DURATION - 2.2)) / 2.2, 0, 1)
      );
    }
    if (blackAlpha > 0.005) {
      ctx.fillStyle = `rgba(7, 8, 11, ${clamp(blackAlpha, 0, 1).toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);
    }
  }

  private drawCodeLensOverlay(
    ctx: CanvasRenderingContext2D,
    info: RenderContextInfo
  ): void {
    const { width: w, height: h, act, audioSpectrum } = info;
    ctx.save();

    // Rule-of-thirds composition hairlines
    ctx.strokeStyle = 'rgba(229, 169, 76, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(w / 3, 0);
    ctx.lineTo(w / 3, h);
    ctx.moveTo((w * 2) / 3, 0);
    ctx.lineTo((w * 2) / 3, h);
    ctx.moveTo(0, h / 3);
    ctx.lineTo(w, h / 3);
    ctx.moveTo(0, (h * 2) / 3);
    ctx.lineTo(w, (h * 2) / 3);
    ctx.stroke();

    // Corner anamorphic safe-area brackets
    const m = 18;
    const b = 16;
    ctx.strokeStyle = 'rgba(229, 169, 76, 0.55)';
    ctx.lineWidth = 1.25;
    const drawCorner = (x: number, y: number, dx: number, dy: number) => {
      ctx.beginPath();
      ctx.moveTo(x + dx * b, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y + dy * b);
      ctx.stroke();
    };
    drawCorner(m, m, 1, 1);
    drawCorner(w - m, m, -1, 1);
    drawCorner(m, h - m, 1, -1);
    drawCorner(w - m, h - m, -1, -1);

    // Live Web Audio harmonic spectrum visualizer in bottom-right corner
    if (audioSpectrum && audioSpectrum.length > 0) {
      const bars = 28;
      const barW = 4;
      const gap = 2;
      const totalW = bars * (barW + gap);
      const startX = w - m - totalW - 8;
      const baseY = h - m - 10;

      ctx.fillStyle = 'rgba(229, 169, 76, 0.72)';
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.fillText('LIVE WEB AUDIO SYNTH', startX, baseY - 36);

      for (let i = 0; i < bars; i++) {
        const val = audioSpectrum[i] / 255;
        const bh = Math.max(2, val * 28);
        ctx.fillStyle = `rgba(229, 169, 76, ${(0.35 + val * 0.6).toFixed(2)})`;
        ctx.fillRect(startX + i * (barW + gap), baseY - bh, barW, bh);
      }
    }

    // Bottom-left active procedural act metadata
    ctx.fillStyle = 'rgba(242, 239, 233, 0.8)';
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillText(
      `ACT ${act.roman} · 2.39:1 CANVAS 2D · 100% CODE-GENERATED`,
      m + 8,
      h - m - 10
    );

    ctx.restore();
  }
}
