import { clamp, lerp } from './math';

interface NoteEvent {
  time: number;
  freq: number;
  duration: number;
  velocity: number;
  instrument: 'piano' | 'pad' | 'cello' | 'brass';
}

interface FoleyCue {
  time: number;
  type: 'footstep' | 'match' | 'tick' | 'thunder' | 'foghorn' | 'ferryHorn' | 'gull';
  intensity?: number;
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Procedurally composes the entire 160-second film score (D minor -> D major arc)
 * and synced foley cue sheet in code — zero external audio files.
 */
function buildScoreEvents(): NoteEvent[] {
  const notes: NoteEvent[] = [];

  // Helper to add a warm piano arpeggio over a measure
  const addArp = (
    startTime: number,
    midis: number[],
    stepSec: number,
    vel: number,
    dur = 2.6
  ) => {
    midis.forEach((m, idx) => {
      notes.push({
        time: startTime + idx * stepSec,
        freq: midiToFreq(m),
        duration: dur,
        velocity: vel * (idx === 0 ? 1.05 : 0.85),
        instrument: 'piano',
      });
    });
  };

  const addChordPad = (startTime: number, midis: number[], dur: number, vel: number) => {
    midis.forEach((m) => {
      notes.push({
        time: startTime,
        freq: midiToFreq(m),
        duration: dur,
        velocity: vel,
        instrument: 'pad',
      });
    });
  };

  const addCello = (startTime: number, midi: number, dur: number, vel: number) => {
    notes.push({
      time: startTime,
      freq: midiToFreq(midi),
      duration: dur,
      velocity: vel,
      instrument: 'cello',
    });
  };

  // ACT I (0..24s): Dusk at Point Marrow — sparse contemplative felt-piano in D minor
  // Dm9 -> Bbmaj7 -> Gm9 -> Asus4
  const act1Prog: [number, number[], number][] = [
    [1.2, [50, 57, 62, 64, 65, 69], 38],
    [7.0, [46, 53, 57, 62, 65, 69], 34],
    [13.0, [43, 50, 55, 58, 62, 65], 31],
    [18.8, [45, 52, 57, 60, 62, 64], 33],
  ];
  for (const [t, arp, bass] of act1Prog) {
    addArp(t, arp, 0.72, 0.24, 3.2);
    addCello(t, bass, 5.4, 0.14);
  }

  // ACT II (24..50s): The Sixty-Two Steps — steady ascending motif + low cello drone
  const act2Chords: [number, number[], number[], number][] = [
    [24.5, [50, 57, 62, 65, 69, 65], [50, 57, 65], 38],
    [30.5, [48, 55, 60, 64, 67, 64], [48, 55, 64], 36],
    [36.5, [46, 53, 58, 62, 65, 62], [46, 53, 62], 34],
    [42.5, [45, 52, 57, 61, 64, 69], [45, 52, 61], 33],
  ];
  for (const [t, arp, pad, bass] of act2Chords) {
    addArp(t, arp, 0.65, 0.22, 2.8);
    addChordPad(t, pad, 5.8, 0.11);
    addCello(t, bass, 5.8, 0.18);
  }

  // ACT III (50..76s): First Ignition — building suspense -> radiant ignition bloom at 60s
  addCello(50.5, 38, 8.5, 0.19);
  addArp(51.0, [50, 57, 62, 64], 0.9, 0.19, 2.5);
  addArp(55.5, [52, 57, 64, 67], 0.85, 0.21, 2.5);
  // Ignition swell at 59.5s (D major / suspended luminous glow)
  addChordPad(59.8, [50, 57, 62, 66, 69], 7.8, 0.2);
  addCello(59.8, 38, 7.8, 0.24);
  addArp(60.2, [62, 66, 69, 74, 78, 81], 0.45, 0.28, 3.8);
  addChordPad(67.8, [46, 53, 58, 62, 69], 7.5, 0.18);
  addCello(67.8, 34, 7.5, 0.22);
  addArp(68.2, [58, 62, 65, 69, 74, 77], 0.55, 0.25, 3.4);

  // ACT IV (76..108s): The Squall — urgent ostinato + dramatic brass/string swells
  const stormMeasures: [number, number, number[]][] = [
    [76.0, 38, [50, 57, 62, 65]],
    [80.0, 38, [50, 57, 62, 65]],
    [84.0, 34, [46, 53, 58, 62]],
    [88.0, 36, [48, 55, 60, 63]],
    [92.0, 31, [43, 50, 55, 58]],
    [96.0, 33, [45, 52, 57, 60]],
    [100.0, 34, [46, 53, 58, 62]],
    [104.0, 33, [45, 52, 57, 61]],
  ];
  for (const [t, bass, chord] of stormMeasures) {
    addCello(t, bass, 3.9, 0.26);
    addChordPad(t, chord, 3.9, 0.15);
    // Pulsing urgent eighth-note piano ostinato
    for (let step = 0; step < 8; step++) {
      const m = chord[step % chord.length] + (step >= 4 ? 12 : 0);
      notes.push({
        time: t + step * 0.48,
        freq: midiToFreq(m),
        duration: 1.1,
        velocity: step % 2 === 0 ? 0.2 : 0.14,
        instrument: 'piano',
      });
    }
  }
  // Heroic brass swell when beam finds the reef (~93s)
  notes.push({ time: 93.2, freq: midiToFreq(50), duration: 4.5, velocity: 0.18, instrument: 'brass' });
  notes.push({ time: 93.2, freq: midiToFreq(57), duration: 4.5, velocity: 0.15, instrument: 'brass' });
  notes.push({ time: 98.0, freq: midiToFreq(53), duration: 4.5, velocity: 0.18, instrument: 'brass' });
  notes.push({ time: 98.0, freq: midiToFreq(60), duration: 4.5, velocity: 0.15, instrument: 'brass' });

  // ACT V (108..136s): The Crossing — lyrical D major harmonic resolution
  const act5Prog: [number, number[], number[], number][] = [
    [108.5, [50, 57, 62, 66, 69, 74], [50, 57, 66, 69], 38],
    [115.0, [47, 54, 59, 62, 66, 71], [47, 54, 62, 66], 35],
    [121.5, [43, 50, 55, 59, 62, 67], [43, 50, 59, 62], 31],
    [128.0, [45, 52, 57, 61, 64, 69], [45, 52, 61, 64], 33],
  ];
  for (const [t, arp, pad, bass] of act5Prog) {
    addArp(t, arp, 0.58, 0.25, 3.6);
    addChordPad(t, pad, 6.2, 0.17);
    addCello(t, bass, 6.2, 0.2);
  }

  // ACT VI (136..160s): Dawn & Quiet — crystalline solo piano resolving to luminous Dmaj9
  addChordPad(136.5, [50, 57, 62, 66, 69], 9.0, 0.14);
  addArp(137.0, [62, 66, 69, 73, 74], 0.85, 0.22, 4.5);
  addCello(137.0, 38, 8.0, 0.15);

  addChordPad(145.5, [43, 50, 57, 59, 66], 7.0, 0.11);
  addArp(146.0, [55, 62, 66, 69, 74], 0.9, 0.19, 4.5);

  // Final radiant chord (Dmaj9) hanging gently into credits
  addChordPad(152.5, [50, 57, 62, 64, 66, 69], 7.2, 0.13);
  addArp(153.0, [50, 57, 62, 64, 66, 69, 74], 0.65, 0.21, 6.0);

  return notes.sort((a, b) => a.time - b.time);
}

function buildFoleyCues(): FoleyCue[] {
  const cues: FoleyCue[] = [];

  // Act II: Steady iron staircase footsteps
  for (let t = 25.4; t < 48.8; t += 0.92) {
    cues.push({ time: t, type: 'footstep', intensity: 0.7 });
  }

  // Act III: Match strike at 55.2s, clockwork ticks from 58s..74s
  cues.push({ time: 55.2, type: 'match', intensity: 1.0 });
  for (let t = 58.2; t < 74.5; t += 0.75) {
    cues.push({ time: t, type: 'tick', intensity: 0.65 });
  }

  // Act IV: Lightning-synced thunder cracks & mournful lighthouse foghorn
  cues.push({ time: 81.4, type: 'thunder', intensity: 0.85 });
  cues.push({ time: 87.2, type: 'foghorn', intensity: 0.9 });
  cues.push({ time: 92.6, type: 'thunder', intensity: 1.0 });
  cues.push({ time: 101.8, type: 'thunder', intensity: 0.75 });
  cues.push({ time: 104.2, type: 'foghorn', intensity: 0.75 });

  // Act V: Ferry's two grateful short horn blasts
  cues.push({ time: 124.2, type: 'ferryHorn', intensity: 0.9 });
  cues.push({ time: 126.4, type: 'ferryHorn', intensity: 0.85 });

  // Act VI: Gentle morning gulls
  cues.push({ time: 141.5, type: 'gull', intensity: 0.7 });
  cues.push({ time: 148.2, type: 'gull', intensity: 0.55 });

  return cues.sort((a, b) => a.time - b.time);
}

export class FilmAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;

