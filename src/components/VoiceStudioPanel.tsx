import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Mic, Play, Sparkles, Square, Trash2, Upload } from 'lucide-react';
import { PivotAudioEngine } from '../story/pivotAudio';
import { DIALOGUE_LINES, formatShortTime, type DialogueLine, type Speaker } from '../story/types';
import type { FeminizeSettings } from '../story/voiceProcessor';

export interface LiveMicFeedback {
  active: boolean;
  speaker: Speaker | null;
  level: number;
  time: number | null;
}

interface VoiceStudioPanelProps {
  audioEngine: () => PivotAudioEngine;
  recordedIds: Record<number, number>; // lineId -> duration seconds
  feminize: FeminizeSettings;
  onRecordedChange: (lineId: number, duration: number | null) => void;
  onFeminizeChange: (next: FeminizeSettings) => void;
  onJumpToLine: (startTime: number) => void;
  onLiveMicUpdate?: (feedback: LiveMicFeedback) => void;
}

interface WordTiming {
  word: string;
  startSec: number;
  endSec: number;
}

/**
 * Splits a dialogue line into naturally weighted word timings (accounting for
 * word length + punctuation pauses like periods/commas) so the singalong ball
 * glides at a realistic comedic speaking pace across the target window.
 */
function computeWordTimings(text: string, targetDuration: number): WordTiming[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  // Leave a slight 8% breath cushion at the tail so the speaker finishes cleanly on time
  const activeSpan = Math.max(0.8, targetDuration * 0.92);
  const weights = words.map((w) => {
    const cleanLen = w.replace(/[^a-zA-Z0-9]/g, '').length;
    let weight = Math.max(2.2, cleanLen * 0.82 + 1.4);
    if (/[.?!]$/.test(w)) weight += 2.6;
    else if (/[,;:]$/.test(w)) weight += 1.4;
    return weight;
  });

  const totalWeight = weights.reduce((a, b) => a + b, 0);
  let cursor = 0;
  return words.map((word, idx) => {
    const dur = (weights[idx] / totalWeight) * activeSpan;
    const item: WordTiming = {
      word,
      startSec: cursor,
      endSec: cursor + dur,
    };
    cursor += dur;
    return item;
  });
}

