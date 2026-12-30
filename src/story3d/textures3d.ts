import * as THREE from 'three';
import {
  CHESSAOS_BRAND,
  drawChaosTile,
  drawChessaosEmblem,
  drawChessaosWordmark,
} from '../story/chessaosBrand';
import { mulberry32, roundRectPath } from '../story/math';

export interface ProceduralTexturePack {
  walnutAlbedo: THREE.CanvasTexture;
  walnutRoughness: THREE.CanvasTexture;
  subwayTileAlbedo: THREE.CanvasTexture;
  floorTileAlbedo: THREE.CanvasTexture;
  windowSky: THREE.CanvasTexture;
  chessaosScreen: THREE.CanvasTexture;
  rolledBoard: THREE.CanvasTexture;
  mugWrap: THREE.CanvasTexture;
  microwaveClockOn: THREE.CanvasTexture;
  microwaveClockOff: THREE.CanvasTexture;
  knitCardigan: THREE.CanvasTexture;
  denim: THREE.CanvasTexture;
  hoodieFleece: THREE.CanvasTexture;
  dispose: () => void;
}

function finalizeColorTex(
  canvas: HTMLCanvasElement,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

function finalizeDataTex(
  canvas: HTMLCanvasElement,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = maxAniso;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

function makeWalnutTextures(maxAniso: number): {
  albedo: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const rc = document.createElement('canvas');
  rc.width = w;
  rc.height = h;
  const rctx = rc.getContext('2d')!;

  ctx.fillStyle = '#4B3123';
  ctx.fillRect(0, 0, w, h);
  rctx.fillStyle = '#8C8C8C';
  rctx.fillRect(0, 0, w, h);

  const rng = mulberry32(3141);
  // Subtle wood planks
  for (let p = 0; p < 6; p++) {
    const py = (p / 6) * h;
    const ph = h / 6;
    const shade = Math.floor((rng() - 0.5) * 18);
    ctx.fillStyle = `rgb(${74 + shade}, ${49 + Math.floor(shade * 0.7)}, ${34 + Math.floor(shade * 0.5)})`;
    ctx.fillRect(0, py, w, ph);
    ctx.fillStyle = 'rgba(18, 10, 6, 0.45)';
    ctx.fillRect(0, py, w, 2);
  }

  // Organic walnut grain lines
  for (let i = 0; i < 140; i++) {
    const y = rng() * h;
    const amp = 2 + rng() * 6;
    const freq = 0.01 + rng() * 0.02;
    const phase = rng() * Math.PI * 2;
    const dark = rng() > 0.3;
    ctx.strokeStyle = dark
      ? `rgba(22, 12, 7, ${(0.12 + rng() * 0.22).toFixed(2)})`
      : `rgba(116, 78, 52, ${(0.08 + rng() * 0.14).toFixed(2)})`;
    ctx.lineWidth = 0.8 + rng() * 2.2;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 16) {
      const yy = y + Math.sin(x * freq + phase) * amp;
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();

    rctx.strokeStyle = dark ? 'rgba(165, 165, 165, 0.24)' : 'rgba(95, 95, 95, 0.22)';
    rctx.lineWidth = 1.6;
    rctx.stroke();
  }

  return {
    albedo: finalizeColorTex(c, maxAniso, 1, 1),
    roughness: finalizeDataTex(rc, maxAniso, 1, 1),
  };
}

function makeSubwayTileTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#182433';
  ctx.fillRect(0, 0, 512, 512);

  const cols = 4;
  const rows = 8;
  const tw = 512 / cols;
  const th = 512 / rows;
  const rng = mulberry32(9021);

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : tw * 0.5;
    for (let col = -1; col <= cols; col++) {
      const x = col * tw + offset;
      const y = r * th;
      const v = Math.floor((rng() - 0.5) * 10);
      ctx.fillStyle = `rgb(${29 + v}, ${43 + v}, ${62 + v})`;
      ctx.fillRect(x + 3, y + 3, tw - 6, th - 6);
      // Soft top-bevel highlight on glazed ceramic
      ctx.fillStyle = 'rgba(160, 200, 240, 0.08)';
      ctx.fillRect(x + 3, y + 3, tw - 6, 4);
    }
  }
  return finalizeColorTex(c, maxAniso, 3.2, 1.3);
}

function makeFloorTileTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0D131C';
  ctx.fillRect(0, 0, 512, 512);

  const tiles = 4;
  const s = 512 / tiles;
  const rng = mulberry32(7712);
  for (let r = 0; r < tiles; r++) {
    for (let col = 0; col < tiles; col++) {
      const isAlt = (r + col) % 2 === 0;
      const jitter = Math.floor((rng() - 0.5) * 8);
      const base = isAlt ? 26 : 20;
      ctx.fillStyle = `rgb(${base + jitter}, ${base + 7 + jitter}, ${base + 16 + jitter})`;
      ctx.fillRect(col * s + 3, r * s + 3, s - 6, s - 6);
    }
  }
  return finalizeColorTex(c, maxAniso, 4, 4);
}

function makeWindowSkyTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 768;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 768);
  grad.addColorStop(0, '#0C1A35');
  grad.addColorStop(0.45, '#1D3E72');
  grad.addColorStop(0.8, '#3B6DA6');
  grad.addColorStop(1, '#6898C8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 768);

  // Soft pre-dawn cloud wisps
  ctx.fillStyle = 'rgba(170, 210, 248, 0.16)';
  ctx.beginPath();
  ctx.ellipse(150, 310, 140, 24, 0, 0, Math.PI * 2);
  ctx.ellipse(380, 250, 120, 20, 0, 0, Math.PI * 2);
  ctx.ellipse(270, 410, 180, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Distant apartment silhouettes across the street
  ctx.fillStyle = '#0B1629';
  ctx.fillRect(0, 515, 165, 253);
  ctx.fillRect(182, 558, 138, 210);
  ctx.fillRect(334, 492, 178, 276);

  // Two lonely warm 5:00 a.m. apartment lights
  ctx.fillStyle = 'rgba(248, 206, 134, 0.72)';
  ctx.fillRect(46, 566, 22, 32);
  ctx.fillRect(388, 540, 20, 30);
  ctx.fillStyle = 'rgba(160, 212, 248, 0.34)';
  ctx.fillRect(228, 608, 18, 26);

  return finalizeColorTex(c, maxAniso);
}

/**
 * High-resolution Chessaos.com live-signups dashboard mapped onto the 3D laptop LCD.
 */
function makeChessaosScreenTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 640;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#121619');
  bg.addColorStop(1, '#080A0C');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Top browser/app bar
  ctx.fillStyle = '#181E23';
  ctx.fillRect(0, 0, w, 74);
  ctx.fillStyle = 'rgba(40, 201, 170, 0.22)';
  ctx.fillRect(0, 73, w, 2);

  // Traffic dots
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i === 0 ? '#505B63' : '#384148';
    ctx.beginPath();
    ctx.arc(32 + i * 24, 37, 6.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // URL pill
  roundRectPath(ctx, 118, 17, 500, 40, 8);
  ctx.fillStyle = '#0D1114';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  drawChessaosEmblem(ctx, 144, 37, 24, 0.95);
  ctx.fillStyle = '#B8C4CC';
  ctx.font = '500 22px "JetBrains Mono", monospace';
  ctx.fillText('chessaos.com / live-signups', 168, 45);

  // Right Chessaos wordmark
  drawChessaosWordmark(ctx, w - 34, 46, 30, 'right');

  // Left hero counter card
  roundRectPath(ctx, 42, 112, 330, 478, 18);
  ctx.fillStyle = '#101418';
  ctx.fill();
  ctx.strokeStyle = 'rgba(40, 201, 170, 0.22)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#8A98A2';
  ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('TOTAL SIGN-UPS', 76, 172);

  ctx.fillStyle = '#F6FAFC';
  ctx.font = '700 248px "JetBrains Mono", monospace';
  ctx.fillText('0', 84, 434);

  ctx.fillStyle = CHESSAOS_BRAND.colors.teal;
  ctx.font = '600 21px "JetBrains Mono", monospace';
  ctx.fillText('16 TILES ARMED · 0 ONLINE', 64, 526);

  // Right analytics panel
  roundRectPath(ctx, 400, 112, 582, 478, 18);
  ctx.fillStyle = '#0E1215';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#8E9CA5';
  ctx.font = '500 22px "JetBrains Mono", monospace';
  ctx.fillText('TODAY: 0    ·    ALL TIME: 0', 436, 172);

  ctx.fillStyle = '#DCE5EB';
  ctx.font = '600 24px "JetBrains Mono", monospace';
  ctx.fillText('POLAND (LAST VISIT): GONE', 436, 222);

  // Dead flatline chart
  const gx = 436;
  const gy = 430;
  const gw = 335;
  ctx.strokeStyle = 'rgba(139, 150, 158, 0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(gx, 275);
  ctx.lineTo(gx, gy);
  ctx.lineTo(gx + gw, gy);
  ctx.stroke();

  ctx.strokeStyle = CHESSAOS_BRAND.colors.teal;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(gx, gy - 4);
  ctx.lineTo(gx + gw - 6, gy - 4);
  ctx.stroke();

  // Miniature 3x3 monochrome Chessaos chaos-tile preview
  const bx = 796;
  const by = 278;
  const ts = 52;
  for (let r = 0; r < 3; r++) {
    for (let col = 0; col < 3; col++) {
      const armed = (r === 0 && col === 0) || (r === 1 && col === 1) || (r === 2 && col === 0) || (r === 1 && col === 2);
      drawChaosTile(ctx, bx + col * ts, by + r * ts, ts, (r + col) % 2 === 0, armed, 0.96);
    }
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 2;
  ctx.strokeRect(bx, by, ts * 3, ts * 3);

  ctx.fillStyle = '#7E8D96';
  ctx.font = '500 18px "JetBrains Mono", monospace';
  ctx.fillText('CHAOS TILES', bx + 16, by + ts * 3 + 32);

  return finalizeColorTex(c, maxAniso);
}

function makeRolledBoardTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const cells = 8;
  const sq = w / cells;
  for (let r = 0; r < cells; r++) {
    for (let col = 0; col < cells; col++) {
      const isLight = (r + col) % 2 === 0;
      const armed =
        (r === 1 && col === 2) ||
        (r === 2 && col === 5) ||
        (r === 4 && col === 1) ||
        (r === 5 && col === 4) ||
        (r === 6 && col === 6) ||
        (r === 3 && col === 3);
      drawChaosTile(ctx, col * sq, r * sq, sq, isLight, armed, 1);
    }
  }
  return finalizeColorTex(c, maxAniso);
}

function makeMugTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#B9C4D0');
  g.addColorStop(1, '#7D8B9D');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Subtle printed Chessaos knight-in-diamond emblem on the mug front
  drawChessaosEmblem(ctx, w * 0.5, h * 0.52, 72, 0.52);
  return finalizeColorTex(c, maxAniso);
}

