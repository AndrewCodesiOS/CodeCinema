/**
 * Real-time / Offline Browser Voice Processing DSP:
 * - Automatic leading/trailing silence trimming so comedic timing hits cleanly
 * - Time-preserving WSOLA (Waveform Similarity Overlap-Add) pitch shifter
 *   so voices shift upward in pitch WITHOUT speeding up speaking tempo
 * - Feminine vocal-tract formant EQ & airy breathiness shaping chain
 */

export interface FeminizeSettings {
  semitones: number; // +2 to +8 semitones (default +4.5)
  brightness: number; // 0 to 1 formant brightness / airy sheen (default 0.65)
}

export const DEFAULT_FEMINIZE: FeminizeSettings = {
  semitones: 4.5,
  brightness: 0.65,
};

/**
 * Trims quiet leading and trailing silence from a recorded AudioBuffer
 * while preserving a crisp 35ms natural breath lead-in and 120ms tail.
 */
export function trimSilence(
  ctx: BaseAudioContext,
  buffer: AudioBuffer,
  threshold = 0.015
): AudioBuffer {
  const data = buffer.getChannelData(0);
  const sr = buffer.sampleRate;
  let start = 0;
  let end = data.length - 1;

  while (start < data.length && Math.abs(data[start]) < threshold) start++;
  while (end > start && Math.abs(data[end]) < threshold) end--;

  if (end - start < sr * 0.12) {
    return buffer; // Too short or very quiet — keep original untouched
  }

  const padStart = Math.max(0, start - Math.floor(sr * 0.035));
  const padEnd = Math.min(data.length, end + Math.floor(sr * 0.14));
  const length = padEnd - padStart;

  const out = ctx.createBuffer(1, length, sr);
  const outData = out.getChannelData(0);

  // Normalize peak cleanly to ~0.88 so user recordings match scene loudness
  let peak = 0;
  for (let i = 0; i < length; i++) {
    const a = Math.abs(data[padStart + i]);
    if (a > peak) peak = a;
  }
  const gain = peak > 0.02 ? Math.min(3.5, 0.88 / peak) : 1;

  for (let i = 0; i < length; i++) {
    let env = 1;
    if (i < 240) env = i / 240;
    if (length - i < 480) env = Math.min(env, (length - i) / 480);
    outData[i] = Math.max(-0.98, Math.min(0.98, data[padStart + i] * gain * env));
  }
  return out;
}

/**
 * Time-stretches mono audio by `stretchFactor` (>1 = slower/longer) using WSOLA
 * (cross-correlation-aligned Hann overlap-add) to prevent metallic phasing artifacts.
 */
function wsolaTimeStretch(input: Float32Array, sampleRate: number, stretchFactor: number): Float32Array {
  const winSize = Math.floor(sampleRate * 0.038); // 38ms window (~pitch period friendly)
  const synHop = Math.floor(winSize * 0.25); // 75% overlap for silky smoothness
  const anaHop = Math.max(1, Math.round(synHop / stretchFactor));
  const searchRadius = Math.floor(sampleRate * 0.01); // ±10ms pitch-alignment search

  const outLen = Math.max(winSize, Math.ceil(input.length * stretchFactor));
  const output = new Float32Array(outLen);
  const norm = new Float32Array(outLen);

  // Precompute Hann window
  const hann = new Float32Array(winSize);
  for (let i = 0; i < winSize; i++) {
    hann[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (winSize - 1)));
  }

  let outPos = 0;
  let idealInPos = 0;
  let prevEndPos = 0;

  while (outPos + winSize < outLen && idealInPos + winSize < input.length) {
    let bestInPos = Math.round(idealInPos);

    // Align waveform phase against the previously placed grain overlap region
    if (outPos > 0) {
      const targetStart = Math.max(0, Math.min(input.length - winSize - 1, prevEndPos));
      let bestCorr = -Infinity;
      const minSearch = Math.max(0, bestInPos - searchRadius);
      const maxSearch = Math.min(input.length - winSize - 1, bestInPos + searchRadius);

      // Step by 4 samples for blazing-fast cross-correlation
      for (let cand = minSearch; cand <= maxSearch; cand += 3) {
        let corr = 0;
        for (let k = 0; k < synHop; k += 4) {
          corr += input[cand + k] * input[targetStart + k];
        }
        if (corr > bestCorr) {
          bestCorr = corr;
          bestInPos = cand;
        }
      }
    }

    for (let i = 0; i < winSize; i++) {
      const w = hann[i];
      output[outPos + i] += input[bestInPos + i] * w;
      norm[outPos + i] += w;
    }

    prevEndPos = bestInPos + synHop;
    outPos += synHop;
    idealInPos += anaHop;
  }

  for (let i = 0; i < outLen; i++) {
    if (norm[i] > 1e-4) {
      output[i] /= norm[i];
    }
  }
  return output;
}

/**
 * Resamples a mono Float32Array by `ratio` (>1 raises pitch & shortens length)
 * using cubic interpolation for crisp high frequencies.
 */
