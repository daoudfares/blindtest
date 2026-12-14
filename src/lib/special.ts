import type { Track } from './types';

const COVERS = 'https://cdn-images.dzcdn.net/images/cover';

/** `id` is the Deezer track id, `cover` the hash of its album picture. */
function track(id: number, title: string, artist: string, album: string, cover: string): Track {
  return {
    id,
    title,
    artist,
    album,
    cover: `${COVERS}/${cover}/500x500-000000-80-0-0.jpg`,
    coverSmall: `${COVERS}/${cover}/250x250-000000-80-0-0.jpg`,
    // Deezer preview links expire after 15 minutes: the game asks for one
    // when the round comes.
    preview: '',
    link: `https://www.deezer.com/track/${id}`,
  };
}

/**
 * The special list: always these tracks, always played in this order.
 * Titles and artists are the expected answers, not the Deezer labels.
 */
export const SPECIAL_TRACKS: readonly Track[] = [
  track(916424, 'Without Me', 'Eminem', 'The Eminem Show', 'ec3c8ed67427064c70f67e5815b74cef'),
  track(
    540175,
    '...Baby One More Time',
    'Britney Spears',
    '...Baby One More Time',
    'f685d32254a59b6162be0d1082ff8805',
  ),
  track(
    134026176,
    'La Danse macabre',
    'Camille Saint-Saëns',
    'Danse Macabre',
    'bd44efa3fdea5fd322096c0cce218f4d',
  ),
  track(2783963122, 'Not Like Us', 'Kendrick Lamar', 'Not Like Us', '84345d29bc2ed8e713112425f8417e97'),
  track(
    13791930,
    'Smells Like Teen Spirit',
    'Nirvana',
    'Nevermind',
    'f0282817b697279e56df13909962a54a',
  ),
  track(3129775, 'Around the World', 'Daft Punk', 'Homework', 'b870579c8650cd59b1cce656dde2ef17'),
  track(
    2580253682,
    'Bling-Bang-Bang-Born',
    'Creepy Nuts',
    'Bling-Bang-Bang-Born',
    'd19f1ef87690fdceea113cc47140b360',
  ),
  track(1097366392, 'How You Like That', 'Blackpink', 'The Album', '08b26a84be2b1030aef7c13a1720cf50'),
  track(27533911, "Let's Groove", 'Earth, Wind & Fire', 'Raise!', '7fb42454a4875274e1e30a5a185a985c'),
  track(59509511, 'Smooth Criminal', 'Michael Jackson', 'Bad', 'cad261eafd0c6c15811200d5039b5b50'),
  track(
    3498720101,
    'Fous ta cagoule',
    'Fatal Bazooka',
    'Le Bestov de Fatal Bazooka',
    '8c2375438b4ffb6567afbfdc2c895d9e',
  ),
  track(1535046792, 'Enemy', 'Imagine Dragons', 'Enemy', '59e97030824a55b87304485e549a2451'),
  track(
    882920,
    'Les lacs du Connemara',
    'Michel Sardou',
    'Les lacs du Connemara',
    'e53e5f3d98300714b72dbe6903292035',
  ),
  track(
    3117931,
    'Pirates des Caraïbes',
    'Klaus Badelt & Hans Zimmer',
    'Pirates of the Caribbean',
    'e7d27421737821968036178d32d4b77b',
  ),
  track(2229726, 'Candy Shop', '50 Cent', 'Candy Shop', '67e90968c9c1956fbc2e831e125601fa'),
];
