import { clamp } from './math';
import { DIALOGUE_LINES, type DialogueLine, type Speaker } from './types';
import {
  DEFAULT_FEMINIZE,
  processFeminizedVoice,
  processMaleVoice,
  trimSilence,
  type FeminizeSettings,
} from './voiceProcessor';

interface SoundCue {
  time: number;
  type:
    | 'rhodes'
    | 'bass'
    | 'glassesClick'
    | 'laptopClose'
    | 'zipper'
    | 'clockClack'
    | 'chairScrape'
    | 'footstep'
    | 'doorClick';
  freq?: number;
  dur?: number;
  vel?: number;
}

export interface RecordedTake {
  lineId: number;
  speaker: Speaker;
  raw: AudioBuffer;
  processed: AudioBuffer;
  duration: number;
}

function midiToFreq(m: number): number {
  return 440 * Math.pow(2, (m - 69) / 12);
}

function buildPivotSoundCues(): SoundCue[] {
  const cues: SoundCue[] = [];

  // Dry, minimalist 5:00 a.m. indie-comedy Rhodes underscore (cuts silent at 26.4s!)
  const chords: [number, number[], number][] = [
    [0.2, [53, 57, 60, 64], 38],
    [4.4, [52, 55, 59, 62], 36],
    [9.1, [50, 53, 57, 60], 33],
    [13.8, [53, 57, 60, 64], 38],
    [18.2, [55, 59, 62, 66], 40],
    [22.0, [52, 55, 59, 62], 36],
  ];

  for (const [t, midis, bass] of chords) {
    midis.forEach((m, idx) => {
      cues.push({
        time: t + idx * 0.04,
        type: 'rhodes',
        freq: midiToFreq(m),
        dur: 3.4,
        vel: 0.068,
      });
    });
    cues.push({
      time: t,
      type: 'bass',
      freq: midiToFreq(bass),
      dur: 3.6,
      vel: 0.075,
    });
  }

  // Synced comedy foley cues matching exact visual choreography
  cues.push({ time: 5.75, type: 'glassesClick' });
  cues.push({ time: 14.9, type: 'laptopClose' });
  cues.push({ time: 15.7, type: 'zipper' });
  cues.push({ time: 18.2, type: 'clockClack' });
  cues.push({ time: 26.85, type: 'chairScrape' });
  cues.push({ time: 27.68, type: 'footstep' });
  cues.push({ time: 28.08, type: 'footstep' });
  cues.push({ time: 28.48, type: 'footstep' });
  cues.push({ time: 28.88, type: 'footstep' });
  cues.push({ time: 32.82, type: 'doorClick' });

  return cues.sort((a, b) => a.time - b.time);
}