function cubicResample(input: Float32Array, ratio: number): Float32Array {
  const outLen = Math.max(1, Math.floor(input.length / ratio));
  const out = new Float32Array(outLen);
  const maxIdx = input.length - 1;

  for (let i = 0; i < outLen; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;

    const p0 = input[Math.max(0, idx - 1)];
    const p1 = input[Math.min(maxIdx, idx)];
    const p2 = input[Math.min(maxIdx, idx + 1)];
    const p3 = input[Math.min(maxIdx, idx + 2)];

    const a0 = -0.5 * p0 + 1.5 * p1 - 1.5 * p2 + 0.5 * p3;
    const a1 = p0 - 2.5 * p1 + 2.0 * p2 - 0.5 * p3;
    const a2 = -0.5 * p0 + 0.5 * p2;
    const a3 = p1;

    out[i] = ((a0 * frac + a1) * frac + a2) * frac + a3;
  }
  return out;
}

/**
 * Produces a polished, feminized AudioBuffer:
 * 1) Time-stretches by pitchRatio using WSOLA
 * 2) Resamples back by pitchRatio -> pitch goes UP cleanly while duration stays identical!
 * 3) Runs through OfflineAudioContext vocal-tract formant EQ + airy high-shelf + smooth compression.
 */
export async function processFeminizedVoice(
  rawBuffer: AudioBuffer,
  settings: FeminizeSettings
): Promise<AudioBuffer> {
  const sr = rawBuffer.sampleRate;
  const mono = rawBuffer.getChannelData(0);
  const pitchRatio = Math.pow(2, settings.semitones / 12);

  // Step 1 & 2: Time-preserving pitch shift (+ subtle formant shift via resample ratio)
  const stretched = wsolaTimeStretch(mono, sr, pitchRatio);
  const pitched = cubicResample(stretched, pitchRatio);

  // Step 3: Offline vocal-tract formant sculpting & warm breathiness
  const offline = new OfflineAudioContext(1, pitched.length, sr);
  const srcBuf = offline.createBuffer(1, pitched.length, sr);
  srcBuf.getChannelData(0).set(pitched);

  const src = offline.createBufferSource();
  src.buffer = srcBuf;

  // Attenuate deep male chest fundamental rumble
  const hp = offline.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 145 + settings.brightness * 35;
  hp.Q.value = 0.7;

  // Reduce chesty low-mid boxiness
  const chestDip = offline.createBiquadFilter();
  chestDip.type = 'peaking';
  chestDip.frequency.value = 270;
  chestDip.Q.value = 1.1;
  chestDip.gain.value = -3.8 - settings.brightness * 1.5;

  // Lift female vowel F1/F2 vocal tract formants (~1.15 kHz & ~2.9 kHz)
  const f1Boost = offline.createBiquadFilter();
  f1Boost.type = 'peaking';
  f1Boost.frequency.value = 1180;
  f1Boost.Q.value = 1.3;
  f1Boost.gain.value = 2.6 + settings.brightness * 1.8;

  const f2Boost = offline.createBiquadFilter();
  f2Boost.type = 'peaking';
  f2Boost.frequency.value = 2950;
  f2Boost.Q.value = 1.5;
  f2Boost.gain.value = 3.2 + settings.brightness * 2.4;

  // Soft airy 5 a.m. intimate sheen
  const airShelf = offline.createBiquadFilter();
  airShelf.type = 'highshelf';
  airShelf.frequency.value = 6200;
  airShelf.gain.value = 2.0 + settings.brightness * 3.0;

  // Gentle studio vocal compressor
  const comp = offline.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.knee.value = 14;
  comp.ratio.value = 3.2;
  comp.attack.value = 0.006;
  comp.release.value = 0.14;

  src.connect(hp);
  hp.connect(chestDip);
  chestDip.connect(f1Boost);
  f1Boost.connect(f2Boost);
  f2Boost.connect(airShelf);
  airShelf.connect(comp);
  comp.connect(offline.destination);

  src.start(0);
  return offline.startRendering();
}

/**
 * Clean broadcast vocal polish for HIM's deadpan lines (rumble filter + warm presence + compression).
 */
export async function processMaleVoice(rawBuffer: AudioBuffer): Promise<AudioBuffer> {
  const sr = rawBuffer.sampleRate;
  const offline = new OfflineAudioContext(1, rawBuffer.length, sr);
  const srcBuf = offline.createBuffer(1, rawBuffer.length, sr);
  srcBuf.copyToChannel(rawBuffer.getChannelData(0), 0);

  const src = offline.createBufferSource();
  src.buffer = srcBuf;

  const hp = offline.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 78;

  const warmth = offline.createBiquadFilter();
  warmth.type = 'peaking';
  warmth.frequency.value = 185;
  warmth.Q.value = 1.0;
  warmth.gain.value = 2.0;

  const clarity = offline.createBiquadFilter();
  clarity.type = 'peaking';
  clarity.frequency.value = 2600;
  clarity.Q.value = 1.4;
  clarity.gain.value = 2.2;

  const comp = offline.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.ratio.value = 3.0;
  comp.attack.value = 0.008;
  comp.release.value = 0.16;

  src.connect(hp);
  hp.connect(warmth);
  warmth.connect(clarity);
  clarity.connect(comp);
  comp.connect(offline.destination);

  src.start(0);
  return offline.startRendering();
}
