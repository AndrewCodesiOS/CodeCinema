import React, { useRef, useState } from 'react';
import {
  Captions,
  Code2,
  ListVideo,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  FILM_ACTS,
  FILM_DURATION,
  formatTimecode,
  getActForTime,
  type FilmAct,
} from '../film/types';

interface CinemaControlsProps {
  visible: boolean;
  isPlaying: boolean;
  currentTime: number;
  muted: boolean;
  volume: number;
  subtitlesOn: boolean;
  codeLens: boolean;
  playbackRate: number;
  isFullscreen: boolean;
  scenesOpen: boolean;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  onRestart: () => void;
  onPrevAct: () => void;
  onNextAct: () => void;
  onToggleMute: () => void;
  onVolumeChange: (v: number) => void;
  onToggleSubtitles: () => void;
  onToggleCodeLens: () => void;
  onCycleSpeed: () => void;
  onToggleFullscreen: () => void;
  onToggleScenes: () => void;
  onSelectAct: (act: FilmAct) => void;
  onReturnTitle: () => void;
}

export const CinemaControls: React.FC<CinemaControlsProps> = ({
  visible,
  isPlaying,
  currentTime,
  muted,
  volume,
  subtitlesOn,
  codeLens,
  playbackRate,
  isFullscreen,
  scenesOpen,
  onTogglePlay,
  onSeek,
  onRestart,
  onPrevAct,
  onNextAct,
  onToggleMute,
  onVolumeChange,
  onToggleSubtitles,
  onToggleCodeLens,
  onCycleSpeed,
  onToggleFullscreen,
  onToggleScenes,
  onSelectAct,
  onReturnTitle,
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [hoverPercent, setHoverPercent] = useState(0);

  const currentAct = getActForTime(currentTime);
  const progressPercent = Math.min(100, Math.max(0, (currentTime / FILM_DURATION) * 100));

  const computeTimeFromPointer = (clientX: number): { time: number; pct: number } => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return { time: 0, pct: 0 };
    const pct = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    return { time: pct * FILM_DURATION, pct: pct * 100 };
  };

  const handleTrackPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const { time } = computeTimeFromPointer(e.clientX);
    onSeek(time);
  };

  const handleTrackPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const { time, pct } = computeTimeFromPointer(e.clientX);
    setHoverTime(time);
    setHoverPercent(pct);
    if (e.buttons === 1) {
      onSeek(time);
    }
  };

  const hoverAct = hoverTime !== null ? getActForTime(hoverTime) : null;

  return (
    <>
      {/* Top Cinema Letterbox Bar */}
      <header
        className={`cinema-transition fixed top-0 left-0 right-0 z-30 flex items-center justify-between gap-6 px-5 sm:px-8 py-4 bg-gradient-to-b from-[#07080B]/95 via-[#07080B]/60 to-transparent transition-opacity duration-300 ${
          visible || scenesOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onReturnTitle}
            className="font-cinema text-lg sm:text-xl font-medium tracking-wide text-[#F2EFE9] hover:text-[#E5A94C] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#E5A94C]"
          >
            The Last Light
          </button>
          <span className="hidden sm:inline text-[#F2EFE9]/30" aria-hidden="true">
            ·
          </span>
          <span className="hidden sm:inline text-xs sm:text-sm text-[#F2EFE9]/70 truncate">
            Act {currentAct.roman} — {currentAct.title}
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-4 shrink-0">
          <button
            type="button"
            onClick={onToggleCodeLens}
            aria-pressed={codeLens}
            title="Inspect live procedural vectors and audio synth (D)"
            className={`inline-flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E5A94C] ${
              codeLens
                ? 'bg-[#E5A94C] text-[#07080B]'
                : 'text-[#F2EFE9]/80 hover:text-[#F2EFE9] hover:bg-white/8'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Code View</span>
          </button>

          <button
            type="button"
            onClick={onToggleSubtitles}
            aria-pressed={subtitlesOn}
            title="Toggle captions (C)"
            className={`inline-flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E5A94C] ${
              subtitlesOn
                ? 'text-[#F2EFE9] bg-white/10'
                : 'text-[#F2EFE9]/55 hover:text-[#F2EFE9] hover:bg-white/8'
            }`}
          >
            <Captions className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Captions</span>
          </button>

          <button
            type="button"
            onClick={onToggleScenes}
            aria-expanded={scenesOpen}
            title="Browse scenes"
            className={`inline-flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E5A94C] ${
              scenesOpen
                ? 'text-[#F2EFE9] bg-white/12'
                : 'text-[#F2EFE9]/80 hover:text-[#F2EFE9] hover:bg-white/8'
            }`}
          >
            <ListVideo className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Scenes</span>
          </button>

          <button
            type="button"
            onClick={onToggleFullscreen}
            title="Toggle fullscreen (F)"
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            className="inline-flex items-center justify-center w-9 h-9 rounded-md text-[#F2EFE9]/80 hover:text-[#F2EFE9] hover:bg-white/8 transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-[#E5A94C]"
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Maximize2 className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      {/* Collapsible Scene Drawer */}
      {scenesOpen && (
        <div className="fixed top-16 right-5 sm:right-8 z-40 w-[min(360px,calc(100vw-2.5rem))] bg-[#111318] border border-white/10 rounded-xl shadow-2xl p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xs font-medium text-[#F2EFE9]/70">Six Procedural Acts</h2>
            <span className="font-timecode text-xs text-[#F2EFE9]/45">02:40 total</span>
          </div>
          <div className="divide-y divide-white/6">
            {FILM_ACTS.map((act) => {
              const isActive = currentAct.id === act.id;
              return (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => onSelectAct(act)}
                  className={`w-full flex items-center justify-between gap-3 py-2.5 px-2.5 text-left rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-[#E5A94C] ${
                    isActive
                      ? 'bg-[#E5A94C]/12 text-[#F2EFE9]'
                      : 'text-[#F2EFE9]/75 hover:bg-white/5 hover:text-[#F2EFE9]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-cinema text-sm ${
                          isActive ? 'text-[#E5A94C]' : 'text-[#F2EFE9]/45'
                        }`}
                      >
                        {act.roman}.
                      </span>
                      <span className="text-sm font-medium truncate">{act.title}</span>
                    </div>
                    <p className="text-xs text-[#F2EFE9]/45 truncate mt-0.5">{act.subtitle}</p>
                  </div>
                  <span className="font-timecode text-xs text-[#F2EFE9]/45 shrink-0">
                    {formatTimecode(act.start)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Bottom Cinema Letterbox Transport Dock */}
      <footer
        className={`cinema-transition fixed bottom-0 left-0 right-0 z-30 px-5 sm:px-8 pt-6 pb-4 bg-gradient-to-t from-[#07080B]/95 via-[#07080B]/75 to-transparent transition-opacity duration-300 ${
          visible || scenesOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div className="max-w-5xl mx-auto">
          {/* Interactive Timeline Scrubber with Chapter Segments */}
          <div className="relative mb-3">
            {hoverTime !== null && hoverAct && (
              <div
                className="pointer-events-none absolute -top-9 -translate-x-1/2 px-2.5 py-1 rounded bg-[#14171F] border border-white/10 text-xs text-[#F2EFE9] whitespace-nowrap shadow-lg"
                style={{ left: `${Math.min(92, Math.max(8, hoverPercent))}%` }}
              >
                <span className="text-[#E5A94C] mr-1.5">Act {hoverAct.roman}</span>
                <span>{hoverAct.title}</span>
                <span className="text-[#F2EFE9]/45 mx-1.5">·</span>
                <span className="font-timecode text-[#F2EFE9]/80">
                  {formatTimecode(hoverTime)}
                </span>
              </div>
            )}

            <div
              ref={trackRef}
              role="slider"
              aria-label="Film timeline"
              aria-valuemin={0}
              aria-valuemax={FILM_DURATION}
              aria-valuenow={Math.round(currentTime)}
              tabIndex={0}
              onPointerDown={handleTrackPointerDown}
              onPointerMove={handleTrackPointerMove}
              onPointerLeave={() => setHoverTime(null)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight') onSeek(Math.min(FILM_DURATION, currentTime + 5));
                if (e.key === 'ArrowLeft') onSeek(Math.max(0, currentTime - 5));
              }}
              className="group relative h-5 flex items-center cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-[#E5A94C] rounded"
            >
              {/* Track background */}
              <div className="relative w-full h-1 group-hover:h-1.5 transition-all bg-white/18 rounded-full overflow-hidden">
                {/* Progress fill */}
                <div
                  className="absolute inset-y-0 left-0 bg-[#E5A94C] rounded-full"
                  style={{ width: `${progressPercent}%` }}
                />
                {/* Act chapter tick separators */}
                {FILM_ACTS.slice(1).map((act) => (
                  <div
                    key={act.id}
                    className="absolute top-0 bottom-0 w-0.5 bg-[#07080B]"
                    style={{ left: `${(act.start / FILM_DURATION) * 100}%` }}
                  />
                ))}
              </div>
              {/* Playhead thumb */}
              <div
                className="pointer-events-none absolute w-3 h-3 rounded-full bg-[#F2EFE9] shadow transition-transform group-hover:scale-125"
                style={{ left: `calc(${progressPercent}% - 6px)` }}
              />
            </div>
          </div>

          {/* Transport Controls Row */}
          <div className="flex items-center justify-between gap-4">
            {/* Left controls: Play/Pause, Act Skip, Restart, Volume */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={onTogglePlay}
                aria-label={isPlaying ? 'Pause film' : 'Play film'}
                className="inline-flex items-center justify-center w-10 h-10 rounded-md bg-[#E5A94C] text-[#07080B] hover:bg-[#EEB966] transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5A94C]"
              >
                {isPlaying ? (
                  <Pause className="w-4 h-4 fill-current" aria-hidden="true" />
                ) : (
                  <Play className="w-4 h-4 fill-current ml-0.5" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={onPrevAct}
                title="Previous act"
                aria-label="Previous act"
                className="inline-flex items-center justify-center w-9 h-9 rounded-md text-[#F2EFE9]/75 hover:text-[#F2EFE9] hover:bg-white/8 transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-[#E5A94C]"
              >
                <SkipBack className="w-4 h-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onNextAct}
                title="Next act"
                aria-label="Next act"
                className="inline-flex items-center justify-center w-9 h-9 rounded-md text-[#F2EFE9]/75 hover:text-[#F2EFE9] hover:bg-white/8 transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-[#E5A94C]"
              >
                <SkipForward className="w-4 h-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onRestart}
                title="Restart film"
                aria-label="Restart film"
                className="inline-flex items-center justify-center w-9 h-9 rounded-md text-[#F2EFE9]/75 hover:text-[#F2EFE9] hover:bg-white/8 transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-[#E5A94C]"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
              </button>

              <div className="hidden sm:flex items-center gap-2 ml-2 pl-2 border-l border-white/10">
                <button
                  type="button"
                  onClick={onToggleMute}
                  title="Mute or unmute (M)"
                  aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                  className="inline-flex items-center justify-center w-8 h-8 rounded-md text-[#F2EFE9]/75 hover:text-[#F2EFE9] hover:bg-white/8 transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-[#E5A94C]"
                >
                  {muted || volume === 0 ? (
                    <VolumeX className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Volume2 className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={muted ? 0 : volume}
                  onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
                  aria-label="Volume"
                  className="cinema-slider w-20"
                />
              </div>
            </div>

            {/* Center Timecode */}
            <div className="font-timecode text-xs text-[#F2EFE9]/75 whitespace-nowrap">
              <span>{formatTimecode(currentTime)}</span>
              <span className="text-[#F2EFE9]/35 mx-1.5">/</span>
              <span className="text-[#F2EFE9]/50">{formatTimecode(FILM_DURATION)}</span>
            </div>

            {/* Right controls: Speed & subtle interaction note */}
            <div className="flex items-center gap-3 shrink-0">
              <span className="hidden md:inline text-xs text-[#F2EFE9]/40 whitespace-nowrap">
                Hold canvas to lean in
              </span>
              <button
                type="button"
                onClick={onCycleSpeed}
                title="Change playback speed"
                className="font-timecode px-2.5 py-1.5 text-xs text-[#F2EFE9]/80 hover:text-[#F2EFE9] hover:bg-white/8 rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E5A94C]"
              >
                {playbackRate}×
              </button>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
};
