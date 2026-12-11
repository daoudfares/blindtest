import { useEffect, useMemo, useRef, useState } from 'react';

const DEFAULT_VOLUME = 0.8;

/**
 * One audio element for the whole game. Browsers only allow playback that
 * starts from a user gesture, so `play` must be called from a click handler.
 */
export function usePlayer() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const volumeRef = useRef(DEFAULT_VOLUME);
  const [volume, setVolumeState] = useState(DEFAULT_VOLUME);

  const controls = useMemo(
    () => ({
      /** Resolves once playback has really started. */
      play(url: string): Promise<void> {
        const audio = (audioRef.current ??= new Audio());
        audio.src = url;
        audio.volume = volumeRef.current;
        return audio.play();
      },
      pause(): void {
        audioRef.current?.pause();
      },
      resume(): void {
        const audio = audioRef.current;
        if (audio && audio.paused && !audio.ended && audio.src) {
          audio.play().catch(() => undefined);
        }
      },
      setVolume(value: number): void {
        volumeRef.current = value;
        if (audioRef.current) audioRef.current.volume = value;
        setVolumeState(value);
      },
    }),
    [],
  );

  useEffect(
    () => () => {
      const audio = audioRef.current;
      if (!audio) return;
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    },
    [],
  );

  return { ...controls, volume };
}
