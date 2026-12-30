import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import type { PivotAudioEngine } from '../story/pivotAudio';
import { SHORT_DURATION } from '../story/types';
import { CANVAS_H, CANVAS_W, PivotFilmEngine25D } from './pivotEngine25d';

export interface TikTokMp4ExportOptions {
  engine: PivotFilmEngine25D;
  audio: PivotAudioEngine;
  captionsOn: boolean;
  fps?: number;
  width?: number;
  height?: number;
  videoBitrate?: number;
  audioBitrate?: number;
  onProgress?: (progress01: number, stage: string) => void;
  signal?: AbortSignal;
}

export interface TikTokMp4ExportResult {
  blob: Blob;
  filename: string;
  sizeMb: string;
  codecLabel: string;
}

export function isWebCodecsMp4Supported(): boolean {
  return (
    typeof VideoEncoder !== 'undefined' &&
    typeof AudioEncoder !== 'undefined' &&
    typeof VideoFrame !== 'undefined' &&
    typeof AudioData !== 'undefined'
  );
}

interface SupportedVideoConfig {
  config: VideoEncoderConfig;
  label: string;
}

async function pickSupportedH264Config(
  width: number,
  height: number,
  fps: number,
  bitrate: number
): Promise<SupportedVideoConfig | null> {
  // Ordered from TikTok's golden native upload spec (H.264 High/Main L4.1 @ 1080x1920 30fps)
  // down to broadest hardware/software H.264 Level 4.0/4.1 compatibility.
  const codecProfiles: { codec: string; label: string }[] = [
    { codec: 'avc1.640029', label: 'H.264 High L4.1' },
    { codec: 'avc1.4D4029', label: 'H.264 Main L4.1' },
    { codec: 'avc1.640028', label: 'H.264 High L4.0' },
    { codec: 'avc1.4D4028', label: 'H.264 Main L4.0' },
    { codec: 'avc1.42E028', label: 'H.264 Baseline L4.0' },
    { codec: 'avc1.420029', label: 'H.264 Baseline L4.1' },
  ];

  const accelModes: HardwareAcceleration[] = ['prefer-hardware', 'no-preference', 'prefer-software'];

  for (const accel of accelModes) {
    for (const profile of codecProfiles) {
      const config: VideoEncoderConfig = {
        codec: profile.codec,
        width,
        height,
        bitrate,
        framerate: fps,
        hardwareAcceleration: accel,
        avc: { format: 'avc' },
      };
      try {
        const support = await VideoEncoder.isConfigSupported(config);
        if (support.supported) {
          return { config: support.config ?? config, label: profile.label };
        }
      } catch {
        // Try next profile
      }
    }
  }
  return null;
}

interface SupportedAudioConfig {
  config: AudioEncoderConfig;
  muxerCodec: 'aac' | 'opus';
  sampleRate: number;
  label: string;
}

async function pickSupportedAudioConfig(bitrate: number): Promise<SupportedAudioConfig | null> {
  const candidates: {
    codec: string;
    muxerCodec: 'aac' | 'opus';
    sampleRate: number;
    label: string;
  }[] = [
    { codec: 'mp4a.40.2', muxerCodec: 'aac', sampleRate: 48000, label: 'AAC-LC 48kHz' },
    { codec: 'mp4a.40.2', muxerCodec: 'aac', sampleRate: 44100, label: 'AAC-LC 44.1kHz' },
    { codec: 'opus', muxerCodec: 'opus', sampleRate: 48000, label: 'Opus 48kHz' },
  ];

  for (const c of candidates) {
    const config: AudioEncoderConfig = {
      codec: c.codec,
      numberOfChannels: 2,
      sampleRate: c.sampleRate,
      bitrate,
    };
    try {
      const support = await AudioEncoder.isConfigSupported(config);
      if (support.supported) {
        return {
          config: support.config ?? config,
          muxerCodec: c.muxerCodec,
          sampleRate: c.sampleRate,
          label: c.label,
        };
      }
    } catch {
      // Try next audio codec
    }
  }
  return null;
}

/**
 * Renders a deterministic, constant-frame-rate (CFR), fast-start 1080×1920 H.264 MP4
 * with AAC-LC stereo audio—specifically engineered so TikTok, Reels, YouTube Shorts,
 * CapCut, and iOS Photos play and transcode it with zero glitches or frame drops.
 */
