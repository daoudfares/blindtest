export type SfxName = 'right' | 'wrong' | 'timeout' | 'finish';

interface Tone {
  /** Start, in seconds after now. */
  at: number;
  duration: number;
  frequency: number;
  /** Frequency reached at the end, for a slide. */
  to?: number;
  type: OscillatorType;
  /** Peak gain before the volume, 0 to 1. */
  level: number;
}

const TONES: Record<SfxName, Tone[]> = {
  // Two bright notes going up.
  right: [
    { at: 0, duration: 0.12, frequency: 659, type: 'triangle', level: 0.9 },
    { at: 0.1, duration: 0.22, frequency: 988, type: 'triangle', level: 0.9 },
  ],
  // A low buzz sliding down.
  wrong: [{ at: 0, duration: 0.32, frequency: 220, to: 120, type: 'sawtooth', level: 0.35 }],
  // Two short neutral beeps.
  timeout: [
    { at: 0, duration: 0.1, frequency: 392, type: 'square', level: 0.25 },
    { at: 0.16, duration: 0.14, frequency: 330, type: 'square', level: 0.25 },
  ],
  // A rising arpeggio.
  finish: [
    { at: 0, duration: 0.12, frequency: 523, type: 'triangle', level: 0.8 },
    { at: 0.11, duration: 0.12, frequency: 659, type: 'triangle', level: 0.8 },
    { at: 0.22, duration: 0.12, frequency: 784, type: 'triangle', level: 0.8 },
    { at: 0.33, duration: 0.36, frequency: 1047, type: 'triangle', level: 0.8 },
  ],
};

/** Plays a short synthesised effect. Nothing to download. */
export function playSfx(context: AudioContext, name: SfxName, volume: number): void {
  if (volume <= 0 || context.state !== 'running') return;
  const now = context.currentTime;
  for (const tone of TONES[name]) {
    const start = now + tone.at;
    const end = start + tone.duration;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = tone.type;
    oscillator.frequency.setValueAtTime(tone.frequency, start);
    if (tone.to) oscillator.frequency.exponentialRampToValueAtTime(tone.to, end);
    // Short attack and release, so nothing clicks.
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, tone.level * volume), start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(end + 0.02);
  }
}