  private oceanGain: GainNode | null = null;
  private oceanFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;

  private scoreNotes: NoteEvent[] = buildScoreEvents();
  private foleyCues: FoleyCue[] = buildFoleyCues();
  private nextNoteIdx = 0;
  private nextFoleyIdx = 0;

  private volume = 0.75;
  private muted = false;
  private isPlaying = false;
  private spectrumData = new Uint8Array(64);

  public init(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : this.volume;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 128;
    analyser.smoothingTimeConstant = 0.82;
    master.connect(analyser);
    analyser.connect(ctx.destination);

    this.masterGain = master;
    this.analyser = analyser;

    // Procedural stereo hall reverb impulse
    const reverb = ctx.createConvolver();
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * 2.6);
    const impulse = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const decay = Math.pow(1 - i / length, 2.6);
        data[i] = (Math.random() * 2 - 1) * decay * 0.55;
      }
    }
    reverb.buffer = impulse;
    const reverbGain = ctx.createGain();
    reverbGain.gain.value = 0.38;
    reverb.connect(reverbGain);
    reverbGain.connect(master);

    this.reverbNode = reverb;
    this.reverbGain = reverbGain;

    this.setupAtmosphereBeds(ctx, master);
  }

  private setupAtmosphereBeds(ctx: AudioContext, master: GainNode): void {
    // 4-second looping pink-ish noise buffer
    const bufLen = ctx.sampleRate * 4;
    const noiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const out = noiseBuf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < bufLen; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.08;
      b6 = white * 0.115926;
    }

    // Ocean surf bed
    const oceanSrc = ctx.createBufferSource();
    oceanSrc.buffer = noiseBuf;
    oceanSrc.loop = true;
    const oceanFilter = ctx.createBiquadFilter();
    oceanFilter.type = 'lowpass';
    oceanFilter.frequency.value = 320;
    oceanFilter.Q.value = 0.8;
    const oceanGain = ctx.createGain();
    oceanGain.gain.value = 0;
    oceanSrc.connect(oceanFilter);
    oceanFilter.connect(oceanGain);
    oceanGain.connect(master);
    oceanSrc.start();
    this.oceanFilter = oceanFilter;
    this.oceanGain = oceanGain;

    // Rain bed (high-passed gentle hiss)
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = noiseBuf;
    rainSrc.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.value = 2600;
    rainFilter.Q.value = 0.6;
    const rainGain = ctx.createGain();
    rainGain.gain.value = 0;
    rainSrc.connect(rainFilter);
    rainFilter.connect(rainGain);
    rainGain.connect(master);
    rainSrc.start();
    this.rainGain = rainGain;

    // Storm wind howl bed
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = noiseBuf;
    windSrc.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 460;
    windFilter.Q.value = 4.2;
    const windGain = ctx.createGain();
    windGain.gain.value = 0;
    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(master);
    windSrc.start();
    this.windFilter = windFilter;
    this.windGain = windGain;
  }

  public setVolume(v: number): void {
    this.volume = clamp(v, 0, 1);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : this.volume,
        this.ctx.currentTime,
        0.04
      );
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : this.volume,
        this.ctx.currentTime,
        0.04
      );
    }
  }

  public setPlaying(playing: boolean): void {
    this.isPlaying = playing;
    if (!this.ctx) return;
    if (playing && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (!playing) {
      const now = this.ctx.currentTime;
      this.oceanGain?.gain.setTargetAtTime(0, now, 0.15);
      this.rainGain?.gain.setTargetAtTime(0, now, 0.15);
      this.windGain?.gain.setTargetAtTime(0, now, 0.15);
    }
  }

  public seek(filmTime: number): void {
    this.nextNoteIdx = this.scoreNotes.findIndex((n) => n.time >= filmTime - 0.05);
    if (this.nextNoteIdx === -1) this.nextNoteIdx = this.scoreNotes.length;
    this.nextFoleyIdx = this.foleyCues.findIndex((c) => c.time >= filmTime - 0.05);
    if (this.nextFoleyIdx === -1) this.nextFoleyIdx = this.foleyCues.length;
  }

  public update(filmTime: number): void {
    if (!this.ctx || !this.isPlaying) return;
    const now = this.ctx.currentTime;

    // Modulate atmospheric beds smoothly by narrative arc
    let targetOcean = 0.14;
    let targetOceanFreq = 300;
    let targetRain = 0.0;
    let targetWind = 0.04;

    if (filmTime < 24) {
      // Act I: Calm coastal swell
      const swell = 0.5 + 0.5 * Math.sin(filmTime * 0.55);
      targetOcean = lerp(0.11, 0.19, swell);
      targetOceanFreq = lerp(240, 420, swell);
      targetRain = 0.0;
      targetWind = 0.03;
    } else if (filmTime < 50) {
      // Act II: Inside stone tower — muffled ocean & rising wind
      targetOcean = 0.07;
      targetOceanFreq = 180;
      targetRain = 0.04;
      targetWind = 0.08 + 0.03 * Math.sin(filmTime * 0.7);
    } else if (filmTime < 76) {
      // Act III: Glass lantern room — rain tapping on panes
      targetOcean = 0.08;
      targetOceanFreq = 220;
      targetRain = 0.11;
      targetWind = 0.09;
    } else if (filmTime < 108) {
      // Act IV: Full tempest
      const swell = 0.5 + 0.5 * Math.sin(filmTime * 0.9);
      targetOcean = lerp(0.24, 0.36, swell);
      targetOceanFreq = lerp(360, 740, swell);
      targetRain = 0.22;
      targetWind = 0.16 + 0.06 * Math.sin(filmTime * 1.1);
    } else if (filmTime < 136) {
      // Act V: Storm receding into calm harbor
      const p = clamp((filmTime - 108) / 28, 0, 1);
      targetOcean = lerp(0.24, 0.12, p);
      targetOceanFreq = lerp(480, 260, p);
      targetRain = lerp(0.16, 0.0, p);
      targetWind = lerp(0.12, 0.03, p);
    } else {
      // Act VI: Morning glass calm
      const fadeOut = clamp((160 - filmTime) / 4, 0, 1);
      const swell = 0.5 + 0.5 * Math.sin(filmTime * 0.45);
      targetOcean = lerp(0.08, 0.13, swell) * fadeOut;
      targetOceanFreq = 230;
      targetRain = 0;
      targetWind = 0.02 * fadeOut;
    }

    this.oceanGain?.gain.setTargetAtTime(targetOcean, now, 0.25);
    this.oceanFilter?.frequency.setTargetAtTime(targetOceanFreq, now, 0.25);
    this.rainGain?.gain.setTargetAtTime(targetRain, now, 0.25);
    this.windGain?.gain.setTargetAtTime(targetWind, now, 0.25);
    this.windFilter?.frequency.setTargetAtTime(
      380 + 180 * Math.sin(filmTime * 0.43),
      now,
      0.3
    );

    // Trigger due musical notes
    while (
      this.nextNoteIdx < this.scoreNotes.length &&
      this.scoreNotes[this.nextNoteIdx].time <= filmTime
    ) {
      const note = this.scoreNotes[this.nextNoteIdx];
      this.nextNoteIdx++;
      if (filmTime - note.time < 0.35) {
        this.playNote(note);
      }
    }

    // Trigger due foley cues
    while (
      this.nextFoleyIdx < this.foleyCues.length &&
      this.foleyCues[this.nextFoleyIdx].time <= filmTime
    ) {
      const cue = this.foleyCues[this.nextFoleyIdx];
      this.nextFoleyIdx++;
      if (filmTime - cue.time < 0.35) {
        this.playFoley(cue);
      }
    }
  }

  public getSpectrum(): Uint8Array {
    if (this.analyser && this.isPlaying) {
      this.analyser.getByteFrequencyData(this.spectrumData);
    } else {
      this.spectrumData.fill(0);
    }
    return this.spectrumData;
  }

  private playNote(note: NoteEvent): void {
    if (!this.ctx || !this.masterGain || !this.reverbNode) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    if (note.instrument === 'piano') {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'triangle';
      osc2.type = 'sine';
      osc1.frequency.value = note.freq;
      osc2.frequency.value = note.freq * 2;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.min(2600, note.freq * 4.5), now);
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(260, note.freq * 1.4),
        now + note.duration * 0.7
      );

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(note.velocity, now + 0.018);
      env.gain.exponentialRampToValueAtTime(0.0008, now + note.duration);

      const overtoneGain = ctx.createGain();
      overtoneGain.gain.value = 0.18;

      osc1.connect(filter);
      osc2.connect(overtoneGain);
      overtoneGain.connect(filter);
      filter.connect(env);
      env.connect(this.masterGain);
      env.connect(this.reverbNode);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + note.duration + 0.08);
      osc2.stop(now + note.duration + 0.08);
    } else if (note.instrument === 'pad') {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      osc1.frequency.value = note.freq;
      osc2.frequency.value = note.freq * 1.003;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 920;

      const env = ctx.createGain();
      const atk = Math.min(1.6, note.duration * 0.32);
      const rel = Math.min(1.8, note.duration * 0.38);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(note.velocity * 0.45, now + atk);
      env.gain.setValueAtTime(note.velocity * 0.45, now + Math.max(atk, note.duration - rel));
      env.gain.exponentialRampToValueAtTime(0.0008, now + note.duration);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(env);
      env.connect(this.masterGain);
      env.connect(this.reverbNode);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + note.duration + 0.1);
      osc2.stop(now + note.duration + 0.1);
    } else if (note.instrument === 'cello') {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = note.freq;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 360;
      filter.Q.value = 1.2;

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(note.velocity * 0.65, now + 0.8);
      env.gain.setValueAtTime(note.velocity * 0.55, now + note.duration - 1.1);
      env.gain.exponentialRampToValueAtTime(0.0008, now + note.duration);

      osc.connect(filter);
      filter.connect(env);
      env.connect(this.masterGain);
      env.connect(this.reverbNode);

      osc.start(now);
      osc.stop(now + note.duration + 0.1);
    } else if (note.instrument === 'brass') {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = note.freq;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(280, now);
      filter.frequency.linearRampToValueAtTime(1150, now + 1.4);
      filter.frequency.exponentialRampToValueAtTime(340, now + note.duration);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(note.velocity * 0.7, now + 1.1);
      env.gain.exponentialRampToValueAtTime(0.0008, now + note.duration);

      osc.connect(filter);
      filter.connect(env);
      env.connect(this.masterGain);
      env.connect(this.reverbNode);

      osc.start(now);
      osc.stop(now + note.duration + 0.1);
    }
  }

  private playFoley(cue: FoleyCue): void {
    if (!this.ctx || !this.masterGain || !this.reverbNode) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const inten = cue.intensity ?? 0.8;

    if (cue.type === 'footstep') {
      // Soft metallic thud on iron spiral stairs
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(135, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.08);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.07 * inten, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(gain);
      gain.connect(this.masterGain);
      gain.connect(this.reverbNode);
      osc.start(now);
      osc.stop(now + 0.13);
    } else if (cue.type === 'match') {
      // Crisp match strike transient + gentle flame whoosh
      const len = Math.floor(ctx.sampleRate * 0.35);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        d[i] = (Math.random() * 2 - 1) * Math.sin(t * Math.PI) * Math.exp(-t * 3.5);
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(3200, now);
      filter.frequency.exponentialRampToValueAtTime(750, now + 0.3);
      const gain = ctx.createGain();
      gain.gain.value = 0.24 * inten;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      gain.connect(this.reverbNode);
      src.start(now);
    } else if (cue.type === 'tick') {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1650, now);
      osc.frequency.exponentialRampToValueAtTime(620, now + 0.025);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.032 * inten, now);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.035);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.04);
    } else if (cue.type === 'thunder') {
      const dur = 3.2;
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const rumble = Math.exp(-t * 2.2) * (0.7 + 0.3 * Math.sin(t * 24));
        d[i] = (Math.random() * 2 - 1) * rumble;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(240, now);
      filter.frequency.exponentialRampToValueAtTime(75, now + dur);
      const gain = ctx.createGain();
      gain.gain.value = 0.42 * inten;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      gain.connect(this.reverbNode);
      src.start(now);
    } else if (cue.type === 'foghorn' || cue.type === 'ferryHorn') {
      const isFerry = cue.type === 'ferryHorn';
      const baseFreq = isFerry ? 185 : 92.5;
      const dur = isFerry ? 1.35 : 3.4;

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc2.type = 'sawtooth';
      osc1.frequency.value = baseFreq;
      osc2.frequency.value = baseFreq * (isFerry ? 1.498 : 1.503);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = isFerry ? 620 : 310;

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.14 * inten, now + (isFerry ? 0.14 : 0.45));
      env.gain.setValueAtTime(0.13 * inten, now + dur - 0.35);
      env.gain.exponentialRampToValueAtTime(0.0008, now + dur);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(env);
      env.connect(this.masterGain);
      env.connect(this.reverbNode);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + dur + 0.1);
      osc2.stop(now + dur + 0.1);
    } else if (cue.type === 'gull') {
      // Gentle distant sea-gull harmonic cry
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1180, now);
      osc.frequency.exponentialRampToValueAtTime(1520, now + 0.16);
      osc.frequency.exponentialRampToValueAtTime(890, now + 0.58);
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.032 * inten, now + 0.12);
      env.gain.exponentialRampToValueAtTime(0.0005, now + 0.6);
      osc.connect(env);
      env.connect(this.reverbNode);
      osc.start(now);
      osc.stop(now + 0.65);
    }
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
