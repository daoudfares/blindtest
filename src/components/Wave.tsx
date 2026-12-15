import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../hooks/useCountUp';

const BARS = 28;
/** The top of the spectrum is mostly empty in music: leave it out. */
const SPECTRUM_SHARE = 0.7;

export interface WaveProps {
  getAnalyser(): AnalyserNode | null;
  active: boolean;
}

/**
 * Bars that follow the music. The heights are written straight to the bars,
 * outside React, on every frame. Without an analyser, a CSS animation
 * stands in for the real sound.
 */
export function Wave({ getAnalyser, active }: WaveProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [simulated, setSimulated] = useState(false);

  useEffect(() => {
    const container = ref.current;
    if (!active || !container) return;
    const analyser = getAnalyser();
    setSimulated(!analyser);
    if (!analyser || prefersReducedMotion()) return;
    const bars = [...container.children] as HTMLElement[];
    const data = new Uint8Array(analyser.frequencyBinCount);
    const used = Math.max(1, Math.floor(data.length * SPECTRUM_SHARE));
    let frame = 0;
    const draw = () => {
      analyser.getByteFrequencyData(data);
      bars.forEach((bar, i) => {
        const level = data[Math.floor((i * used) / bars.length)] / 255;
        bar.style.transform = `scaleY(${(0.08 + level * 0.92).toFixed(3)})`;
      });
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => {
      cancelAnimationFrame(frame);
      bars.forEach((bar) => (bar.style.transform = ''));
    };
  }, [active, getAnalyser]);

  return (
    <div
      ref={ref}
      className={`wave ${active ? 'active' : ''} ${simulated ? 'simulated' : ''}`}
      aria-hidden="true"
    >
      {Array.from({ length: BARS }, (_, i) => (
        <span key={i} style={{ '--i': i } as React.CSSProperties} />
      ))}
    </div>
  );
}