export const VoiceStudioPanel: React.FC<VoiceStudioPanelProps> = ({
  audioEngine,
  recordedIds,
  feminize,
  onRecordedChange,
  onFeminizeChange,
  onJumpToLine,
  onLiveMicUpdate,
}) => {
  const [recordingLineId, setRecordingLineId] = useState<number | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null); // 3, 2, 1 before mic rolls
  const [elapsedSec, setElapsedSec] = useState(0);
  const [micLevel, setMicLevel] = useState(0);
  const [processingLineId, setProcessingLineId] = useState<number | null>(null);
  const [micError, setMicError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const micAudioCtxRef = useRef<AudioContext | null>(null);
  const micAnalyserRef = useRef<AnalyserNode | null>(null);
  const micDataRef = useRef<Uint8Array<ArrayBuffer> | null>(null);

  const countdownTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number>(0);
  const recordStartPerfRef = useRef<number>(0);
  const activeLineRef = useRef<DialogueLine | null>(null);

  const chunksRef = useRef<Blob[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadTargetLineRef = useRef<DialogueLine | null>(null);

  const wordTimingsByLine = useMemo(() => {
    const map = new Map<number, WordTiming[]>();
    for (const line of DIALOGUE_LINES) {
      map.set(line.id, computeWordTimings(line.text, line.end - line.start));
    }
    return map;
  }, []);

  const cleanupMicAndTimers = () => {
    if (countdownTimerRef.current !== null) {
      window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    micStreamRef.current?.getTracks().forEach((t) => t.stop());
    micStreamRef.current = null;
    if (micAudioCtxRef.current) {
      void micAudioCtxRef.current.close();
      micAudioCtxRef.current = null;
    }
    micAnalyserRef.current = null;
    micDataRef.current = null;
    activeLineRef.current = null;
    setCountdown(null);
    setElapsedSec(0);
    setMicLevel(0);
    onLiveMicUpdate?.({ active: false, speaker: null, level: 0, time: null });
  };

  useEffect(() => {
    return () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      cleanupMicAndTimers();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stopActiveRecording = () => {
    if (countdownTimerRef.current !== null) {
      // Cancelled during 3-2-1 countdown before recording started
      cleanupMicAndTimers();
      setRecordingLineId(null);
      return;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setRecordingLineId(null);
  };

  const handleToggleRecord = async (line: DialogueLine) => {
    setMicError(null);

    if (recordingLineId === line.id) {
      stopActiveRecording();
      return;
    }

    if (recordingLineId !== null) {
      stopActiveRecording();
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setMicError('Microphone access is unavailable in this browser. You can upload an audio clip instead.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      micStreamRef.current = stream;
      activeLineRef.current = line;

      // Live microphone analyser drives both the studio meter and live character mouth movement!
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const mCtx = new AudioCtx();
        const src = mCtx.createMediaStreamSource(stream);
        const analyser = mCtx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.6;
        src.connect(analyser);
        micAudioCtxRef.current = mCtx;
        micAnalyserRef.current = analyser;
        micDataRef.current = new Uint8Array(new ArrayBuffer(analyser.fftSize));
      }

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : '';

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        const targetLine = line;
        cleanupMicAndTimers();
        const blob = new Blob(chunksRef.current, { type: mimeType || 'audio/webm' });
        if (blob.size < 200) return;

        setProcessingLineId(targetLine.id);
        try {
          const engine = audioEngine();
          const take = await engine.setRecordedLineFromBlob(targetLine.id, targetLine.speaker, blob);
          onRecordedChange(targetLine.id, take.duration);
          engine.previewRecordedLine(targetLine.id);
        } catch {
          setMicError('Could not decode that recording. Try speaking slightly longer or upload an audio clip.');
        } finally {
          setProcessingLineId(null);
        }
      };

      mediaRecorderRef.current = recorder;
      setRecordingLineId(line.id);
      setElapsedSec(0);

      // Frame the 9:16 stage right onto this line's shot during countdown!
      onLiveMicUpdate?.({
        active: true,
        speaker: line.speaker,
        level: 0,
        time: line.start,
      });

      // Snappy 3 · 2 · 1 pre-roll (0.42s per beat) so user hits word 1 cleanly on beat
      let count = 3;
      setCountdown(count);

      const beginCapture = () => {
        if (!mediaRecorderRef.current || mediaRecorderRef.current.state !== 'inactive') return;
        setCountdown(null);
        recordStartPerfRef.current = performance.now();
        mediaRecorderRef.current.start();

        const targetDur = line.end - line.start;
        const maxDur = targetDur + 2.5;

        const tick = (now: number) => {
          const elapsed = (now - recordStartPerfRef.current) / 1000;
          setElapsedSec(elapsed);

          // Sample live microphone RMS level for live mouth sync & meter
          let level = 0;
          if (micAnalyserRef.current && micDataRef.current) {
            micAnalyserRef.current.getByteTimeDomainData(micDataRef.current);
            let sumSq = 0;
            for (let i = 0; i < micDataRef.current.length; i++) {
              const norm = (micDataRef.current[i] - 128) / 128;
              sumSq += norm * norm;
            }
            const rms = Math.sqrt(sumSq / micDataRef.current.length);
            level = rms < 0.015 ? 0 : Math.min(1, Math.pow((rms - 0.015) * 6.2, 0.78));
          }
          setMicLevel(level);

          // Gently scrub the 9:16 canvas along the line's shot while they speak!
          const previewTime = Math.min(line.end, line.start + elapsed);
          onLiveMicUpdate?.({
            active: true,
            speaker: line.speaker,
            level,
            time: previewTime,
          });

          if (elapsed >= maxDur) {
            stopActiveRecording();
            return;
          }

          rafRef.current = requestAnimationFrame(tick);
        };

        rafRef.current = requestAnimationFrame(tick);
      };

      countdownTimerRef.current = window.setInterval(() => {
        count -= 1;
        if (count > 0) {
          setCountdown(count);
        } else {
          if (countdownTimerRef.current !== null) {
            window.clearInterval(countdownTimerRef.current);
            countdownTimerRef.current = null;
          }
          beginCapture();
        }
      }, 420);
    } catch {
      cleanupMicAndTimers();
      setRecordingLineId(null);
      setMicError('Microphone permission was blocked. Allow mic access or upload an audio file.');
    }
  };

  const handleUploadClick = (line: DialogueLine) => {
    setMicError(null);
    uploadTargetLineRef.current = line;
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const line = uploadTargetLineRef.current;
    e.target.value = '';
    if (!file || !line) return;

    setProcessingLineId(line.id);
    try {
      const engine = audioEngine();
      const take = await engine.setRecordedLineFromBlob(line.id, line.speaker, file);
      onRecordedChange(line.id, take.duration);
      engine.previewRecordedLine(line.id);
    } catch {
      setMicError('Unsupported audio file format. Try MP3, WAV, M4A, or WebM.');
    } finally {
      setProcessingLineId(null);
    }
  };

  const handleDelete = (lineId: number) => {
    audioEngine().deleteRecordedLine(lineId);
    onRecordedChange(lineId, null);
  };

  return (
    <div className="px-6 py-4 pb-12 space-y-5">
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Female Voice Feminizer DSP Controls */}
      <div className="space-y-3 pb-4 border-b border-white/8">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-medium text-[#E8A5B2]">Female Voice Filter (HER lines)</h2>
          <span className="font-timecode text-[11px] text-[#F2EFE9]/50">
            Pitch-shifted · Same speed
          </span>
        </div>

        <div className="space-y-2.5">
          <div>
            <div className="flex items-center justify-between text-[11px] text-[#F2EFE9]/70 mb-1">
              <span>Feminize Pitch</span>
              <span className="font-timecode text-[#F2EFE9]">+{feminize.semitones.toFixed(1)} st</span>
            </div>
            <input
              type="range"
              min={2}
              max={8}
              step={0.5}
              value={feminize.semitones}
              onChange={(e) =>
                onFeminizeChange({ ...feminize, semitones: parseFloat(e.target.value) })
              }
              aria-label="Female voice pitch shift in semitones"
              className="cinema-slider w-full"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-[11px] text-[#F2EFE9]/70 mb-1">
              <span>Vocal Brightness &amp; Formants</span>
              <span className="font-timecode text-[#F2EFE9]">
                {Math.round(feminize.brightness * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={feminize.brightness}
              onChange={(e) =>
                onFeminizeChange({ ...feminize, brightness: parseFloat(e.target.value) })
              }
              aria-label="Female voice formant brightness"
              className="cinema-slider w-full"
            />
          </div>
        </div>

        <p className="text-[11px] text-[#F2EFE9]/50 leading-relaxed">
          Studio AI voices are preloaded for every line. Hit <strong className="text-[#F2EFE9]/80 font-medium">Record</strong> on any line to follow the bouncing singalong guide—mouth movements sync live to your voice.
        </p>

        {micError && (
          <p className="text-xs text-[#F29AA8] bg-[#6E2332]/25 border border-[#E8A5B2]/25 rounded-md px-3 py-2">
            {micError}
          </p>
        )}
      </div>

      {/* Per-Line Singalong Recording Deck */}
      <div className="divide-y divide-white/8">
        {DIALOGUE_LINES.map((line) => {
          const isRec = recordingLineId === line.id;
          const isProc = processingLineId === line.id;
          const recDuration = recordedIds[line.id];
          const hasTake = recDuration !== undefined;
          const targetDur = line.end - line.start;
          const words = wordTimingsByLine.get(line.id) ?? [];

          const isOver = isRec && countdown === null && elapsedSec > targetDur;
          const fillPct = isRec && countdown === null ? Math.min(100, (elapsedSec / targetDur) * 100) : 0;
          const accentText = line.speaker === 'HER' ? 'text-[#E8A5B2]' : 'text-[#28C9AA]';
          const accentDot = line.speaker === 'HER' ? 'bg-[#E8A5B2]' : 'bg-[#28C9AA]';
          const accentBar = isOver
            ? 'bg-[#E05C74]'
            : line.speaker === 'HER'
              ? 'bg-[#E8A5B2]'
              : 'bg-[#28C9AA]';

          return (
            <div key={line.id} className="py-4 first:pt-0 space-y-2.5">
              {/* Line Header + Exact Target Duration */}
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onJumpToLine(line.start)}
                  className="text-left text-xs text-[#F2EFE9]/60 hover:text-[#F2EFE9] transition-colors cursor-pointer"
                >
                  <span
                    className={`font-timecode font-semibold mr-1.5 ${
                      line.speaker === 'HER' ? 'text-[#E8A5B2]' : 'text-[#8FD8FA]'
                    }`}
                  >
                    {line.speaker}
                  </span>
                  <span className="font-timecode text-[11px] text-[#F2EFE9]/40">
                    {formatShortTime(line.start)} · Target {targetDur.toFixed(1)}s
                  </span>
                </button>

                {hasTake ? (
                  <span className="font-timecode text-[11px] text-[#7ADBB8]">
                    Custom {recDuration.toFixed(1)}s
                  </span>
                ) : (
                  <span className="font-timecode text-[11px] text-[#F2EFE9]/40">
                    AI Default
                  </span>
                )}
              </div>

              {/* Active Singalong Teleprompter Booth (shown when recording this line!) */}
              {isRec ? (
                <div className="rounded-lg bg-[#07090E] border border-white/12 p-3.5 space-y-3">
                  <div className="flex items-center justify-between text-[11px]">
                    {countdown !== null ? (
                      <span className="font-timecode font-semibold text-[#E5A94C]">
                        GET READY · {countdown}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 font-timecode font-semibold text-[#F2EFE9]">
                        <span className="w-2 h-2 rounded-full bg-[#E05C74] animate-pulse" />
                        <span>{isOver ? 'WRAP UP LINE' : 'SPEAK WITH THE DOT'}</span>
                      </span>
                    )}

                    <span
                      className={`font-timecode ${
                        isOver ? 'text-[#F29AA8]' : 'text-[#F2EFE9]/75'
                      }`}
                    >
                      {countdown !== null
                        ? `0.0s / ${targetDur.toFixed(1)}s`
                        : `${elapsedSec.toFixed(1)}s / ${targetDur.toFixed(1)}s`}
                      {isOver ? ` (+${(elapsedSec - targetDur).toFixed(1)}s)` : ''}
                    </span>
                  </div>

                  {/* Singalong Word-by-Word Prompter with Bouncing Indicator Dot */}
                  <div className="flex flex-wrap items-end gap-x-1.5 gap-y-3 pt-4 pb-1 leading-relaxed">
                    {words.map((wt, idx) => {
                      const isWaitingOnFirst = countdown !== null && idx === 0;
                      const isActiveWord =
                        countdown === null &&
                        elapsedSec >= wt.startSec &&
                        (elapsedSec < wt.endSec || idx === words.length - 1);
                      const isSpoken = countdown === null && elapsedSec >= wt.endSec;

                      const wordProgress = isActiveWord
                        ? Math.min(1, Math.max(0, (elapsedSec - wt.startSec) / Math.max(0.08, wt.endSec - wt.startSec)))
                        : 0;
                      // Smooth parabolic bounce arc over the active word!
                      const bouncePx = isActiveWord
                        ? Math.sin(wordProgress * Math.PI) * 7
                        : isWaitingOnFirst
                          ? 2
                          : 0;

                      return (
                        <span key={`${line.id}-w-${idx}`} className="relative inline-block">
                          {(isActiveWord || isWaitingOnFirst) && (
                            <span
                              aria-hidden="true"
                              className={`absolute left-1/2 -top-3.5 w-2.5 h-2.5 rounded-full shadow-[0_0_10px_rgba(255,255,255,0.45)] ${accentDot}`}
                              style={{
                                transform: `translate(-50%, ${(-bouncePx).toFixed(1)}px)`,
                              }}
                            />
                          )}
                          <span
                            className={`text-sm font-medium transition-colors duration-75 ${
                              isActiveWord
                                ? `${accentText} font-semibold`
                                : isSpoken
                                  ? 'text-[#F2EFE9]'
                                  : 'text-[#F2EFE9]/40'
                            }`}
                          >
                            {wt.word}
                          </span>
                        </span>
                      );
                    })}
                  </div>

                  {/* Target Duration Fill Bar + Live Mic Input Meter */}
                  <div className="space-y-1.5">
                    <div className="relative h-2 w-full rounded-full bg-white/10 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-[width] duration-75 ${accentBar}`}
                        style={{ width: `${fillPct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-[#F2EFE9]/45 font-timecode">
                      <span>MIC LEVEL</span>
                      <div className="w-28 h-1.5 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full bg-[#7ADBB8] rounded-full transition-[width] duration-75"
                          style={{ width: `${Math.round(micLevel * 100)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-[#F2EFE9]/90 leading-snug">“{line.text}”</p>
              )}

              {/* Action Controls */}
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <button
                  type="button"
                  disabled={isProc}
                  onClick={() => void handleToggleRecord(line)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                    isRec
                      ? 'bg-[#A6364A] text-white hover:bg-[#BE3E55]'
                      : 'bg-white/10 text-[#F2EFE9] hover:bg-white/16'
                  }`}
                >
                  {isRec ? (
                    <>
                      <Square className="w-3 h-3 fill-current" aria-hidden="true" />
                      <span>{countdown !== null ? 'Cancel' : 'Stop'}</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-3 h-3" aria-hidden="true" />
                      <span>
                        {isProc ? 'Processing...' : hasTake ? 'Re-record' : 'Record'}
                      </span>
                    </>
                  )}
                </button>

                {!isRec && (
                  <>
                    <button
                      type="button"
                      disabled={isProc}
                      onClick={() => handleUploadClick(line)}
                      title="Upload recorded audio clip"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-white/10 text-xs text-[#F2EFE9]/75 hover:text-[#F2EFE9] hover:bg-white/6 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
                    >
                      <Upload className="w-3 h-3" aria-hidden="true" />
                      <span>Upload</span>
                    </button>

                    {hasTake ? (
                      <>
                        <button
                          type="button"
                          onClick={() => audioEngine().previewRecordedLine(line.id)}
                          title="Preview your processed voice"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#E5A94C]/35 text-xs text-[#E5A94C] hover:bg-[#E5A94C]/12 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                          <span>Preview</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDelete(line.id)}
                          title="Revert to default AI voice"
                          aria-label={`Revert line ${line.id} to AI voice`}
                          className="inline-flex items-center justify-center w-7 h-7 rounded-md text-[#F2EFE9]/45 hover:text-[#F29AA8] hover:bg-white/6 transition-colors shrink-0 cursor-pointer ml-auto"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void audioEngine().previewAiLine(line.id)}
                        title="Preview built-in AI voice for this line"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#28C9AA]/30 text-xs text-[#28C9AA] hover:bg-[#28C9AA]/12 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Sparkles className="w-3 h-3" aria-hidden="true" />
                        <span>Hear AI</span>
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