export class PivotAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private voiceBus: GainNode | null = null;
  private voiceAnalyser: AnalyserNode | null = null;
  private mediaDest: MediaStreamAudioDestinationNode | null = null;
  private fridgeGain: GainNode | null = null;

  private cues: SoundCue[] = buildPivotSoundCues();
  private nextCueIdx = 0;
  private nextSpeechIdx = 0;

  private recordedTakes = new Map<number, RecordedTake>();
  private activeVoiceSource: AudioBufferSourceNode | null = null;
  private activeVoiceSpeaker: Speaker | null = null;
  private voiceTimeData = new Uint8Array(128);
  private feminizeSettings: FeminizeSettings = { ...DEFAULT_FEMINIZE };

  private volume = 0.85;
  private muted = false;
  private voiceoverEnabled = true;
  private isPlaying = false;

  public init(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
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
    master.connect(ctx.destination);

    // MediaStreamDestination captures foley + score + ALL custom recorded & feminized voices!
    const dest = ctx.createMediaStreamDestination();
    master.connect(dest);

    // Dedicated voice bus with live amplitude analyser for real character lip-sync
    const voiceBus = ctx.createGain();
    voiceBus.gain.value = 1.15;
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.65;
    voiceBus.connect(analyser);
    analyser.connect(master);

    this.masterGain = master;
    this.voiceBus = voiceBus;
    this.voiceAnalyser = analyser;
    this.mediaDest = dest;

    // Quiet 5:00 a.m. refrigerator room tone
    const humOsc1 = ctx.createOscillator();
    const humOsc2 = ctx.createOscillator();
    humOsc1.type = 'sine';
    humOsc2.type = 'triangle';
    humOsc1.frequency.value = 60;
    humOsc2.frequency.value = 120.2;

    const humFilter = ctx.createBiquadFilter();
    humFilter.type = 'lowpass';
    humFilter.frequency.value = 155;

    const fridgeGain = ctx.createGain();
    fridgeGain.gain.value = 0;

    humOsc1.connect(humFilter);
    humOsc2.connect(humFilter);
    humFilter.connect(fridgeGain);
    fridgeGain.connect(master);

    humOsc1.start();
    humOsc2.start();
    this.fridgeGain = fridgeGain;
  }

  public getAudioStream(): MediaStream | null {
    this.init();
    return this.mediaDest?.stream ?? null;
  }

  /**
   * Decodes a newly recorded microphone Blob, trims silence, applies
   * WSOLA pitch+formant feminization (for HER) or clean studio polish (for HIM),
   * and stores it ready for instant playback & video export.
   */
  public async setRecordedLineFromBlob(
    lineId: number,
    speaker: Speaker,
    blob: Blob
  ): Promise<RecordedTake> {
    this.init();
    if (!this.ctx) {
      throw new Error('AudioContext unavailable');
    }
    const arrayBuf = await blob.arrayBuffer();
    const decoded = await this.ctx.decodeAudioData(arrayBuf.slice(0));
    const trimmed = trimSilence(this.ctx, decoded);

    const processed =
      speaker === 'HER'
        ? await processFeminizedVoice(trimmed, this.feminizeSettings)
        : await processMaleVoice(trimmed);

    const take: RecordedTake = {
      lineId,
      speaker,
      raw: trimmed,
      processed,
      duration: processed.duration,
    };
    this.recordedTakes.set(lineId, take);
    return take;
  }

  public async updateFeminizeSettings(settings: FeminizeSettings): Promise<void> {
    this.feminizeSettings = { ...settings };
    const entries = Array.from(this.recordedTakes.entries());
    for (const [id, take] of entries) {
      if (take.speaker === 'HER') {
        const processed = await processFeminizedVoice(take.raw, this.feminizeSettings);
        this.recordedTakes.set(id, {
          ...take,
          processed,
          duration: processed.duration,
        });
      }
    }
  }

  public deleteRecordedLine(lineId: number): void {
    this.recordedTakes.delete(lineId);
  }

  public hasRecordedLine(lineId: number): boolean {
    return this.recordedTakes.has(lineId);
  }

  public getRecordedCount(): number {
    return this.recordedTakes.size;
  }

  public previewRecordedLine(lineId: number): void {
    const take = this.recordedTakes.get(lineId);
    if (!take) return;
    this.init();
    this.stopActiveVoice();
    this.playBufferOnVoiceBus(take.processed, take.speaker);
  }

  public getLiveVoiceState(): { level: number; speaker: Speaker | null } {
    if (!this.voiceAnalyser || !this.activeVoiceSpeaker) {
      return { level: 0, speaker: null };
    }
    this.voiceAnalyser.getByteTimeDomainData(this.voiceTimeData);
    let sumSq = 0;
    for (let i = 0; i < this.voiceTimeData.length; i++) {
      const norm = (this.voiceTimeData[i] - 128) / 128;
      sumSq += norm * norm;
    }
    const rms = Math.sqrt(sumSq / this.voiceTimeData.length);
    return {
      level: clamp(rms * 4.2, 0, 1),
      speaker: this.activeVoiceSpeaker,
    };
  }

  private stopActiveVoice(): void {
    if (this.activeVoiceSource) {
      try {
        this.activeVoiceSource.stop();
      } catch {
        // Already stopped
      }
      this.activeVoiceSource.disconnect();
      this.activeVoiceSource = null;
    }
    this.activeVoiceSpeaker = null;
  }

  private playBufferOnVoiceBus(buffer: AudioBuffer, speaker: Speaker): void {
    if (!this.ctx || !this.voiceBus) return;
    this.stopActiveVoice();
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(this.voiceBus);
    src.onended = () => {
      if (this.activeVoiceSource === src) {
        this.activeVoiceSource = null;
        this.activeVoiceSpeaker = null;
      }
    };
    this.activeVoiceSource = src;
    this.activeVoiceSpeaker = speaker;
    src.start();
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
    if (muted && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  public setVoiceover(enabled: boolean): void {
    this.voiceoverEnabled = enabled;
    if (!enabled) {
      this.stopActiveVoice();
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    }
  }

  public setPlaying(playing: boolean): void {
    this.isPlaying = playing;
    if (!this.ctx) return;
    if (playing && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    const now = this.ctx.currentTime;
    this.fridgeGain?.gain.setTargetAtTime(playing ? 0.025 : 0, now, 0.15);
    if (!playing) {
      this.stopActiveVoice();
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    }
  }

  public seek(time: number): void {
    this.stopActiveVoice();
    this.nextCueIdx = this.cues.findIndex((c) => c.time >= time - 0.04);
    if (this.nextCueIdx === -1) this.nextCueIdx = this.cues.length;
    this.nextSpeechIdx = DIALOGUE_LINES.findIndex((d) => d.start >= time - 0.08);
    if (this.nextSpeechIdx === -1) this.nextSpeechIdx = DIALOGUE_LINES.length;
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  public update(time: number): void {
    if (!this.ctx || !this.isPlaying) return;

    while (this.nextCueIdx < this.cues.length && this.cues[this.nextCueIdx].time <= time) {
      const cue = this.cues[this.nextCueIdx];
      this.nextCueIdx++;
      if (time - cue.time < 0.3) {
        this.triggerCue(cue);
      }
    }

    while (
      this.nextSpeechIdx < DIALOGUE_LINES.length &&
      DIALOGUE_LINES[this.nextSpeechIdx].start <= time
    ) {
      const line = DIALOGUE_LINES[this.nextSpeechIdx];
      this.nextSpeechIdx++;
      if (time - line.start < 0.35 && !this.muted) {
        const customTake = this.recordedTakes.get(line.id);
        if (customTake) {
          // Always play user's custom recorded (and feminized) take on the Web Audio bus!
          this.playBufferOnVoiceBus(customTake.processed, line.speaker);
        } else if (this.voiceoverEnabled) {
          this.speakSyntheticLine(line);
        }
      }
    }
  }

  private speakSyntheticLine(line: DialogueLine): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utt = new SpeechSynthesisUtterance(line.text);
      const voices = window.speechSynthesis.getVoices();
      const enVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));

      if (line.speaker === 'HIM') {
        const male =
          enVoices.find((v) => /daniel|alex|fred|aaron|david|male|google us english/i.test(v.name)) ??
          enVoices[0];
        if (male) utt.voice = male;
        utt.pitch = 0.82;
        utt.rate = 0.96;
      } else {
        const female =
          enVoices.find((v) => /samantha|victoria|karen|moira|zira|female|ava|allison/i.test(v.name)) ??
          enVoices[enVoices.length - 1];
        if (female) utt.voice = female;
        utt.pitch = 1.04;
        utt.rate = 1.02;
      }
      utt.volume = clamp(this.volume, 0, 1);
      window.speechSynthesis.speak(utt);
    } catch {
      // Ignore speech synthesis restrictions
    }
  }

  private triggerCue(cue: SoundCue): void {
    if (!this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    if (cue.type === 'rhodes' && cue.freq) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = cue.freq;
      const bell = ctx.createOscillator();
      bell.type = 'triangle';
      bell.frequency.value = cue.freq * 2;
      const bellGain = ctx.createGain();
      bellGain.gain.setValueAtTime(0.08, now);
      bellGain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

      const env = ctx.createGain();
      const dur = cue.dur ?? 3.2;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(cue.vel ?? 0.068, now + 0.025);
      env.gain.exponentialRampToValueAtTime(0.0008, now + dur);

      osc.connect(env);
      bell.connect(bellGain);
      bellGain.connect(env);
      env.connect(this.masterGain);

      osc.start(now);
      bell.start(now);
      osc.stop(now + dur + 0.05);
      bell.stop(now + 0.4);
    } else if (cue.type === 'bass' && cue.freq) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = cue.freq;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 260;
      const env = ctx.createGain();
      const dur = cue.dur ?? 3.4;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(cue.vel ?? 0.075, now + 0.04);
      env.gain.exponentialRampToValueAtTime(0.0008, now + dur);
      osc.connect(lp);
      lp.connect(env);
      env.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + dur + 0.05);
    } else if (cue.type === 'glassesClick') {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2200, now);
      osc.frequency.exponentialRampToValueAtTime(1100, now + 0.03);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.045, now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.04);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.05);
    } else if (cue.type === 'laptopClose') {
      const thud = ctx.createOscillator();
      thud.type = 'triangle';
      thud.frequency.setValueAtTime(210, now);
      thud.frequency.exponentialRampToValueAtTime(64, now + 0.09);
      const tg = ctx.createGain();
      tg.gain.setValueAtTime(0.28, now);
      tg.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      thud.connect(tg);
      tg.connect(this.masterGain);
      thud.start(now);
      thud.stop(now + 0.13);

      const len = Math.floor(ctx.sampleRate * 0.05);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.2));
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 2800;
      const ng = ctx.createGain();
      ng.gain.value = 0.22;
      src.connect(bp);
      bp.connect(ng);
      ng.connect(this.masterGain);
      src.start(now);
    } else if (cue.type === 'zipper') {
      const dur = 0.72;
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const p = i / len;
        const teeth = Math.sin(p * Math.PI * 115) > 0 ? 1 : 0.2;
        const env = Math.sin(p * Math.PI);
        d[i] = (Math.random() * 2 - 1) * teeth * env;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1900, now);
      bp.frequency.linearRampToValueAtTime(3400, now + dur);
      bp.Q.value = 2.8;
      const g = ctx.createGain();
      g.gain.value = 0.19;
      src.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      src.start(now);
    } else if (cue.type === 'clockClack') {
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(980, now);
      osc.frequency.exponentialRampToValueAtTime(320, now + 0.035);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1800;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.11, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.06);
    } else if (cue.type === 'chairScrape') {
      const dur = 0.34;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.linearRampToValueAtTime(180, now + dur);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 620;
      bp.Q.value = 5.5;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.11, now + 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + dur + 0.04);
    } else if (cue.type === 'footstep') {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(118, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.065);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.09, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.09);
    } else if (cue.type === 'doorClick') {
      const thud = ctx.createOscillator();
      thud.type = 'sine';
      thud.frequency.setValueAtTime(115, now);
      thud.frequency.exponentialRampToValueAtTime(38, now + 0.16);
      const tg = ctx.createGain();
      tg.gain.setValueAtTime(0.36, now);
      tg.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      thud.connect(tg);
      tg.connect(this.masterGain);
      thud.start(now);
      thud.stop(now + 0.21);

      const click = ctx.createOscillator();
      click.type = 'triangle';
      click.frequency.setValueAtTime(1750, now + 0.055);
      click.frequency.exponentialRampToValueAtTime(520, now + 0.095);
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(0.0001, now);
      cg.gain.setValueAtTime(0.18, now + 0.055);
      cg.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      click.connect(cg);
      cg.connect(this.masterGain);
      click.start(now + 0.055);
      click.stop(now + 0.12);
    }
  }

  public dispose(): void {
    this.stopActiveVoice();
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
