export type Speaker = 'HER' | 'HIM';

export interface ShotCue {
  id: number;
  label: string;
  timeRange: string;
  start: number;
  end: number;
  description: string;
}

export interface DialogueLine {
  id: number;
  speaker: Speaker;
  start: number;
  end: number;
  text: string;
}

export interface PivotRenderOptions {
  time: number;
  captionsOn: boolean;
  safeZones: boolean;
  isPlaying: boolean;
  liveVoiceLevel?: number; // 0..1 live amplitude from AI or custom recorded voice for real lip-sync
  liveVoiceSpeaker?: Speaker | null;
  hasRealVoiceTrack?: boolean; // true when active dialogue line has an AI or custom audio buffer (prevents ghost flapping)
}

export const SHORT_DURATION = 35.4;

export const SHOTS: ShotCue[] = [
  {
    id: 1,
    label: '01. Kitchen at 5:00 a.m.',
    timeRange: '0:00 – 0:04',
    start: 0.0,
    end: 4.2,
    description: 'Wide vertical shot. She stares down at him and the half-packed bag.',
  },
  {
    id: 2,
    label: '02. Zero Sign-Ups',
    timeRange: '0:04 – 0:09',
    start: 4.2,
    end: 9.0,
    description: 'He stares at 0 sign-ups on chessaos.com and adjusts his sunglasses.',
  },
  {
    id: 3,
    label: '03. Shutting It Down?',
    timeRange: '0:09 – 0:14',
    start: 9.0,
    end: 13.6,
    description: 'She leans in slightly, confused, glancing at the bag.',
  },
  {
    id: 4,
    label: '04. Moving to Central Park',
    timeRange: '0:14 – 0:22',
    start: 13.6,
    end: 21.8,
    description: 'Laptop shuts into his backpack. Bag zips. Chess clock pocketed.',
  },
  {
    id: 5,
    label: '05. Pure Disbelief',
    timeRange: '0:22 – 0:26',
    start: 21.8,
    end: 26.5,
    description: 'Close-up on her face—pure disbelief mixed with 5 a.m. exhaustion.',
  },
  {
    id: 6,
    label: '06. The Sicilian Defense',
    timeRange: '0:26 – 0:35',
    start: 26.5,
    end: SHORT_DURATION,
    description: 'He stands behind the table, takes his folding chair, exits. Forehead palm.',
  },
];

export const DIALOGUE_LINES: DialogueLine[] = [
  {
    id: 1,
    speaker: 'HER',
    start: 0.35,
    end: 4.05,
    text: 'Why are you packing a suitcase at 5 a.m.?',
  },
  {
    id: 2,
    speaker: 'HIM',
    start: 4.65,
    end: 8.55,
    text: 'Zero sign-ups. Not even the guy from Poland.',
  },
  {
    id: 3,
    speaker: 'HER',
    start: 9.45,
    end: 12.75,
    text: 'So you’re finally shutting the website down?',
  },
  {
    id: 4,
    speaker: 'HIM',
    start: 14.85,
    end: 20.65,
    text: 'No. I’m moving to New York. If they won’t come to the site, I’m going to Central Park. Forever.',
  },
  {
    id: 5,
    speaker: 'HER',
    start: 22.15,
    end: 26.0,
    text: 'You’re going to play strangers in the park for the rest of your life?',
  },
  {
    id: 6,
    speaker: 'HIM',
    start: 29.25,
    end: 32.45,
    text: 'I’ll send postcards. Tell the landlords I’m playing the Sicilian Defense now.',
  },
];

export function getShotAtTime(t: number): ShotCue {
  const clamped = Math.max(0, Math.min(SHORT_DURATION - 0.001, t));
  for (const shot of SHOTS) {
    if (clamped >= shot.start && clamped < shot.end) return shot;
  }
  return SHOTS[SHOTS.length - 1];
}

export function getActiveDialogue(t: number): DialogueLine | null {
  for (const line of DIALOGUE_LINES) {
    if (t >= line.start && t <= line.end) return line;
  }
  return null;
}

export function formatShortTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}
