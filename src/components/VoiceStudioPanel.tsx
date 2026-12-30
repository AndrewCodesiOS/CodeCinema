import React, { useRef, useState } from 'react';
import { Mic, Play, Square, Trash2, Upload } from 'lucide-react';
import { PivotAudioEngine } from '../story/pivotAudio';
import { DIALOGUE_LINES, formatShortTime, type DialogueLine } from '../story/types';
import type { FeminizeSettings } from '../story/voiceProcessor';

interface VoiceStudioPanelProps {
  audioEngine: () => PivotAudioEngine;
  recordedIds: Record<number, number>; // lineId -> duration seconds
  feminize: FeminizeSettings;
  onRecordedChange: (lineId: number, duration: number | null) => void;
  onFeminizeChange: (next: FeminizeSettings) => void;
  onJumpToLine: (startTime: number) => void;
}

export const VoiceStudioPanel: React.FC<VoiceStudioPanelProps> = ({
  audioEngine,
  recordedIds,
  feminize,
  onRecordedChange,
  onFeminizeChange,
  onJumpToLine,
}) => {
  const [recordingLineId, setRecordingLineId] = useState<number | null>(null);
  const [processingLineId, setProcessingLineId] = useState<number | null>(null);
  const [micError, setMicError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadTargetLineRef = useRef<DialogueLine | null>(null);

  const stopMicTracks = () => {
    micStreamRef.current?.getTracks().forEach((t) => t.stop());
    micStreamRef.current = null;
  };

  const handleToggleRecord = async (line: DialogueLine) => {
    setMicError(null);

    // Stop active recording if clicking the currently recording line
    if (recordingLineId === line.id) {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      setRecordingLineId(null);
      return;
    }

    // Stop any other line currently recording
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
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
        stopMicTracks();
        const blob = new Blob(chunksRef.current, { type: mimeType || 'audio/webm' });
        if (blob.size < 200) return;

        setProcessingLineId(line.id);
        try {
          const engine = audioEngine();
          const take = await engine.setRecordedLineFromBlob(line.id, line.speaker, blob);
          onRecordedChange(line.id, take.duration);
          engine.previewRecordedLine(line.id);
        } catch {
          setMicError('Could not decode that recording. Try speaking slightly longer or upload an audio clip.');
        } finally {
          setProcessingLineId(null);
        }
      };

      mediaRecorderRef.current = recorder;
      setRecordingLineId(line.id);
      recorder.start();
    } catch {
      stopMicTracks();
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
    <div className="flex-1 min-h-0 overflow-y-auto px-6 py-4 space-y-5">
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

        <p className="text-[11px] text-[#F2EFE9]/45 leading-relaxed">
          Record or upload your lines below. HER lines are automatically feminized without speeding up, lip-sync live, and bake into your video download.
        </p>

        {micError && (
          <p className="text-xs text-[#F29AA8] bg-[#6E2332]/25 border border-[#E8A5B2]/25 rounded-md px-3 py-2">
            {micError}
          </p>
        )}
      </div>

      {/* Per-Line Recording Deck */}
      <div className="divide-y divide-white/8">
        {DIALOGUE_LINES.map((line) => {
          const isRec = recordingLineId === line.id;
          const isProc = processingLineId === line.id;
          const recDuration = recordedIds[line.id];
          const hasTake = recDuration !== undefined;

          return (
            <div key={line.id} className="py-3.5 first:pt-0 space-y-2">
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
                    {formatShortTime(line.start)}
                  </span>
                  {line.speaker === 'HER' && (
                    <span className="text-[11px] text-[#E8A5B2]/75 ml-2">· Auto-feminized</span>
                  )}
                </button>

                {hasTake && (
                  <span className="font-timecode text-[11px] text-[#7ADBB8]">
                    Recorded {recDuration.toFixed(1)}s
                  </span>
                )}
              </div>

              <p className="text-xs text-[#F2EFE9]/90 leading-snug">“{line.text}”</p>

              <div className="flex items-center gap-2 pt-0.5">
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
                      <span>Stop</span>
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

                <button
                  type="button"
                  disabled={isProc || isRec}
                  onClick={() => handleUploadClick(line)}
                  title="Upload recorded audio clip"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-white/10 text-xs text-[#F2EFE9]/75 hover:text-[#F2EFE9] hover:bg-white/6 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
                >
                  <Upload className="w-3 h-3" aria-hidden="true" />
                  <span>Upload</span>
                </button>

                {hasTake && (
                  <>
                    <button
                      type="button"
                      onClick={() => audioEngine().previewRecordedLine(line.id)}
                      title="Preview processed voice"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#E5A94C]/35 text-xs text-[#E5A94C] hover:bg-[#E5A94C]/12 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                      <span>Preview</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(line.id)}
                      title="Delete take"
                      aria-label={`Delete recording for line ${line.id}`}
                      className="inline-flex items-center justify-center w-7 h-7 rounded-md text-[#F2EFE9]/45 hover:text-[#F29AA8] hover:bg-white/6 transition-colors shrink-0 cursor-pointer ml-auto"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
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
