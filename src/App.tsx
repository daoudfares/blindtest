import { useRef, useState } from 'react';
import { Game } from './components/Game';
import { Results } from './components/Results';
import { Setup } from './components/Setup';
import { pickRounds } from './lib/game';
import type { GameResult, Settings, Track } from './lib/types';

const DEFAULT_SETTINGS: Settings = {
  mode: 'qcm',
  teams: ['Équipe 1', 'Équipe 2'],
  rounds: 10,
  duration: 20,
  source: { type: 'top' },
};

type Screen =
  | { name: 'setup' }
  | { name: 'game'; id: number; pool: Track[]; rounds: Track[] }
  | { name: 'results'; pool: Track[]; result: GameResult };

export function App() {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [screen, setScreen] = useState<Screen>({ name: 'setup' });
  const played = useRef(new Set<number>());
  const gameId = useRef(0);

  const launch = (config: Settings, pool: Track[]) => {
    const count = Math.min(config.rounds, pool.length);
    const rounds = pickRounds(pool, count, played.current);
    setScreen({ name: 'game', id: ++gameId.current, pool, rounds });
  };

  const start = (config: Settings, pool: Track[]) => {
    played.current = new Set();
    setSettings(config);
    launch(config, pool);
  };

  const finish = (pool: Track[], result: GameResult) => {
    for (const round of result.rounds) played.current.add(round.track.id);
    setScreen({ name: 'results', pool, result });
  };

  return (
    <div className="app">
      <header className="brand">
        <span className="brand-disc" aria-hidden="true" />
        <h1>Blind Test</h1>
      </header>

      <main>
        {screen.name === 'setup' && <Setup initial={settings} onStart={start} />}
        {screen.name === 'game' && (
          <Game
            key={screen.id}
            settings={settings}
            pool={screen.pool}
            rounds={screen.rounds}
            onFinish={(result) => finish(screen.pool, result)}
            onQuit={() => setScreen({ name: 'setup' })}
          />
        )}
        {screen.name === 'results' && (
          <Results
            result={screen.result}
            settings={settings}
            onReplay={() => launch(settings, screen.pool)}
            onNew={() => setScreen({ name: 'setup' })}
          />
        )}
      </main>

      <footer className="credits">
        Extraits de 30 secondes fournis par{' '}
        <a href="https://www.deezer.com" target="_blank" rel="noreferrer">
          Deezer
        </a>
        .
      </footer>
    </div>
  );
}
