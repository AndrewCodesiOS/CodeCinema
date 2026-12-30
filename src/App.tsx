import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Captions,
  Download,
  Frame,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { VoiceStudioPanel, type LiveMicFeedback } from './components/VoiceStudioPanel';
import { CHESSAOS_BRAND } from './story/chessaosBrand';
import { PivotAudioEngine } from './story/pivotAudio';
import { CANVAS_H, CANVAS_W, PivotFilmEngine25D } from './story25d/pivotEngine25d';
import { exportTikTokMp4, isWebCodecsMp4Supported } from './story25d/tiktokMp4Exporter';
import {
  DIALOGUE_LINES,
  formatShortTime,
  getActiveDialogue,
  getShotAtTime,
  SHORT_DURATION,
  SHOTS,
  type ShotCue,
} from './story/types';
import { DEFAULT_FEMINIZE, type FeminizeSettings } from './story/voiceProcessor';

type StudioTab = 'shots' | 'voices';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<PivotFilmEngine25D | null>(null);
  const audioRef = useRef<PivotAudioEngine | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const exportAbortRef = useRef<AbortController | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [captionsOn, setCaptionsOn] = useState(true);
  const [voiceoverOn, setVoiceoverOn] = useState(true);
  const [muted, setMuted] = useState(false);
  const [safeZones, setSafeZones] = useState(false);
  const [cleanFeed, setCleanFeed] = useState(false);
  const [activeTab, setActiveTab] = useState<StudioTab>('shots');
  const [isRecording, setIsRecording] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [readyDownload, setReadyDownload] = useState<{
    url: string;
    filename: string;
    sizeMb: string;
    meta?: string;
  } | null>(null);

  // Voice studio state
  const [recordedIds, setRecordedIds] = useState<Record<number, number>>({});
  const [feminize, setFeminize] = useState<FeminizeSettings>(DEFAULT_FEMINIZE);

  // Mutable animation loop refs so UI toggles never drop frames
  const playingRef = useRef(false);
  const timeRef = useRef(0);
  const captionsRef = useRef(true);
  const safeZonesRef = useRef(false);
  const recordingRef = useRef(false);
  const liveMicRef = useRef<LiveMicFeedback>({
    active: false,
    speaker: null,
    level: 0,
    time: null,
  });

  // Pre-fetch the 6 built-in AI voice tracks immediately on mount
  useEffect(() => {
    if (!audioRef.current) {
      audioRef.current = new PivotAudioEngine();
    }
  }, []);

  useEffect(() => {
    captionsRef.current = captionsOn;
  }, [captionsOn]);

  useEffect(() => {
    safeZonesRef.current = safeZones;
  }, [safeZones]);

  useEffect(() => {
    audioRef.current?.setVoiceover(voiceoverOn);
  }, [voiceoverOn]);

  useEffect(() => {
    audioRef.current?.setMuted(muted);
  }, [muted]);

  const ensureAudio = useCallback(() => {
    if (!audioRef.current) {
      audioRef.current = new PivotAudioEngine();
    }
    audioRef.current.init();
    audioRef.current.setMuted(muted);
    audioRef.current.setVoiceover(voiceoverOn);
    return audioRef.current;
  }, [muted, voiceoverOn]);

  const stopRecordingIfActive = useCallback(() => {
    if (exportAbortRef.current) {
      exportAbortRef.current.abort();
      exportAbortRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    recordingRef.current = false;
    setIsRecording(false);
  }, []);

  const startPlayback = useCallback(
    (fromTime?: number) => {
      const audio = ensureAudio();
      const target =
        fromTime !== undefined
          ? fromTime
          : timeRef.current >= SHORT_DURATION - 0.1
            ? 0
            : timeRef.current;

      const begin = () => {
        timeRef.current = target;
        setCurrentTime(target);
        audio.seek(target);
        audio.setPlaying(true);

        playingRef.current = true;
        setIsPlaying(true);
      };

      void audio.ensureAiVoicesReady().then(begin);
    },
    [ensureAudio]
  );

  const pausePlayback = useCallback(() => {
    playingRef.current = false;
    setIsPlaying(false);
    audioRef.current?.setPlaying(false);
    if (recordingRef.current) {
      stopRecordingIfActive();
    }
  }, [stopRecordingIfActive]);

  const togglePlay = useCallback(() => {
    if (playingRef.current) {
      pausePlayback();
    } else {
      startPlayback();
    }
  }, [pausePlayback, startPlayback]);

  const seekTo = useCallback((t: number) => {
    const clamped = Math.max(0, Math.min(SHORT_DURATION - 0.02, t));
    timeRef.current = clamped;
    setCurrentTime(clamped);
    audioRef.current?.seek(clamped);
  }, []);

  const jumpToShot = useCallback(
    (shot: ShotCue) => {
      startPlayback(shot.start);
    },
    [startPlayback]
  );

  const handleRecordedChange = useCallback((lineId: number, duration: number | null) => {
    setRecordedIds((prev) => {
      const next = { ...prev };
      if (duration === null) {
        delete next[lineId];
      } else {
        next[lineId] = duration;
      }
      return next;
    });
  }, []);

  const handleFeminizeChange = useCallback(
    (next: FeminizeSettings) => {
      setFeminize(next);
      const audio = ensureAudio();
      void audio.updateFeminizeSettings(next);
    },
    [ensureAudio]
  );

  const handleLiveMicUpdate = useCallback((feedback: LiveMicFeedback) => {
    liveMicRef.current = feedback;
    if (feedback.active && feedback.time !== null) {
      playingRef.current = false;
      setIsPlaying(false);
      audioRef.current?.setPlaying(false);
      timeRef.current = feedback.time;
    }
  }, []);

  // Direct TikTok-ready 1080×1920 30fps CFR H.264 + AAC-LC fast-start MP4 export!
  // Uses deterministic offline WebCodecs + mp4-muxer (zero VFR glitches or dropped frames),
  // with a clean non-fragmented 30fps L4.1 MediaRecorder fallback for browsers without WebCodecs.
  const handleRecordExport = useCallback(async () => {
    if (recordingRef.current) {
      stopRecordingIfActive();
      pausePlayback();
      setExportStatus('Export cancelled.');
      setExportProgress(0);
      return;
    }

    const canvas = canvasRef.current;
    const engine = engineRef.current;
    if (!canvas || !engine) return;

    // Pause live preview playback cleanly before rendering
    playingRef.current = false;
    setIsPlaying(false);
    audioRef.current?.setPlaying(false);

    const audio = ensureAudio();
    setSafeZones(false);
    safeZonesRef.current = false;

    setReadyDownload((prev) => {
      if (prev) URL.revokeObjectURL(prev.url);
      return null;
    });

    // Primary path: True constant-frame-rate (30fps CFR) H.264 High/Main L4.1 + AAC-LC fast-start MP4
    if (isWebCodecsMp4Supported()) {
      const controller = new AbortController();
      exportAbortRef.current = controller;
      recordingRef.current = true;
      setIsRecording(true);
      setExportProgress(2);
      setExportStatus('Preparing TikTok-ready 1080×1920 H.264 MP4...');

      try {
        const result = await exportTikTokMp4({
          engine,
          audio,
          captionsOn: captionsRef.current,
          fps: 30,
          width: 1080,
          height: 1920,
          videoBitrate: 8_000_000,
          audioBitrate: 192_000,
          signal: controller.signal,
          onProgress: (p01, stage) => {
            setExportProgress(Math.round(p01 * 100));
            setExportStatus(stage);
          },
        });

        const url = URL.createObjectURL(result.blob);
        setReadyDownload({
          url,
          filename: result.filename,
          sizeMb: result.sizeMb,
          meta: result.codecLabel,
        });

        const a = document.createElement('a');
        a.href = url;
        a.download = result.filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setExportStatus(`Ready · ${result.codecLabel} (${result.sizeMb} MB)`);
        exportAbortRef.current = null;
        recordingRef.current = false;
        setIsRecording(false);
        return;
      } catch (err) {
        exportAbortRef.current = null;
        recordingRef.current = false;
        setIsRecording(false);
        if (err instanceof DOMException && err.name === 'AbortError') {
          setExportStatus('Export cancelled.');
          setExportProgress(0);
          return;
        }
        // Fall through to upgraded MediaRecorder fallback if hardware WebCodecs fails
      }
    }

    // Fallback path for browsers without WebCodecs (30fps non-fragmented H.264 L4.1)
    if (typeof MediaRecorder === 'undefined') {
      setExportStatus(
        'Direct video export is not supported in this browser—use Clean Feed to screen record.'
      );
      return;
    }

    try {
      await audio.ensureAiVoicesReady();
      const videoStream = canvas.captureStream(30);
      const audioStream = audio.getAudioStream();
      const combined = new MediaStream([
        ...videoStream.getVideoTracks(),
        ...(audioStream ? audioStream.getAudioTracks() : []),
      ]);

      const candidates: { mime: string; ext: 'mp4' | 'webm' }[] = [
        { mime: 'video/mp4;codecs=avc1.640029,mp4a.40.2', ext: 'mp4' },
        { mime: 'video/mp4;codecs=avc1.4D4029,mp4a.40.2', ext: 'mp4' },
        { mime: 'video/mp4;codecs=avc1.640028,mp4a.40.2', ext: 'mp4' },
        { mime: 'video/mp4', ext: 'mp4' },
        { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
        { mime: 'video/webm', ext: 'webm' },
      ];
      const chosen = candidates.find((c) => MediaRecorder.isTypeSupported(c.mime));
      const ext = chosen?.ext ?? 'webm';
      const blobType = chosen?.mime ?? 'video/webm';
      const filename = `the-pivot-chessaos-tiktok-1080x1920.${ext}`;

      const recorder = chosen
        ? new MediaRecorder(combined, { mimeType: chosen.mime, videoBitsPerSecond: 8_000_000 })
        : new MediaRecorder(combined);

      recordedChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: blobType });
        const url = URL.createObjectURL(blob);
        const sizeMb = (blob.size / (1024 * 1024)).toFixed(1);
        setReadyDownload({ url, filename, sizeMb });

        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setExportStatus(`Ready · ${filename} (${sizeMb} MB)`);
      };

      recorderRef.current = recorder;
      recordingRef.current = true;
      setIsRecording(true);
      setExportProgress(0);
      setExportStatus(`Recording 1080×1920 30fps ${ext.toUpperCase()}...`);

      // Omit timeslice so MediaRecorder writes one clean non-fragmented file
      recorder.start();
      startPlayback(0);
    } catch {
      setExportStatus('Direct export failed here—use Clean Feed to screen record.');
      recordingRef.current = false;
      setIsRecording(false);
    }
  }, [ensureAudio, pausePlayback, startPlayback, stopRecordingIfActive]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'Escape' && cleanFeed) {
        setCleanFeed(false);
      } else if (e.key.toLowerCase() === 'r') {
        setCleanFeed((prev) => !prev);
      } else if (e.key.toLowerCase() === 'c') {
        setCaptionsOn((prev) => !prev);
      } else if (e.key.toLowerCase() === 'm') {
        setMuted((prev) => !prev);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        seekTo(timeRef.current + 2);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        seekTo(timeRef.current - 2);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [togglePlay, cleanFeed, seekTo]);

  // Main 60fps 1080x1920 vertical render loop with live custom voice lip-sync
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = 2;
    canvas.width = CANVAS_W * dpr;
    canvas.height = CANVAS_H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const engine = new PivotFilmEngine25D();
    engineRef.current = engine;
    let rafId = 0;
    let lastTs = performance.now();
    let lastUiSync = 0;
    let active = true;

    const tick = (now: number) => {
      if (!active) return;
      const dt = Math.min(0.08, (now - lastTs) / 1000);
      lastTs = now;

      if (playingRef.current) {
        timeRef.current += dt;
        if (timeRef.current >= SHORT_DURATION) {
          timeRef.current = SHORT_DURATION;
          playingRef.current = false;
          setIsPlaying(false);
          setCurrentTime(SHORT_DURATION);
          audioRef.current?.setPlaying(false);
          if (recordingRef.current) {
            stopRecordingIfActive();
          }
        } else {
          audioRef.current?.update(timeRef.current);
          if (now - lastUiSync > 70) {
            setCurrentTime(timeRef.current);
            lastUiSync = now;
          }
        }
      }

      const liveMic = liveMicRef.current;
      const liveVoice = liveMic.active
        ? { level: liveMic.level, speaker: liveMic.speaker }
        : audioRef.current?.getLiveVoiceState() ?? { level: 0, speaker: null };
      const activeLine = getActiveDialogue(timeRef.current);
      const hasRealVoiceTrack =
        liveMic.active ||
        (activeLine ? audioRef.current?.hasAudioTrackForLine(activeLine.id) ?? false : false);

      engine.render(ctx, {
        time: timeRef.current,
        captionsOn: captionsRef.current,
        safeZones: safeZonesRef.current,
        isPlaying: playingRef.current,
        liveVoiceLevel: liveVoice.level,
        liveVoiceSpeaker: liveVoice.speaker,
        hasRealVoiceTrack,
      });

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      active = false;
      cancelAnimationFrame(rafId);
      engineRef.current = null;
      audioRef.current?.dispose();
    };
  }, [stopRecordingIfActive]);

  const currentShot = getShotAtTime(currentTime);
  const progressPct = Math.min(100, Math.max(0, (currentTime / SHORT_DURATION) * 100));
  const recordedCount = Object.keys(recordedIds).length;

  return (
    <div
      className={`select-none flex ${
        cleanFeed
          ? 'fixed inset-0 w-screen h-screen overflow-hidden bg-black items-center justify-center'
          : 'min-h-screen w-full lg:h-screen lg:overflow-hidden bg-[#07080B] text-[#F2EFE9] flex-col lg:flex-row'
      }`}
    >
      {/* Primary Stage: 100% Unobstructed 9:16 Vertical Film Frame */}
      <main
        className={`flex items-center justify-center ${
          cleanFeed
            ? 'flex-1 min-h-0 p-3 bg-black h-full'
            : 'w-full lg:flex-1 lg:min-h-0 p-4 sm:p-6 bg-[#050609]'
        }`}
      >
        <div
          className={`relative aspect-[9/16] max-w-full overflow-hidden bg-[#04060A] ${
            cleanFeed
              ? 'h-[96vh] max-w-[96vw] shadow-2xl'
              : 'h-[64vh] sm:h-[70vh] max-h-[680px] lg:h-full lg:max-h-[calc(100vh-3rem)] rounded-xl shadow-[0_24px_80px_rgba(0,0,0,0.85)] ring-1 ring-white/10'
          }`}
        >
          <canvas
            ref={canvasRef}
            onClick={togglePlay}
            className="block w-full h-full cursor-pointer"
          />

          {!cleanFeed && !isPlaying && currentTime === 0 && (
            <button
              type="button"
              onClick={() => startPlayback(0)}
              aria-label="Play The Pivot"
              className="absolute inset-0 flex flex-col items-center justify-center bg-[#05070C]/35 hover:bg-[#05070C]/20 transition-colors cursor-pointer group"
            >
              <span className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-[#E5A94C] text-[#07080B] shadow-2xl group-hover:scale-105 transition-transform">
                <Play className="w-6 h-6 fill-current ml-0.5" aria-hidden="true" />
              </span>
              <span className="mt-3 text-xs font-medium tracking-wide text-[#F2EFE9]/90 bg-[#07080B]/70 px-3 py-1 rounded">
                Play 9:16 Short
              </span>
            </button>
          )}
        </div>
      </main>

      {/* Discreet corner exit button in Clean Feed mode */}
      {cleanFeed && (
        <div className="fixed bottom-5 right-5 flex items-center gap-3 opacity-35 hover:opacity-100 transition-opacity">
          <span className="text-xs text-[#F2EFE9]/75 font-timecode whitespace-nowrap">
            Space: Play/Pause · Esc: Exit
          </span>
          <button
            type="button"
            onClick={() => setCleanFeed(false)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#161922] border border-white/15 text-xs font-medium text-[#F2EFE9] hover:bg-[#1E2330] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Exit Clean Feed</span>
          </button>
        </div>
      )}

      {/* Right / Bottom Studio Rail (smoothly scrollable on both mobile and desktop) */}
      {!cleanFeed && (
        <aside className="w-full lg:w-[430px] xl:w-[470px] shrink-0 border-t lg:border-t-0 lg:border-l border-white/8 bg-[#0C0E14] flex flex-col lg:h-screen lg:overflow-y-auto">
          {/* Header */}
          <div className="px-6 pt-5 pb-3.5 border-b border-white/8">
            <div className="flex items-baseline justify-between gap-4">
              <h1 className="font-cinema text-2xl sm:text-3xl font-medium tracking-tight text-[#F2EFE9] whitespace-nowrap">
                The Pivot
              </h1>
              <a
                href={CHESSAOS_BRAND.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-tight text-[#F2EFE9]/80 hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                <img
                  src={CHESSAOS_BRAND.iconAsset}
                  alt="Chessaos"
                  className="w-4 h-4 rounded-sm object-cover"
                />
                <span>
                  Chess<span className="text-[#28C9AA]">aos</span>
                </span>
              </a>
            </div>
            <div className="mt-1 flex items-center justify-between gap-2 text-xs text-[#F2EFE9]/55">
              <span>Studio 2.5D · 5:00 a.m. kitchen short</span>
              <span className="font-timecode text-[11px] text-[#F2EFE9]/45 whitespace-nowrap shrink-0">
                1080×1920 · 0:35
              </span>
            </div>
          </div>

          {/* Transport, Download & Toggles */}
          <div className="px-6 py-4 border-b border-white/8 space-y-3.5">
            {/* Scrubber */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-[#E5A94C] font-medium truncate pr-2">
                  {currentShot.label}
                </span>
                <span className="font-timecode text-[#F2EFE9]/65 shrink-0">
                  {formatShortTime(currentTime)} / {formatShortTime(SHORT_DURATION)}
                </span>
              </div>

              <div className="relative flex items-center h-5">
                <input
                  type="range"
                  min={0}
                  max={SHORT_DURATION}
                  step={0.05}
                  value={currentTime}
                  onChange={(e) => seekTo(parseFloat(e.target.value))}
                  aria-label="Timeline scrubber"
                  className="cinema-slider w-full relative z-10"
                />
                <div
                  className="pointer-events-none absolute left-0 h-[3px] bg-[#E5A94C] rounded-full"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            {/* Play / Restart / Clean Feed */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={togglePlay}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-[#E5A94C] text-[#07080B] text-sm font-semibold hover:bg-[#EEB966] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5A94C]"
              >
                {isPlaying ? (
                  <>
                    <Pause className="w-4 h-4 fill-current" aria-hidden="true" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                    <span>{currentTime >= SHORT_DURATION - 0.1 ? 'Replay' : 'Play'}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => startPlayback(0)}
                title="Restart from 0:00"
                aria-label="Restart from beginning"
                className="inline-flex items-center justify-center w-10 h-10 rounded-md border border-white/12 text-[#F2EFE9]/80 hover:text-[#F2EFE9] hover:bg-white/6 transition-colors shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => setCleanFeed(true)}
                title="Hide studio controls for clean screen recording (R)"
                className="inline-flex items-center gap-2 px-3.5 h-10 rounded-md border border-white/12 text-xs font-medium text-[#F2EFE9]/85 hover:text-[#F2EFE9] hover:bg-white/6 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Clean Feed</span>
              </button>
            </div>

            {/* Direct TikTok-Ready MP4 Download Button + Ready Save Link */}
            <div className="space-y-2">
              <button
                type="button"
                onClick={handleRecordExport}
                className={`relative overflow-hidden w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5A94C] ${
                  isRecording
                    ? 'bg-[#6E2332] text-[#F2EFE9] hover:bg-[#822B3D]'
                    : 'bg-[#F2EFE9] text-[#07080B] hover:bg-white'
                }`}
              >
                {isRecording && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-0 left-0 bg-[#A6364A]/65 transition-all"
                    style={{
                      width: `${exportAbortRef.current ? exportProgress : progressPct}%`,
                    }}
                  />
                )}
                <span className="relative z-10 inline-flex items-center gap-2">
                  {isRecording ? (
                    <>
                      <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      <span>
                        Exporting MP4 ({Math.round(exportAbortRef.current ? exportProgress : progressPct)}%) — Cancel
                      </span>
                    </>
                  ) : (
                    <>
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Download TikTok MP4 (1080×1920)</span>
                    </>
                  )}
                </span>
              </button>

              {readyDownload && !isRecording && (
                <a
                  href={readyDownload.url}
                  download={readyDownload.filename}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md border border-[#E5A94C]/40 bg-[#E5A94C]/12 text-[#E5A94C] hover:bg-[#E5A94C]/20 text-xs font-medium transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    Save {readyDownload.filename} ({readyDownload.sizeMb} MB)
                  </span>
                </a>
              )}

              {exportStatus && (
                <p className="text-[11px] text-[#F2EFE9]/55 text-center">{exportStatus}</p>
              )}
            </div>

            {/* Toggles */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setCaptionsOn((v) => !v)}
                aria-pressed={captionsOn}
                className={`inline-flex items-center justify-center gap-2 px-3 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  captionsOn
                    ? 'bg-white/12 text-[#F2EFE9]'
                    : 'bg-transparent border border-white/8 text-[#F2EFE9]/55 hover:text-[#F2EFE9]'
                }`}
              >
                <Captions className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Captions {captionsOn ? 'On' : 'Off'}</span>
              </button>

              <button
                type="button"
                onClick={() => setVoiceoverOn((v) => !v)}
                aria-pressed={voiceoverOn}
                className={`inline-flex items-center justify-center gap-2 px-3 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  voiceoverOn
                    ? 'bg-white/12 text-[#F2EFE9]'
                    : 'bg-transparent border border-white/8 text-[#F2EFE9]/55 hover:text-[#F2EFE9]'
                }`}
              >
                {voiceoverOn ? (
                  <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <MicOff className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>AI Voices {voiceoverOn ? 'On' : 'Off'}</span>
              </button>

              <button
                type="button"
                onClick={() => setMuted((v) => !v)}
                aria-pressed={!muted}
                className={`inline-flex items-center justify-center gap-2 px-3 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  !muted
                    ? 'bg-white/12 text-[#F2EFE9]'
                    : 'bg-transparent border border-white/8 text-[#F2EFE9]/55 hover:text-[#F2EFE9]'
                }`}
              >
                {muted ? (
                  <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{muted ? 'Audio Muted' : 'Audio On'}</span>
              </button>

              <button
                type="button"
                onClick={() => setSafeZones((v) => !v)}
                aria-pressed={safeZones}
                className={`inline-flex items-center justify-center gap-2 px-3 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  safeZones
                    ? 'bg-[#E5A94C]/20 text-[#E5A94C] border border-[#E5A94C]/35'
                    : 'bg-transparent border border-white/8 text-[#F2EFE9]/55 hover:text-[#F2EFE9]'
                }`}
              >
                <Frame className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Safe Zones</span>
              </button>
            </div>
          </div>

          {/* Segmented Tab Switch: Shots vs Voice Studio */}
          <div className="px-6 pt-3 pb-2 border-b border-white/8">
            <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#07090D]">
              <button
                type="button"
                onClick={() => setActiveTab('shots')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === 'shots'
                    ? 'bg-[#191D28] text-[#F2EFE9]'
                    : 'text-[#F2EFE9]/55 hover:text-[#F2EFE9]'
                }`}
              >
                Shot List
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('voices')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === 'voices'
                    ? 'bg-[#191D28] text-[#F2EFE9]'
                    : 'text-[#F2EFE9]/55 hover:text-[#F2EFE9]'
                }`}
              >
                Record Voices{recordedCount > 0 ? ` (${recordedCount}/6)` : ''}
              </button>
            </div>
          </div>

          {/* Tab Content */}
          {activeTab === 'shots' ? (
            <div className="px-6 py-4 pb-10">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-xs font-medium text-[#F2EFE9]/60">Script Shot List</h2>
                <span className="text-[11px] text-[#F2EFE9]/40">Click any beat to jump</span>
              </div>

              <div className="divide-y divide-white/6">
                {SHOTS.map((shot) => {
                  const active = currentShot.id === shot.id;
                  const line = DIALOGUE_LINES[shot.id - 1];
                  const hasCustom = line ? recordedIds[line.id] !== undefined : false;
                  return (
                    <button
                      key={shot.id}
                      type="button"
                      onClick={() => jumpToShot(shot)}
                      className={`w-full py-3 px-2.5 text-left rounded-md transition-colors cursor-pointer ${
                        active ? 'bg-[#E5A94C]/12' : 'hover:bg-white/4'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-xs font-medium ${
                            active ? 'text-[#E5A94C]' : 'text-[#F2EFE9]/85'
                          }`}
                        >
                          {shot.label}
                        </span>
                        <span className="font-timecode text-[11px] text-[#F2EFE9]/45 shrink-0">
                          {shot.timeRange}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-[#F2EFE9]/50 leading-relaxed">
                        {shot.description}
                      </p>
                      {line && (
                        <p className="mt-1.5 text-xs text-[#F2EFE9]/85 leading-snug">
                          <span
                            className={`font-timecode text-[10px] mr-1.5 ${
                              line.speaker === 'HER' ? 'text-[#E8A5B2]' : 'text-[#8FD8FA]'
                            }`}
                          >
                            {line.speaker}
                          </span>
                          “{line.text}”
                          {hasCustom && (
                            <span className="font-timecode text-[10px] text-[#7ADBB8] ml-1.5">
                              · Custom voice
                            </span>
                          )}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <VoiceStudioPanel
              audioEngine={ensureAudio}
              recordedIds={recordedIds}
              feminize={feminize}
              onRecordedChange={handleRecordedChange}
              onFeminizeChange={handleFeminizeChange}
              onJumpToLine={(t) => startPlayback(t)}
              onLiveMicUpdate={handleLiveMicUpdate}
            />
          )}
        </aside>
      )}
    </div>
  );
}
