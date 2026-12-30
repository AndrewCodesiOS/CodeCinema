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
    | 'hookDrop'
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
    [0.5, [53, 57, 60, 64], 38],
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

  // Opening 0.5s viral whip-zoom hook hit + synced comedy foley cues
  cues.push({ time: 0.01, type: 'hookDrop' });
  cues.push({ time: 6.72, type: 'glassesClick' });
  cues.push({ time: 14.72, type: 'laptopClose' });
  cues.push({ time: 16.66, type: 'zipper' });
  cues.push({ time: 18.42, type: 'clockClack' });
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
  private aiVoiceRaw = new Map<number, ArrayBuffer>();
  private aiVoiceBuffers = new Map<number, AudioBuffer>();
  private aiVoicesPrefetched = false;
  private aiVoicesDecodePromise: Promise<void> | null = null;

  private activeVoiceSource: AudioBufferSourceNode | null = null;
  private activeVoiceSpeaker: Speaker | null = null;
  private voiceTimeData = new Uint8Array(256);
  private feminizeSettings: FeminizeSettings = { ...DEFAULT_FEMINIZE };

  private volume = 0.85;
  private muted = false;
  private aiVoicesEnabled = true;
  private isPlaying = false;

  constructor() {
    this.prefetchAiVoices();
  }

  /**
   * Pre-fetches the 6 pre-generated studio AI voice tracks on startup so playback
   * is instant the moment the user hits Play (and works 100% statically on GitHub Pages).
   */
  public prefetchAiVoices(): void {
    if (this.aiVoicesPrefetched || typeof fetch === 'undefined') return;
    this.aiVoicesPrefetched = true;
    for (const line of DIALOGUE_LINES) {
      void fetch(`./assets/voices/line-${line.id}.wav`)
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .then((buf) => {
          if (buf) {
            this.aiVoiceRaw.set(line.id, buf);
            if (this.ctx) {
              void this.decodeSingleAiVoice(line.id, buf);
            }
          }
        })
        .catch(() => {
          // Graceful fallback if offline
        });
    }
  }

  private async decodeSingleAiVoice(lineId: number, raw: ArrayBuffer): Promise<void> {
    if (!this.ctx || this.aiVoiceBuffers.has(lineId)) return;
    try {
      const decoded = await this.ctx.decodeAudioData(raw.slice(0));
      this.aiVoiceBuffers.set(lineId, decoded);
    } catch {
      // Ignore decode failure
    }
  }

  public async ensureAiVoicesReady(): Promise<void> {
    this.init();
    if (!this.ctx) return;
    if (this.aiVoiceBuffers.size === DIALOGUE_LINES.length) return;
    if (this.aiVoicesDecodePromise) {
      await this.aiVoicesDecodePromise;
      return;
    }
    this.aiVoicesDecodePromise = (async () => {
      await Promise.all(
        DIALOGUE_LINES.map(async (line) => {
          if (this.aiVoiceBuffers.has(line.id)) return;
          let raw = this.aiVoiceRaw.get(line.id);
          if (!raw) {
            try {
              const res = await fetch(`./assets/voices/line-${line.id}.wav`);
              if (res.ok) {
                raw = await res.arrayBuffer();
                this.aiVoiceRaw.set(line.id, raw);
              }
            } catch {
              return;
            }
          }
          if (raw) {
            await this.decodeSingleAiVoice(line.id, raw);
          }
        })
      );
      this.aiVoicesDecodePromise = null;
    })();
    await this.aiVoicesDecodePromise;
  }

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

    // Decode any already pre-fetched AI voice WAVs immediately into AudioBuffers
    for (const [id, raw] of this.aiVoiceRaw.entries()) {
      void this.decodeSingleAiVoice(id, raw);
    }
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

  public async previewAiLine(lineId: number): Promise<void> {
    await this.ensureAiVoicesReady();
    const buf = this.aiVoiceBuffers.get(lineId);
    const line = DIALOGUE_LINES.find((l) => l.id === lineId);
    if (!buf || !line) return;
    this.stopActiveVoice();
    this.playBufferOnVoiceBus(buf, line.speaker);
  }

  public hasAudioTrackForLine(lineId: number): boolean {
    if (this.recordedTakes.has(lineId)) return true;
    return this.aiVoicesEnabled && (this.aiVoiceBuffers.has(lineId) || this.aiVoiceRaw.has(lineId));
  }

  private getVoiceBufferForLine(lineId: number): AudioBuffer | null {
    const customTake = this.recordedTakes.get(lineId);
    if (customTake) return customTake.processed;
    if (this.aiVoicesEnabled) {
      return this.aiVoiceBuffers.get(lineId) ?? null;
    }
    return null;
  }

  /**
   * Computes exact frame-accurate voice lip-sync amplitude at timestamp `time`
   * directly from the active dialogue AudioBuffer (used by deterministic offline MP4 export).
   */
  public sampleVoiceLipSyncAt(time: number): {
    level: number;
    speaker: Speaker | null;
    hasRealTrack: boolean;
  } {
    if (this.muted) {
      return { level: 0, speaker: null, hasRealTrack: true };
    }
    for (const line of DIALOGUE_LINES) {
      const buf = this.getVoiceBufferForLine(line.id);
      if (!buf) continue;
      const offsetSec = time - line.start;
      if (offsetSec >= 0 && offsetSec < buf.duration) {
        const ch = buf.getChannelData(0);
        const center = Math.floor(offsetSec * buf.sampleRate);
        const halfWin = Math.floor(buf.sampleRate * 0.018);
        const start = Math.max(0, center - halfWin);
        const end = Math.min(ch.length, center + halfWin);
        if (end <= start) {
          return { level: 0, speaker: line.speaker, hasRealTrack: true };
        }
        let sumSq = 0;
        for (let i = start; i < end; i++) {
          const v = ch[i];
          sumSq += v * v;
        }
        const rms = Math.sqrt(sumSq / (end - start));
        const gated = rms < 0.018 ? 0 : Math.pow(clamp((rms - 0.018) * 5.8, 0, 1), 0.78);
        return { level: gated, speaker: line.speaker, hasRealTrack: true };
      }
    }
    const activeLine = DIALOGUE_LINES.find((l) => time >= l.start && time <= l.end);
    return {
      level: 0,
      speaker: activeLine?.speaker ?? null,
      hasRealTrack: activeLine ? this.hasAudioTrackForLine(activeLine.id) : false,
    };
  }

  /**
   * Renders the complete 35.4s stereo soundtrack (room tone, 3-beat hook sting,
   * Rhodes & bass underscore, foley, and all AI or custom recorded voices)
   * deterministically via OfflineAudioContext for glitch-free CFR MP4 export.
   */
  public async renderOfflineMix(durationSeconds: number, sampleRate = 48000): Promise<AudioBuffer> {
    await this.ensureAiVoicesReady();

    const totalSamples = Math.ceil(durationSeconds * sampleRate);
    const offline = new OfflineAudioContext(2, totalSamples, sampleRate);

    // Master bus with gentle broadcast limiter so AAC encoding never clips on transients
    const masterGain = offline.createGain();
    masterGain.gain.value = this.muted ? 0 : this.volume;

    const limiter = offline.createDynamicsCompressor();
    limiter.threshold.value = -1.5;
    limiter.knee.value = 6;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.08;

    masterGain.connect(limiter);
    limiter.connect(offline.destination);

    // Quiet 5:00 a.m. refrigerator room tone (fading cleanly out at the end)
    const humOsc1 = offline.createOscillator();
    const humOsc2 = offline.createOscillator();
    humOsc1.type = 'sine';
    humOsc2.type = 'triangle';
    humOsc1.frequency.value = 60;
    humOsc2.frequency.value = 120.2;

    const humFilter = offline.createBiquadFilter();
    humFilter.type = 'lowpass';
    humFilter.frequency.value = 155;

    const fridgeGain = offline.createGain();
    fridgeGain.gain.setValueAtTime(0.025, 0);
    fridgeGain.gain.setValueAtTime(0.025, Math.max(0, durationSeconds - 0.9));
    fridgeGain.gain.linearRampToValueAtTime(0, durationSeconds);

    humOsc1.connect(humFilter);
    humOsc2.connect(humFilter);
    humFilter.connect(fridgeGain);
    fridgeGain.connect(masterGain);

    humOsc1.start(0);
    humOsc2.start(0);
    humOsc1.stop(durationSeconds);
    humOsc2.stop(durationSeconds);

    // Schedule all foley, hook sting, Rhodes & bass cues at exact timestamps
    for (const cue of this.cues) {
      if (cue.time < durationSeconds) {
        this.scheduleCueOnContext(offline, masterGain, cue, Math.max(0, cue.time));
      }
    }

    // Schedule all dialogue voice tracks on a dedicated voice bus
    if (!this.muted) {
      const voiceBus = offline.createGain();
      voiceBus.gain.value = 1.15;
      voiceBus.connect(masterGain);

      for (const line of DIALOGUE_LINES) {
        const buf = this.getVoiceBufferForLine(line.id);
        if (!buf) continue;
        const src = offline.createBufferSource();
        src.buffer = buf;
        src.connect(voiceBus);
        src.start(line.start);
      }
    }

    return offline.startRendering();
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
    // Crisp noise gate + expressive vowel curve so mouth closes cleanly on silence
    const gated = rms < 0.018 ? 0 : Math.pow(clamp((rms - 0.018) * 5.8, 0, 1), 0.78);
    return {
      level: gated,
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
    this.aiVoicesEnabled = enabled;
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
          // Priority 1: User's custom recorded (and feminized) take on the Web Audio bus
          this.playBufferOnVoiceBus(customTake.processed, line.speaker);
        } else if (this.aiVoicesEnabled) {
          const aiBuf = this.aiVoiceBuffers.get(line.id);
          if (aiBuf) {
            // Priority 2: Pre-generated studio AI voice (real live lip-sync + baked into video export!)
            this.playBufferOnVoiceBus(aiBuf, line.speaker);
          } else {
            // Fallback while audio decodes
            void this.ensureAiVoicesReady();
            this.speakSyntheticLine(line);
          }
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
    this.scheduleCueOnContext(this.ctx, this.masterGain, cue, this.ctx.currentTime);
  }

  private scheduleCueOnContext(
    ctx: BaseAudioContext,
    dest: AudioNode,
    cue: SoundCue,
    now: number
  ): void {

    if (cue.type === 'hookDrop') {
      // 3-Beat Viral 0.5s Cold-Open Audio Sting:
      // 1) t+0.06s: 4:59 -> 5:00 AM crisp digital alarm BEEP + cinema sub-bass impact drop!
      const beep = ctx.createOscillator();
      beep.type = 'square';
      beep.frequency.setValueAtTime(1760, now + 0.055);
      const beepFilter = ctx.createBiquadFilter();
      beepFilter.type = 'bandpass';
      beepFilter.frequency.value = 1850;
      beepFilter.Q.value = 2.4;
      const beepGain = ctx.createGain();
      beepGain.gain.setValueAtTime(0.0001, now + 0.055);
      beepGain.gain.linearRampToValueAtTime(0.14, now + 0.062);
      beepGain.gain.exponentialRampToValueAtTime(0.001, now + 0.145);
      beep.connect(beepFilter);
      beepFilter.connect(beepGain);
      beepGain.connect(dest);
      beep.start(now + 0.055);
      beep.stop(now + 0.155);

      const sub = ctx.createOscillator();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(118, now + 0.055);
      sub.frequency.exponentialRampToValueAtTime(36, now + 0.24);
      const subGain = ctx.createGain();
      subGain.gain.setValueAtTime(0.001, now + 0.055);
      subGain.gain.linearRampToValueAtTime(0.28, now + 0.068);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      sub.connect(subGain);
      subGain.connect(dest);
      sub.start(now + 0.055);
      sub.stop(now + 0.3);

      // 2) t+0.175s: Iconic sunglasses blade-gleam SHING + tight low kick thump!
      const shing1 = ctx.createOscillator();
      const shing2 = ctx.createOscillator();
      shing1.type = 'sine';
      shing2.type = 'triangle';
      shing1.frequency.setValueAtTime(2480, now + 0.175);
      shing1.frequency.exponentialRampToValueAtTime(3960, now + 0.31);
      shing2.frequency.setValueAtTime(3720, now + 0.175);
      shing2.frequency.exponentialRampToValueAtTime(5240, now + 0.31);
      const shingGain = ctx.createGain();
      shingGain.gain.setValueAtTime(0.0001, now + 0.175);
      shingGain.gain.linearRampToValueAtTime(0.09, now + 0.195);
      shingGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.33);
      shing1.connect(shingGain);
      shing2.connect(shingGain);
      shingGain.connect(dest);
      shing1.start(now + 0.175);
      shing2.start(now + 0.175);
      shing1.stop(now + 0.34);
      shing2.stop(now + 0.34);

      const kick = ctx.createOscillator();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(140, now + 0.175);
      kick.frequency.exponentialRampToValueAtTime(44, now + 0.27);
      const kickGain = ctx.createGain();
      kickGain.gain.setValueAtTime(0.24, now + 0.175);
      kickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.29);
      kick.connect(kickGain);
      kickGain.connect(dest);
      kick.start(now + 0.175);
      kick.stop(now + 0.3);

      // 3) t+0.33s: Crisp airy whip-zoom WHOOSH snapping into the wide kitchen reveal
      const len = Math.floor(ctx.sampleRate * 0.2);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 1.6;
      bp.frequency.setValueAtTime(520, now + 0.33);
      bp.frequency.exponentialRampToValueAtTime(2400, now + 0.43);
      bp.frequency.exponentialRampToValueAtTime(360, now + 0.53);
      const whooshGain = ctx.createGain();
      whooshGain.gain.setValueAtTime(0.001, now + 0.33);
      whooshGain.gain.linearRampToValueAtTime(0.14, now + 0.41);
      whooshGain.gain.exponentialRampToValueAtTime(0.001, now + 0.53);
      noise.connect(bp);
      bp.connect(whooshGain);
      whooshGain.connect(dest);
      noise.start(now + 0.33);
    } else if (cue.type === 'rhodes' && cue.freq) {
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
      env.connect(dest);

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
      env.connect(dest);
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
      g.connect(dest);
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
      tg.connect(dest);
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
      ng.connect(dest);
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
      g.connect(dest);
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
      g.connect(dest);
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
      g.connect(dest);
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
      g.connect(dest);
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
      tg.connect(dest);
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
      cg.connect(dest);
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
