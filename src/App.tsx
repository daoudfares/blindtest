import { useRef, useState } from 'react';
import { Game } from './components/Game';
import { Results } from './components/Results';
import { Setup } from './components/Setup';
import { usePlayer } from './hooks/usePlayer';
import { roundsOf } from './lib/game';
import { sourceLabel } from './lib/labels';
import { compareRecord, recordKey } from './lib/records';
import { loadRecord, loadSettings, saveRecord, saveSettings } from './lib/storage';
import type { GameResult, Settings, Track } from './lib/types';

const DEFAULT_SETTINGS: Settings = {
  rounds: 10,
  duration: 20,
  source: { type: 'top' },
};

type Screen =
  | { name: 'setup' }
  | { name: 'game'; id: number; pool: Track[]; rounds: Track[] }
  | { name: 'results'; pool: Track[]; result: GameResult; previousRecord: number | null };

export function App() {
  // The last game launched, kept between visits.
  const [settings, setSettings] = useState(() => loadSettings() ?? DEFAULT_SETTINGS);
  const [screen, setScreen] = useState<Screen>({ name: 'setup' });
  const played = useRef(new Set<number>());
  const gameId = useRef(0);
  // Outlives each game, so later extracts can start without a click.
  const player = usePlayer();

  const launch = (config: Settings, pool: Track[]) => {
    const rounds = roundsOf(config.source, pool, config.rounds, played.current);
    setScreen({ name: 'game', id: ++gameId.current, pool, rounds });
  };

  const start = (config: Settings, pool: Track[]) => {
    played.current = new Set();
    setSettings(config);
    saveSettings(config);
    launch(config, pool);
  };

  const finish = (pool: Track[], result: GameResult) => {
    player.pause();
    for (const round of result.rounds) played.current.add(round.track.id);
    // Once per game: this runs from an event, not from a render.
    const key = recordKey(settings.source, result.rounds.length, settings.duration);
    const previousRecord = loadRecord(key);
    saveRecord(key, compareRecord(previousRecord, result.score).best);
    setScreen({ name: 'results', pool, result, previousRecord });
  };

  const inGame = screen.name === 'game';

  return (
    <div className={`app ${inGame ? 'in-game' : ''}`}>
      {!inGame && (
        <header className="brand">
          <span className="brand-disc" aria-hidden="true" />
          <h1>Blind Test</h1>
        </header>
      )}

      <main>
        {screen.name === 'setup' && <Setup initial={settings} onStart={start} onUnlock={player.unlock} />}
        {screen.name === 'game' && (
          <Game
            key={screen.id}
            player={player}
            settings={settings}
            pool={screen.pool}
            rounds={screen.rounds}
            onFinish={(result) => finish(screen.pool, result)}
            onQuit={() => {
              player.pause();
              setScreen({ name: 'setup' });
            }}
          />
        )}
        {screen.name === 'results' && (
          <Results
            result={screen.result}
            label={sourceLabel(settings.source)}
            previousRecord={screen.previousRecord}
            onReplay={() => {
              player.unlock();
              launch(settings, screen.pool);
            }}
            onNew={() => setScreen({ name: 'setup' })}
          />
        )}
      </main>

      {!inGame && (
        <footer className="credits">
          Extraits de 30 secondes fournis par{' '}
          <a href="https://www.deezer.com" target="_blank" rel="noreferrer">
            Deezer
          </a>
          .
        </footer>
      )}
    </div>
  );
}