export async function exportTikTokMp4(
  opts: TikTokMp4ExportOptions
): Promise<TikTokMp4ExportResult> {
  const {
    engine,
    audio,
    captionsOn,
    fps = 30,
    width = 1080,
    height = 1920,
    videoBitrate = 8_000_000,
    audioBitrate = 192_000,
    onProgress,
    signal,
  } = opts;

  if (!isWebCodecsMp4Supported()) {
    throw new Error('WebCodecs MP4 encoder not supported in this browser.');
  }

  const checkAborted = () => {
    if (signal?.aborted) {
      throw new DOMException('Export cancelled', 'AbortError');
    }
  };

  onProgress?.(0.02, 'Preparing 1080×1920 H.264 encoder...');
  await engine.waitUntilReady();
  checkAborted();

  const [videoSupport, audioSupport] = await Promise.all([
    pickSupportedH264Config(width, height, fps, videoBitrate),
    pickSupportedAudioConfig(audioBitrate),
  ]);

  if (!videoSupport) {
    throw new Error('No supported H.264 Level 4.x VideoEncoder profile available.');
  }
  if (!audioSupport) {
    throw new Error('No supported AAC/Opus AudioEncoder profile available.');
  }

  // Step 1: Render exact deterministic stereo soundtrack via OfflineAudioContext
  onProgress?.(0.06, 'Mixing studio audio track...');
  const mixedAudio = await audio.renderOfflineMix(SHORT_DURATION, audioSupport.sampleRate);
  checkAborted();

  // Step 2: Set up fast-start standard non-fragmented MP4 muxer (moov atom at front!)
  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: {
      codec: 'avc',
      width,
      height,
      frameRate: fps,
    },
    audio: {
      codec: audioSupport.muxerCodec,
      numberOfChannels: 2,
      sampleRate: audioSupport.sampleRate,
    },
    fastStart: 'in-memory',
    firstTimestampBehavior: 'offset',
  });

  let encodeError: Error | null = null;

  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => {
      muxer.addVideoChunk(chunk, meta);
    },
    error: (err) => {
      encodeError = err instanceof Error ? err : new Error(String(err));
    },
  });

  const audioEncoder = new AudioEncoder({
    output: (chunk, meta) => {
      muxer.addAudioChunk(chunk, meta);
    },
    error: (err) => {
      encodeError = err instanceof Error ? err : new Error(String(err));
    },
  });

  videoEncoder.configure(videoSupport.config);
  audioEncoder.configure(audioSupport.config);

  // Offscreen dedicated 1080×1920 2D canvas (never interferes with the live preview canvas)
  const renderCanvas = document.createElement('canvas');
  renderCanvas.width = width;
  renderCanvas.height = height;
  const ctx = renderCanvas.getContext('2d', { alpha: false });
  if (!ctx) {
    videoEncoder.close();
    audioEncoder.close();
    throw new Error('Could not initialize offscreen 2D canvas for MP4 render.');
  }

  const scaleX = width / CANVAS_W;
  const scaleY = height / CANVAS_H;
  const totalFrames = Math.ceil(SHORT_DURATION * fps);
  const frameDurationUs = Math.round(1_000_000 / fps);

  try {
    // Step 3: Render & encode all 1,062 frames deterministically at exact constant 30fps
    for (let i = 0; i < totalFrames; i++) {
      checkAborted();
      if (encodeError) throw encodeError;

      const t = Math.min(SHORT_DURATION, i / fps);
      const voiceSample = audio.sampleVoiceLipSyncAt(t);

      ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
      engine.render(ctx, {
        time: t,
        captionsOn,
        safeZones: false,
        isPlaying: true,
        liveVoiceLevel: voiceSample.level,
        liveVoiceSpeaker: voiceSample.speaker,
        hasRealVoiceTrack: voiceSample.hasRealTrack,
      });

      const timestampUs = Math.round((i * 1_000_000) / fps);
      const frame = new VideoFrame(renderCanvas, {
        timestamp: timestampUs,
        duration: frameDurationUs,
      });

      // Clean 1-second GOP keyframes (every 30 frames) for instant seeking & smooth TikTok decode
      videoEncoder.encode(frame, { keyFrame: i % fps === 0 });
      frame.close();

      // Apply backpressure so encoder queue never bloats memory
      while (videoEncoder.encodeQueueSize > 8) {
        checkAborted();
        if (encodeError) throw encodeError;
        await new Promise((r) => setTimeout(r, 6));
      }

      if (i % 6 === 0 || i === totalFrames - 1) {
        const pct = 0.08 + (i / totalFrames) * 0.8;
        onProgress?.(pct, `Encoding 1080×1920 30fps H.264 (${Math.round((i / totalFrames) * 100)}%)`);
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    // Step 4: Encode stereo PCM soundtrack into AAC-LC (or Opus fallback) with exact timestamps
    onProgress?.(0.9, `Encoding ${audioSupport.label} audio...`);
    const ch0 = mixedAudio.getChannelData(0);
    const ch1 = mixedAudio.numberOfChannels > 1 ? mixedAudio.getChannelData(1) : ch0;
    const totalSamples = mixedAudio.length;
    const chunkSize = 4096;

    for (let offset = 0; offset < totalSamples; offset += chunkSize) {
      checkAborted();
      if (encodeError) throw encodeError;

      const frames = Math.min(chunkSize, totalSamples - offset);
      const planar = new Float32Array(frames * 2);
      planar.set(ch0.subarray(offset, offset + frames), 0);
      planar.set(ch1.subarray(offset, offset + frames), frames);

      const audioData = new AudioData({
        format: 'f32-planar',
        sampleRate: audioSupport.sampleRate,
        numberOfFrames: frames,
        numberOfChannels: 2,
        timestamp: Math.round((offset / audioSupport.sampleRate) * 1_000_000),
        data: planar,
      });

      audioEncoder.encode(audioData);
      audioData.close();

      while (audioEncoder.encodeQueueSize > 16) {
        checkAborted();
        if (encodeError) throw encodeError;
        await new Promise((r) => setTimeout(r, 4));
      }
    }

    // Step 5: Flush encoders & finalize fast-start MP4 container
    onProgress?.(0.96, 'Finalizing TikTok-ready MP4...');
    await Promise.all([videoEncoder.flush(), audioEncoder.flush()]);
    if (encodeError) throw encodeError;

    muxer.finalize();
    videoEncoder.close();
    audioEncoder.close();

    const blob = new Blob([target.buffer], { type: 'video/mp4' });
    const sizeMb = (blob.size / (1024 * 1024)).toFixed(1);
    onProgress?.(1, 'Ready!');

    return {
      blob,
      filename: 'the-pivot-chessaos-tiktok-1080x1920.mp4',
      sizeMb,
      codecLabel: `${videoSupport.label} · ${fps}fps CFR · ${audioSupport.label}`,
    };
  } catch (err) {
    try {
      if (videoEncoder.state !== 'closed') videoEncoder.close();
    } catch {
      // ignore close cleanup errors
    }
    try {
      if (audioEncoder.state !== 'closed') audioEncoder.close();
    } catch {
      // ignore close cleanup errors
    }
    throw err;
  }
}