function makeMicrowaveClockTexture(colonOn: boolean, maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#050C10';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#5EECC2';
  ctx.font = '700 74px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(colonOn ? '5:00' : '5 00', 128, 68);
  return finalizeColorTex(c, maxAniso);
}

function makeKnitCardiganTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#6E2032';
  ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 8) {
    ctx.fillStyle = x % 16 === 0 ? 'rgba(28, 6, 12, 0.36)' : 'rgba(176, 68, 92, 0.16)';
    ctx.fillRect(x, 0, 4, 256);
    for (let y = 0; y < 256; y += 10) {
      ctx.fillStyle = 'rgba(22, 5, 10, 0.18)';
      ctx.fillRect(x + 1, y, 2, 4);
    }
  }
  return finalizeColorTex(c, maxAniso, 2.5, 2.5);
}

function makeDenimTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#2B446A';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(154, 188, 232, 0.12)';
  ctx.lineWidth = 1;
  for (let i = -256; i < 512; i += 6) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 256, 256);
    ctx.stroke();
  }
  return finalizeColorTex(c, maxAniso, 2, 2);
}

function makeHoodieFleeceTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#181C24';
  ctx.fillRect(0, 0, 256, 256);
  const rng = mulberry32(4242);
  for (let i = 0; i < 2400; i++) {
    const v = 18 + Math.floor(rng() * 18);
    ctx.fillStyle = `rgb(${v}, ${v + 3}, ${v + 7})`;
    ctx.fillRect(rng() * 256, rng() * 256, 2, 2);
  }
  return finalizeColorTex(c, maxAniso, 2, 2);
}

export function createProceduralTexturePack(maxAniso: number): ProceduralTexturePack {
  const walnut = makeWalnutTextures(maxAniso);
  const subwayTileAlbedo = makeSubwayTileTexture(maxAniso);
  const floorTileAlbedo = makeFloorTileTexture(maxAniso);
  const windowSky = makeWindowSkyTexture(maxAniso);
  const chessaosScreen = makeChessaosScreenTexture(maxAniso);
  const rolledBoard = makeRolledBoardTexture(maxAniso);
  const mugWrap = makeMugTexture(maxAniso);
  const microwaveClockOn = makeMicrowaveClockTexture(true, maxAniso);
  const microwaveClockOff = makeMicrowaveClockTexture(false, maxAniso);
  const knitCardigan = makeKnitCardiganTexture(maxAniso);
  const denim = makeDenimTexture(maxAniso);
  const hoodieFleece = makeHoodieFleeceTexture(maxAniso);

  const all = [
    walnut.albedo,
    walnut.roughness,
    subwayTileAlbedo,
    floorTileAlbedo,
    windowSky,
    chessaosScreen,
    rolledBoard,
    mugWrap,
    microwaveClockOn,
    microwaveClockOff,
    knitCardigan,
    denim,
    hoodieFleece,
  ];

  return {
    walnutAlbedo: walnut.albedo,
    walnutRoughness: walnut.roughness,
    subwayTileAlbedo,
    floorTileAlbedo,
    windowSky,
    chessaosScreen,
    rolledBoard,
    mugWrap,
    microwaveClockOn,
    microwaveClockOff,
    knitCardigan,
    denim,
    hoodieFleece,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
