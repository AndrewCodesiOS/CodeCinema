export type FilmMode = 'TITLE' | 'PLAYING' | 'PAUSED' | 'CREDITS';

export interface FilmAct {
  id: number;
  roman: string;
  title: string;
  subtitle: string;
  start: number;
  end: number;
  palette: [string, string, string];
}

export interface CaptionCue {
  start: number;
  end: number;
  text: string;
}

export interface RenderContextInfo {
  width: number;
  height: number;
  time: number; // global film time in seconds (0..FILM_DURATION)
  actTime: number; // seconds elapsed within current act
  actProgress: number; // 0..1 within current act
  act: FilmAct;
  pointerX: number; // -1..1 normalized pointer parallax
  pointerY: number; // -1..1 normalized pointer parallax
  holdIntensity: number; // 0..1 gentle interactive focus boost
  codeLens: boolean;
  audioSpectrum?: Uint8Array;
}

export const FILM_DURATION = 160; // 2 minutes 40 seconds

export const FILM_ACTS: FilmAct[] = [
  {
    id: 1,
    roman: 'I',
    title: 'Dusk at Point Marrow',
    subtitle: 'Establishing coastal twilight',
    start: 0,
    end: 24,
    palette: ['#182338', '#4A3B4E', '#D98A4E'],
  },
  {
    id: 2,
    roman: 'II',
    title: 'The Sixty-Two Steps',
    subtitle: 'Spiral ascent by lantern light',
    start: 24,
    end: 50,
    palette: ['#12151C', '#2B2420', '#E8A54B'],
  },
  {
    id: 3,
    roman: 'III',
    title: 'First Ignition',
    subtitle: 'Clockwork and Fresnel glass',
    start: 50,
    end: 76,
    palette: ['#0E1420', '#3D2E1E', '#F7C96B'],
  },
  {
    id: 4,
    roman: 'IV',
    title: 'The Squall',
    subtitle: 'Storm swells off the shoals',
    start: 76,
    end: 108,
    palette: ['#090E17', '#1B2A3D', '#E5B054'],
  },
  {
    id: 5,
    roman: 'V',
    title: 'The Crossing',
    subtitle: 'Safe passage to harbor',
    start: 108,
    end: 136,
    palette: ['#0D1628', '#23354F', '#F0C066'],
  },
  {
    id: 6,
    roman: 'VI',
    title: 'Dawn & Quiet',
    subtitle: 'Morning glass after the watch',
    start: 136,
    end: 160,
    palette: ['#2A3B54', '#C47E78', '#F2C794'],
  },
];

export const FILM_CAPTIONS: CaptionCue[] = [
  {
    start: 3.5,
    end: 11.5,
    text: 'Every evening for forty years, he climbed the sixty-two iron steps.',
  },
  {
    start: 14.0,
    end: 21.5,
    text: 'From the headland of Point Marrow, the stone tower watched the narrow sound.',
  },
  {
    start: 27.5,
    end: 36.5,
    text: 'The coastal authority had automated the southern shoals in autumn.',
  },
  {
    start: 39.0,
    end: 47.0,
    text: 'Tonight was the final watch.',
  },
  {
    start: 53.5,
    end: 62.0,
    text: 'Brass gears wound by hand. Crystal prisms ground in another century.',
  },
  {
    start: 64.5,
    end: 73.0,
    text: 'One last turn of the glass. One last sweep across the dark.',
  },
  {
    start: 80.0,
    end: 89.5,
    text: 'Half a mile off the shoals, the night ferry lost its compass in the squall.',
  },
  {
    start: 93.0,
    end: 103.5,
    text: 'Then a thread of gold tore through the rain—catching the black teeth of the reef.',
  },
  {
    start: 112.5,
    end: 121.0,
    text: 'Held steady in the beam, the hull came about and found the harbor channel.',
  },
  {
    start: 123.5,
    end: 132.5,
    text: 'She answered with two short blasts of her horn—the old signal for safe passage.',
  },
  {
    start: 139.5,
    end: 147.5,
    text: 'By sunrise, the sea was glass.',
  },
  {
    start: 149.5,
    end: 157.5,
    text: 'Some lights are never truly turned off.',
  },
];

export function getActForTime(t: number): FilmAct {
  const clamped = Math.max(0, Math.min(FILM_DURATION - 0.001, t));
  for (const act of FILM_ACTS) {
    if (clamped >= act.start && clamped < act.end) {
      return act;
    }
  }
  return FILM_ACTS[FILM_ACTS.length - 1];
}

export function getCaptionForTime(t: number): { text: string; opacity: number } | null {
  for (const cue of FILM_CAPTIONS) {
    if (t >= cue.start && t <= cue.end) {
      const fadeIn = Math.min(1, (t - cue.start) / 0.9);
      const fadeOut = Math.min(1, (cue.end - t) / 0.9);
      return {
        text: cue.text,
        opacity: Math.max(0, Math.min(fadeIn, fadeOut)),
      };
    }
  }
  return null;
}

export function formatTimecode(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
