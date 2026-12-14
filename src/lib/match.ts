const ARTICLES = new Set(['the', 'le', 'la', 'les', 'l', 'un', 'une']);
const LINK_WORDS = new Set(['and', 'et']);

/**
 * Reduces a title or an artist name to a comparable form: lower case, no
 * accents, no punctuation, no leading article, no "and" / "et".
 */
export function normalize(input: string): string {
  const base = input
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/['’`]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
  const words = base.split(' ').filter(Boolean);
  let kept = words.filter((word) => !LINK_WORDS.has(word));
  while (kept.length > 1 && ARTICLES.has(kept[0])) kept = kept.slice(1);
  return (kept.length > 0 ? kept : words).join(' ');
}
