# Refonte UX du blind test — plan de réalisation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redessiner l'accueil, l'écran de jeu et l'écran de résultat du blind test pour lui donner rythme et retour sensoriel, sans changer les règles.

**Architecture:** La logique nouvelle (résultat d'une manche, statistiques, texte de partage, records, raccourcis clavier) va dans des fonctions pures de `src/lib`, testées avec Vitest. Le lecteur audio monte dans `App` et vit toute la visite ; il fournit l'analyse du son et les effets sonores. Les trois écrans sont réécrits par-dessus, chacun avec sa feuille de style.

**Tech Stack:** Vite 8, React 19, TypeScript 7, Vitest 5, CSS, API Web Audio. Aucune nouvelle dépendance d'exécution.

**Spec:** `docs/superpowers/specs/2026-12-15-refonte-ux-design.md`

## Global Constraints

- Aucune dépendance ajoutée à `package.json`.
- Le calcul des points ne change pas : `qcmPoints` et `MAX_POINTS_PER_ROUND` restent tels quels.
- Le renouvellement des liens Deezer (`freshUrl` dans `Game.tsx`, `isExpiring`, `fetchPreview`) reste en place.
- Raccourcis : `1` à `4` pour répondre, `Entrée` pour passer, `Espace` pour suspendre.
- Enchaînement automatique : 5 secondes (`ADVANCE_MS = 5000`).
- La série s'affiche à partir de 2 bonnes réponses de suite et ne rapporte aucun point.
- Barre de progression : un segment par manche jusqu'à 20 manches, barre continue au-delà.
- Chaque état (juste, faux, sans réponse) porte une icône ou un texte, jamais la couleur seule.
- `prefers-reduced-motion: reduce` : pas de rotation, pas de retournement ni de tremblement (fondus à la place), onde figée.
- Aucune animation ne retarde le moment où l'on peut répondre ou passer.
- Textes de l'interface en français ; code, noms et commentaires en anglais, comme l'existant.
- Travail sur une branche `refonte-ux` créée depuis `main`. Aucun `push`, aucune PR, aucun merge, aucun déploiement.
- Messages de commit au format de l'existant (`feat: …`), terminés par la ligne `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Les outils de vérification en navigateur ne s'installent jamais dans le dépôt.

## Vérification en navigateur

Les tests Vitest tournent sous Node, sans DOM : ils couvrent `src/lib`. Les écrans se vérifient dans un vrai navigateur, sans interface.

- Servir : `npm run dev -- --port 5199 --strictPort`, page sur `http://127.0.0.1:5199/`.
- Piloter le Chrome installé (`C:/Program Files/Google/Chrome/Application/chrome.exe`) avec `puppeteer-core`, installé par `npm install puppeteer-core` dans un dossier temporaire hors du dépôt. Les scripts de vérification vivent dans ce dossier.
- Lancer Chrome avec `--autoplay-policy=no-user-gesture-required`, sauf pour le contrôle « lecture bloquée ».
- Le lecteur crée ses éléments audio avec `new Audio()`, hors du document. Pour les observer, envelopper `HTMLMediaElement.prototype.play` avec `page.evaluateOnNewDocument` et ranger chaque élément dans `window.__audio`.
- Simuler une lecture bloquée : dans ce même enveloppement, rejeter avec `new DOMException('blocked', 'NotAllowedError')` tant que `window.__block` est vrai.
- Deux tailles de fenêtre à chaque contrôle visuel : 1920×1080 et 390×844. Capturer la fenêtre entière et regarder l'image.
- La page appelle l'API Deezer : il faut un accès à Internet.

## Review Focus

1. **Lecture bloquée par le navigateur** (premier extrait ou manche suivante) : un bouton « Démarrer » ou « Continuer » doit apparaître, jamais un écran mort. → tâches 4 et 5.
2. **Stockage illisible ou d'une ancienne forme** (`blindtest.settings` corrompu, `rounds` à `null`) : la page s'ouvre avec les réglages par défaut. → tâche 3.
3. **Titres et artistes très longs** en gros caractères : aucune tuile ne déborde, aucune barre de défilement horizontale. → tâche 6.
4. **Parties longues** (Liste spéciale ou « Tous », plus de 20 manches) : barre de progression continue, grille de partage coupée par lignes de 10. → tâches 2 et 5.
5. **Clavier** : une touche maintenue ne répond pas à la manche suivante ; `Entrée` ou `Espace` sur un bouton qui a le focus ne déclenche qu'une action. → tâche 5.

---

### Task 1: Résultat d'une manche et statistiques

**Files:**
- Modify: `src/lib/types.ts`, `src/lib/game.ts`, `src/components/Game.tsx`
- Create: `src/lib/stats.ts`
- Test: `src/lib/game.test.ts`, `src/lib/stats.test.ts`

**Interfaces:**
- Produces:

```ts
// types.ts
export interface RoundResult {
  track: Track;
  points: number;
  /** Id of the answer clicked, null when the time ran out or the round was skipped. */
  picked: number | null;
  /** Time taken to answer in milliseconds, null without an answer. */
  answerMs: number | null;
}
// game.ts
export function settleRound(track: Track, picked: number | null, remainingMs: number, totalMs: number): RoundResult;
// stats.ts
export type Outcome = 'right' | 'wrong' | 'none';
export function outcomeOf(round: RoundResult): Outcome;
export function currentStreak(rounds: readonly RoundResult[]): number;
export interface GameStats {
  correct: number;
  averageMs: number | null;
  bestStreak: number;
  fastest: RoundResult | null;
}
export function gameStats(rounds: readonly RoundResult[]): GameStats;
```

- [ ] **Step 1: Créer la branche**

```bash
git switch -c refonte-ux
```

- [ ] **Step 2: Écrire les tests qui échouent**

Dans `game.test.ts`, avec l'utilitaire `track` déjà présent :

```ts
describe('settleRound', () => {
  it('scores a right answer and records its time', () => {
    expect(settleRound(pool[0], 1, 15_000, 20_000)).toEqual({
      track: pool[0], points: 88, picked: 1, answerMs: 5_000,
    });
  });
  it('gives nothing for a wrong answer but keeps its time', () => {
    expect(settleRound(pool[0], 2, 15_000, 20_000)).toMatchObject({ points: 0, picked: 2, answerMs: 5_000 });
  });
  it('has no time without an answer', () => {
    expect(settleRound(pool[0], null, 0, 20_000)).toMatchObject({ points: 0, picked: null, answerMs: null });
  });
});
```

Dans `stats.test.ts`, avec un utilitaire `round(points, picked, answerMs)` qui fabrique un `RoundResult` :

```ts
const right = (ms: number) => round(80, 1, ms);
const wrong = (ms: number) => round(0, 2, ms);
const none = () => round(0, null, null);

it('reads the outcome of a round', () => {
  expect([right(1), wrong(1), none()].map(outcomeOf)).toEqual(['right', 'wrong', 'none']);
});
it('counts the streak in progress', () => {
  expect(currentStreak([right(1), wrong(1), right(1), right(1)])).toBe(2);
  expect(currentStreak([right(1), none()])).toBe(0);
  expect(currentStreak([])).toBe(0);
});
it('summarises a game', () => {
  const fast = right(2_000);
  const stats = gameStats([right(4_000), fast, wrong(6_000), none(), right(8_000)]);
  expect(stats.correct).toBe(3);
  expect(stats.bestStreak).toBe(2);
  expect(stats.averageMs).toBe(5_000); // every answered round, right or wrong
  expect(stats.fastest).toBe(fast);    // fastest right answer
});
it('has no average and no fastest answer when nothing was answered', () => {
  expect(gameStats([none(), none()])).toMatchObject({ correct: 0, averageMs: null, bestStreak: 0, fastest: null });
});
```

- [ ] **Step 3: Lancer les tests, constater l'échec**

Run: `npm test`
Expected: FAIL, `settleRound` et `./stats` introuvables.

- [ ] **Step 4: Implémenter**

`settleRound` dans `game.ts` : points par `qcmPoints(picked === track.id, remainingMs, totalMs)`, `answerMs` arrondi à l'entier. `stats.ts` : les quatre fonctions ci-dessus. Étendre `RoundResult` dans `types.ts`.

- [ ] **Step 5: Garder `Game.tsx` compilable**

Remplacer l'état `gained` par un état `settled: RoundResult | null` rempli par `settleRound` au clic (`pick`) et à la fin du temps (`picked` à `null`). L'affichage ne change pas ; `next()` range `settled` dans `results`. « Passer cette manche » produit `settleRound(track, null, 0, totalMs)`.

- [ ] **Step 6: Vérifier**

Run: `npm test` puis `npm run build`
Expected: tous les tests passent, le build se termine sans erreur de type.

- [ ] **Step 7: Commit**

```bash
git add src/lib src/components/Game.tsx
git commit -m "feat: round results carry the answer and its time"
```

---

### Task 2: Libellés et texte de partage

**Files:**
- Create: `src/lib/labels.ts`, `src/lib/share.ts`
- Test: `src/lib/labels.test.ts`, `src/lib/share.test.ts`

**Interfaces:**
- Consumes: `RoundResult`, `outcomeOf`, `gameStats` (tâche 1) ; `ALL_ROUNDS`, `MAX_POINTS_PER_ROUND` (`game.ts`).
- Produces:

```ts
// labels.ts
export function sourceLabel(source: Source): string;
export function settingsSummary(settings: Settings): string;
/** 4200 -> "4,2 s" */
export function formatSeconds(ms: number): string;
// share.ts
export function shareText(label: string, result: GameResult): string;
```

- [ ] **Step 1: Écrire les tests qui échouent**

```ts
// labels.test.ts
it('names each source', () => {
  expect(sourceLabel({ type: 'top' })).toBe('Top du moment');
  expect(sourceLabel({ type: 'genre', genre: { id: 1, name: 'Rock', picture: '' } })).toBe('Rock');
  expect(sourceLabel({ type: 'playlist', playlist: { id: 1, title: 'Années 80', picture: '', nbTracks: 50, author: '' } })).toBe('Années 80');
  expect(sourceLabel({ type: 'custom', tracks: [] })).toBe('Mes titres');
  expect(sourceLabel({ type: 'special' })).toBe('Liste spéciale');
});
it('summarises the settings', () => {
  expect(settingsSummary({ rounds: 10, duration: 20, source: { type: 'top' } })).toBe('Top du moment · 10 manches · 20 s');
  expect(settingsSummary({ rounds: ALL_ROUNDS, duration: 30, source: { type: 'special' } })).toBe('Liste spéciale · tous les titres · 30 s');
});
it('formats seconds the French way', () => {
  expect(formatSeconds(4_200)).toBe('4,2 s');
  expect(formatSeconds(12_000)).toBe('12,0 s');
});
```

```ts
// share.test.ts — rounds built in this order: R R W R N R R R W R,
// right answers worth 100,100,100,100,80,80,80 (640), every answer after 4200 ms.
it('matches the format of the spec', () => {
  expect(shareText('Top du moment', result)).toBe(
    'Blind Test · Top du moment\n🟩🟩🟥🟩⬛🟩🟩🟩🟥🟩  640/1000\nSérie max 3 · 4,2 s en moyenne',
  );
});
it('wraps the grid every 10 rounds and puts the score on its last line', () => {
  const lines = shareText('Liste spéciale', gameOf(25)).split('\n'); // 25 right answers of 100
  expect(lines.slice(1, 4)).toEqual(['🟩'.repeat(10), '🟩'.repeat(10), `${'🟩'.repeat(5)}  2500/2500`]);
});
it('drops the average when nothing was answered', () => {
  expect(shareText('Top du moment', unanswered(3)).split('\n').at(-1)).toBe('Série max 0');
});
```

- [ ] **Step 2: Lancer, constater l'échec**

Run: `npm test`
Expected: FAIL, modules introuvables.

- [ ] **Step 3: Implémenter `labels.ts` et `share.ts`**

Séparateur ` · ` (espace, point médian, espace). Deux espaces entre la grille et le score.

- [ ] **Step 4: Vérifier**

Run: `npm test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib
git commit -m "feat: source labels and shareable result text"
```

---

### Task 3: Réglages, records et préférence de son gardés dans le navigateur

**Files:**
- Modify: `src/lib/storage.ts`
- Create: `src/lib/records.ts`
- Test: `src/lib/storage.test.ts`, `src/lib/records.test.ts`

**Interfaces:**
- Consumes: `ALL_ROUNDS`, `loadSelection` (existant).
- Produces:

```ts
// storage.ts — keys 'blindtest.settings', 'blindtest.records', 'blindtest.sfxMuted'
export function loadSettings(): Settings | null;
export function saveSettings(settings: Settings): void;
export function loadRecord(key: string): number | null;
export function saveRecord(key: string, score: number): void;
export function loadSfxMuted(): boolean;
export function saveSfxMuted(muted: boolean): void;
// records.ts
export function recordKey(source: Source, playedRounds: number, duration: number): string;
export function compareRecord(previous: number | null, score: number): { best: number; isNew: boolean };
```

Décisions :
- `Infinity` ne survit pas à JSON : `rounds` est stocké comme un nombre ou la chaîne `'all'`.
- Une source « Mes titres » est stockée sans ses titres (`{ type: 'custom' }`) ; `loadSettings` les reprend par `loadSelection()`.
- Les records tiennent dans un seul objet JSON `{ [key]: score }`.
- `isNew` est vrai seulement quand un record existait et qu'il est battu. Une première partie n'est pas un « nouveau record ».
- Clé : `top|10|20`, `genre:132|10|20`, `playlist:908622995|10|20`, `special|52|20`, `custom:<empreinte>|8|20`. L'empreinte dépend des identifiants de titres, pas de leur ordre.
- Toute écriture ou lecture qui échoue est avalée, comme `saveSelection` aujourd'hui.

- [ ] **Step 1: Écrire les tests qui échouent**

Les tests remplacent `localStorage` par un faux en mémoire : `vi.stubGlobal('localStorage', fake)` avant chaque test, `vi.unstubAllGlobals()` après. `track(id)` est le même utilitaire que dans `game.test.ts` (titre `Titre <id>`), recopié dans chaque fichier de test qui s'en sert.

```ts
// storage.test.ts
it('returns null when nothing was saved', () => { expect(loadSettings()).toBeNull(); });
it('restores a genre game', () => {
  const settings = { rounds: 15, duration: 30, source: { type: 'genre', genre: { id: 132, name: 'Pop', picture: 'p' } } } as const;
  saveSettings(settings);
  expect(loadSettings()).toEqual(settings);
});
it('restores "every track" as ALL_ROUNDS', () => {
  saveSettings({ rounds: ALL_ROUNDS, duration: 20, source: { type: 'special' } });
  expect(loadSettings()?.rounds).toBe(ALL_ROUNDS);
});
it('rebuilds a personal list from the saved selection', () => {
  saveSelection([track(1), track(2)]);
  saveSettings({ rounds: 5, duration: 20, source: { type: 'custom', tracks: [track(1), track(2)] } });
  expect(localStorage.getItem('blindtest.settings')).not.toContain('Titre 1');
  expect(loadSettings()?.source).toEqual({ type: 'custom', tracks: [track(1), track(2)] });
});
it.each([
  'not json',
  '{"rounds":null,"duration":20,"source":{"type":"top"}}',
  '{"rounds":10,"duration":20,"source":{"type":"vinyl"}}',
  '{"rounds":10,"duration":20,"source":{"type":"genre"}}',
  '{"rounds":10,"duration":"20","source":{"type":"top"}}',
  '[]',
])('ignores unreadable settings: %s', (raw) => {
  localStorage.setItem('blindtest.settings', raw);
  expect(loadSettings()).toBeNull();
});
it('keeps one score per key', () => {
  saveRecord('top|10|20', 640);
  saveRecord('special|52|20', 3000);
  expect(loadRecord('top|10|20')).toBe(640);
  expect(loadRecord('genre:1|10|20')).toBeNull();
});
it('survives a storage that throws', () => {
  vi.stubGlobal('localStorage', { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('full'); } });
  expect(loadSettings()).toBeNull();
  expect(loadRecord('top|10|20')).toBeNull();
  expect(loadSfxMuted()).toBe(false);
  expect(() => {
    saveSettings({ rounds: 10, duration: 20, source: { type: 'top' } });
    saveRecord('k', 1);
    saveSfxMuted(true);
  }).not.toThrow();
});
it('remembers muted sound effects', () => { saveSfxMuted(true); expect(loadSfxMuted()).toBe(true); });
```

```ts
// records.test.ts
it('builds a key per source, rounds played and listening time', () => {
  expect(recordKey({ type: 'top' }, 10, 20)).toBe('top|10|20');
  expect(recordKey({ type: 'genre', genre: { id: 132, name: 'Pop', picture: '' } }, 10, 20)).toBe('genre:132|10|20');
  expect(recordKey({ type: 'playlist', playlist: { id: 9, title: 't', picture: '', nbTracks: 30, author: '' } }, 5, 30)).toBe('playlist:9|5|30');
  expect(recordKey({ type: 'special' }, 52, 20)).toBe('special|52|20');
});
it('ties a personal list to its exact tracks, whatever their order', () => {
  const key = (ids: number[]) => recordKey({ type: 'custom', tracks: ids.map((id) => track(id)) }, 3, 20);
  expect(key([1, 2, 3])).toBe(key([3, 1, 2]));
  expect(key([1, 2, 3])).not.toBe(key([1, 2, 4]));
  expect(key([1, 2, 3])).toMatch(/^custom:\w+\|3\|20$/);
});
it('tells a beaten record from a first score', () => {
  expect(compareRecord(null, 500)).toEqual({ best: 500, isNew: false });
  expect(compareRecord(500, 640)).toEqual({ best: 640, isNew: true });
  expect(compareRecord(640, 640)).toEqual({ best: 640, isNew: false });
  expect(compareRecord(640, 300)).toEqual({ best: 640, isNew: false });
});
```

- [ ] **Step 2: Lancer, constater l'échec**

Run: `npm test`
Expected: FAIL, fonctions introuvables.

- [ ] **Step 3: Implémenter**

`loadSettings` valide chaque champ : `duration` nombre fini positif ; `rounds` entier positif ou `'all'` ; `source.type` connu ; `genre` avec `id` nombre, `name` et `picture` chaînes ; `playlist` avec `id` et `nbTracks` nombres, `title`, `picture`, `author` chaînes. Un seul champ invalide rend `null`.

- [ ] **Step 4: Vérifier**

Run: `npm test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib
git commit -m "feat: keep last settings, records and sound preference in the browser"
```

---

### Task 4: Lecteur unique pour la visite, analyse du son, effets sonores

**Files:**
- Modify: `src/hooks/usePlayer.ts`, `src/App.tsx`, `src/components/Game.tsx`
- Create: `src/lib/playback.ts`, `src/lib/sfx.ts`
- Test: `src/lib/playback.test.ts`

**Interfaces:**
- Consumes: `loadSfxMuted`, `saveSfxMuted` (tâche 3).
- Produces:

```ts
// playback.ts
/** True when the browser refused to start playback without a user gesture. */
export function isAutoplayBlocked(reason: unknown): boolean;
// sfx.ts
export type SfxName = 'right' | 'wrong' | 'timeout' | 'finish';
export function playSfx(context: AudioContext, name: SfxName, volume: number): void;
// usePlayer.ts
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
export function usePlayer(): Player;
```

Décisions :
- `App` appelle `usePlayer()` une fois et passe `player` à `Game` (nouvelle prop `player: Player`). `Game` n'appelle plus `usePlayer`. `resume()` disparaît : personne ne l'utilise.
- Deux éléments audio. L'élément **A** porte `crossOrigin = 'anonymous'` et passe par `MediaElementAudioSourceNode → AnalyserNode → destination`. L'élément **B** est un `new Audio()` nu, hors du graphe : un élément branché sur Web Audio devient muet si le média n'est pas lisible en CORS, donc le repli ne peut pas réutiliser A.
- `unlock()` crée le contexte et les deux éléments s'ils n'existent pas, appelle `context.resume()`, et lance sur chacun la lecture d'un court silence (URI `data:`), rejets ignorés. Sans `AudioContext`, seul B existe.
- `play(url)` commence par `unlock()`. Il joue sur A. Si la promesse est rejetée : `isAutoplayBlocked` → on relance le rejet tel quel ; sinon on passe sur B pour le reste de la visite, `getAnalyser()` rend `null`, et on réessaie une fois sur B.
- `sfx` ne fait rien si les effets sont coupés ou s'il n'y a pas de contexte ; sinon `playSfx(context, name, volume * 0.5)`.
- `setSfxMuted` écrit par `saveSfxMuted` ; l'état initial vient de `loadSfxMuted`.
- Comme le lecteur survit à `Game`, `App` appelle `player.pause()` dans `onQuit` et dans `finish`.
- `playSfx` : oscillateurs et enveloppes de gain, 150 à 700 ms par effet, quatre timbres distincts. Le timbre est laissé à l'implémenteur.

- [ ] **Step 1: Écrire le test qui échoue**

```ts
// playback.test.ts
it('recognises a refused autoplay', () => {
  expect(isAutoplayBlocked(new DOMException('no gesture', 'NotAllowedError'))).toBe(true);
  expect(isAutoplayBlocked({ name: 'NotAllowedError' })).toBe(true);
});
it('treats anything else as a real failure', () => {
  expect(isAutoplayBlocked(new DOMException('gone', 'NotSupportedError'))).toBe(false);
  expect(isAutoplayBlocked(new Error('network'))).toBe(false);
  expect(isAutoplayBlocked(undefined)).toBe(false);
});
```

- [ ] **Step 2: Lancer, constater l'échec**

Run: `npm test`
Expected: FAIL, `./playback` introuvable.

- [ ] **Step 3: Implémenter `playback.ts`, `sfx.ts`, le nouveau `usePlayer`, et le passage de `player` de `App` à `Game`**

À ce stade le jeu garde son écran « Démarrer » et son déroulé actuel.

- [ ] **Step 4: Vérifier les tests et le build**

Run: `npm test` puis `npm run build`
Expected: PASS, build sans erreur.

- [ ] **Step 5: Vérifier dans le navigateur**

Lancer une partie « Top du moment », cliquer « Démarrer », attendre 2 s. Attendu, sur l'élément rangé dans `window.__audio` qui joue l'extrait : `crossOrigin === 'anonymous'`, `paused === false`, `currentTime > 0`. Cliquer « Quitter » et confirmer : `paused === true`.

- [ ] **Step 6: Commit**

```bash
git add src
git commit -m "feat: one player for the whole visit, with analyser and sound effects"
```

---

### Task 5: Déroulé de la partie — démarrage direct, enchaînement automatique, clavier

**Files:**
- Modify: `src/components/Game.tsx`, `src/App.tsx`
- Create: `src/lib/keys.ts`, `src/components/GameHud.tsx`
- Test: `src/lib/keys.test.ts`

**Interfaces:**
- Consumes: `Player`, `isAutoplayBlocked` (tâche 4) ; `settleRound`, `Outcome`, `outcomeOf`, `currentStreak` (tâche 1) ; `useCountdown` (existant).
- Produces:

```ts
// keys.ts
export type GamePhase = 'ready' | 'loading' | 'playing' | 'reveal' | 'error';
export type KeyCommand = { type: 'pick'; index: number } | { type: 'next' } | { type: 'togglePause' };
export interface KeyInput {
  key: string;
  repeat: boolean;
  /** The event comes from a button, link, input or summary. */
  fromControl: boolean;
}
export function keyCommand(input: KeyInput, phase: GamePhase, choiceCount: number): KeyCommand | null;
// GameHud.tsx
export interface GameHudProps {
  outcomes: Outcome[];      // one per settled round
  total: number;
  current: number;          // 0-based index of the round on screen
  streak: number;
  score: number;
  volume: number;
  onVolume(value: number): void;
  sfxMuted: boolean;
  onSfxMuted(muted: boolean): void;
  onQuit(): void;
}
export function GameHud(props: GameHudProps): JSX.Element;
// Game.tsx
export const ADVANCE_MS = 5000;
export const SEGMENT_LIMIT = 20;
```

Décisions :
- **Démarrage** : `Game` démarre en phase `loading` et lance `startRound(0)` au montage. L'état `prepared` et son effet disparaissent. Si `player.play` est rejeté avec `isAutoplayBlocked` → phase `ready` (bouton) ; tout autre rejet → phase `error`, comme aujourd'hui. Le garde `attempt` existant absorbe le double montage de `StrictMode`.
- **Phase `ready`** : un bouton qui relance `startRound(index)`. Texte « ▶ Démarrer » pour la première manche, « ▶ Continuer » ensuite.
- **Règlement** : une seule fonction `settle(picked: number | null)` appelle `settleRound`, ajoute le résultat à `results`, met le score à jour et passe en `reveal`. Elle sert au clic, à la fin du temps et à « Passer cette manche ». Elle retire le focus de l'élément actif (`blur`). `next()` ne fait plus qu'avancer ou terminer.
- **Enchaînement** : `useCountdown(ADVANCE_MS, phase === 'reveal' && !paused, index, next)`. `paused` revient à `false` à chaque manche. Après la dernière manche, le même délai appelle `onFinish`.
- **Clavier** : un seul écouteur `keydown` sur `window`, qui passe par `keyCommand`. `fromControl` vaut vrai quand `event.target` est un `button`, `a`, `input`, `select`, `textarea` ou `summary`. Quand une commande est rendue, `event.preventDefault()`.
- **Tuiles en révélation** : elles restent en place, inertes par `aria-disabled="true"` et un clic ignoré. Pas d'attribut `disabled` : un bouton désactivé qui garde le focus avale les touches.
- **Pas d'`autoFocus`** sur le bouton « Manche suivante ».
- **En-tête de partie** (`GameHud`) : barre de progression (segments si `total <= SEGMENT_LIMIT`, sinon une barre continue), texte « Manche 3 / 10 », série si `streak >= 2`, score, et un menu repliable (`<details>`) qui contient le volume, la case « Effets sonores » et « Quitter ».
- **Révélation** : un bouton « Manche suivante » (ou « Voir le résultat ») et un bouton « Pause » / « Reprendre ». La jauge visuelle du délai vient à la tâche 6 ; ici le délai restant est exposé par la propriété CSS `--advance` (de 1 à 0) sur le bouton.
- **`App`** : `<div className="app in-game">` pendant la partie ; l'en-tête « Blind Test » et le crédit Deezer ne sont pas rendus sur cet écran.

Règles de `keyCommand` :
- `repeat` vrai → `null`.
- Phase `playing` : `'1'` à `String(choiceCount)` → `{ type: 'pick', index }` (index à partir de 0), même depuis un bouton.
- Phase `reveal` : `'Enter'` → `next`, `' '` → `togglePause`, sauf si `fromControl` (le bouton qui a le focus fait déjà son action).
- Tout le reste → `null`.

- [ ] **Step 1: Écrire les tests qui échouent**

```ts
// keys.test.ts
const key = (k: string, extra: Partial<KeyInput> = {}): KeyInput => ({ key: k, repeat: false, fromControl: false, ...extra });

it('picks an answer with keys 1 to 4 while playing', () => {
  expect(keyCommand(key('1'), 'playing', 4)).toEqual({ type: 'pick', index: 0 });
  expect(keyCommand(key('4'), 'playing', 4)).toEqual({ type: 'pick', index: 3 });
  expect(keyCommand(key('5'), 'playing', 4)).toBeNull();
  expect(keyCommand(key('0'), 'playing', 4)).toBeNull();
  expect(keyCommand(key('4'), 'playing', 3)).toBeNull();
});
it('still picks when a tile has the focus', () => {
  expect(keyCommand(key('2', { fromControl: true }), 'playing', 4)).toEqual({ type: 'pick', index: 1 });
});
it('ignores a key that is held down', () => {
  expect(keyCommand(key('1', { repeat: true }), 'playing', 4)).toBeNull();
  expect(keyCommand(key('Enter', { repeat: true }), 'reveal', 4)).toBeNull();
});
it('moves on with Enter and pauses with Space during the reveal', () => {
  expect(keyCommand(key('Enter'), 'reveal', 4)).toEqual({ type: 'next' });
  expect(keyCommand(key(' '), 'reveal', 4)).toEqual({ type: 'togglePause' });
});
it('leaves Enter and Space to the focused control', () => {
  expect(keyCommand(key('Enter', { fromControl: true }), 'reveal', 4)).toBeNull();
  expect(keyCommand(key(' ', { fromControl: true }), 'reveal', 4)).toBeNull();
});
it.each(['ready', 'loading', 'error'] as const)('does nothing in phase %s', (phase) => {
  expect(keyCommand(key('1'), phase, 4)).toBeNull();
  expect(keyCommand(key('Enter'), phase, 4)).toBeNull();
});
it('does not answer during the reveal nor skip while playing', () => {
  expect(keyCommand(key('1'), 'reveal', 4)).toBeNull();
  expect(keyCommand(key('Enter'), 'playing', 4)).toBeNull();
});
```

- [ ] **Step 2: Lancer, constater l'échec**

Run: `npm test`
Expected: FAIL, `./keys` introuvable.

- [ ] **Step 3: Implémenter `keys.ts`, `GameHud.tsx`, le nouveau déroulé de `Game.tsx`, et la classe `in-game` dans `App.tsx`**

L'aspect reste provisoire : la tâche 6 l'habille. Les classes CSS existantes suffisent pour que l'écran soit utilisable.

- [ ] **Step 4: Vérifier les tests et le build**

Run: `npm test` puis `npm run build`
Expected: PASS, build sans erreur.

- [ ] **Step 5: Vérifier dans le navigateur**

Avec « Top du moment », 5 manches, 10 s :
1. Après « Lancer le blind test », l'extrait joue sans autre clic (`paused === false`) et aucun bouton « Démarrer » n'est affiché.
2. Touche `1` : la révélation s'affiche ; la progression montre une manche réglée.
3. Attendre 5,5 s sans rien toucher : le texte indique « Manche 2 ».
4. Répondre, puis `Espace` : après 6 s l'écran est toujours sur la manche 2. `Espace` de nouveau, puis `Entrée` : « Manche 3 ».
5. Maintenir `1` enfoncé pendant une révélation et à travers le passage à la manche suivante : la manche suivante n'est pas répondue par la touche tenue.
6. Tabuler jusqu'à « Manche suivante » et presser `Entrée` : la partie avance d'une manche, pas de deux.
7. Laisser le temps s'écouler sur une manche : révélation sans réponse choisie.
8. Recharger avec `window.__block = true` avant le lancement : un bouton « ▶ Démarrer » apparaît ; passer `__block` à `false` et cliquer : l'extrait joue.
9. Mettre `__block = true` pendant une révélation et attendre 5,5 s : un bouton « ▶ Continuer » apparaît pour la manche suivante.
10. Avec « Liste spéciale » (plus de 20 titres) : la progression est une barre continue, pas des segments.
11. Finir la partie : l'écran de résultat s'affiche et la musique s'arrête.

- [ ] **Step 6: Commit**

```bash
git add src
git commit -m "feat: direct start, automatic next round and keyboard commands"
```

---

### Task 6: Habillage de l'écran de jeu

**Files:**
- Modify: `src/components/Game.tsx`, `src/components/GameHud.tsx`, `src/styles.css`, `src/main.tsx`
- Create: `src/components/Stage.tsx`, `src/components/Wave.tsx`, `src/hooks/useCountUp.ts`, `src/styles/game.css`

**Interfaces:**
- Consumes: `Player.getAnalyser`, `Player.sfx` (tâche 4) ; le déroulé de la tâche 5 ; `qcmPoints` (existant).
- Produces:

```ts
// useCountUp.ts — animates towards `target`; jumps straight to it with prefers-reduced-motion.
export function useCountUp(target: number, durationMs?: number): number; // default 600
// Stage.tsx — the component `Stage` leaves Game.tsx
export interface StageProps {
  track: Track;
  revealed: boolean;
  spinning: boolean;
  remaining: number;
  totalMs: number;
}
export function Stage(props: StageProps): JSX.Element;
// Wave.tsx
export interface WaveProps {
  getAnalyser(): AnalyserNode | null;
  active: boolean;
}
export function Wave(props: WaveProps): JSX.Element;
```

Décisions :
- `main.tsx` importe `./styles/game.css` après `./styles.css`. Les règles de jeu de `styles.css` remplacées ici (`.game-bar`, `.scores`, `.score`, `.volume`, `.stage`, `.ring*`, `.vinyl*`, `.seconds`, `.cover`, `.choices`, `.choice*`, `.answer`, `.gain`) en sont retirées.
- **Plein écran** : `.app.in-game` n'a plus de largeur maximale ; l'écran tient dans la hauteur de la fenêtre sans défilement à 1920×1080.
- **Vinyle** : côté `min(70vw, 42vh, 460px)`. Au centre, pendant l'écoute, `+${qcmPoints(true, remaining, totalMs)}`, masqué aux lecteurs d'écran (`aria-hidden`). L'anneau garde son rôle ; dans le dernier quart (`ratio < 0.25`) il change de couleur **et** d'épaisseur, et pulse.
- **Onde** : sous le vinyle. Les hauteurs des barres sont écrites par une boucle `requestAnimationFrame` directement sur les éléments (pas d'état React), à partir de `getByteFrequencyData`. Si `getAnalyser()` rend `null`, la classe `simulated` anime les barres en CSS. Inactive ou en mouvement réduit : barres figées.
- **Tuiles** : classes `c1` à `c4`, une couleur chacune, chiffre du raccourci visible. Deux colonnes à partir de 720 px de large, une seule en dessous. Hauteur minimale 72 px. Titre `clamp(1.1rem, 2.2vw, 2.4rem)`, artiste plus petit. Titre et artiste limités à 2 lignes chacun, avec `overflow-wrap: anywhere`.
- **Révélation** :
  - tuile juste : icône ✓ ; tuile choisie fausse : icône ✕ et tremblement ; les autres s'estompent ;
  - sans réponse : mention « Temps écoulé » ;
  - le vinyle se retourne vers la pochette (`track.cover`) ; sans pochette, le vinyle reste avec ♪ ;
  - titre révélé `clamp(1.8rem, 4.5vw, 4.5rem)`, artiste en dessous ;
  - fond : un calque fixe derrière l'écran avec la pochette en `background-image`, flouté et assombri, qui apparaît en fondu ; absent sans pochette ;
  - les points gagnés (`+88`) s'animent vers le score ; le score affiché passe par `useCountUp` ;
  - la série (`Série ×3`) s'anime quand elle augmente.
- **Jauge du délai** : le bouton « Manche suivante » se remplit selon `--advance` ; figée pendant la pause.
- **Sons** : `player.sfx('right' | 'wrong' | 'timeout')` dans `settle`, selon l'issue ; `player.sfx('finish')` juste avant `onFinish`. Pas de son pour une manche passée après une erreur de lecture.
- **Score** : `clamp(1.2rem, 2.5vw, 2.6rem)`.
- **Mouvement réduit** : un bloc `@media (prefers-reduced-motion: reduce)` coupe rotation, retournement, tremblement et pulsation ; les changements d'état se font en fondu.
- Palette des tuiles, forme de l'onde, nombre de barres, durées et courbes : au choix de l'implémenteur, sous la contrainte « ne jamais retarder le jeu » (les tuiles sont cliquables dès la phase `playing`, « Manche suivante » dès la révélation).

- [ ] **Step 1: Implémenter `useCountUp`, `Stage`, `Wave`, `game.css`, et brancher sons et animations dans `Game.tsx` / `GameHud.tsx`**

- [ ] **Step 2: Vérifier les tests et le build**

Run: `npm test` puis `npm run build`
Expected: PASS, build sans erreur.

- [ ] **Step 3: Vérifier dans le navigateur, aux deux tailles**

1. Capture pendant l'écoute et capture en révélation, à 1920×1080 et 390×844 : regarder chaque image. Vinyle, points, onde, quatre tuiles et en-tête sont visibles sans défilement à 1920×1080.
2. À 1920×1080, la taille de police calculée du titre d'une tuile est d'au moins 32 px, celle du titre révélé d'au moins 60 px.
3. Le nombre au centre du vinyle baisse entre deux lectures espacées de 3 s.
4. Deux relevés des hauteurs des barres de l'onde, à 500 ms d'écart pendant l'écoute, diffèrent.
5. En révélation après une bonne réponse : une tuile porte l'icône ✓ ; après une mauvaise : une ✓ et une ✕ ; après un temps écoulé : le texte « Temps écoulé ».
6. Titres longs : remplacer dans le DOM le titre et l'artiste des quatre tuiles et du titre révélé par une chaîne de 120 caractères sans espace. Attendu aux deux tailles : `document.documentElement.scrollWidth <= window.innerWidth`, et aucune tuile ne dépasse sa colonne.
7. Avec `page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])` : `getComputedStyle` du vinyle pendant l'écoute donne `animationName === 'none'`.
8. Une piste sans pochette (forcer `cover: ''` sur la première manche dans une copie de travail, puis annuler) : pas d'image cassée, pas de calque de fond.
9. Les tuiles réagissent au clic dès l'affichage de la manche, et « Manche suivante » dès la révélation, sans attendre la fin d'une animation.

- [ ] **Step 4: Commit**

```bash
git add src
git commit -m "feat: immersive game screen with live wave, coloured tiles and reveal"
```

---

### Task 7: Accueil

**Files:**
- Modify: `src/components/Setup.tsx`, `src/App.tsx`, `src/styles.css`, `src/main.tsx`
- Create: `src/styles/setup.css`

**Interfaces:**
- Consumes: `loadSettings`, `saveSettings` (tâche 3) ; `settingsSummary` (tâche 2) ; `Player.unlock` (tâche 4).
- Produces: `Setup` prend `{ initial: Settings; onStart(settings: Settings, pool: Track[]): void; onUnlock(): void }`.

Décisions :
- **`App`** : `useState(() => loadSettings() ?? DEFAULT_SETTINGS)`. `start` appelle `saveSettings(config)`. `onUnlock={player.unlock}`. `onReplay` appelle `player.unlock()` avant `launch`.
- **Bouton Jouer** : en tête de l'écran, classe `play-hero`, texte « Jouer ». Dessous, `settingsSummary` des réglages en cours d'édition, mis à jour à chaque changement. Pendant le chargement : « Préparation… ».
- **Déblocage du son** : la première instruction du gestionnaire de clic de Jouer est `onUnlock()`, avant tout `await`.
- **Un seul état** : Jouer lance la sélection courante. Il est inactif tant que `sourceReady` (règle existante) est faux ; le message `missingSource` existant s'affiche alors sous le bouton.
- **Tuiles de source** : les cinq onglets deviennent de grandes tuiles (`role="tab"`, `aria-selected` conservés), chacune avec un pictogramme et un fond propre. Le contenu ouvert sous les tuiles est celui d'aujourd'hui, sans changement de comportement.
- **Reprise d'une playlist** : si `initial.source.type === 'playlist'`, l'état `playlists` démarre à `[initial.source.playlist]`, ce qui affiche la carte de cette playlist comme choix en cours. Aucune recherche n'est relancée.
- **Réglages** : nombre de manches et temps d'écoute dans un `<details className="settings">` dont le `<summary>` rappelle les valeurs (« Réglages · 10 manches · 20 s »). Les titres « 1. Musique » et « 2. Réglages » disparaissent.
- `main.tsx` importe `./styles/setup.css`. Les règles d'accueil de `styles.css` remplacées ici en sont retirées ; celles que `TrackPicker` utilise (`.picker*`, `.popover*`, `.pick-row`, `.recap*`, `.scroll`, `.search`) restent.

- [ ] **Step 1: Implémenter**

- [ ] **Step 2: Vérifier les tests et le build**

Run: `npm test` puis `npm run build`
Expected: PASS, build sans erreur.

- [ ] **Step 3: Vérifier dans le navigateur, aux deux tailles**

1. Stockage vide : le résumé est « Top du moment · 10 manches · 20 s ». Capture regardée aux deux tailles.
2. Un clic sur Jouer : l'écran de jeu s'ouvre et l'extrait joue (`paused === false`), sans autre clic.
3. Ouvrir « Genres » sans choisir : Jouer est inactif et « Choisissez un genre. » est affiché. Choisir un genre : Jouer redevient actif et le résumé commence par le nom du genre.
4. Passer à 15 manches et 30 s : le résumé et la ligne « Réglages » montrent « 15 manches · 30 s ».
5. Lancer une partie sur une playlist (« Thème », pastille « Années 80 », première carte), quitter, recharger la page : la tuile Thème est sélectionnée, la carte de la playlist est affichée comme choix en cours, le résumé porte son titre, Jouer est actif.
6. Écrire `not json` dans `localStorage['blindtest.settings']` et recharger : la page s'ouvre sur les réglages par défaut.
7. « Mes titres » avec moins de 4 titres : Jouer inactif, « Ajoutez au moins 4 titres. ».

- [ ] **Step 4: Commit**

```bash
git add src
git commit -m "feat: home screen with one play button and source tiles"
```

---

### Task 8: Écran de résultat

**Files:**
- Modify: `src/components/Results.tsx`, `src/App.tsx`, `src/styles.css`, `src/main.tsx`
- Create: `src/styles/results.css`

**Interfaces:**
- Consumes: `gameStats`, `outcomeOf` (tâche 1) ; `shareText`, `sourceLabel`, `formatSeconds` (tâche 2) ; `recordKey`, `compareRecord`, `loadRecord`, `saveRecord` (tâche 3) ; `useCountUp` (tâche 6).
- Produces: `Results` prend `{ result: GameResult; label: string; previousRecord: number | null; onReplay(): void; onNew(): void }`.

Décisions :
- **Record, dans `App.finish`** (un gestionnaire d'événement, pas un effet, pour ne s'exécuter qu'une fois) : `key = recordKey(settings.source, result.rounds.length, settings.duration)` ; `previous = loadRecord(key)` ; `saveRecord(key, compareRecord(previous, result.score).best)` ; l'écran `results` reçoit `previousRecord: previous`.
- **Affichage du record** : `compareRecord(previousRecord, result.score).isNew` → « Nouveau record ! » ; sinon, si `previousRecord !== null` → « Record à battre : 640 » ; sinon rien.
- **Score** : `useCountUp(result.score, 1200)`, puis le verdict existant.
- **Statistiques** : quatre tuiles — « Bonnes réponses » (`7 / 10`), « Temps moyen » (`formatSeconds`, ou « — »), « Meilleure série », « Réponse la plus rapide » (`formatSeconds` et le titre, ou « — »).
- **Partager** : bouton « Partager » → `navigator.clipboard.writeText(shareText(label, result))`. Succès : le bouton affiche « Copié ! » pendant 2 s. Échec ou API absente : le texte apparaît dans un `<textarea readOnly>` sélectionné, à copier à la main.
- **Liste des titres** : chaque ligne porte l'icône de son issue (✓, ✕ ou –), les points, et le temps de réponse (`formatSeconds`) quand il existe.
- « Rejouer » et « Changer les réglages » restent. Plus d'`autoFocus`.
- `main.tsx` importe `./styles/results.css` ; les règles `.final-score` et `.recap-points` de `styles.css` y migrent.

- [ ] **Step 1: Implémenter**

- [ ] **Step 2: Vérifier les tests et le build**

Run: `npm test` puis `npm run build`
Expected: PASS, build sans erreur.

- [ ] **Step 3: Vérifier dans le navigateur, aux deux tailles**

1. Première partie (stockage vide), 5 manches : aucune ligne de record ; quatre statistiques remplies ; `localStorage['blindtest.records']` contient la clé `top|5|20` avec le score. Capture regardée aux deux tailles.
2. « Rejouer », faire un score inférieur : « Record à battre : » suivi du premier score.
3. Écrire `{"top|5|20":1}` dans `blindtest.records`, rejouer et marquer des points : « Nouveau record ! ».
4. Partie sans aucune réponse : « Temps moyen » et « Réponse la plus rapide » montrent « — », aucune erreur dans la console.
5. Accorder l'accès au presse-papiers (`browserContext.overridePermissions`), cliquer « Partager » : le bouton affiche « Copié ! » et `navigator.clipboard.readText()` rend un texte qui commence par `Blind Test · Top du moment`.
6. Remplacer `navigator.clipboard.writeText` par une fonction qui rejette, cliquer « Partager » : un `textarea` contient le même texte.
7. Le texte copié ne contient aucune adresse (`http`).

- [ ] **Step 4: Commit**

```bash
git add src
git commit -m "feat: results screen with stats, record and share"
```

---

### Task 9: Contrôle d'ensemble et reconstruction de la page du site

**Files:**
- Modify (dépôt voisin `perso_site`) : `blindtest/` (résultat du build, généré)

- [ ] **Step 1: Suite complète**

Run: `npm test` puis `npm run build`
Expected: PASS, build sans erreur ni avertissement de type.

- [ ] **Step 2: Parcours complet dans le navigateur**

Une partie entière « Top du moment » de 5 manches, de l'accueil au partage, aux deux tailles, console ouverte. Attendu : aucune erreur ni rejet non géré dans la console ; un seul extrait audible à la fois ; « Rejouer » relance une partie sans repasser par l'accueil.

- [ ] **Step 3: Relire le diff contre la spec**

Run: `git diff main...refonte-ux --stat`
Parcourir la spec section par section et pointer, pour chacune, le fichier qui la réalise. Vérifier aussi que `package.json` n'a pas changé.

- [ ] **Step 4: Reconstruire la page dans `perso_site`**

Depuis `c:\devenv\workspace\perso_site` :

```bash
python tools/build_blindtest.py
```

Expected: `blindtest/index.html` régénéré avec la balise `noindex, nofollow`, et de nouveaux fichiers dans `blindtest/assets/`.

- [ ] **Step 5: Vérifier la page servie comme sur le site**

```bash
python -m http.server 8765 --bind 127.0.0.1 --directory c:/devenv/workspace/perso_site
```

Ouvrir `http://127.0.0.1:8765/blindtest/` : l'accueil s'affiche, une partie démarre et un extrait joue.

- [ ] **Step 6: S'arrêter là**

Ne rien commiter dans `perso_site`, ne rien pousser, ne rien déployer : ces actions attendent une demande explicite. Signaler à l'utilisateur qu'un essai à la main sur un vrai iPhone reste à faire si cet appareil sert à jouer.
