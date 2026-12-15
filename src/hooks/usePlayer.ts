import { useEffect, useMemo, useRef, useState } from 'react';
import { canFallBack } from '../lib/playback';
import { playSfx, type SfxName } from '../lib/sfx';
import { loadSfxMuted, saveSfxMuted } from '../lib/storage';

const DEFAULT_VOLUME = 0.8;
/** Sound effects stay under the music. */
const SFX_RATIO = 0.5;
/** How long `play` waits for a suspended audio context to resume. */
const RESUME_WAIT_MS = 300;

export interface Player {
  /** Call inside a click handler, before any await. Safe to call again. */
  unlock(): void;
  /** Resolves once playback has really started. */
  play(url: string): Promise<void>;
  pause(): void;
  volume: number;
  setVolume(value: number): void;
  /** Live analyser of the music, null when unavailable. */
  getAnalyser(): AnalyserNode | null;
  sfx(name: SfxName): void;
  sfxMuted: boolean;
  setSfxMuted(muted: boolean): void;
}

/** A tenth of a second of silence, to unlock audio elements inside a gesture. */
function silence(): string {
  const samples = 800;
  const bytes = new Uint8Array(44 + samples);
  const view = new DataView(bytes.buffer);
  const text = (offset: number, value: string) =>
    [...value].forEach((char, i) => view.setUint8(offset + i, char.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, 36 + samples, true);
  text(8, 'WAVE');
  text(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, 8000, true); // sample rate
  view.setUint32(28, 8000, true); // byte rate
  view.setUint16(32, 1, true); // block align
  view.setUint16(34, 8, true); // 8 bits
  text(36, 'data');
  view.setUint32(40, samples, true);
  bytes.fill(128, 44); // 8-bit silence
  let binary = '';
  bytes.forEach((byte) => (binary += String.fromCharCode(byte)));
  return `data:audio/wav;base64,${btoa(binary)}`;
}

function audioContextClass(): typeof AudioContext | null {
  const scope = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return scope.AudioContext ?? scope.webkitAudioContext ?? null;
}

/**
 * One player for the whole visit. Browsers only allow playback that starts
 * from a user gesture: `unlock` must run in a click handler before the first
 * `play`, which may then start later, from a timer.
 *
 * Two audio elements: `analysed` goes through Web Audio, so the wave can follow
 * the music; `plain` does not. An element routed through Web Audio turns silent
 * when its media cannot be read across origins, so the fallback needs its own.
 */
export function usePlayer(): Player {
  const state = useRef({
    context: null as AudioContext | null,
    analyser: null as AnalyserNode | null,
    analysed: null as HTMLAudioElement | null,
    plain: null as HTMLAudioElement | null,
    /** The element playing the music now. */
    current: null as HTMLAudioElement | null,
    /** Cross-origin playback failed once: use the plain element from now on. */
    crossOriginFailed: false,
    /** Counts plays, to tell a failure from an interruption by a newer one. */
    ticket: 0,
    volume: DEFAULT_VOLUME,
    sfxMuted: loadSfxMuted(),
  });
  const [volume, setVolumeState] = useState(DEFAULT_VOLUME);
  const [sfxMuted, setSfxMutedState] = useState(state.current.sfxMuted);

  const controls = useMemo(() => {
    const s = state.current;

    const unlock = () => {
      if (!s.plain) s.plain = new Audio();
      const Context = audioContextClass();
      if (Context && !s.context) {
        try {
          const context = new Context();
          const analysed = new Audio();
          analysed.crossOrigin = 'anonymous';
          const analyser = context.createAnalyser();
          analyser.fftSize = 64;
          analyser.smoothingTimeConstant = 0.75;
          context.createMediaElementSource(analysed).connect(analyser);
          analyser.connect(context.destination);
          s.context = context;
          s.analysed = analysed;
          s.analyser = analyser;
        } catch {
          s.context = null;
        }
      }
      if (s.context && s.context.state !== 'running') s.context.resume().catch(() => undefined);
      // Playing anything inside the gesture lets these elements play later
      // without one (Safari on iPhone asks for this element by element).
      const quiet = silence();
      for (const element of [s.analysed, s.plain]) {
        if (!element || !element.paused) continue;
        element.src = quiet;
        element.play().catch(() => undefined);
      }
    };

    /** The context is running, or became so within a short wait. */
    const contextReady = async (): Promise<boolean> => {
      const context = s.context;
      if (!context) return false;
      if (context.state === 'running') return true;
      await Promise.race([
        context.resume().catch(() => undefined),
        new Promise((resolve) => window.setTimeout(resolve, RESUME_WAIT_MS)),
      ]);
      // The state changed during the wait, which TypeScript cannot see.
      return (context.state as AudioContextState) === 'running';
    };

    const start = (element: HTMLAudioElement, url: string) => {
      for (const other of [s.analysed, s.plain]) {
        if (other && other !== element) other.pause();
      }
      s.current = element;
      element.src = url;
      element.volume = s.volume;
      return element.play();
    };

    const play = async (url: string): Promise<void> => {
      // Unlocking again outside a gesture would only reload the silence.
      if (!s.plain) unlock();
      const ticket = ++s.ticket;
      const plain = s.plain as HTMLAudioElement;
      // A suspended context would play the music in silence.
      const analysed = !s.crossOriginFailed && s.analysed && (await contextReady());
      // A pause or a newer play during the wait cancels this one.
      if (ticket !== s.ticket) throw new DOMException('Superseded', 'AbortError');
      if (!analysed || !s.analysed) return start(plain, url);
      try {
        await start(s.analysed, url);
      } catch (reason) {
        if (!canFallBack(reason, ticket !== s.ticket)) throw reason;
        s.crossOriginFailed = true;
        await start(plain, url);
      }
    };

    return {
      unlock,
      play,
      pause(): void {
        s.ticket++;
        s.current?.pause();
      },
      setVolume(value: number): void {
        s.volume = value;
        if (s.current) s.current.volume = value;
        setVolumeState(value);
      },
      getAnalyser(): AnalyserNode | null {
        return s.current && s.current === s.analysed ? s.analyser : null;
      },
      sfx(name: SfxName): void {
        if (s.sfxMuted || !s.context) return;
        playSfx(s.context, name, s.volume * SFX_RATIO);
      },
      setSfxMuted(muted: boolean): void {
        s.sfxMuted = muted;
        saveSfxMuted(muted);
        setSfxMutedState(muted);
      },
    };
  }, []);

  useEffect(
    () => () => {
      const s = state.current;
      for (const element of [s.analysed, s.plain]) {
        if (!element) continue;
        element.pause();
        element.removeAttribute('src');
        element.load();
      }
    },
    [],
  );

  return { ...controls, volume, sfxMuted };
}
