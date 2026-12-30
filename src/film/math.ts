export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function invLerp(a: number, b: number, v: number): number {
  if (a === b) return 0;
  return clamp((v - a) / (b - a), 0, 1);
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function easeInOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeOutQuart(t: number): number {
  const x = clamp(t, 0, 1);
  return 1 - Math.pow(1 - x, 4);
}

export function easeInOutSine(t: number): number {
  const x = clamp(t, 0, 1);
  return -(Math.cos(Math.PI * x) - 1) / 2;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash1D(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

export function noise1D(x: number): number {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return lerp(hash1D(i), hash1D(i + 1), u);
}

export function fbm1D(x: number, octaves = 4): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let o = 0; o < octaves; o++) {
    value += amp * (noise1D(x * freq) * 2 - 1);
    freq *= 2.04;
    amp *= 0.5;
  }
  return value;
}

export function rgb(r: number, g: number, b: number, a = 1): string {
  return `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${a.toFixed(3)})`;
}

export function lerpRGB(
  c1: [number, number, number],
  c2: [number, number, number],
  t: number,
  a = 1
): string {
  const k = clamp(t, 0, 1);
  return rgb(
    lerp(c1[0], c2[0], k),
    lerp(c1[1], c2[1], k),
    lerp(c1[2], c2[2], k),
    a
  );
}

/**
 * Shared ocean wave elevation function so water contours, foam crests,
 * reflections, and boat pitch/heave stay mathematically coupled.
 */
export function evaluateWave(
  x: number,
  time: number,
  amplitude: number,
  choppiness = 1,
  phaseOffset = 0
): number {
  const w1 = Math.sin(x * 0.0085 + time * 1.45 + phaseOffset) * amplitude;
  const w2 =
    Math.sin(x * 0.019 - time * 2.1 + phaseOffset * 1.7) *
    (amplitude * 0.42 * choppiness);
  const w3 =
    Math.sin(x * 0.041 + time * 3.35 + phaseOffset * 2.3) *
    (amplitude * 0.16 * choppiness);
  const crest = Math.cos(x * 0.013 + time * 1.9 + phaseOffset) * (amplitude * 0.22 * choppiness);
  return w1 + w2 + w3 + crest;
}

export function evaluateWaveSlope(
  x: number,
  time: number,
  amplitude: number,
  choppiness = 1,
  phaseOffset = 0
): number {
  const eps = 6;
  const y1 = evaluateWave(x - eps, time, amplitude, choppiness, phaseOffset);
  const y2 = evaluateWave(x + eps, time, amplitude, choppiness, phaseOffset);
  return Math.atan2(y2 - y1, eps * 2);
}

/**
 * Two-bone inverse kinematics solver for expressive character limbs.
 */
export function solveTwoBoneIK(
  hipX: number,
  hipY: number,
  targetX: number,
  targetY: number,
  len1: number,
  len2: number,
  bendDir: 1 | -1 = 1
): { kneeX: number; kneeY: number; footX: number; footY: number } {
  const dx = targetX - hipX;
  const dy = targetY - hipY;
  const rawDist = Math.hypot(dx, dy);
  const maxDist = Math.max(0.001, len1 + len2 - 0.5);
  const minDist = Math.abs(len1 - len2) + 0.5;
  const dist = clamp(rawDist, minDist, maxDist);

  const baseAngle = Math.atan2(dy, dx);
  const cosAngle = clamp(
    (len1 * len1 + dist * dist - len2 * len2) / (2 * len1 * dist),
    -1,
    1
  );
  const jointAngle = baseAngle + bendDir * Math.acos(cosAngle);

  const kneeX = hipX + Math.cos(jointAngle) * len1;
  const kneeY = hipY + Math.sin(jointAngle) * len1;

  const scale = rawDist > 0.001 ? dist / rawDist : 1;
  return {
    kneeX,
    kneeY,
    footX: hipX + dx * scale,
    footY: hipY + dy * scale,
  };
}
